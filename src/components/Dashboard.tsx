'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { CONTENT } from '../content';
import { area } from '../content/curriculum';
import { PATTERNS } from '../content/patterns';
import { THEORY_TOPICS } from '../content/theory';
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
import FeedbackNotes from './FeedbackNotes';
import PreferencesForm from './PreferencesForm';
import { useNow, useProgress } from './providers';
import { Icon, type IconName } from './icons';
import { Bar, Chip, PageHeader } from './kit';
import { card, eyebrow, heading, interactive, link, muted, page, plain, primary } from './ui';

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
      <PageHeader title={onboarding ? 'Welcome to SQLPath' : started ? 'Welcome back' : 'Start your SQL path'} />

      {onboarding && (
        <section aria-labelledby="welcome" className={`${card} space-y-2 border-l-4 !border-l-brand px-4 py-3`}>
          <div className="flex flex-wrap items-baseline gap-x-3">
            <h2 id="welcome" className="font-heading text-base font-semibold">
              Where are you starting?
            </h2>
            <p className={`text-xs ${muted}`}>Optional. You can change this later in Settings.</p>
          </div>
          <PreferencesForm onboarding />
        </section>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Recommended next={next} at={at} started={started} />
        <TodaysPlan plan={plan} minutes={at.preferences.minutes} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Shortcuts at={at} />
        <Revision at={at} now={now} />
      </div>
      <BackupGuidance now={now} />
    </div>
  );
}

/** Every other part of the application, one click away. */
function Shortcuts({ at }: { at: Situation }) {
  const toRevisit = at.mistakes.filter((g) => !g.archived && g.status !== 'resolved').length;
  const tiles: [href: string, icon: IconName, label: string, note: string][] = [
    ['/practice/', 'code', 'Practice Exercises', `${OPEN.length} exercises`],
    ['/patterns/', 'patterns', 'Pattern Library', `${PATTERNS.length} patterns`],
    ['/theory/', 'book', 'Theory', `${THEORY_TOPICS.length} topics`],
    ['/playground/', 'terminal', 'SQL Playground', 'Free sandbox'],
    ['/interview/', 'timer', 'Mock Interviews', '15 to 60 min'],
    ['/notebook/', 'mistakes', 'Mistakes', `${toRevisit} to revisit`],
  ];
  return tiles.map(([href, icon, label, note]) => (
    <Link key={href} href={href} className={`${interactive} group flex items-center gap-3 p-3`}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-mid text-brand transition-colors group-hover:bg-brand group-hover:text-on-brand">
        <Icon name={icon} size={20} />
      </span>
      <span className="min-w-0">
        <span className="block font-heading text-[15px] font-bold">{label}</span>
        <span className={`block font-mono text-xs ${muted}`}>{note}</span>
      </span>
    </Link>
  ));
}

/** Lessons practised and exercises solved, from the saved history. */
function CourseProgress({ at }: { at: Situation }) {
  const { events } = useProgress();
  const map = records(CONTENT, events);
  const lessons = CONTENT.units.filter((u) => unitStatus(CONTENT, events, u, at.skills.find((s) => s.area === u.area)!, map) === 'done').length;
  const solved = OPEN.filter((e) => map.get(e.id)!.solvedAt !== null).length;
  return (
    <div className="mt-auto grid grid-cols-2 gap-4 border-t border-line pt-3">
      {(
        [
          ['Lessons', lessons, CONTENT.units.length],
          ['Exercises', solved, OPEN.length],
        ] as const
      ).map(([label, value, max]) => (
        <div key={label} className="space-y-1">
          <p className="flex items-baseline justify-between gap-4">
            <span className="text-[13px] font-bold">{label}</span>
            <span className="font-mono text-xs tabular">
              {value} / {max}
            </span>
          </p>
          <Bar value={value} max={max} />
        </div>
      ))}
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
    <section aria-labelledby="next" className={`${card} flex flex-col gap-3 border-t-4 border-t-brand p-4`} data-testid="recommendation">
      <div className="space-y-1">
        <p className={eyebrow}>
          <span id="next">Continue Learning</span>
          {next.kind !== 'wait' && <span> · {next.minutes} min</span>}
        </p>
        <h2 className="font-heading text-2xl font-bold leading-8">{next.title}</h2>
        <p className={muted}>{next.reason}</p>
      </div>
      {(next.observed || next.meaning) && (
        <details>
          <summary className="font-medium">Why this?</summary>
          <div className="mt-2">
            <FeedbackNotes observed={next.observed} meaning={next.meaning} />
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
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {next.href && (
            <Link className={`${primary} w-full px-8 sm:w-auto`} href={next.href}>
              <Icon name="play" size={14} />
              {started ? 'Continue' : 'Start'}
            </Link>
          )}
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
    <section aria-labelledby="plan" className={`${card} space-y-2 p-4`} data-testid="plan">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="plan" className={heading}>
          Today’s plan
        </h2>
        <span className={`font-mono text-xs ${muted}`}>
          {doneCount} of {plan.items.length} done · {total} min of your {minutes}-minute day
        </span>
      </div>
      {total > minutes && <p className={`text-xs ${muted}`}>Longer than your daily time. Stop whenever you need to.</p>}
      {plan.away !== null && (
        <p role="note" className="rounded-md bg-mid p-2 text-xs">
          It has been {plan.away} days since you last studied. This is a fresh plan for today; nothing is owed from before.
        </p>
      )}
      {plan.items.length === 0 && <p>Nothing is planned: there is no useful activity left for today.</p>}
      <ol className="divide-y divide-line border-y border-line">
        {plan.items.map((item, i) => (
          <li key={item.key} data-testid="plan-item" data-done={item.done}>
            <Link href={item.href || '/'} className="flex items-center gap-3 px-1 py-2 hover:bg-low">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold ${
                  item.done ? 'bg-ok-bg text-ok-ink' : i === current ? 'bg-brand text-on-brand' : 'bg-mid'
                }`}
              >
                {item.done ? <Icon name="check" size={14} /> : i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className="text-sm font-semibold leading-5">{item.title}</span>
                  {!item.done && <span className={`whitespace-nowrap font-mono text-xs ${muted}`}>{item.minutes} min</span>}
                </span>
                <span className={`block text-xs leading-4 ${muted}`}>{item.reason}</span>
              </span>
              <span
                className={`inline-flex min-h-8 w-16 shrink-0 items-center justify-center rounded-md border text-xs font-semibold ${
                  item.done ? 'border-transparent text-ok' : i === current ? 'border-brand bg-brand text-on-brand' : 'border-outline/50 text-brand'
                }`}
              >
                {item.done ? '✓ Done' : 'Start'}
              </span>
            </Link>
          </li>
        ))}
      </ol>
      {finished && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="font-medium">Today’s plan is complete.</p>
          <button className={plain} onClick={() => addMore(repository, plan)}>
            Add more for today
          </button>
        </div>
      )}
    </section>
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
    <section aria-labelledby="revision" className={`${card} col-span-2 space-y-1 p-3 text-[13px]`} data-testid="revision">
      <div className="flex flex-wrap items-center gap-2">
        <Icon name="history" size={20} className="shrink-0 text-brand" />
        <h2 id="revision" className="font-heading text-sm font-semibold">
          Revision
        </h2>
        {due.length > 0 && <Chip tone="warning">{due.length} due</Chip>}
        <Link className={`${plain} ml-auto`} href="/revision/">
          {openSession(events) ? 'Resume your revision' : 'Start revision'}
        </Link>
      </div>
      <p className={muted} data-testid="due-count">
        {due.length
          ? `${due.length} practice ${due.length === 1 ? 'review is' : 'reviews are'} due.`
          : next
            ? `No practice review is due. The next is ${date(next.dueAt)}.`
            : 'No reviews scheduled yet.'}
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
