'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { CONTENT } from '../content';
import { area } from '../content/curriculum';
import { shown } from '../learning/concepts';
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
import Mentor from './Mentor';
import PreferencesForm from './PreferencesForm';
import { useNow, useProgress } from './providers';
import { Icon } from './icons';
import { Chip, PageHeader } from './kit';
import { card, link, muted, plain, primary } from './ui';

const heading = 'font-heading text-base font-semibold';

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
    <div className="mx-auto w-full max-w-[760px] space-y-4 p-4 md:p-6">
      <PageHeader title="Home" />

      {onboarding && (
        <section aria-labelledby="welcome" className={`${card} space-y-3 p-5`}>
          <h2 id="welcome" className={heading}>
            Welcome: tell the mentor where you are
          </h2>
          <p>Learn SQL by doing it: a short lesson, practice with help, then problems on your own. All of this can be skipped or changed later.</p>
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
      <Revision at={at} now={now} />
      <TodaysPlan plan={plan} minutes={at.preferences.minutes} />
      <BackupGuidance now={now} />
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
    <section aria-labelledby="next" className={`${card} flex h-full flex-col gap-3 border-l-4 border-l-blue-700 p-5 dark:border-l-blue-400`} data-testid="recommendation">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="next">
          <Chip tone="accent" icon="flag">
            Recommended next
          </Chip>
        </h2>
        {next.kind !== 'wait' && <span className={`font-mono text-xs ${muted}`}>About {next.minutes} minutes (an estimate).</span>}
      </div>
      <p className="font-heading text-lg font-semibold leading-snug">{next.title}</p>
      <p className={`text-sm ${muted}`}>{next.reason}</p>
      {(next.observed || next.meaning) && (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">Why this?</summary>
          <div className="mt-2">
            <Mentor observed={next.observed} meaning={next.meaning} />
          </div>
        </details>
      )}
      {at.focus && (
        <p className="text-sm" data-testid="focus">
          You chose: {area(at.focus).title}.{' '}
          <button className={link} onClick={() => void chooseTopic(repository, null)}>
            Resume the recommended path
          </button>
        </p>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
        {next.href && (
          <Link className={primary} href={next.href}>
            {started ? 'Continue' : 'Start'}
          </Link>
        )}
        {(next.kind === 'lesson' || next.kind === 'continue_lesson') && (
          <Link className={plain} href={`/learn/${next.unitId}/#practice`} onClick={() => void skipExplanation(repository, next.unitId!)}>
            Skip the explanation
          </Link>
        )}
        {next.kind !== 'wait' && (
          <button className={plain} onClick={() => void notToday(repository, next.key)}>
            Not today
          </button>
        )}
      </div>
      {(easier || harder || prerequisite) && (
        <p className="flex flex-wrap gap-x-4 text-sm">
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
        </p>
      )}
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
    <details className={`${card} p-4`} data-testid="plan">
      <summary className="cursor-pointer">
        <h2 id="plan" className={`${heading} inline`}>
          Today’s plan
        </h2>{' '}
        <span className={`text-sm ${muted}`}>
          {doneCount} of {plan.items.length} done
        </span>
      </summary>
      <div className="mt-3 space-y-3">
      <p className={`text-sm ${muted}`}>
        About {total} minutes of activities for your {minutes}-minute day. Times are estimates; taking longer is fine.
      </p>
      {total > minutes && <p className={`text-sm ${muted}`}>The most useful next activity is longer than your daily time. Stop whenever you need to.</p>}
      {plan.away !== null && (
        <p role="note" className="rounded-md bg-gray-100 p-2 text-sm dark:bg-gray-800">
          It has been {plan.away} days since you last studied. This is a fresh plan for today; nothing is owed from before.
        </p>
      )}
      {plan.items.length === 0 && <p>Nothing is planned: there is no useful activity left for today.</p>}
      <ol className="space-y-2">
        {plan.items.map((item, i) => (
          <li key={item.key} data-testid="plan-item" data-done={item.done}>
            <Link
              href={item.href || '/'}
              className={`flex items-center gap-3 rounded-md border p-3 hover:bg-gray-50 dark:hover:bg-gray-800 ${
                i === current ? 'border-blue-700 bg-blue-50 dark:border-blue-400 dark:bg-blue-950/40' : 'border-gray-200 dark:border-gray-800'
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold ${
                  item.done ? 'bg-green-700 text-white dark:bg-green-400 dark:text-green-950' : i === current ? 'bg-blue-700 text-white dark:bg-blue-400 dark:text-blue-950' : 'bg-gray-200 dark:bg-gray-800'
                }`}
              >
                {item.done ? <Icon name="check" size={14} /> : i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{item.title}</span>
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
    <section aria-labelledby="revision" className={`${card} space-y-2 p-4`} data-testid="revision">
      <div className="flex items-center justify-between gap-2">
        <h2 id="revision" className={heading}>
          Revision
        </h2>
        {due.length > 0 && <Chip tone="warning" icon="clock">{due.length} due</Chip>}
      </div>
      <p data-testid="due-count">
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
        <Link className={primary} href="/revision/">
          {openSession(events) ? 'Resume your revision session' : 'Start a revision session'}
        </Link>
        <Link className={plain} href="/notebook/">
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
