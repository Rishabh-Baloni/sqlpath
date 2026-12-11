'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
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
import { Confirm, PaneTabs, PanelBar, Schema, SqlBlock } from './blocks';
import DataTables from './DataTables';
import EngineStatus from './EngineStatus';
import EvaluationPanel from './EvaluationPanel';
import FeedbackNotes from './FeedbackNotes';
import { useNow, useProgress } from './providers';
import RunResult from './RunResult';
import SqlEditor from './SqlEditor';
import { Icon } from './icons';
import { Chip, Difficulty } from './kit';
import { OPEN } from './catalogue';
import { card, code, eyebrow, heading, link, muted, plain, quiet, primary, rule, tag } from './ui';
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
  /** Which draft the solution is on screen for: it starts closed for each. */
  const [openFor, setOpenFor] = useState('');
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

  const solutionOpen = openFor === draftKey;
  const showSolution = () => {
    setOpenFor(draftKey);
    setPane('results');
  };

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

  const bar = (
    <>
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
    </>
  );

  return (
    <div className={embedded ? '' : 'flex flex-col lg:h-[calc(100dvh-2.1rem)] lg:min-h-[36rem]'}>
      {!embedded && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-4 py-2">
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
      <PaneTabs
        label="Workspace panes"
        value={pane}
        onChange={setPane}
        tabs={[
          ['problem', 'Problem'],
          ['editor', 'Editor'],
          ['results', output.type === 'graded' ? `Results (${passed}/${checks.length})` : 'Results'],
        ]}
      />

      <div className={`flex flex-col gap-3 p-3 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:px-4 ${embedded ? '' : 'lg:min-h-0 lg:flex-1 lg:grid-rows-[minmax(0,1fr)]'}`}>
        {/* On a narrow screen, help is available while reading the problem as well as beside the results. */}
        <div className={`${card} min-w-0 flex-col lg:order-none lg:flex overflow-hidden lg:min-h-0 lg:overflow-y-auto ${embedded ? 'lg:[contain:size]' : ''} ${pane === 'editor' ? 'hidden' : 'flex'} ${pane === 'results' ? 'order-1' : ''}`}>
          <section id="pane-problem" role="tabpanel" aria-labelledby="pane-tab-problem" aria-label="Problem" className={`space-y-4 p-4 ${shownIn('problem')}`}>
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
            </div>
            <div className="space-y-2 border-t border-line pt-3">
              <h3 className={heading}>Tables</h3>
              <Schema tables={exercise.tables} />
              <DataTables tables={exercise.tables} data={exercise.datasets[0].data} heading="Sample data" />
              <details>
                <summary className={`cursor-pointer py-1 text-sm ${muted}`}>Schema</summary>
                <pre className={`mt-1 ${code}`}>{schemaSql(exercise.tables)}</pre>
              </details>
            </div>
          </section>
          <Help key={draftKey} exercise={exercise} record={record} again={again} shown={solutionOpen} onShow={showSolution} />
        </div>

        <section aria-label="Editor and results" className={`min-h-0 min-w-0 flex-col gap-3 ${pane === 'problem' ? 'hidden lg:flex' : 'flex'}`}>
          <div className={`${card} flex-col overflow-hidden ${pane === 'editor' ? 'flex' : 'hidden lg:flex'} ${embedded ? '' : `lg:shrink-0 ${solutionOpen ? 'lg:h-1/3' : 'lg:h-1/2'}`}`}>
            <div className="hidden min-h-12 flex-wrap items-center gap-2 border-b border-line bg-low px-3 py-1.5 lg:flex">
              <h2 className="text-sm font-bold">SQL Editor</h2>
              <span className="mr-auto">
                <EngineStatus />
              </span>
              {bar}
            </div>
            <div id="pane-editor" role="tabpanel" aria-labelledby="pane-tab-editor" className={`min-h-0 ${embedded ? '' : 'editor-fill lg:flex-1'} editor-tall`}>
              <SqlEditor
                value={query}
                schema={COMPLETIONS[exercise.id]}
                onChange={(value) => void repository.saveDraft(draftKey, value, Date.now())}
                onRun={run}
                onSubmit={submit}
              />
            </div>
            <p className={`px-4 py-1.5 text-xs ${muted}`}>Ctrl/⌘ + Enter to run · add Shift to submit</p>
          </div>

          <div id="pane-results" role="tabpanel" aria-labelledby="pane-tab-results" className={`${card} min-h-0 flex-col ${pane === 'results' ? 'flex' : 'hidden lg:flex'} ${embedded ? '' : 'lg:flex-1'} overflow-hidden`}>
            <PanelBar title="Results" />
            <div className={`min-h-0 ${embedded ? '' : 'lg:flex-1 lg:overflow-y-auto'}`}>
              <div aria-live="polite" data-testid="output">
                {output.type === 'idle' && !solutionOpen && (
                  <div className={`flex flex-col items-center gap-2 px-4 py-8 text-center ${muted}`}>
                    <Icon name="terminal" size={22} />
                    <p>Run or submit to see results.</p>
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
              {solutionOpen && <Solution exercise={exercise} onHide={() => setOpenFor('')} />}
              {!isReserved(exercise) && exercise.area && <OtherLevel exercise={exercise} />}
            </div>
          </div>
        </section>
      </div>

      <div data-actionbar className="sticky bottom-0 z-20 flex items-center gap-2 border-t border-line bg-low px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden">{bar}</div>
    </div>
  );
}

/** Brings a newly opened solution to the top of whatever scrolls it, leaving the rest of the window alone. */
function showFromTop(element: HTMLElement | null) {
  if (!element) return;
  const box = element.parentElement!;
  if (getComputedStyle(box).overflowY === 'auto') box.scrollTop += element.getBoundingClientRect().top - box.getBoundingClientRect().top;
  else element.scrollIntoView({ block: 'start' });
}

function Solution({ exercise, onHide }: { exercise: Exercise; onHide: () => void }) {
  return (
    <section ref={showFromTop} aria-label="Solution" className={`space-y-3 border-t p-4 text-sm ${rule}`} data-testid="solution">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={heading}>One correct solution</h3>
        <button className={plain} onClick={onHide}>
          Hide solution
        </button>
      </div>
      <SqlBlock sql={exercise.reference} copy />
      <p className="leading-6">{exercise.explanation}</p>
      {exercise.alternatives[0] && (
        <>
          <p className="font-semibold">Another approach</p>
          <SqlBlock sql={exercise.alternatives[0]} copy />
        </>
      )}
    </section>
  );
}

function Status({ record }: { record: ExerciseRecord }) {
  let text = '';
  if (record.solvedAt !== null) text = record.solvedUnaided ? 'Solved without help' : 'Solved with help (assisted)';
  else if (record.revealed) text = 'Solution viewed before: solving this one now counts as assisted practice';
  else if (record.hintLevel) text = 'Hint used: solving this one now counts as assisted';
  return text ? (
    <p className="text-xs font-medium" data-testid="exercise-status">
      <Chip
        className="max-w-full !whitespace-normal !rounded-md"
        tone={record.solvedAt !== null && record.solvedUnaided ? 'success' : 'warning'}
        icon={record.solvedAt !== null && record.solvedUnaided ? 'check' : 'info'}
      >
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

  const mastery = exercise.role === 'mastery';

  return (
    <section className={`${card} mx-auto my-8 w-[min(40rem,calc(100%-2rem))] overflow-hidden text-sm`}>
      <div className="rail flex items-center gap-4 px-6 py-5">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-mid text-brand">
          <Icon name={mastery ? 'award' : 'clock'} size={24} />
        </span>
        <div>
          <p className={eyebrow}>{exercise.area ? areaOf(exercise.area).title : 'SQLPath'}</p>
          <h1 className="font-heading text-2xl font-bold tracking-tight">{KIND[exercise.role]}</h1>
        </div>
      </div>
      <div className="space-y-4 px-6 py-5 leading-6">
        <p className="text-[15px]">
          {mastery
            ? 'Shows that you can apply this topic on your own, to a problem you have not met.'
            : 'Shows that you still can, some time after the mastery challenge, on another problem you have not met.'}
        </p>
        <ul className="space-y-2">
          {[
            'It counts only if you open no hint or solution.',
            `It counts only with fewer than ${RULES.assessmentTries} incorrect submissions.`,
            'Each challenge can be used once. The problem stays hidden until you start.',
          ].map((text) => (
            <li key={text} className="flex gap-2.5">
              <Icon name="check" size={16} className="mt-1 shrink-0 text-brand" />
              {text}
            </li>
          ))}
        </ul>
        {record && (
          <p role="note" className="rounded-md bg-warn-bg p-3 font-medium text-warn-ink">
            You have already seen this problem or its solution, so it can no longer count as unfamiliar. Your progress is unaffected.
          </p>
        )}
        {!counts && !record && (
          <p role="note" className="rounded-md bg-warn-bg p-3 font-medium text-warn-ink">
            {mastery
              ? 'You have not met the requirements for this yet, so opening it now will not count towards mastery and will use it up.'
              : 'No retention check is due, so opening it now will not count and will use it up.'}
          </p>
        )}
        <div className="flex flex-wrap gap-2 pt-1">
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
function Help({
  exercise,
  record,
  again,
  shown,
  onShow,
}: {
  exercise: Exercise;
  record: ExerciseRecord;
  again: string;
  /** Whether the solution is on screen. */
  shown: boolean;
  onShow: () => void;
}) {
  const { repository, events } = useProgress();
  const [confirming, setConfirming] = useState(false);
  const [hidden, setHidden] = useState(!!again);
  // Only a hint opened now is scrolled to, once, not those already there on arrival.
  const asked = useRef(false);
  const hints = useRef<HTMLOListElement>(null);
  const opened = new Set(events.flatMap((e) => (e.type === 'hint' && e.exerciseId === exercise.id ? [e.level] : [])));
  const revealed = events.some((e) => e.type === 'reveal' && e.exerciseId === exercise.id);
  const next = ([1, 2, 3] as const).find((level) => level <= exercise.hints.length && !opened.has(level));
  const unsolved = record.solvedAt === null;
  useEffect(() => {
    if (!asked.current) return;
    asked.current = false;
    hints.current?.lastElementChild?.scrollIntoView({ block: 'nearest' });
  }, [opened.size]);

  return (
    <>
    <section aria-label="Help" className={`shrink-0 space-y-2 border-t px-4 py-3 ${rule}`}>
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
            ? 'A hint or the solution means this challenge will not count.'
            : 'Using a hint marks this as assisted.'}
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
        <ol ref={hints} className="space-y-2">
          {exercise.hints.map((hint, i) =>
            opened.has((i + 1) as 1 | 2 | 3) ? (
              <li key={hint} className="scroll-mb-20 rounded-md border border-line bg-low px-3 py-2 leading-6">
                <strong className="text-brand">
                  Hint {i + 1} ({HINT_NAMES[i]}):
                </strong>{' '}
                {hint}
              </li>
            ) : null,
          )}
        </ol>
      )}
    </section>
    {/* The actions stay in reach while the problem, tables and hints scroll above them. */}
    {((next && !revealed) || !shown) && (
      <div className={`flex shrink-0 flex-wrap gap-2 border-t bg-low px-4 py-2 lg:sticky lg:bottom-0 lg:mt-auto ${rule}`}>
          {next && !revealed && (
            <button
              className={plain}
              onClick={() => {
                asked.current = true;
                setHidden(false);
                openHint(repository, exercise.id, next, again);
              }}
            >
              Show hint {next} ({HINT_NAMES[next - 1]})
            </button>
          )}
          {!shown && (
            <button className={plain} onClick={() => setConfirming(true)}>
              {revealed ? 'View solution again…' : 'View solution…'}
            </button>
          )}
      </div>
    )}
      {confirming && (
        <Confirm
          label="Confirm viewing the solution"
          title="View the solution?"
          onClose={() => setConfirming(false)}
          actions={
            <>
              <button className={plain} onClick={() => setConfirming(false)}>
                Keep trying
              </button>
              <button
                className={primary}
                onClick={() => {
                  setConfirming(false);
                  onShow();
                  openSolution(repository, exercise.id, again || (revealed ? localDate(Date.now()) : ''));
                }}
              >
                Show solution
              </button>
            </>
          }
        >
          <p>
            {revealed
              ? 'You have seen this solution before. Try from memory first: opening it makes this attempt assisted.'
              : unsolved
                ? 'Show the full solution? This problem will no longer be able to count as solved on your own.'
                : 'Show the reference solution?'}
          </p>
        </Confirm>
      )}
    </>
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
      <FeedbackNotes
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
