'use client';

import { useState } from 'react';
import { CONTENT } from '../content';
import type { InterviewDifficulty, InterviewMode, Goal } from '../learning/events';
import { comparable, DIFFICULTY, GOALS, MODES, POINTS, score, select, sessions, type Session } from '../learning/interview';
import { preferencesFrom } from '../learning/preferences';
import { startInterview, when } from './interviewActions';
import InterviewReport from './InterviewReport';
import InterviewSession from './InterviewSession';
import { Icon } from './icons';
import { PageHeader } from './kit';
import { useProgress } from './providers';
import { card, heading, muted, plain, primary, page } from './ui';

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

const entries = <K extends string, V>(record: Record<K, V>) => Object.entries(record) as [K, V][];

/** The dot that shows which of a group is chosen. The radio itself carries the state for assistive technology. */
const Dot = ({ on }: { on: boolean }) => (
  <span aria-hidden="true" className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${on ? 'border-brand bg-brand text-on-brand' : 'border-outline'}`}>
    {on && <Icon name="check" size={11} strokeWidth={3} />}
  </span>
);

const option = (on: boolean) =>
  `relative cursor-pointer rounded-md border transition duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand ${on ? 'border-brand bg-low ring-1 ring-brand' : 'border-line bg-paper hover:border-brand hover:bg-low'}`;
/** A real radio covering its whole card. */
const radio = 'absolute inset-0 h-full w-full cursor-pointer opacity-0';

/** One preference as a row of equal buttons, all visible. */
function Choices<T extends string>({ legend, name, options, value, onChange, columns }: {
  legend: string;
  name: string;
  options: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
  columns: string;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-semibold text-soft">{legend}</legend>
      <div className={`grid gap-2 ${columns}`}>
        {entries<T, string>(options).map(([id, label]) => (
          <label key={id} className={`${option(value === id)} flex min-h-11 items-center justify-center px-1 text-center text-[13px] font-semibold ${value === id ? 'text-brand' : ''}`}>
            <input type="radio" name={name} className={radio} checked={value === id} onChange={() => onChange(id)} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const timeUsed = (ms: number) => (ms < 60_000 ? 'under 1 min' : `${Math.round(ms / 60_000)} min`);
const cell = 'px-2 py-2 align-middle md:px-3';
/** Columns that fold into the format cell on narrow screens. */
const wide = 'hidden md:table-cell';

function Home({ all, onOpen }: { all: Session[]; onOpen: (id: string) => void }) {
  const { repository, events } = useProgress();
  const [mode, setMode] = useState<InterviewMode>('quick');
  const [difficulty, setDifficulty] = useState<InterviewDifficulty>('mixed');
  const [chosenGoal, setGoal] = useState<Goal | null>(null);
  const goal = chosenGoal ?? preferencesFrom(events).goal ?? 'general';
  // Which questions are seen does not depend on the seed's exact value.
  const preview = select(CONTENT, events, { mode, difficulty, goal }, 'preview');
  const coding = preview.questions.filter((q) => q.kind === 'code').length;
  const maximum = preview.questions.reduce((sum, q) => sum + POINTS[q.kind], 0);
  const trends = comparable(CONTENT, all);
  const summary: [string, string][] = [
    ['Duration', `${MODES[mode].minutes} minutes`],
    ['Questions', String(preview.questions.length)],
    ['Breakdown', `${coding} SQL · ${preview.questions.length - coding} reasoning`],
    ['Difficulty', DIFFICULTY[difficulty]],
    ['Target role', GOALS[goal]],
    ['Maximum score', `${maximum} points`],
  ];

  return (
    <div className={page}>
      <PageHeader title="Mock Interview" eyebrow="Practise SQL under realistic interview conditions" />

      <section aria-label="New interview" className="space-y-3">
        <fieldset>
          <legend className={`mb-2 ${heading}`}>Choose your interview</legend>
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {entries(MODES).map(([id, m]) => (
              <label key={id} className={`${option(mode === id)} flex flex-col gap-1 p-2.5 shadow-card sm:p-4`}>
                <input type="radio" name="length" className={radio} checked={mode === id} onChange={() => setMode(id)} />
                <span className="flex items-center justify-between gap-1">
                  <span className="text-sm font-bold">{m.title}</span>
                  <Dot on={mode === id} />
                </span>
                <span className="whitespace-nowrap font-heading text-xl font-bold leading-8 sm:text-3xl">{m.minutes} min</span>
                <span className="text-xs font-semibold sm:text-[13px]">{m.code + m.reasoning} questions</span>
                <span className={`text-[11px] sm:text-xs ${muted}`}>
                  {m.code} SQL · {m.reasoning} reasoning
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-3 lg:grid-cols-2">
          <section aria-labelledby="preferences" className={`${card} space-y-4 p-4`}>
            <h2 id="preferences" className={heading}>Interview preferences</h2>
            <Choices legend="Difficulty" name="difficulty" options={DIFFICULTY} value={difficulty} onChange={setDifficulty} columns="grid-cols-2 sm:grid-cols-4" />
            <Choices legend="Target role" name="goal" options={GOALS} value={goal} onChange={setGoal} columns="grid-cols-2" />
          </section>

          <section aria-labelledby="summary" className={`${card} flex flex-col gap-3 p-4`}>
            <h2 id="summary" className={heading}>Session summary</h2>
            <dl className="divide-y divide-line text-[13px]" data-testid="session-summary">
              {summary.map(([term, value]) => (
                <div key={term} className="flex justify-between gap-3 py-1">
                  <dt className={muted}>{term}</dt>
                  <dd className="text-right font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
            {preview.repeated > 0 && (
              <p role="note" data-testid="repeat-notice" className="rounded-md bg-warn-bg p-2 text-xs font-medium text-warn-ink">
                There are not enough questions you have never seen for these settings. This would be partly repeated practice: {preview.repeated} of{' '}
                {preview.questions.length} you have seen before.
              </p>
            )}
            <div className="mt-auto space-y-2">
              <p className={`text-xs ${muted}`}>No hints until you finish. The timer keeps running if you leave.</p>
              <button className={`${primary} w-full`} onClick={() => void startInterview(repository, { mode, difficulty, goal })}>
                Start interview
                <Icon name="arrow" size={16} />
              </button>
            </div>
          </section>
        </div>
      </section>

      <section aria-label="Interview history" className="space-y-2">
        <h2 className={heading}>Previous interviews</h2>
        {!all.length ? (
          <div className={`${card} flex items-center justify-center gap-3 px-4 py-4`}>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-low text-brand">
              <Icon name="clock" size={20} />
            </span>
            <p className="text-sm">
              <span className="block font-semibold">No interviews yet</span>
              <span className={muted}>Complete your first interview to see your results here.</span>
            </p>
          </div>
        ) : (
          <div className={`${card} overflow-x-auto`}>
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-line bg-low text-xs text-soft">
                <tr>
                  <th scope="col" className={cell}>Date</th>
                  <th scope="col" className={cell}>Format</th>
                  <th scope="col" className={`${cell} ${wide}`}>Difficulty</th>
                  <th scope="col" className={`${cell} ${wide}`}>Score</th>
                  <th scope="col" className={`${cell} ${wide}`}>Time used</th>
                  <th scope="col" className={cell}>
                    <span className="sr-only">Results</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {all.map((s) => {
                  const result = score(CONTENT, s);
                  const points = !result ? 'not graded yet' : `${result.points} of ${result.max} points${result.pending ? `, ${result.pending} awaiting grading` : ''}`;
                  const time = s.end ? `${timeUsed(s.end.at - s.start.at)}${s.end.reason === 'expired' ? ' · time ran out' : ''}` : '';
                  return (
                    <tr key={s.id} data-testid="history-row" className="hover:bg-low">
                      <td className={`${cell} font-mono text-xs`}>{when(s.start.at)}</td>
                      <td className={cell}>
                        <span className="font-semibold">{MODES[s.start.mode].title}</span>
                        <span className={`block text-xs md:hidden ${muted}`}>
                          {DIFFICULTY[s.start.difficulty]} · {time}
                        </span>
                        <span className="block font-mono text-xs md:hidden">{points}</span>
                      </td>
                      <td className={`${cell} ${wide}`}>{DIFFICULTY[s.start.difficulty]}</td>
                      <td className={`${cell} ${wide} font-mono text-xs`}>{points}</td>
                      <td className={`${cell} ${wide} font-mono text-xs`}>{time}</td>
                      <td className={`${cell} text-right`}>
                        <button className={plain} onClick={() => onOpen(s.id)}>
                          View results
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {trends.map((t) => (
          <p key={t.label} className={`text-xs ${muted}`} data-testid="trend">
            {t.label}: {t.scores.slice(-5).map((s) => `${s.points}${s.repeated ? ` (${s.repeated} seen before)` : ''}`).join(' → ')}, oldest first. The topics and
            questions differ between interviews, so these are not like-for-like and small changes mean little.
          </p>
        ))}
      </section>
    </div>
  );
}
