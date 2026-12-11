'use client';

import { useEffect, useRef, useState } from 'react';
import { CONTENT } from '../content';
import { setupSql } from '../content/setupSql';
import type { Exercise } from '../content/types';
import type { InterviewQuestion } from '../learning/events';
import { draftKey, MODES, quizById, type Session } from '../learning/interview';
import { Confirm, Mark, Options, PanelBar, PaneTabs, Schema, SqlBlock, StateCard, Waiting } from './blocks';
import DataTables from './DataTables';
import EngineStatus from './EngineStatus';
import { clock, finishInterview, markSeen, refresh, saveAnswer } from './interviewActions';
import { markSeenQuestions } from './learningActions';
import { useProgress } from './providers';
import RunResult from './RunResult';
import SqlEditor from './SqlEditor';
import { Icon } from './icons';
import { Chip } from './kit';
import { useTheme } from './theme';
import { button, card, muted, plain, primary, quiet } from './ui';
import { useRunner } from './useRunner';

const time = (ms: number) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

export default function InterviewSession({ session, onFinished }: { session: Session; onFinished: (id: string) => void }) {
  const { repository, drafts } = useProgress();
  const [index, setIndex] = useState(0);
  const [now, setNow] = useState(clock);
  const [confirming, setConfirming] = useState(false);
  const { questions, deadline, mode } = session.start;
  const question = questions[index];
  const answered = (q: InterviewQuestion) => !!drafts[draftKey(session.id, q.ref)]?.sql.trim();
  const unanswered = questions.filter((q) => !answered(q)).length;
  const expired = now >= deadline;
  const [editing, take] = useSingleEditor(session.id);
  const { dark, set } = useTheme();

  // Time left is always read from the saved deadline, so throttled or closed tabs cannot stretch it.
  useEffect(() => {
    const tick = () => setNow(clock());
    const timer = setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);

  const finish = () => {
    onFinished(session.id);
    void finishInterview(repository, session);
  };

  useEffect(() => {
    if (!expired) return;
    onFinished(session.id);
    void finishInterview(repository, session);
  }, [expired, onFinished, repository, session]);

  // The app-wide keeper may end it first, removing this screen before the effect above runs: still open the report.
  useEffect(
    () => () => {
      if (clock() >= deadline) onFinished(session.id);
    },
    [deadline, session.id, onFinished],
  );

  if (expired) return <Waiting>Time is up. Collecting your answers…</Waiting>;
  if (editing === 'checking') return <Waiting>Opening your interview…</Waiting>;
  if (editing === 'elsewhere') {
    return (
      <StateCard
        alert
        title="This interview is open in another tab."
        actions={
          <button className={primary} onClick={take}>
            Continue in this tab
          </button>
        }
      >
        <p>Answers can be edited in one tab at a time, so that an older copy cannot replace a newer one.</p>
        <p className="font-mono text-base font-bold text-ink">Time left: {time(deadline - now)}</p>
      </StateCard>
    );
  }

  return (
    <div className="flex min-h-screen flex-col lg:h-screen">
      {/* On a phone: title and clock, then questions and Finish. From the small breakpoint, one row. */}
      <div className="rail flex flex-wrap items-center gap-2 border-b border-line px-3 py-2 sm:gap-x-4 lg:px-6">
        <Mark className="h-7 w-7 shrink-0" />
        <div className="min-w-0 flex-1 sm:flex-none">
          <h1 className="truncate font-heading text-sm font-bold leading-5 sm:text-base">{MODES[mode].title} mock interview</h1>
          <h2 className="font-mono text-xs text-soft">
            Question {index + 1} of {questions.length}
          </h2>
        </div>
        <span className="flex items-center gap-2 sm:order-2 sm:ml-auto">
          {deadline - now <= 300_000 && <Chip tone="warning" icon="clock" className="max-sm:sr-only">Last 5 minutes</Chip>}
          <span
            role="timer"
            aria-label="Time remaining"
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-md border px-2.5 font-mono text-base font-bold tabular md:min-h-9 ${
              deadline - now <= 300_000 ? 'border-warn bg-warn-bg text-warn-ink' : 'border-line bg-paper'
            }`}
            data-testid="timer"
          >
            <Icon name="timer" size={15} />
            {time(deadline - now)}
          </span>
          <button type="button" className={`${quiet} min-w-11 px-2 md:min-w-9`} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={() => set(dark ? 'light' : 'dark')}>
            <Icon name={dark ? 'sun' : 'moon'} size={16} />
          </button>
        </span>
        <span aria-hidden="true" className="basis-full sm:hidden" />
        <nav aria-label="Questions" className="flex min-w-0 flex-1 gap-1 overflow-x-auto p-0.5 sm:order-1 sm:flex-none">
          {questions.map((q, i) => (
            <button
              key={q.ref}
              className={`min-h-11 min-w-11 shrink-0 rounded-md border px-2 font-mono text-xs font-semibold before:content-['Q'] md:min-h-8 md:min-w-9 ${
                i === index ? 'border-brand bg-brand text-[#2a1405]' : answered(q) ? 'border-brand/60 bg-mid' : 'border-line bg-paper hover:bg-mid'
              }`}
              aria-current={i === index ? 'step' : undefined}
              aria-label={`Question ${i + 1}, ${answered(q) ? 'answered' : 'not answered'}`}
              onClick={() => setIndex(i)}
            >
              {i + 1}
              {answered(q) ? ' ✓' : ''}
            </button>
          ))}
        </nav>
        <button className={`${button} shrink-0 border-[#a84a0b] bg-[#a84a0b] px-3 text-white hover:bg-[#8f3f09] sm:order-3`} onClick={() => setConfirming(true)}>
          Finish interview
        </button>
      </div>
      {confirming && (
        <Confirm
          label="Finish interview"
          title="Finish the interview?"
          onClose={() => setConfirming(false)}
          actions={
            <>
              <button className={plain} onClick={() => setConfirming(false)}>
                Keep working
              </button>
              <button className={primary} onClick={finish}>
                Finish and see results
              </button>
            </>
          }
        >
          <p>
            {unanswered ? `${unanswered} of ${questions.length} questions have no answer. ` : ''}Finish now? You cannot change answers afterwards.
          </p>
          <p className={muted}>The timer keeps running while you decide.</p>
        </Confirm>
      )}
      <div className="flex-1 lg:min-h-0 lg:overflow-y-auto">
        {!question.fresh && <p className={`px-4 pt-2 text-xs lg:px-6 ${muted}`}>You have seen this one before.</p>}
        {question.kind === 'code' ? (
          <Coding key={question.ref} session={session} exerciseId={question.ref} />
        ) : (
          <Reasoning key={question.ref} session={session} id={question.ref} />
        )}
      </div>
      <div data-actionbar className="sticky bottom-0 z-20 flex flex-wrap items-center gap-2 border-t border-line bg-low px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:px-6">
        <button className={plain} disabled={index === 0} onClick={() => setIndex(index - 1)}>
          <Icon name="chevronLeft" size={14} />
          Previous
        </button>
        <span className={`mx-auto hidden text-xs sm:block ${muted}`}>Saved automatically · graded when you finish</span>
        <button className={`ml-auto sm:ml-0 ${plain}`} disabled={index === questions.length - 1} onClick={() => setIndex(index + 1)}>
          Next
          <Icon name="chevronRight" size={14} />
        </button>
      </div>
    </div>
  );
}

/** One tab edits at a time; another may take over, and then reads the saved answers first. */
function useSingleEditor(sessionId: string) {
  const { repository } = useProgress();
  const [state, setState] = useState<'checking' | 'here' | 'elsewhere'>('checking');
  const [takeovers, setTakeovers] = useState(0);

  useEffect(() => {
    let live = true;
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const claim = async () => {
      await refresh(repository);
      if (live) setState('here');
      await held;
    };
    // Deferred so that a mount which is immediately undone never asks.
    const timer = setTimeout(() => {
      if (!navigator.locks) return void claim();
      navigator.locks
        .request(`sqlmentor-interview-${sessionId}`, takeovers ? { steal: true } : { ifAvailable: true }, async (lock) => {
          if (lock) await claim();
          else if (live) setState('elsewhere');
        })
        // Another tab took over.
        .catch(() => live && setState('elsewhere'));
    });
    return () => {
      live = false;
      clearTimeout(timer);
      release();
    };
  }, [sessionId, takeovers, repository]);

  return [state, () => setTakeovers((n) => n + 1)] as const;
}

const completions = (e: Exercise) => Object.fromEntries(e.tables.map((t) => [t.name, t.columns.map((c) => c.name)]));

function Coding({ session, exerciseId }: { session: Session; exerciseId: string }) {
  const { repository, drafts } = useProgress();
  const runner = useRunner();
  const exercise = CONTENT.exercises.find((e) => e.id === exerciseId);
  const query = drafts[draftKey(session.id, exerciseId)]?.sql ?? '';
  const [schema] = useState(() => (exercise ? completions(exercise) : {}));
  // "Saved" is claimed only after the write has succeeded.
  const [save, setSave] = useState<'saved' | 'saving' | 'failed'>(() => (repository.saved ? 'saved' : 'failed'));
  const [pane, setPane] = useState<'problem' | 'editor'>('problem');
  const latest = useRef(0);
  const change = async (value: string) => {
    const mine = ++latest.current;
    setSave('saving');
    const ok = await saveAnswer(repository, session, exerciseId, value);
    if (latest.current === mine) setSave(ok ? 'saved' : 'failed');
  };

  useEffect(() => {
    if (exercise) markSeen(repository, exercise.id);
  }, [exercise, repository]);

  if (!exercise) return <p className="p-4">This question is no longer available. It will not be scored.</p>;
  const run = () => runner.run({ sql: query, setupSql: setupSql(exercise.tables, exercise.datasets[0].data), mode: 'readonly', sessionKey: null });

  return (
    <div className="lg:h-full">
      <PaneTabs
        label="Question panes"
        value={pane}
        onChange={setPane}
        tabs={[
          ['problem', 'Problem'],
          ['editor', 'Editor'],
        ]}
      />
      <div className="grid items-start gap-3 p-3 lg:h-full lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:grid-rows-[minmax(0,1fr)] lg:items-stretch lg:px-6">
        <section id="pane-problem" aria-label="Problem" className={`${card} min-w-0 space-y-3 p-4 text-sm lg:overflow-y-auto ${pane === 'problem' ? '' : 'hidden lg:block'}`}>
          <p className="text-[15px] leading-7">{exercise.prompt}</p>
          <ul className={`list-disc pl-5 ${muted}`} aria-label="Requirements">
            {exercise.rules.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
          <Schema tables={exercise.tables} />
          <DataTables tables={exercise.tables} data={exercise.datasets[0].data} heading="Sample data" />
        </section>
        <section id="pane-editor" aria-label="Your answer" className={`min-w-0 flex-col gap-3 lg:min-h-0 lg:overflow-y-auto ${pane === 'editor' ? 'flex' : 'hidden lg:flex'}`}>
          <div className={`${card} shrink-0 overflow-hidden`}>
            <PanelBar title="SQL Editor">
              <span className={save === 'failed' ? 'text-sm font-medium text-bad' : `text-xs ${muted}`} data-testid="save-state">
                {save === 'failed' ? 'Not saved to disk: keep this tab open' : save === 'saving' ? 'Saving…' : query.trim() ? 'Answer saved, not yet graded' : 'No answer yet'}
              </span>
              {runner.busy && (
                <button className={quiet} onClick={runner.stop}>
                  Stop
                </button>
              )}
              <button className={plain} disabled={!runner.ready || !query.trim()} onClick={run}>
                <Icon name="play" size={14} />
                Run on sample data
              </button>
            </PanelBar>
            <div className="editor-tall">
              <SqlEditor value={query} schema={schema} onChange={(value) => void change(value)} onRun={run} />
            </div>
            <p className={`flex flex-wrap justify-between gap-2 px-4 py-1.5 text-xs ${muted}`}>
              Run shows your rows, not whether they are correct.
              <EngineStatus />
            </p>
          </div>
          <div className={`${card} shrink-0 grow overflow-hidden`}>
            <PanelBar title="Sample query output" />
            <div aria-live="polite" data-testid="output" className="text-sm">
              {runner.output.type === 'idle' && <p className={`p-4 ${muted}`}>Answers are graded after the interview.</p>}
              {runner.output.type === 'busy' && <p className="p-4">{runner.output.label}</p>}
              {runner.output.type === 'run' && <RunResult reply={runner.output.reply} />}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function Reasoning({ session, id }: { session: Session; id: string }) {
  const { repository, drafts } = useProgress();
  const quiz = quizById(id);
  const chosen = drafts[draftKey(session.id, id)]?.sql ?? '';
  useEffect(() => markSeenQuestions(repository, [id]), [repository, id]);
  if (!quiz) return <p className="p-4">This question is no longer available. It will not be scored.</p>;
  return (
    <fieldset className={`${card} mx-auto my-6 w-[min(48rem,calc(100%-2rem))] space-y-3 p-6 text-sm`}>
      <legend className="sr-only">{quiz.prompt}</legend>
      <p aria-hidden="true" className="font-heading text-lg font-bold leading-7">
        {quiz.prompt}
      </p>
      {quiz.check && quiz.format !== 'choice' && <SqlBlock sql={quiz.check.setup} />}
      {quiz.code && <SqlBlock sql={quiz.code} />}
      <Options
        name={id}
        chosen={chosen === '' ? null : Number(chosen)}
        onChoose={(i) => void saveAnswer(repository, session, id, String(i))}
        items={order(`${session.id}:${id}`, quiz.options.length).map((i) => ({
          value: i,
          content: <span className={quiz.format === 'debug' ? 'font-mono text-xs' : ''}>{quiz.options[i]}</span>,
        }))}
      />
    </fieldset>
  );
}

/** Many authored answers come first, so options are rotated by an amount fixed for each session and question. */
function order(seed: string, n: number): number[] {
  const shift = [...seed].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % n;
  return Array.from({ length: n }, (_, i) => (i + shift) % n);
}
