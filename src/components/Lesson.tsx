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
import { card, code, eyebrow, muted, plain, primary, quiet, rule, link, title } from './ui';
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

// Browser side effects live outside the component; they only run from event handlers.
function savePosition(repository: ProgressRepository, unitId: string, stage: LessonStage, step: number) {
  void repository.savePosition({ unitId, stage, step, updatedAt: Date.now() });
  if (hash().split(':')[0] !== stage) window.location.hash = stage;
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

  const go = (next: LessonStage, nextStep = step) => savePosition(repository, unit.id, next, nextStep);

  /** Records that this stage was worked through, then moves on. */
  const finish = () => {
    recordStage(repository, unit.id, stage);
    go(STAGES[STAGES.indexOf(stage) + 1]);
    window.scrollTo(0, 0);
  };

  const number = CONTENT.units.findIndex((u) => u.id === unit.id);
  const previous = CONTENT.units[number - 1];
  const following = CONTENT.units[number + 1];

  return (
    <article>
      <div className="mx-auto w-full max-w-[1024px] space-y-1 border-b border-line px-4 pt-3 md:px-8">
        <Breadcrumb items={[{ label: 'Learn', href: '/learn/' }, { label: areaOf(unit.area).title, href: `/learn/#${unit.area}` }, { label: unit.title }]} />
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h1 className={title}>{unit.title}</h1>
          <p className={eyebrow}>
            Lesson {number + 1} of {CONTENT.units.length}
          </p>
        </div>
        <p className={muted}>{unit.objective}</p>
        <nav aria-label="Lesson sections">
          <ol className="-mb-px flex gap-1 overflow-x-auto">
            {STAGES.map((s, i) => (
              <li key={s}>
                <button
                  className={`flex min-h-11 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 text-sm font-medium md:min-h-10 ${
                    s === stage ? 'border-brand font-bold text-brand' : 'border-transparent text-soft hover:border-line hover:text-ink'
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
      </div>

      {stage === 'idea' && (
        <section className="mx-auto max-w-2xl space-y-4 px-4 py-5 text-[15px] leading-7">
          <div className="space-y-1 rounded-lg border border-line bg-low p-5">
            <h3 className="text-sm font-semibold">The problem</h3>
            <p>{unit.problem}</p>
          </div>
          <h3 className="font-heading text-[22px] font-semibold">The idea</h3>
          {unit.idea.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </section>
      )}
      {stage === 'demo' && <Demo unit={unit} step={step} onStep={(n) => go('demo', n)} />}
      {stage === 'try' && <TryIt key={unit.id} unit={unit} />}
      {stage === 'mistakes' && <Mistakes unit={unit} focus={focus} />}
      {stage === 'practice' && <UnitPractice unit={unit} />}

      {stage !== 'practice' && (
        <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-center gap-2 border-t border-line bg-low p-3">
          <button className={primary} onClick={finish} disabled={stage === 'demo' && step < unit.steps.length - 1}>
            Continue: {NAMES[STAGES[STAGES.indexOf(stage) + 1]]}
            <Icon name="arrow" size={16} />
          </button>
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
          {stage === 'demo' && step < unit.steps.length - 1 && <span className={`text-xs ${muted}`}>Go through the steps first.</span>}
        </div>
      )}
      <nav aria-label="Other lessons" className="mx-auto flex w-full max-w-[1024px] flex-wrap justify-between gap-2 border-t border-line px-4 py-4 md:px-8">
        {previous ? (
          <Link className={quiet} href={`/learn/${previous.id}/`}>
            <Icon name="chevronLeft" size={14} />
            <span className="sr-only">Previous lesson: </span>
            {previous.title}
          </Link>
        ) : (
          <span />
        )}
        {following && (
          <Link className={plain} href={`/learn/${following.id}/`}>
            <span className="sr-only">Next lesson: </span>
            {following.title}
            <Icon name="arrow" size={14} />
          </Link>
        )}
      </nav>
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
    <section aria-label="Demonstration" className="mx-auto w-full max-w-[1024px] px-4 py-5 text-sm md:px-8">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button className={plain} onClick={() => onStep(step - 1)} disabled={step === 0}>
              <Icon name="chevronLeft" size={14} />
              Previous step
            </button>
            <button className={plain} onClick={() => onStep(step + 1)} disabled={step === unit.steps.length - 1}>
              Next step
              <Icon name="chevronRight" size={14} />
            </button>
            <span className={`font-mono text-xs ${muted}`}>
              Step {step + 1} of {unit.steps.length}
            </span>
          </div>
          <div aria-live="polite" className={`${card} space-y-2 p-4`}>
            <h3 className="font-heading text-base font-semibold">{current.title}</h3>
            <p className="text-[15px] leading-7">{current.text}</p>
            {current.sql && <pre className={`mt-2 ${code}`}>{current.sql}</pre>}
          </div>
        </div>
        <div className="min-w-0 space-y-4">
          <DataTables tables={shown} data={unit.data} heading="Input" highlight={current.highlight ? highlight : undefined} />
          {current.result && <Result label="Result of this step" result={current.result} />}
        </div>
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
    <section className="mx-auto grid w-full max-w-[1024px] grid-cols-1 gap-8 px-4 py-5 text-sm md:px-8 lg:grid-cols-2">
      <div className="min-w-0 space-y-3">
        <h3 className="font-heading font-semibold">Syntax</h3>
        <pre className={code}>{unit.syntax.sql}</pre>
        <dl className="space-y-1">
          {unit.syntax.clauses.map((c) => (
            <div key={c.part}>
              <dt className="inline font-mono text-xs font-semibold">{c.part}</dt>
              <dd className="inline"> — {c.meaning}</dd>
            </div>
          ))}
        </dl>
        <DataTables tables={unit.tables} data={unit.data} heading="Data" />
      </div>
      <div className="min-w-0 space-y-3">
        <h3 className="font-heading font-semibold">Example</h3>
        <p className={muted}>Run it, then change it and see what happens. This is never graded.</p>
        <div className="flex flex-wrap items-center gap-2">
          <button className={plain} onClick={run} disabled={!runner.ready}>
            Run
          </button>
          <button className={plain} onClick={runner.stop} disabled={!runner.busy}>
            Cancel
          </button>
          <button className={plain} onClick={() => setQuery(unit.example.sql)}>
            Restore example
          </button>
          <EngineStatus />
        </div>
        <SqlEditor value={query} schema={schema} onChange={setQuery} onRun={run} />
        <div aria-live="polite" data-testid="output">
          {output.type === 'busy' && <p className="p-4">{output.label}</p>}
          {output.type === 'run' && <RunResult reply={output.reply} />}
        </div>
        <Result label="Expected from the original example" result={unit.example.result} />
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
    <div className={`${card} max-w-2xl space-y-2 p-4`} data-testid="experiment">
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
    <section className="mx-auto w-full max-w-[1024px] space-y-6 px-4 py-5 text-sm md:px-8">
      <details className={`${card} p-3`}>
        <summary className="cursor-pointer font-medium">Show the data used</summary>
        <div className="mt-2 space-y-3">
          <DataTables tables={unit.tables} data={unit.data} heading="Data" />
        </div>
      </details>
      {ordered.map((m) => (
        <div key={m.id} className={`${card} space-y-3 p-4`}>
          {m === target && <p className="text-xs font-semibold uppercase text-brand">Look at this one first</p>}
          <h3 className="font-heading font-semibold">{m.title}</h3>
          <p className="max-w-2xl">{m.explanation}</p>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="min-w-0 space-y-2">
              <p className="font-medium text-bad">Mistaken</p>
              <pre className={code}>{m.wrongSql}</pre>
              {m.wrong ? <Result label="Mistaken result" result={m.wrong} /> : <p className={muted}>SQLite rejects this query with an error.</p>}
            </div>
            <div className="min-w-0 space-y-2">
              <p className="font-medium text-ok">Correct</p>
              <pre className={code}>{m.rightSql}</pre>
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
    <section>
      <div className={`space-y-2 border-b p-4 text-sm ${rule}`}>
        <p>Start with a guided problem; hints are there if you need them. Then try one on your own.</p>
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
