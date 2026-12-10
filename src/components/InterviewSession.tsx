'use client';

import { useEffect, useRef, useState } from 'react';
import { CONTENT } from '../content';
import { schemaSql, setupSql } from '../content/setupSql';
import type { Exercise } from '../content/types';
import type { InterviewQuestion } from '../learning/events';
import { draftKey, MODES, quizById, type Session } from '../learning/interview';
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
import { card, code, heading, muted, plain, primary, rule } from './ui';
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

  if (expired) return <p className="p-6 text-sm">Time is up. Collecting your answers…</p>;
  if (editing === 'checking') return <p className="p-6 text-sm">Opening your interview…</p>;
  if (editing === 'elsewhere') {
    return (
      <div role="alert" className={`${card} mx-auto my-6 max-w-2xl space-y-3 p-5 text-sm`}>
        <p className="font-medium">This interview is open in another tab.</p>
        <p>Answers can be edited in one tab at a time, so that an older copy cannot replace a newer one. Time left: {time(deadline - now)}.</p>
        <button className={primary} onClick={take}>Continue in this tab</button>
      </div>
    );
  }

  return (
    <div className="lg:flex lg:h-screen lg:flex-col">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-low px-4 py-2 lg:px-6">
        <h1 className="font-heading text-lg font-semibold">{MODES[mode].title} mock interview</h1>
        <nav aria-label="Questions" className="flex flex-wrap gap-1">
          {questions.map((q, i) => (
            <button
              key={q.ref}
              className={`min-h-11 min-w-11 rounded-md border px-2 font-mono text-xs before:content-['Q'] md:min-h-8 md:min-w-9 ${
                i === index ? 'border-brand bg-brand text-on-brand' : answered(q) ? 'border-ok bg-ok-bg text-ok-ink' : 'border-line bg-paper'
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
        <span className="ml-auto flex flex-wrap items-center gap-2">
          {deadline - now <= 300_000 && <Chip tone="warning" icon="clock">Last 5 minutes</Chip>}
          <span
            role="timer"
            aria-label="Time remaining"
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-md border px-2.5 font-mono text-sm font-semibold tabular ${
              deadline - now <= 300_000 ? 'border-warn bg-warn-bg text-warn-ink' : 'border-line bg-paper'
            }`}
            data-testid="timer"
          >
            <Icon name="timer" size={15} />
            {time(deadline - now)}
          </span>
          <button type="button" className={`${plain} min-w-11 px-2 md:min-w-9`} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={() => set(dark ? 'light' : 'dark')}>
            <Icon name={dark ? 'sun' : 'moon'} size={16} />
          </button>
          <button className={primary} onClick={() => setConfirming(true)}>Finish interview</button>
        </span>
      </div>
      {confirming && (
        <div role="alertdialog" aria-label="Finish interview" className="flex flex-wrap items-center gap-3 border-b border-line bg-warn-bg px-4 py-2.5 text-warn-ink lg:px-6">
          <span>
            {unanswered ? `${unanswered} of ${questions.length} questions have no answer. ` : ''}Finish now? You cannot change answers afterwards.
          </span>
          <button className={primary} onClick={finish}>Finish and see results</button>
          <button className={plain} onClick={() => setConfirming(false)}>Keep working</button>
        </div>
      )}
      <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        <h2 className="border-b border-line px-4 py-2 font-mono text-xs lg:px-6">
          Question {index + 1} of {questions.length}
          {!question.fresh && <span className={`ml-2 ${muted}`}>You have seen this one before.</span>}
        </h2>
        {question.kind === 'code' ? (
          <Coding key={question.ref} session={session} exerciseId={question.ref} />
        ) : (
          <Reasoning key={question.ref} session={session} id={question.ref} />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-line bg-low px-4 py-2 lg:px-6">
        <button className={plain} disabled={index === 0} onClick={() => setIndex(index - 1)}>Previous</button>
        <button className={plain} disabled={index === questions.length - 1} onClick={() => setIndex(index + 1)}>Next</button>
        <span className={`text-xs ${muted}`}>Answers are saved as you go and graded only when you finish.</span>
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
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <section aria-label="Problem" className={`min-w-0 space-y-3 border-b p-4 lg:border-b-0 lg:border-r lg:p-6 ${rule}`}>
        <h3 className={heading}>{exercise.title}</h3>
        <p className="text-[15px]">{exercise.prompt}</p>
        <ul className={`list-disc pl-5 ${muted}`} aria-label="Requirements">
          {exercise.rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
        <pre className={code}>{schemaSql(exercise.tables)}</pre>
        <DataTables tables={exercise.tables} data={exercise.datasets[0].data} heading="Sample data" />
      </section>
      <section aria-label="Your answer" className="min-w-0 bg-paper">
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-low px-4 py-2">
          <button className={plain} disabled={!runner.ready || !query.trim()} onClick={run}>Run on sample data</button>
          {runner.busy && <button className={plain} onClick={runner.stop}>Stop</button>}
          <EngineStatus />
          <span className={save === 'failed' ? 'font-medium text-bad' : `text-xs ${muted}`} data-testid="save-state">
            {save === 'failed' ? 'Not saved to disk: keep this tab open' : save === 'saving' ? 'Saving…' : query.trim() ? 'Answer saved, not yet graded' : 'No answer yet'}
          </span>
        </div>
        <SqlEditor value={query} schema={schema} onChange={(value) => void change(value)} onRun={run} />
        <p className={`px-3 py-1 text-xs ${muted}`}>Running shows what your query returns here. It does not tell you whether the answer is correct.</p>
        <div aria-live="polite" data-testid="output">
          {runner.output.type === 'busy' && <p className="p-4">{runner.output.label}</p>}
          {runner.output.type === 'run' && <RunResult reply={runner.output.reply} />}
        </div>
      </section>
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
    <fieldset className={`${card} m-4 max-w-3xl space-y-3 p-5 md:mx-6`}>
      <legend className="mb-2 px-1 text-[15px] font-medium">{quiz.prompt}</legend>
      {quiz.check && quiz.format !== 'choice' && <pre className={code}>{quiz.check.setup}</pre>}
      {quiz.code && <pre className={code}>{quiz.code}</pre>}
      {order(`${session.id}:${id}`, quiz.options.length).map((i) => (
        <label key={i} className="flex items-start gap-2 rounded-md border border-line p-2.5 hover:border-outline hover:bg-low">
          <input type="radio" name={id} checked={chosen === String(i)} onChange={() => void saveAnswer(repository, session, id, String(i))} />
          <span className={quiz.format === 'debug' ? 'font-mono text-xs' : ''}>{quiz.options[i]}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** Many authored answers come first, so options are rotated by an amount fixed for each session and question. */
function order(seed: string, n: number): number[] {
  const shift = [...seed].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % n;
  return Array.from({ length: n }, (_, i) => (i + shift) % n);
}
