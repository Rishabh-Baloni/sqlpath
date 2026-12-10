'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { CONTENT } from '../content';
import { area } from '../content/curriculum';
import { shown } from '../learning/concepts';
import { records, unitStatus } from '../learning/evidence';
import { ids } from '../learning/events';
import { needsAttention } from '../learning/mistakes';
import { dailyPlan, extend, planEvent, type Plan } from '../learning/plan';
import { addDays } from '../learning/preferences';
import { unitNeeds } from '../learning/prerequisites';
import { alternative, recommend, situation, type Activity, type Situation } from '../learning/recommend';
import { openSession, suggestSession } from '../learning/sessions';
import type { ProgressRepository } from '../storage/repository';
import { date } from './labels';
import { chooseTopic, notToday, skipExplanation } from './learningActions';
import { OPEN } from './catalogue';
import Mentor from './Mentor';
import PreferencesForm from './PreferencesForm';
import { useNow, useProgress } from './providers';
import { Icon, type IconName } from './icons';
import { Bar, Chip, PageHeader } from './kit';
import { card, eyebrow, heading, link, muted, page, plain, primary, quiet } from './ui';

const LEARNING = new Set(['attempt', 'hint', 'reveal', 'start', 'lesson', 'diagnostic']);

/** Saves today's plan when it changed, and drops plans and postponements that no longer matter. */
function keepPlan(repository: ProgressRepository, plan: Plan) {
  const now = Date.now();
  void repository.record(planEvent(plan, plan.items, now));
  const oldest = ids.plan(addDays(now, -14));
  const stale = repository
    .getSnapshot()
    .events.filter((e) => (e.type === 'plan' && e.id < oldest) || (e.type === 'defer' && e.until <= now))
    .map((e) => e.id);
  void repository.forget(stale);
}

function addMore(repository: ProgressRepository, plan: Plan) {
  const now = Date.now();
  const { events } = repository.getSnapshot();
  void repository.record(planEvent(plan, extend(CONTENT, events, now, plan.items), now));
}

export default function Dashboard() {
  const { repository, events, positions } = useProgress();
  const now = useNow();
  const at = situation(CONTENT, events, now);
  const next = recommend(CONTENT, events, now);
  const plan = dailyPlan(CONTENT, events, now);
  const started = events.some((e) => LEARNING.has(e.type)) || Object.keys(positions).length > 0;
  const onboarding = !at.preferences.set && !started;

  // Wait until onboarding is settled, so the first saved plan reflects it.
  useEffect(() => {
    if (!onboarding && plan.changed) keepPlan(repository, plan);
  });

  return (
    <div className={page}>
      <PageHeader
        eyebrow={`${new Date(now).toLocaleDateString(undefined, { weekday: 'long' })} · SQLite runs in your browser`}
        title={onboarding ? 'Welcome to SQLPath' : started ? 'Welcome back' : 'Start your SQL path'}
        intro={started ? 'Pick up where you left off, or choose where to go next.' : 'Learn SQL one clear step at a time, at your own pace.'}
      />

      {onboarding && (
        <section aria-labelledby="welcome" className={`${card} space-y-4 p-5 md:p-6`}>
          <h2 id="welcome" className={heading}>
            Welcome: where are you starting?
          </h2>
          <p className={muted}>A short lesson, practice with help, then problems on your own. All of this can be skipped or changed later.</p>
          <PreferencesForm onboarding />
        </section>
      )}
      {!onboarding && !at.preferences.set && (
        <p role="note" className={`${card} p-3`}>
          Your saved progress is here.{' '}
          <Link className={link} href="/settings/">
            Add your goal and daily time
          </Link>{' '}
          to personalise the plan.
        </p>
      )}

      <Recommended next={next} at={at} started={started} />

      <div className="grid gap-8 border-t border-line pt-8 md:grid-cols-2">
        <Revision at={at} now={now} />
        <JumpTo />
      </div>

      <TodaysPlan plan={plan} minutes={at.preferences.minutes} />
      <BackupGuidance now={now} />
    </div>
  );
}

const SHORTCUTS: [href: string, icon: IconName, label: string, note: string][] = [
  ['/practice/', 'code', 'Practice exercises', `${OPEN.length} problems`],
  ['/interview/', 'timer', 'Timed mock interview', '15 to 60 min'],
  ['/playground/', 'terminal', 'SQL playground', 'Free sandbox'],
];

function JumpTo() {
  return (
    <section aria-labelledby="jump" className="md:border-l md:border-line md:pl-8">
      <h2 id="jump" className={`${heading} mb-3`}>
        Jump directly into
      </h2>
      <ul className="divide-y divide-line border-y border-line">
        {SHORTCUTS.map(([href, icon, label, note]) => (
          <li key={href}>
            <Link href={href} className="flex min-h-11 items-center gap-2.5 px-1 hover:bg-low">
              <Icon name={icon} size={17} />
              <span className="font-medium">{label}</span>
              <span className={`ml-auto font-mono text-xs ${muted}`}>{note}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Lessons practised and exercises solved, from the saved history. */
function CourseProgress({ at }: { at: Situation }) {
  const { events } = useProgress();
  const map = records(CONTENT, events);
  const lessons = CONTENT.units.filter((u) => unitStatus(CONTENT, events, u, at.skills.find((s) => s.area === u.area)!, map) === 'done').length;
  const solved = [...map.values()].filter((r) => r.solvedAt !== null).length;
  return (
    <div className="space-y-2 border-t border-line pt-4">
      <p className="flex flex-wrap justify-between gap-x-4 text-xs">
        <span className="font-medium">Course progress</span>
        <span className="font-mono tabular">
          {lessons} / {CONTENT.units.length} lessons · {solved} / {CONTENT.exercises.length} exercises
        </span>
      </p>
      <Bar value={lessons} max={CONTENT.units.length} />
    </div>
  );
}

function Recommended({ next, at, started }: { next: Activity; at: Situation; started: boolean }) {
  const { repository, events } = useProgress();
  const exercise = CONTENT.exercises.find((e) => e.id === next.exerciseId);
  const practising = exercise && (exercise.role === 'guided' || exercise.role === 'independent') && next.kind !== 'revise';
  const easier = practising ? alternative(CONTENT, events, exercise.id, 'easier') : undefined;
  const harder = practising ? alternative(CONTENT, events, exercise.id, 'harder') : undefined;
  const nextUnit = CONTENT.units.find((u) => u.id === (next.unitId ?? exercise?.unit));
  const missing = nextUnit ? unitNeeds(nextUnit).find((c) => !shown(at.concepts[c])) : undefined;
  const prerequisite = missing ? CONTENT.units.find((u) => u.concepts.includes(missing)) : undefined;

  return (
    <section aria-labelledby="next" className={`${card} space-y-5 p-5 md:p-8`} data-testid="recommendation">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-xl flex-1 basis-72 space-y-1.5">
          <p className={eyebrow}>
            <span id="next">Recommended next</span>
            {next.kind !== 'wait' && <span> · about {next.minutes} minutes (an estimate)</span>}
          </p>
          <h2 className="font-heading text-xl font-semibold leading-snug md:text-[28px] md:leading-[34px]">{next.title}</h2>
          <p className={muted}>{next.reason}</p>
        </div>
        {next.href && (
          <Link className={`${primary} w-full px-8 sm:w-auto`} href={next.href}>
            <Icon name="play" size={14} />
            {started ? 'Continue' : 'Start'}
          </Link>
        )}
      </div>
      {(next.observed || next.meaning) && (
        <details>
          <summary className="font-medium">Why this?</summary>
          <div className="mt-2">
            <Mentor observed={next.observed} meaning={next.meaning} />
          </div>
        </details>
      )}
      {at.focus && (
        <p data-testid="focus">
          You chose: {area(at.focus).title}.{' '}
          <button className={link} onClick={() => void chooseTopic(repository, null)}>
            Resume the recommended path
          </button>
        </p>
      )}
      {next.kind !== 'wait' && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {(next.kind === 'lesson' || next.kind === 'continue_lesson') && (
            <Link className={link} href={`/learn/${next.unitId}/#practice`} onClick={() => void skipExplanation(repository, next.unitId!)}>
              Skip the explanation
            </Link>
          )}
          <button className={link} onClick={() => void notToday(repository, next.key)}>
            Not today
          </button>
          {easier && (
            <Link className={link} href={`/exercise/${easier.id}/`}>
              Easier problem
            </Link>
          )}
          {harder && (
            <Link className={link} href={`/exercise/${harder.id}/`}>
              Harder problem
            </Link>
          )}
          {prerequisite && (
            <Link className={link} href={`/learn/${prerequisite.id}/`}>
              Review a prerequisite: {prerequisite.title}
            </Link>
          )}
        </div>
      )}
      <CourseProgress at={at} />
    </section>
  );
}

function TodaysPlan({ plan, minutes }: { plan: Plan; minutes: number }) {
  const { repository } = useProgress();
  const total = plan.items.reduce((n, i) => n + i.minutes, 0);
  const finished = plan.items.length > 0 && plan.items.every((i) => i.done);
  const doneCount = plan.items.filter((i) => i.done).length;
  const current = plan.items.findIndex((i) => !i.done);

  return (
    <details className="group border-t border-line pt-6" data-testid="plan">
      <summary className="flex list-none items-center gap-2">
        <Icon name="chevronRight" size={16} className="shrink-0 group-open:rotate-90" />
        <h2 id="plan" className={heading}>
          Today’s plan
        </h2>
        <span className={`font-mono text-xs ${muted}`}>
          {doneCount} of {plan.items.length} done
        </span>
      </summary>
      <div className="mt-3 space-y-3">
        <p className={muted}>
          About {total} minutes of activities for your {minutes}-minute day. Times are estimates; taking longer is fine.
        </p>
        {total > minutes && <p className={muted}>The most useful next activity is longer than your daily time. Stop whenever you need to.</p>}
        {plan.away !== null && (
          <p role="note" className="rounded-md bg-mid p-2">
            It has been {plan.away} days since you last studied. This is a fresh plan for today; nothing is owed from before.
          </p>
        )}
        {plan.items.length === 0 && <p>Nothing is planned: there is no useful activity left for today.</p>}
        <ol className="divide-y divide-line border-y border-line">
          {plan.items.map((item, i) => (
            <li key={item.key} data-testid="plan-item" data-done={item.done}>
              <Link href={item.href || '/'} className="flex items-center gap-3 px-1 py-3 hover:bg-low">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-sm font-mono text-xs ${
                    item.done ? 'bg-ok-bg text-ok-ink' : i === current ? 'bg-brand text-on-brand' : 'bg-mid'
                  }`}
                >
                  {item.done ? <Icon name="check" size={14} /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{item.title}</span>
                  <span className={`block text-xs ${muted}`}>{item.reason}</span>
                </span>
                <span className={`shrink-0 font-mono text-xs ${muted}`}>{item.done ? '✓ Done' : `about ${item.minutes} min`}</span>
              </Link>
            </li>
          ))}
        </ol>
        {finished && (
          <div className="space-y-2">
            <p className="font-medium">Today’s plan is complete.</p>
            <button className={plain} onClick={() => addMore(repository, plan)}>
              Add more for today
            </button>
          </div>
        )}
      </div>
    </details>
  );
}

function Revision({ at, now }: { at: Situation; now: number }) {
  const { events } = useProgress();
  const upcoming = at.skills.filter((s) => s.reviewDueAt !== null && s.provisionalAt !== null);
  const due = at.revisions.filter((r) => r.activity);
  const next = at.revisions.find((r) => r.status === 'upcoming');
  const suggestion = suggestSession(at.preferences.minutes, at.close);
  const recurring = at.mistakes.filter((g) => needsAttention(g) && !g.archived);
  return (
    <section aria-labelledby="revision" className="space-y-2" data-testid="revision">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="revision" className={heading}>
          Reviews due
        </h2>
        {due.length > 0 && <Chip tone="warning">{due.length} today</Chip>}
      </div>
      <p className={muted} data-testid="due-count">
        {due.length
          ? `${due.length} practice ${due.length === 1 ? 'review is' : 'reviews are'} due.`
          : next
            ? `No practice review is due. The next is ${date(next.dueAt)}.`
            : 'No reviews are scheduled yet. Solving a problem without help starts one.'}
      </p>
      {upcoming.map((s) => (
        <p key={s.area}>
          {area(s.area).title}:{' '}
          {!s.reviewLeft.length ? (
            'no fresh retention check is left; your standing is kept.'
          ) : s.reviewDueAt! <= now ? (
            <Link className={link} href={`/exercise/${s.reviewLeft[0]}/`}>
              Retention check due now
            </Link>
          ) : (
            `retention check opens ${date(s.reviewDueAt!)}.`
          )}
        </p>
      ))}
      {recurring.length > 0 && <p data-testid="recurring">Recurring mistakes: {recurring.slice(0, 3).map((g) => g.title).join('; ')}.</p>}
      {!openSession(events) && (due.length > 0 || recurring.length > 0) && (
        <p data-testid="suggested-session">
          Suggested: about {suggestion.minutes} minutes of {suggestion.mode === 'interview' ? 'pre-interview revision' : 'revision'}.
        </p>
      )}
      <div className="flex flex-wrap gap-2 pt-1">
        <Link className={plain} href="/revision/">
          {openSession(events) ? 'Resume your revision' : 'Start revision'}
        </Link>
        <Link className={quiet} href="/notebook/">
          See your mistakes
        </Link>
      </div>
    </section>
  );
}

/** A gentle reminder once there is something worth keeping. */
function BackupGuidance({ now }: { now: number }) {
  const { events } = useProgress();
  const last = events.find((e) => e.type === 'backup')?.at ?? 0;
  const since = events.filter((e) => LEARNING.has(e.type) && e.at > last).length;
  if (since < 20 || now - last < 14 * 86_400_000) return null;
  return (
    <p role="note" data-testid="backup-guidance" className={`${card} p-3 text-sm`}>
      Your progress exists only in this browser.{' '}
      <Link className={link} href="/settings/">
        Export a backup
      </Link>
      .
    </p>
  );
}
