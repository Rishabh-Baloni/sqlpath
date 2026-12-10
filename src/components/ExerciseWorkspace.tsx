'use client';

import Link from 'next/link';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { CONTENT, EXERCISES } from '../content';
import { area as areaOf, CONCEPTS } from '../content/curriculum';
import { schemaSql, setupSql } from '../content/setupSql';
import type { Exercise } from '../content/types';
import type { EvaluationReport } from '../grading/evaluate';
import { suspects } from '../learning/attribution';
import { RULES } from '../learning/config';
import { records, startPurpose, type ExerciseRecord } from '../learning/evidence';
import { ids } from '../learning/events';
import type { ProgressRepository } from '../storage/repository';
import { attemptEvent, summarise } from '../learning/diff';
import { localDate } from '../learning/preferences';
import { alternative, hrefFor, recommend } from '../learning/recommend';
import { openSession } from '../learning/sessions';
import { classify } from '../learning/taxonomy';
import DataTables from './DataTables';
import EngineStatus from './EngineStatus';
import EvaluationPanel from './EvaluationPanel';
import Mentor from './Mentor';
import { useNow, useProgress } from './providers';
import RunResult from './RunResult';
import SqlEditor from './SqlEditor';
import { Icon } from './icons';
import { Chip, Difficulty } from './kit';
import { OPEN } from './catalogue';
import { card, code, heading, link, muted, plain, quiet, primary, rule, tag } from './ui';
import { useRunner } from './useRunner';

// Built once, so the editor is only reconfigured when the exercise changes.
const COMPLETIONS: Record<string, Record<string, string[]>> = Object.fromEntries(
  EXERCISES.map((e) => [e.id, Object.fromEntries(e.tables.map((t) => [t.name, t.columns.map((c) => c.name)]))]),
);

const KIND = {
  diagnostic: 'Diagnostic question',
  guided: 'Guided practice',
  independent: 'Independent practice',
  mastery: 'Mastery challenge',
  review: 'Retention check',
  extra: 'Open practice',
  interview: 'Interview question',
} as const;

const HINT_NAMES = ['direction', 'technique', 'structure'];

const isReserved = (e: Exercise) => e.role === 'mastery' || e.role === 'review';

const onHash = (changed: () => void) => {
  window.addEventListener('hashchange', changed);
  return () => window.removeEventListener('hashchange', changed);
};

/**
 * One exercise: problem, editor, grading, assistance and what to do next.
 * Alone it fills the window as a split workspace; embedded (in a lesson) it sits in the page.
 */
export default function ExerciseWorkspace({ exercise, embedded }: { exercise: Exercise; embedded?: boolean }) {
  const { repository, events, drafts } = useProgress();
  const now = useNow();
  const runner = useRunner();
  const [repeated, setRepeated] = useState(false);
  // Below the large breakpoint the workspace shows one of three panes at a time; above it all are visible.
  const [pane, setPane] = useState<'problem' | 'editor' | 'results'>('problem');
  const record = records(CONTENT, events).get(exercise.id)!;
  // Revision starts from an empty editor and adds no new evidence.
  const revising = useSyncExternalStore(onHash, () => window.location.hash === '#revise', () => false);
  const day = localDate(now);
  const again = revising && record.solvedAt !== null ? day : '';
  const draftKey = revising ? `revise:${exercise.id}:${day}` : exercise.id;
  const query = drafts[draftKey]?.sql ?? '';
  const visible = !isReserved(exercise) || !!record.start;
  const inSession = openSession(events)?.items.some((i) => i.exerciseId === exercise.id);

  // Once shown, a problem can no longer be offered as unfamiliar.
  useEffect(() => {
    if (visible) void repository.record({ id: ids.open(exercise.id), type: 'open', at: Date.now(), exerciseId: exercise.id });
  }, [visible, exercise.id, repository]);

  if (isReserved(exercise) && !record.start) return <StartChallenge exercise={exercise} />;

  const run = () => {
    setPane('results');
    return runner.run({ sql: query, setupSql: setupSql(exercise.tables, exercise.datasets[0].data), mode: 'readonly', sessionKey: null });
  };

  const submit = async () => {
    setPane('results');
    const report = await runner.grade(exercise, query);
    // Cancelling and application faults say nothing about the student.
    if (!report || report.verdict === 'cancelled' || report.verdict === 'internal_error') return;
    const recorded = await repository.record(attemptEvent(exercise, report, Date.now(), again));
    setRepeated(!recorded);
  };

  const { output } = runner;
  const checks = output.type === 'graded' ? output.report.datasets : [];
  const passed = checks.filter((d) => d.verdict === 'accepted').length;
  const shownIn = (name: 'problem' | 'editor' | 'results') => (pane === name ? '' : 'hidden lg:block');
  const position = OPEN.findIndex((e) => e.id === exercise.id);
  const step = (offset: -1 | 1) => (position < 0 ? undefined : OPEN[position + offset]);
  const topic = exercise.area ? areaOf(exercise.area).title : undefined;
  const Title = embedded ? 'h2' : 'h1';
  const heading_ = <Title className="font-heading text-lg font-semibold leading-snug">{exercise.title}</Title>;
  const square = `${plain} min-w-11 px-2 md:min-w-9`;

  return (
    <div className={embedded ? 'border-t border-line' : 'lg:flex lg:h-screen lg:flex-col'}>
      {!embedded && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-low px-4 py-2 lg:px-6">
          <Link href="/practice/" className="flex min-h-9 items-center gap-1 text-sm font-medium text-soft hover:text-ink">
            <Icon name="chevronLeft" size={16} />
            <span className="sr-only sm:not-sr-only">Exercises</span>
          </Link>
          {position >= 0 && <span className={`hidden font-mono text-sm sm:inline ${muted}`}>#{position + 1}</span>}
          {heading_}
          <Difficulty level={exercise.difficulty} />
          {position >= 0 && (
            <span className="ml-auto flex gap-1">
              {step(-1) && (
                <Link className={square} href={`/exercise/${step(-1)!.id}/`} aria-label={`Previous exercise: ${step(-1)!.title}`}>
                  <Icon name="chevronLeft" size={16} />
                </Link>
              )}
              {step(1) && (
                <Link className={square} href={`/exercise/${step(1)!.id}/`} aria-label={`Next exercise: ${step(1)!.title}`}>
                  <Icon name="chevronRight" size={16} />
                </Link>
              )}
            </span>
          )}
        </div>
      )}
      <div role="tablist" aria-label="Workspace panes" className="grid grid-cols-3 border-b border-line bg-paper lg:hidden">
        {(
          [
            ['problem', 'Problem'],
            ['editor', 'Editor'],
            ['results', output.type === 'graded' ? `Results (${passed}/${checks.length})` : 'Results'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            id={`pane-tab-${id}`}
            aria-selected={pane === id}
            aria-controls={`pane-${id}`}
            className={`min-h-11 border-b-2 px-2 text-sm font-medium ${pane === id ? 'border-brand text-ink' : 'border-transparent text-soft'}`}
            onClick={() => setPane(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className={`grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:grid-rows-[auto_minmax(0,1fr)] ${embedded ? '' : 'lg:min-h-0 lg:flex-1'}`}>
        {/* On a narrow screen, help is available while reading the problem as well as beside the results. */}
        <div className={`min-w-0 lg:order-none lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:block lg:overflow-y-auto lg:border-r lg:border-line ${pane === 'editor' ? 'hidden' : ''} ${pane === 'results' ? 'order-1' : ''}`}>
          <section id="pane-problem" role="tabpanel" aria-labelledby="pane-tab-problem" aria-label="Problem" className={`space-y-5 p-4 lg:px-6 lg:py-5 ${shownIn('problem')}`}>
            <div className="space-y-2">
              {embedded && heading_}
              <p className="flex flex-wrap items-center gap-1.5">
                <span className={tag}>{KIND[exercise.role]}</span>
                {embedded && <Difficulty level={exercise.difficulty} />}
                {topic && <span className={tag}>{topic}</span>}
                {exercise.concepts.map((c) => (
                  <span key={c} className={tag}>
                    {CONCEPTS[c]}
                  </span>
                ))}
              </p>
              <Status record={record} />
            </div>
            {revising && (
              <p role="note" className="rounded-md bg-warn-bg p-2 font-medium text-warn-ink">
                Revision: solve it again from memory. This is practice and adds no new evidence.
              </p>
            )}
            {inSession && (
              <p role="note">
                Part of your revision session.{' '}
                <Link className={link} href="/revision/">
                  Back to the session
                </Link>
              </p>
            )}
            <div className="space-y-2">
              <h3 className={heading}>Task</h3>
              <p className="text-[15px] leading-relaxed">{exercise.prompt}</p>
              <ul className={`list-disc space-y-0.5 pl-5 ${muted}`} aria-label="Requirements">
                {exercise.rules.map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>
              <p className={`text-xs ${muted}`}>Run tries your query on the sample data. Submit also checks it on other data. Running is never graded.</p>
            </div>
            <div className="space-y-2 border-t border-line pt-4">
              <h3 className={heading}>Tables</h3>
              {exercise.tables.map((t) => (
                <div key={t.name} className={`${card} p-2.5 font-mono text-xs`}>
                  <p className="font-semibold">{t.name}</p>
                  <p className={`mt-1 ${muted}`}>{t.columns.map((c) => `${c.name} ${c.type}${c.primaryKey ? ' PK' : ''}`).join(' · ')}</p>
                </div>
              ))}
              <details>
                <summary className="py-1 font-medium">Schema</summary>
                <pre className={`mt-1 ${code}`}>{schemaSql(exercise.tables)}</pre>
              </details>
            </div>
            <details open className="space-y-3 border-t border-line pt-3">
              <summary className="py-1 font-medium">Sample data</summary>
              <DataTables tables={exercise.tables} data={exercise.datasets[0].data} heading="Sample data" />
            </details>
          </section>
          <Help key={draftKey} exercise={exercise} record={record} again={again} />
        </div>

        <div className="sticky bottom-0 z-20 order-last flex flex-wrap items-center justify-end gap-2 border-t border-line bg-low px-3 py-2 lg:static lg:order-none lg:col-start-2 lg:row-start-1 lg:border-b lg:border-t-0 lg:px-4">
          <span className="mr-auto hidden items-center gap-2 sm:flex">
            <span className={`font-mono text-xs ${muted}`}>query.sql</span>
            <EngineStatus />
          </span>
          <button className={quiet} onClick={runner.stop} disabled={!runner.busy}>
            Cancel
          </button>
          <button className={`${plain} flex-1 sm:flex-none`} onClick={run} disabled={!runner.ready}>
            <Icon name="play" size={14} />
            Run
          </button>
          <button className={`${primary} flex-1 sm:flex-none`} onClick={submit} disabled={!runner.ready}>
            <Icon name="check" size={16} />
            Submit
          </button>
        </div>

        <section aria-label="Editor and results" className="flex min-h-0 min-w-0 flex-col bg-paper lg:col-start-2 lg:row-start-2">
          <div id="pane-editor" role="tabpanel" aria-labelledby="pane-tab-editor" className={`${shownIn('editor')} ${embedded ? '' : 'editor-fill lg:flex lg:h-1/2 lg:shrink-0 lg:flex-col'}`}>
            <div className="lg:min-h-0 lg:flex-1">
              <SqlEditor
                value={query}
                schema={COMPLETIONS[exercise.id]}
                onChange={(value) => void repository.saveDraft(draftKey, value, Date.now())}
                onRun={run}
                onSubmit={submit}
              />
            </div>
            <p className={`border-b border-line px-4 py-1.5 text-xs ${muted}`}>Ctrl/⌘ + Enter runs; add Shift to submit. SQLite dialect.</p>
          </div>

          <div id="pane-results" role="tabpanel" aria-labelledby="pane-tab-results" className={`${shownIn('results')} min-h-0 lg:flex-1 ${embedded ? '' : 'lg:overflow-y-auto'}`}>
            <div aria-live="polite" data-testid="output">
              {output.type === 'idle' && (
                <div className={`flex flex-col items-center gap-2 px-4 py-10 text-center ${muted}`}>
                  <Icon name="terminal" size={22} />
                  <p>Run your query to inspect the rows, or submit it to check it on every dataset.</p>
                </div>
              )}
              {output.type === 'busy' && <p className="p-4">{output.label}</p>}
              {output.type === 'run' && <RunResult reply={output.reply} />}
              {output.type === 'graded' && (
                <>
                  <EvaluationPanel report={output.report} exercise={exercise} />
                  <NextSteps report={output.report} record={record} repeated={repeated} now={now} />
                </>
              )}
            </div>
            {!isReserved(exercise) && exercise.area && <OtherLevel exercise={exercise} />}
          </div>
        </section>
      </div>
    </div>
  );
}

function Status({ record }: { record: ExerciseRecord }) {
  let text = '';
  if (record.solvedAt !== null) text = record.solvedUnaided ? 'Solved without help' : 'Solved with help (assisted)';
  else if (record.revealed) text = 'Solution viewed before: solving this one now counts as assisted practice';
  else if (record.hintLevel) text = 'Hint used: solving this one now counts as assisted';
  return text ? (
    <p className="text-xs font-medium" data-testid="exercise-status">
      <Chip tone={record.solvedAt !== null && record.solvedUnaided ? 'success' : 'warning'} icon={record.solvedAt !== null && record.solvedUnaided ? 'check' : 'info'}>
        {text}
      </Chip>
    </p>
  ) : null;
}

function StartChallenge({ exercise }: { exercise: Exercise }) {
  const { repository, events } = useProgress();
  const now = useNow();
  const purpose = startPurpose(CONTENT, events, exercise, now);
  const record = events.some((e) => (e.type === 'reveal' || e.type === 'hint' || e.type === 'attempt') && e.exerciseId === exercise.id);
  const counts = purpose !== 'none';

  return (
    <section className={`${card} mx-auto my-6 max-w-2xl space-y-3 p-5 text-sm`}>
      <h2 className={heading}>{KIND[exercise.role]}</h2>
      <p>
        An unfamiliar problem to solve on your own. It counts only if you open no hint or solution and make fewer than{' '}
        {RULES.assessmentTries} incorrect submissions. Each challenge can be used once.
      </p>
      {record && (
        <p role="note" className="font-medium">
          You have already seen this problem or its solution, so it can no longer count as unfamiliar. Your progress is unaffected.
        </p>
      )}
      {!counts && !record && (
        <p role="note" className="font-medium text-warn">
          {exercise.role === 'mastery'
            ? 'You have not met the requirements for this yet, so opening it now will not count towards mastery and will use it up.'
            : 'No retention check is due, so opening it now will not count and will use it up.'}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          className={counts ? primary : plain}
          onClick={() => void repository.record({ id: ids.start(exercise.id), type: 'start', at: Date.now(), exerciseId: exercise.id, purpose })}
        >
          {counts ? 'Start challenge' : 'Open it anyway'}
        </button>
        <Link className={counts ? plain : primary} href="/">
          Back to dashboard
        </Link>
      </div>
    </section>
  );
}

// Reading the clock is kept outside the component.
function openHint(repository: ProgressRepository, exerciseId: string, level: 1 | 2 | 3, again: string) {
  void repository.record({ id: ids.hint(exerciseId, level, again), type: 'hint', at: Date.now(), exerciseId, level });
}
function openSolution(repository: ProgressRepository, exerciseId: string, again: string) {
  void repository.record({ id: ids.reveal(exerciseId, again), type: 'reveal', at: Date.now(), exerciseId });
}

/**
 * Whether help was ever opened is permanent history. Whether it is on screen is
 * a choice made each visit: the solution always starts closed.
 */
function Help({ exercise, record, again }: { exercise: Exercise; record: ExerciseRecord; again: string }) {
  const { repository, events } = useProgress();
  const [confirming, setConfirming] = useState(false);
  const [solution, setSolution] = useState(false);
  const [hidden, setHidden] = useState(!!again);
  const opened = new Set(events.flatMap((e) => (e.type === 'hint' && e.exerciseId === exercise.id ? [e.level] : [])));
  const revealed = events.some((e) => e.type === 'reveal' && e.exerciseId === exercise.id);
  const next = ([1, 2, 3] as const).find((level) => level <= exercise.hints.length && !opened.has(level));
  const unsolved = record.solvedAt === null;

  return (
    <section aria-label="Help" className={`space-y-3 border-t px-4 py-4 lg:px-6 ${rule}`}>
      <h3 className={`flex items-center gap-2 ${heading}`}>
        <Icon name="bulb" size={17} />
        Help
        {exercise.hints.length > 0 && (
          <span className={`ml-auto font-mono text-xs font-normal ${muted}`}>
            {opened.size} / {exercise.hints.length} hints
          </span>
        )}
      </h3>
      {unsolved && !opened.size && !revealed && (
        <p className={muted}>
          {isReserved(exercise)
            ? 'Opening a hint or the solution means this challenge will not count.'
            : 'Using a hint marks this problem as assisted: it counts as learning, not as independent evidence.'}
        </p>
      )}
      {hidden && opened.size > 0 ? (
        <button
          className={plain}
          onClick={() => {
            setHidden(false);
            // Looking again during revision makes this attempt an assisted one.
            openHint(repository, exercise.id, Math.max(...opened) as 1 | 2 | 3, again);
          }}
        >
          Show the hints you opened before
        </button>
      ) : (
        <ol className="space-y-2">
          {exercise.hints.map((hint, i) =>
            opened.has((i + 1) as 1 | 2 | 3) ? (
              <li key={hint} className={`border-l-2 pl-3 ${rule}`}>
                <strong>
                  Hint {i + 1} ({HINT_NAMES[i]}):
                </strong>{' '}
                {hint}
              </li>
            ) : null,
          )}
        </ol>
      )}
      <div className="flex flex-wrap gap-2">
        {next && !revealed && (
          <button
            className={plain}
            onClick={() => {
              setHidden(false);
              openHint(repository, exercise.id, next, again);
            }}
          >
            Show hint {next} ({HINT_NAMES[next - 1]})
          </button>
        )}
        {!solution && !confirming && (
          <button className={plain} onClick={() => setConfirming(true)}>
            {revealed ? 'View solution again…' : 'View solution…'}
          </button>
        )}
      </div>
      {confirming && (
        <div role="alertdialog" aria-label="Confirm viewing the solution" className="space-y-2 border-l-2 border-warn pl-3">
          <p>
            {revealed
              ? 'You have seen this solution before. Try from memory first: opening it makes this attempt assisted.'
              : unsolved
                ? 'Show the full solution? This problem will no longer be able to count as solved on your own.'
                : 'Show the reference solution?'}
          </p>
          <div className="flex gap-2">
            <button
              className={primary}
              onClick={() => {
                setConfirming(false);
                setSolution(true);
                openSolution(repository, exercise.id, again || (revealed ? localDate(Date.now()) : ''));
              }}
            >
              Show solution
            </button>
            <button className={plain} onClick={() => setConfirming(false)}>
              Keep trying
            </button>
          </div>
        </div>
      )}
      {solution && (
        <div className="space-y-2" data-testid="solution">
          <p className="font-medium">One correct solution</p>
          <pre className={code}>{exercise.reference}</pre>
          <p>{exercise.explanation}</p>
          {exercise.alternatives[0] && (
            <>
              <p className="font-medium">Another approach</p>
              <pre className={code}>{exercise.alternatives[0]}</pre>
            </>
          )}
          <button className={plain} onClick={() => setSolution(false)}>
            Hide solution
          </button>
        </div>
      )}
    </section>
  );
}

function OtherLevel({ exercise }: { exercise: Exercise }) {
  const { events } = useProgress();
  const options = (['easier', 'harder'] as const).flatMap((direction) => {
    const other = alternative(CONTENT, events, exercise.id, direction);
    return other ? [{ direction, other }] : [];
  });
  if (!options.length) return null;
  return (
    <p className={`flex flex-wrap gap-x-4 border-t p-4 text-sm ${rule}`}>
      {options.map(({ direction, other }) => (
        <Link key={direction} className={link} href={`/exercise/${other.id}/`}>
          Try {direction === 'easier' ? 'an easier' : 'a harder'} one: {other.title}
        </Link>
      ))}
    </p>
  );
}

function NextSteps({ report, record, repeated, now }: { report: EvaluationReport; record: ExerciseRecord; repeated: boolean; now: number }) {
  const { events } = useProgress();
  const { exercise } = record;
  if (report.verdict === 'cancelled') {
    return <p className={`px-4 pb-4 text-sm ${muted}`} data-testid="next-steps">Nothing was recorded.</p>;
  }
  if (report.verdict === 'internal_error') {
    return (
      <p className="px-4 pb-4 text-sm" data-testid="next-steps">
        This is a problem with the application, not with your answer. Nothing was recorded. Please try again.
      </p>
    );
  }

  const recommendation = recommend(CONTENT, events, now);
  const href = hrefFor(recommendation);
  const elsewhere = href && href !== `/exercise/${exercise.id}/`;
  const nextLink = elsewhere && (
    <p>
      <Link className={primary} href={href}>
        Next: {recommendation.title}
      </Link>
      <span className={`mt-1 block ${muted}`}>{recommendation.reason}</span>
    </p>
  );

  if (report.verdict === 'accepted') {
    return (
      <div className="space-y-2 px-4 pb-4 text-sm" data-testid="next-steps">
        {repeated && <p className={muted}>You have submitted this exact query before, so it is not counted again.</p>}
        <p className="font-medium">
          {isReserved(exercise)
            ? record.assessment === 'passed' && record.start?.purpose === exercise.role
              ? exercise.role === 'mastery' ? 'Challenge passed: provisional mastery reached.' : 'Retention check passed.'
              : 'Solved, but this attempt does not count towards mastery.'
            : record.solvedUnaided
              ? 'Recorded as solved on your own.'
              : 'Recorded as solved with help. A different problem solved without help is needed as independent evidence.'}
        </p>
        {nextLink}
      </div>
    );
  }

  const ran = report.verdict === 'wrong_answer';
  const unit = CONTENT.units.find((u) => u.id === exercise.unit);
  const failedIds = report.datasets.filter((d) => d.verdict !== 'accepted').map((d) => d.datasetId);
  const found = ran ? classify(exercise, CONTENT.units, { sql: report.sql, failed: failedIds, diff: summarise(report) }) : undefined;
  const related = CONTENT.units.flatMap((u) => u.mistakes.filter((m) => m.id === found?.mistakeId).map((m) => ({ unit: u, mistake: m })));
  const simpler = isReserved(exercise) ? undefined : alternative(CONTENT, events, exercise.id, 'easier');
  const failed = report.datasets.filter((d) => d.verdict !== 'accepted').map((d) => d.datasetId);
  const suspected = ran ? suspects(exercise, failed) : [];
  const missed = exercise.datasets.filter((d) => failed.includes(d.id)).map((d) => d.label);
  const names = (list: typeof suspected) => list.map((c) => CONCEPTS[c]).join(', ');
  const { wrong } = record;
  const spent = isReserved(exercise) && record.assessment === 'failed';

  return (
    <div className="space-y-2 px-4 pb-4 text-sm" data-testid="next-steps">
      {repeated && <p className={muted}>You have submitted this exact query before, so it is not counted again.</p>}
      <Mentor
        observed={
          ran
            ? `Your query ran, but ${missed.length} of ${exercise.datasets.length} data checks gave a different result: ${missed.join('; ')}.`
            : 'Your query did not finish, so fix that first.'
        }
        meaning={
          !ran || !exercise.concepts.length
            ? undefined
            : suspected.length
              ? `It may be about ${names(suspected)}.`
              : `This result does not show which idea is the problem. The task practises ${names(exercise.concepts)}.`
        }
      />
      {related.map(({ unit: u, mistake }) => (
        <p key={mistake.id}>
          Possibly related:{' '}
          <Link className={link} href={`/learn/${u.id}/#mistakes:${mistake.id}`}>
            {mistake.title}
          </Link>
        </p>
      ))}
      {spent ? (
        <p className="font-medium">This challenge can no longer count. You can keep working on it for practice.</p>
      ) : (
        <p className="font-medium">
          {wrong < RULES.suggestHintAfter
            ? 'Compare the differences above and try again.'
            : isReserved(exercise)
              ? 'Read the differences carefully before your next try.'
              : wrong < RULES.struggleAfter
                ? 'A hint may help (see Help).'
                : 'It may be worth reviewing the lesson or practising a simpler problem first.'}
        </p>
      )}
      <ul className="list-disc pl-5">
        {unit && (!isReserved(exercise) || spent) && (
          <li>
            <Link className={link} href={`/learn/${unit.id}/#${wrong >= RULES.struggleAfter ? 'mistakes' : 'idea'}`}>
              Review the explanation: {unit.title}
            </Link>
          </li>
        )}
        {!isReserved(exercise) && wrong >= RULES.struggleAfter && simpler && (
          <li>
            <Link className={link} href={`/exercise/${simpler.id}/`}>
              Try a related problem: {simpler.title}
            </Link>
          </li>
        )}
      </ul>
      {(wrong >= RULES.struggleAfter || spent) && nextLink}
    </div>
  );
}
