'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CONTENT } from '../content';
import type { InterviewDifficulty, InterviewMode, Goal } from '../learning/events';
import { comparable, DIFFICULTY, GOALS, MODES, POINTS, score, select, sessions, type Session } from '../learning/interview';
import { preferencesFrom } from '../learning/preferences';
import { startInterview, when } from './interviewActions';
import InterviewReport from './InterviewReport';
import InterviewSession from './InterviewSession';
import { useProgress } from './providers';
import { PageHeader } from './kit';
import { card, link, muted, plain, primary, field } from './ui';


export default function InterviewView() {
  const { events } = useProgress();
  const [report, setReport] = useState<string | null>(null);
  const all = sessions(events);
  const active = all.find((s) => !s.end);
  const shown = all.find((s) => s.id === report && s.end);

  if (active) return <InterviewSession key={active.id} session={active} onFinished={setReport} />;
  if (shown) return <InterviewReport key={shown.id} session={shown} onBack={() => setReport(null)} />;
  return <Home all={all} onOpen={setReport} />;
}

function Home({ all, onOpen }: { all: Session[]; onOpen: (id: string) => void }) {
  const { repository, events } = useProgress();
  const [mode, setMode] = useState<InterviewMode>('quick');
  const [difficulty, setDifficulty] = useState<InterviewDifficulty>('mixed');
  const [chosenGoal, setGoal] = useState<Goal | null>(null);
  const goal = chosenGoal ?? preferencesFrom(events).goal ?? 'general';
  // Which questions are seen does not depend on the seed's exact value.
  const preview = select(CONTENT, events, { mode, difficulty, goal }, 'preview');
  const trends = comparable(CONTENT, all);

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-5 p-4 text-sm md:p-6">
      <PageHeader
        title="Mock Interviews"
        intro="A timed set of SQL problems and short reasoning questions, with no hints or solutions until you finish. You can run queries on the sample data; your answers are checked against further data only at the end. It is practice, not a model of any company’s process, and it is not supervised."
      />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section aria-label="New interview" className={`${card} space-y-4 p-5`}>
        <h3 className="font-heading text-base font-semibold">Start an interview</h3>
        <div className="flex flex-wrap gap-4">
          <label className="flex flex-col gap-1">
            Length
            <select className={field} value={mode} onChange={(e) => setMode(e.target.value as InterviewMode)}>
              {Object.entries(MODES).map(([id, m]) => (
                <option key={id} value={id}>{`${m.title}: ${m.minutes} minutes, ${m.code + m.reasoning} questions`}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            Difficulty
            <select className={field} value={difficulty} onChange={(e) => setDifficulty(e.target.value as InterviewDifficulty)}>
              {Object.entries(DIFFICULTY).map(([id, label]) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            Goal
            <select className={field} value={goal} onChange={(e) => setGoal(e.target.value as Goal)}>
              {Object.entries(GOALS).map(([id, label]) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </select>
          </label>
        </div>
        <p className={muted}>
          {MODES[mode].code} SQL problems ({POINTS.code} points each) and {MODES[mode].reasoning} reasoning {MODES[mode].reasoning === 1 ? 'question' : 'questions'} ({POINTS.quiz} points each).
          Difficulty applies to the SQL problems.
        </p>
        {preview.repeated > 0 && (
          <p role="note" data-testid="repeat-notice" className="rounded-md bg-amber-100 p-2 font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            There are not enough questions you have never seen for these settings. This would be partly repeated practice: {preview.repeated} of{' '}
            {preview.questions.length} you have seen before.
          </p>
        )}
        <button className={primary} onClick={() => void startInterview(repository, { mode, difficulty, goal })}>
          Start interview
        </button>
        <p className={muted}>The timer starts at once and keeps running if you leave the page.</p>
      </section>

      <section aria-label="Interview history" className={`${card} space-y-3 p-5`}>
        <h3 className="font-heading text-base font-semibold">Previous interviews</h3>
        {!all.length && <p className={muted}>None yet.</p>}
        <ul className="space-y-2">
          {all.map((s) => {
            const result = score(CONTENT, s);
            return (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-md border border-gray-200 p-3 dark:border-gray-800" data-testid="history-row">
                <span>
                  {when(s.start.at)} · {MODES[s.start.mode].title} · {DIFFICULTY[s.start.difficulty]} · {s.start.questions.length} questions ·{' '}
                  {s.end?.reason === 'expired' ? 'time ran out' : 'finished'} ·{' '}
                  {!result ? 'not graded yet' : `${result.points} of ${result.max} points${result.pending ? `, ${result.pending} awaiting grading` : ''}`}
                </span>
                <button className={plain} onClick={() => onOpen(s.id)}>
                  View report
                </button>
              </li>
            );
          })}
        </ul>
        {trends.map((t) => (
          <p key={t.label} className={muted} data-testid="trend">
            {t.label}: {t.scores.slice(-5).map((s) => `${s.points}${s.repeated ? ` (${s.repeated} seen before)` : ''}`).join(' → ')}, oldest first. The topics and
            questions differ between interviews, so these are not like-for-like and small changes mean little.
          </p>
        ))}
        <p>
          <Link className={link} href="/settings/">Back up your progress</Link>
        </p>
      </section>
      </div>
    </div>
  );
}
