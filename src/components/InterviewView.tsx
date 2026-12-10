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
import { card, heading, link, muted, plain, primary, field, page } from './ui';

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
    <div className={page}>
      <PageHeader
        eyebrow="Timed simulation · no hints or solutions"
        title="Mock Interview"
        intro="Timed SQL problems and short reasoning questions. Hints and solutions appear only after you finish."
      />
      <section aria-label="New interview" className="space-y-5">
        <fieldset>
          <legend className="sr-only">Length</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {(Object.entries(MODES) as [InterviewMode, (typeof MODES)[InterviewMode]][]).map(([id, m]) => (
              <label key={id} className={`relative block cursor-pointer rounded-md bg-paper p-4 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand ${mode === id ? 'border-2 border-brand' : 'border border-line hover:border-outline'}`}>
                <input type="radio" name="length" className="absolute right-3 top-3" checked={mode === id} onChange={() => setMode(id)} />
                <span className="block font-heading text-lg font-semibold">{m.title}</span>
                <span className="block font-mono text-xs text-brand">
                  {m.minutes} min · {m.code + m.reasoning} questions
                </span>
                <span className={`block text-[13px] ${muted}`}>
                  {m.code} SQL, {m.reasoning} reasoning
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 border-y border-line py-5 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs font-medium">
            Difficulty
            <select className={field} value={difficulty} onChange={(e) => setDifficulty(e.target.value as InterviewDifficulty)}>
              {Object.entries(DIFFICULTY).map(([id, label]) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Goal
            <select className={field} value={goal} onChange={(e) => setGoal(e.target.value as Goal)}>
              {Object.entries(GOALS).map(([id, label]) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </select>
          </label>
        </div>
        {preview.repeated > 0 && (
          <p role="note" data-testid="repeat-notice" className="rounded-md bg-warn-bg p-3 font-medium text-warn-ink">
            There are not enough questions you have never seen for these settings. This would be partly repeated practice: {preview.repeated} of{' '}
            {preview.questions.length} you have seen before.
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className={`max-w-lg text-[13px] ${muted}`}>
            SQL problems are worth {POINTS.code} points and reasoning questions {POINTS.quiz}; difficulty applies to the SQL problems. The timer starts at
            once and keeps running if you leave the page.
          </p>
          <button className={`${primary} w-full px-8 sm:w-auto`} onClick={() => void startInterview(repository, { mode, difficulty, goal })}>
            Start interview
          </button>
        </div>
      </section>

      <section aria-label="Interview history" className="space-y-3 border-t border-line pt-6">
        <h2 className={heading}>Previous interviews</h2>
        {!all.length && <p className={muted}>None yet.</p>}
        {all.length > 0 && (
          <ul className={`divide-y divide-line ${card}`}>
            {all.map((s) => {
              const result = score(CONTENT, s);
              return (
                <li key={s.id} className="grid items-center gap-x-4 gap-y-1 px-4 py-2.5 md:grid-cols-[11rem_minmax(0,1fr)_minmax(0,1fr)_auto]" data-testid="history-row">
                  <span className="font-mono text-xs">{when(s.start.at)}</span>
                  <span>
                    {MODES[s.start.mode].title} · {DIFFICULTY[s.start.difficulty]} · {s.start.questions.length} questions
                  </span>
                  <span className="font-mono text-xs">
                    {s.end?.reason === 'expired' ? 'time ran out' : 'finished'} ·{' '}
                    {!result ? 'not graded yet' : `${result.points} of ${result.max} points${result.pending ? `, ${result.pending} awaiting grading` : ''}`}
                  </span>
                  <button className={`${plain} justify-self-start`} onClick={() => onOpen(s.id)}>
                    View report
                  </button>
                </li>
              );
            })}
          </ul>
        )}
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
  );
}
