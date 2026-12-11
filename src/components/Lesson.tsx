'use client';

import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import { CONTENT } from '../content';
import { setupSql } from '../content/setupSql';
import type { ResultTable, Unit } from '../content/types';
import { records } from '../learning/evidence';
import { ids, STAGES, type LessonStage } from '../learning/events';
import { hrefFor, recommend } from '../learning/recommend';
import type { ProgressRepository } from '../storage/repository';
import { PanelBar, SqlBlock } from './blocks';
import DataTables, { asCells } from './DataTables';
import EngineStatus from './EngineStatus';
import ExerciseWorkspace from './ExerciseWorkspace';
import { useNow, useProgress } from './providers';
import ResultsTable from './ResultsTable';
import RunResult from './RunResult';
import SqlEditor from './SqlEditor';
import { skipExplanation } from './learningActions';
import { area as areaOf } from '../content/curriculum';
import { Icon } from './icons';
import { Breadcrumb } from './kit';
import { card, eyebrow, muted, page, plain, primary, quiet, link, title } from './ui';
import { useRunner } from './useRunner';

const NAMES: Record<LessonStage, string> = {
  idea: 'The idea',
  demo: 'Step by step',
  try: 'Try it',
  mistakes: 'Common mistakes',
  practice: 'Practice',
};

const subscribe = (changed: () => void) => {
  window.addEventListener('hashchange', changed);
  return () => window.removeEventListener('hashchange', changed);
};
const hash = () => window.location.hash.slice(1);

/**
 * Adds a history entry for a stage, so Back and Forward move between stages.
 * Next only restores entries made through pushState; setting location.hash is not enough.
 */
function showStage(from: LessonStage, to: LessonStage) {
  const current = hash().split(':')[0];
  // A bare address shows the saved stage, which is about to change: name the one on screen first.
  if (!current) window.history.replaceState(null, '', `#${from}`);
  if (current === to) return;
  window.history.pushState(null, '', `#${to}`);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

// Browser side effects live outside the component; they only run from event handlers.
function savePosition(repository: ProgressRepository, unitId: string, from: LessonStage, stage: LessonStage, step: number) {
  void repository.savePosition({ unitId, stage, step, updatedAt: Date.now() });
  showStage(from, stage);
}

function recordStage(repository: ProgressRepository, unitId: string, stage: LessonStage) {
  void repository.record({ id: ids.lesson(unitId, stage), type: 'lesson', at: Date.now(), unitId, stage });
}

export default function Lesson({ unit }: { unit: Unit }) {
  const { repository, positions, events } = useProgress();
  const visited = new Set(events.flatMap((e) => (e.type === 'lesson' && e.unitId === unit.id ? [e.stage] : [])));
  const fromUrl = useSyncExternalStore(subscribe, hash, () => '');
  const saved = positions[unit.id];
  const valid = (s?: string) => STAGES.find((x) => x === s);
  // The address wins; otherwise resume where the student left off.
  const [part, focus] = fromUrl.split(':');
  const stage = valid(part) ?? valid(saved?.stage) ?? 'idea';
  const step = Math.min(saved?.step ?? 0, unit.steps.length - 1);

  const go = (next: LessonStage, nextStep = step) => savePosition(repository, unit.id, stage, next, nextStep);

  /** Records that this stage was worked through, then moves on. */
  const finish = () => {
    recordStage(repository, unit.id, stage);
    go(STAGES[STAGES.indexOf(stage) + 1]);
    window.scrollTo(0, 0);
  };

  const number = CONTENT.units.findIndex((u) => u.id === unit.id);
  const previous = CONTENT.units[number - 1];
  const following = CONTENT.units[number + 1];

  const next = STAGES[STAGES.indexOf(stage) + 1];
  const pending = stage === 'demo' && step < unit.steps.length - 1;

  return (
    <article className="flex min-h-[calc(100dvh-2.1rem)] flex-col">
      <div className={`${page} flex-1`}>
        <header className={`${card} overflow-hidden`}>
          <div className="space-y-1 px-4 pt-3">
            <Breadcrumb items={[{ label: 'Learn', href: '/learn/' }, { label: areaOf(unit.area).title, href: `/learn/#${unit.area}` }, { label: unit.title }]} />
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <h1 className={title}>{unit.title}</h1>
              <p className={eyebrow}>
                Lesson {number + 1} of {CONTENT.units.length}
              </p>
            </div>
            <p className={muted}>{unit.objective}</p>
          </div>
          <nav aria-label="Lesson sections" className="px-4 py-3">
            <ol className="flex gap-1.5 overflow-x-auto p-0.5">
              {STAGES.map((s, i) => (
                <li key={s} className="min-w-fit flex-1">
                  <button
                    className={`flex min-h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-md border px-3 text-sm font-semibold transition duration-150 md:min-h-10 ${
                      s === stage ? 'border-brand bg-brand text-on-brand shadow-card' : 'border-line bg-paper text-soft hover:border-brand hover:bg-low hover:text-brand'
                    }`}
                    aria-current={s === stage ? 'step' : undefined}
                    onClick={() => go(s)}
                  >
                    {s !== stage && visited.has(s) && <Icon name="check" size={14} className="text-ok" />}
                    {i + 1}. {NAMES[s]}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        </header>

        {stage === 'idea' && (
          <section className="space-y-4">
            <div className={`${card} space-y-1 border-l-4 !border-l-brand px-5 py-4`}>
              <h3 className="flex items-center gap-2 font-heading text-base font-bold">
                <Icon name="target" size={17} className="text-brand" />
                The problem
              </h3>
              <p className="text-[15px] leading-7">{unit.problem}</p>
            </div>
            <div className={`${card} space-y-3 p-5`}>
              <h3 className="flex items-center gap-2 font-heading text-base font-bold">
                <Icon name="bulb" size={17} className="text-brand" />
                The idea
              </h3>
              <div className="max-w-[90ch] space-y-3 text-[15px] leading-7">
                {unit.idea.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </div>
          </section>
        )}
        {stage === 'demo' && <Demo unit={unit} step={step} onStep={(n) => go('demo', n)} />}
        {stage === 'try' && <TryIt key={unit.id} unit={unit} />}
        {stage === 'mistakes' && <Mistakes unit={unit} focus={focus} />}
        {stage === 'practice' && <UnitPractice unit={unit} />}
      </div>

      <div className="sticky bottom-0 z-10 border-t border-line bg-low">
        <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-center gap-2 px-4 py-2 lg:px-6">
          <nav aria-label="Other lessons" className="contents">
            {previous && (
              <Link className={`order-2 mr-auto lg:order-1 ${quiet}`} href={`/learn/${previous.id}/`}>
                <Icon name="chevronLeft" size={14} />
                <span className="sr-only">Previous lesson: </span>
                <span className="max-w-[12rem] truncate">{previous.title}</span>
              </Link>
            )}
            {following && (
              <Link className={`order-3 ml-auto ${plain}`} href={`/learn/${following.id}/`}>
                <span className="sr-only">Next lesson: </span>
                <span className="max-w-[12rem] truncate">{following.title}</span>
                <Icon name="arrow" size={14} />
              </Link>
            )}
          </nav>
          {stage !== 'practice' && (
            <div className="order-1 flex w-full flex-wrap items-center justify-center gap-2 lg:order-2 lg:w-auto">
              {(stage === 'idea' || stage === 'demo') && (
                <button
                  className={quiet}
                  onClick={() => {
                    void skipExplanation(repository, unit.id);
                    go('practice');
                  }}
                >
                  I know this: skip to practice
                </button>
              )}
              {pending && <span className={`text-xs ${muted}`}>Go through the steps first.</span>}
              <button className={primary} onClick={finish} disabled={pending}>
                Continue: {NAMES[next]}
                <Icon name="arrow" size={16} />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function Result({ label, result }: { label: string; result: ResultTable }) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-xs text-soft">
        {label}: {result.rows.length} row{result.rows.length === 1 ? '' : 's'}
      </p>
      <ResultsTable label={label} columns={result.columns} rows={asCells(result.rows)} />
    </div>
  );
}

function Demo({ unit, step, onStep }: { unit: Unit; step: number; onStep: (n: number) => void }) {
  const current = unit.steps[step];
  const highlight = Object.fromEntries((current.highlight ?? []).map((h) => [h.table, h.rows]));
  // Show the tables this step marks; otherwise those the lesson's query reads.
  const shown = unit.tables.filter((t) =>
    current.highlight?.length ? t.name in highlight : new RegExp(`\\b${t.name}\\b`).test(current.sql ?? unit.example.sql),
  );

  return (
    <section aria-label="Demonstration" className="grid gap-4 text-sm lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className={`${card} overflow-hidden`}>
        <PanelBar title={`Step ${step + 1} of ${unit.steps.length}`}>
          <button className={plain} onClick={() => onStep(step - 1)} disabled={step === 0}>
            <Icon name="chevronLeft" size={14} />
            Previous step
          </button>
          <button className={plain} onClick={() => onStep(step + 1)} disabled={step === unit.steps.length - 1}>
            Next step
            <Icon name="chevronRight" size={14} />
          </button>
        </PanelBar>
        <div aria-hidden="true" className="flex gap-1 px-4 pt-3">
          {unit.steps.map((s, i) => (
            <span key={s.title} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-brand' : 'bg-high'}`} />
          ))}
        </div>
        <div aria-live="polite" className="space-y-3 p-4">
          <h3 className="font-heading text-lg font-bold">{current.title}</h3>
          <p className="text-[15px] leading-7">{current.text}</p>
          {current.sql && <SqlBlock sql={current.sql} />}
        </div>
      </div>
      <div className={`${card} min-w-0 space-y-4 p-4`}>
        <DataTables tables={shown} data={unit.data} heading="Input" highlight={current.highlight ? highlight : undefined} />
        {current.result && <Result label="Result of this step" result={current.result} />}
      </div>
    </section>
  );
}

function TryIt({ unit }: { unit: Unit }) {
  const runner = useRunner();
  const [query, setQuery] = useState(unit.example.sql);
  const [schema] = useState(() => Object.fromEntries(unit.tables.map((t) => [t.name, t.columns.map((c) => c.name)])));
  const run = () => runner.run({ sql: query, setupSql: setupSql(unit.tables, unit.data), mode: 'readonly', sessionKey: null });
  const { output } = runner;

  return (
    <section className="grid gap-4 text-sm lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className={`${card} min-w-0 space-y-3 p-4`}>
        <h3 className="font-heading text-base font-bold">Syntax</h3>
        <SqlBlock sql={unit.syntax.sql} />
        <dl className="space-y-1">
          {unit.syntax.clauses.map((c) => (
            <div key={c.part}>
              <dt className="inline font-mono text-xs font-semibold text-brand">{c.part}</dt>
              <dd className="inline"> — {c.meaning}</dd>
            </div>
          ))}
        </dl>
        <DataTables tables={unit.tables} data={unit.data} heading="Data" />
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <div className={`${card} overflow-hidden`}>
          <PanelBar title="Example">
            <EngineStatus />
            <button className={quiet} onClick={() => setQuery(unit.example.sql)}>
              Restore example
            </button>
            <button className={quiet} onClick={runner.stop} disabled={!runner.busy}>
              Cancel
            </button>
            <button className={primary} onClick={run} disabled={!runner.ready}>
              <Icon name="play" size={14} />
              Run
            </button>
          </PanelBar>
          <SqlEditor value={query} schema={schema} onChange={setQuery} onRun={run} />
          <p className={`px-4 py-1.5 text-xs ${muted}`}>Run it, then change it and see what happens. This is never graded.</p>
        </div>
        <div className="grid grow gap-4 xl:grid-cols-2">
          <div className={`${card} min-w-0 overflow-hidden`} aria-live="polite" data-testid="output">
            {output.type === 'idle' && <p className={`p-4 ${muted}`}>Your output appears here.</p>}
            {output.type === 'busy' && <p className="p-4">{output.label}</p>}
            {output.type === 'run' && <RunResult reply={output.reply} />}
          </div>
          <div className={`${card} min-w-0 p-4`}>
            <Result label="Expected from the original example" result={unit.example.result} />
          </div>
        </div>
      </div>
    </section>
  );
}

/** The mistaken query, ready to change and run: a small demonstration of just this point. */
function Experiment({ unit, sql }: { unit: Unit; sql: string }) {
  const runner = useRunner();
  const [query, setQuery] = useState(sql);
  const [schema] = useState(() => Object.fromEntries(unit.tables.map((t) => [t.name, t.columns.map((c) => c.name)])));
  const run = () => runner.run({ sql: query, setupSql: setupSql(unit.tables, unit.data), mode: 'readonly', sessionKey: null });
  const { output } = runner;
  return (
    <div className="max-w-3xl space-y-2 rounded-md border border-brand bg-low p-4" data-testid="experiment">
      <p className="font-medium">Fix it yourself</p>
      <p className={muted}>Change the mistaken query until it gives the correct result. This is never graded.</p>
      <div className="flex flex-wrap items-center gap-2">
        <button className={plain} onClick={run} disabled={!runner.ready}>
          Run
        </button>
        <button className={plain} onClick={() => setQuery(sql)}>
          Restore
        </button>
        <EngineStatus />
      </div>
      <SqlEditor value={query} schema={schema} onChange={setQuery} onRun={run} />
      <div aria-live="polite">
        {output.type === 'busy' && <p className="p-4">{output.label}</p>}
        {output.type === 'run' && <RunResult reply={output.reply} />}
      </div>
    </div>
  );
}

function Mistakes({ unit, focus }: { unit: Unit; focus?: string }) {
  const target = unit.mistakes.find((m) => m.id === focus);
  const ordered = target ? [target, ...unit.mistakes.filter((m) => m !== target)] : unit.mistakes;
  return (
    <section className="space-y-4 text-sm">
      <details className={`${card} p-3`}>
        <summary className="cursor-pointer font-medium">Show the data used</summary>
        <div className="mt-2 space-y-3">
          <DataTables tables={unit.tables} data={unit.data} heading="Data" />
        </div>
      </details>
      {ordered.map((m) => (
        <div key={m.id} className={`${card} space-y-3 p-5`}>
          {m === target && <p className="text-xs font-semibold uppercase text-brand">Look at this one first</p>}
          <h3 className="font-heading text-lg font-bold">{m.title}</h3>
          <p className="max-w-2xl">{m.explanation}</p>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-y-2">
            <div className="flex min-w-0 flex-col gap-2 lg:row-span-3 lg:grid lg:grid-rows-subgrid">
              <p className="flex items-center gap-1.5 font-bold text-bad">
                <Icon name="close" size={15} />
                Mistaken
              </p>
              <SqlBlock sql={m.wrongSql} className="border-bad/40" />
              {m.wrong ? <Result label="Mistaken result" result={m.wrong} /> : <p className={muted}>SQLite rejects this query with an error.</p>}
            </div>
            <div className="flex min-w-0 flex-col gap-2 lg:row-span-3 lg:grid lg:grid-rows-subgrid">
              <p className="flex items-center gap-1.5 font-bold text-ok">
                <Icon name="check" size={15} />
                Correct
              </p>
              <SqlBlock sql={m.rightSql} className="border-ok/40" />
              <Result label="Correct result" result={m.right} />
            </div>
          </div>
          {m === target && <Experiment unit={unit} sql={m.wrongSql} />}
        </div>
      ))}
    </section>
  );
}

function UnitPractice({ unit }: { unit: Unit }) {
  const { events } = useProgress();
  const now = useNow();
  const all = records(CONTENT, events);
  const own = CONTENT.exercises.filter((e) => e.unit === unit.id);
  const guided = own.filter((e) => e.role === 'guided');
  // Chosen once per visit, so solving it does not swap it away.
  const [chosen] = useState(() => (guided.find((e) => all.get(e.id)!.solvedAt === null && !all.get(e.id)!.revealed) ?? guided[0]).id);
  const exercise = guided.find((e) => e.id === chosen)!;
  const independent = own.filter((e) => e.role === 'independent');
  const recommendation = recommend(CONTENT, events, now);
  const href = hrefFor(recommendation);

  return (
    <section className="-mx-4 lg:-mx-6">
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 px-3 text-sm lg:px-4">
        <p className="w-full">Start with a guided problem; hints are there if you need them. Then try one on your own.</p>
        {independent.length > 0 && (
          <p>
            Independent practice:{' '}
            {independent.map((e) => (
              <Link key={e.id} className={`mr-3 ${link}`} href={`/exercise/${e.id}/`}>
                {e.title}
              </Link>
            ))}
          </p>
        )}
        {href && (
          <p data-testid="lesson-next">
            Recommended next:{' '}
            <Link className={link} href={href}>
              {recommendation.title}
            </Link>
          </p>
        )}
      </div>
      <ExerciseWorkspace key={exercise.id} exercise={exercise} embedded />
    </section>
  );
}
