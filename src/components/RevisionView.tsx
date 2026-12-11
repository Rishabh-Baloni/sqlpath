'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CONTENT } from '../content';
import { area as areaOf, CONCEPT_INFO, CONCEPTS, SKILL_NAMES, type ConceptId } from '../content/curriculum';
import { MINUTES } from '../learning/config';
import { activities, situation } from '../learning/recommend';
import { schedules } from '../learning/schedule';
import { buildSession, openSession, sessionEvent, sessionProgress, SESSION_LENGTHS, suggestSession, type SessionMode } from '../learning/sessions';
import type { ProgressRepository } from '../storage/repository';
import { Icon, type IconName } from './icons';
import { Chip, PageHeader } from './kit';
import { date, OUTCOME_LABELS } from './labels';
import { useNow, useProgress } from './providers';
import { card, heading, link, muted, page, plain, primary } from './ui';

function start(repository: ProgressRepository, mode: SessionMode, minutes: number) {
  const now = Date.now();
  const { events } = repository.getSnapshot();
  const items = buildSession(CONTENT, events, now, mode, minutes);
  // Only recent sessions are of any use.
  const old = events.flatMap((e) => (e.type === 'session' ? [e] : [])).sort((a, b) => b.started - a.started).slice(19);
  void repository.forget(old.map((e) => e.id));
  void repository.record(sessionEvent(mode, minutes, items, now));
}

const WEEK = 7 * 24 * 3_600_000;
const title = (id: string) => CONTENT.exercises.find((e) => e.id === id)?.title ?? 'Removed exercise';

/** A row whose title link covers the whole of it, so there is one link and a large target. */
const row = 'group relative rounded-md border border-line px-3 py-2 transition-colors hover:border-brand hover:bg-low';
const stretched = 'text-sm font-semibold after:absolute after:inset-0 group-hover:text-brand';
const meta = `text-xs ${muted}`;

const Action = ({ children }: { children: React.ReactNode }) => (
  <span aria-hidden="true" className="flex shrink-0 items-center gap-1 text-xs font-semibold text-brand">
    {children}
    <Icon name="arrow" size={13} />
  </span>
);

function Empty({ icon, head, children }: { icon: IconName; head: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1.5 px-3 py-5 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-low text-brand">
        <Icon name={icon} size={20} />
      </span>
      <p className="text-sm font-semibold">{head}</p>
      <p className={`max-w-sm text-[13px] ${muted}`}>{children}</p>
    </div>
  );
}

function Panel({ id, heading: text, testId, children }: { id: string; heading: string; testId?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className={`${card} flex min-w-0 flex-col gap-3 p-4`} data-testid={testId}>
      <h2 id={id} className={heading}>
        {text}
      </h2>
      {children}
    </section>
  );
}

export default function RevisionView() {
  const { events } = useProgress();
  const now = useNow();
  const at = situation(CONTENT, events, now);
  const formal = activities(CONTENT, events, now, at).filter((a) => a.kind === 'review');
  const due = at.revisions.filter((r) => r.activity);
  const upcoming = at.revisions.filter((r) => r.status === 'upcoming');
  const upcomingFormal = at.skills.filter((s) => s.reviewDueAt !== null && s.reviewDueAt > now && s.reviewLeft.length);
  const exhausted = at.skills.filter((s) => s.exhausted === 'review');
  const allReviews = schedules(CONTENT, events)
    .flatMap((s) => s.history.map((review) => ({ ...review, skill: s.skill })))
    .sort((a, b) => b.at - a.at);
  const history = allReviews.slice(0, 10);
  const weak = (Object.keys(CONCEPT_INFO) as ConceptId[]).filter(
    (c) => at.concepts[c].gap || at.concepts[c].status === 'needs_reinforcement' || at.revisions.some((r) => r.schedule.weak.includes(c)),
  );
  const dueCount = formal.length + due.length;
  const upcomingCount = upcoming.length + upcomingFormal.length;
  const practised = events.some((e) => e.type === 'attempt' || e.type === 'diagnostic');

  const figures: [string, number, string, IconName][] = [
    ['Due now', dueCount, 'Ready to review', 'clock'],
    ['Upcoming', upcomingCount, 'Scheduled for later', 'history'],
    ['Weak concepts', weak.length, 'Need more practice', 'target'],
    ['Reviewed', allReviews.filter((r) => r.at > now - WEEK).length, 'In the last 7 days', 'check'],
  ];

  return (
    <div className={page}>
      <PageHeader title="Revision" eyebrow="Keep your SQL skills fresh" />

      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="revision-figures">
        {figures.map(([label, value, caption, icon]) => (
          <li key={label} className={`${card} flex items-center gap-3 p-3`}>
            <span className="hidden h-10 w-10 shrink-0 place-items-center rounded-md bg-low text-brand sm:grid">
              <Icon name={icon} size={20} />
            </span>
            <div className="min-w-0">
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-heading text-2xl font-bold leading-7 tabular">{value}</span>
                <span className="text-[13px] font-semibold">{label}</span>
              </p>
              <p className={meta}>{caption}</p>
            </div>
          </li>
        ))}
      </ul>

      {/* Each pair of cards shares a row, so their tops and bottoms line up. */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Session />

        <Panel id="schedule" heading="Review schedule">
          {!dueCount && !upcomingCount ? (
            <div data-testid="due-now" className="flex flex-1 flex-col">
              <div data-testid="upcoming" className="flex flex-1 flex-col">
                <Empty icon="history" head="Nothing is scheduled yet">
                  Solving a problem without help starts a review schedule, and each review comes back after a longer gap.
                </Empty>
              </div>
            </div>
          ) : (
            <>
              <div data-testid="due-now" className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-soft">Due now</h3>
                {!dueCount && <p className={`text-[13px] ${muted}`}>Nothing is due.</p>}
                <ul className="space-y-2 empty:hidden">
                  {formal.map((a) => {
                    const opened = at.skills.find((s) => s.area === a.areaId)?.reviewDueAt;
                    return (
                      <li key={a.key} className={row}>
                        <div className="flex items-start justify-between gap-2">
                          <Link className={stretched} href={a.href}>
                            {a.title}
                          </Link>
                          <Action>Start check</Action>
                        </div>
                        <p className={meta}>
                          {a.areaId && `${areaOf(a.areaId).title} · `}
                          {opened != null && `Open since ${date(opened)} · `}about {a.minutes} min
                        </p>
                        <p className={meta}>Formal check: it counts towards mastery of the area. {a.observed}</p>
                      </li>
                    );
                  })}
                  {due.map((r) => (
                    <li key={r.skill} className={row} data-testid={`due-${r.skill}`}>
                      <div className="flex items-start justify-between gap-2">
                        <Link className={stretched} href={r.activity!.href}>
                          {r.activity!.title}
                        </Link>
                        <Action>Review</Action>
                      </div>
                      <p className={`flex flex-wrap items-center gap-x-1.5 gap-y-1 ${meta}`}>
                        <Chip tone="warning">{r.status === 'overdue' ? 'Overdue' : 'Due'}</Chip>
                        {SKILL_NAMES[r.skill]} · since {date(r.dueAt)} · about {r.activity!.minutes} min
                      </p>
                      <p className={meta}>{r.activity!.reason} Practice review: it does not change area mastery.</p>
                    </li>
                  ))}
                </ul>
              </div>

              <div data-testid="upcoming" className="space-y-2 border-t border-line pt-3">
                <h3 className="text-xs font-bold uppercase tracking-wide text-soft">Upcoming</h3>
                {!upcomingCount && <p className={`text-[13px] ${muted}`}>Nothing further is scheduled until what is due has been reviewed.</p>}
                <ul className="divide-y divide-line empty:hidden [&>li]:py-1.5">
                  {upcomingFormal.map((s) => (
                    <li key={s.area}>
                      <p className="text-sm font-semibold">{areaOf(s.area).title}: formal check opens {date(s.reviewDueAt!)}</p>
                      <p className={meta}>About {MINUTES.review} min · counts towards mastery · checks that it stayed with you</p>
                    </li>
                  ))}
                  {upcoming.map((r) => (
                    <li key={r.skill} data-testid={`upcoming-${r.skill}`}>
                      <p className="text-sm font-semibold">
                        {SKILL_NAMES[r.skill]}: {date(r.dueAt)}
                      </p>
                      <p className={meta}>
                        Practice review, not due yet · about {MINUTES.revise} to {MINUTES.medium} min · {r.why}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
          {exhausted.map((s) => (
            <p key={s.area} className="text-[13px]">
              {areaOf(s.area).title}: every formal retention check has been used. Your standing is kept; practice reviews continue.
            </p>
          ))}
          <p className="mt-auto text-[13px]">
            <Link className={link} href="/practice/">
              Open the Exercise Library
            </Link>
          </p>
        </Panel>

        <Panel id="weak" heading="Weak concepts" testId="weak-concepts">
          {!weak.length ? (
            <Empty icon="target" head={practised ? 'No weak areas identified' : 'Not enough practice yet'}>
              {practised
                ? 'Nothing in your work so far points to a weak area.'
                : 'Weak areas appear once your answers or the diagnostic show where something is not secure.'}
            </Empty>
          ) : (
            <ul className="space-y-2">
              {weak.map((c) => (
                <li key={c} className={`${row} flex items-start justify-between gap-2`}>
                  <div className="min-w-0">
                    <Link className={stretched} href={`/learn/${CONCEPT_INFO[c].unit}/`}>
                      {CONCEPTS[c]}
                    </Link>
                    <p className={meta}>{at.concepts[c].gap ? 'Missed in the diagnostic' : 'Recent answers or a review went wrong'}</p>
                  </div>
                  <Action>Lesson, {MINUTES.lesson} min</Action>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel id="reviewed" heading="Recently reviewed" testId="reviewed">
          {!history.length ? (
            <Empty icon="check" head="No reviews yet">
              Your completed reviews and how they went will appear here.
            </Empty>
          ) : (
            <ul className="divide-y divide-line [&>li]:py-2">
              {history.map((h) => (
                <li key={`${h.skill}:${h.at}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <Link className={`text-sm font-semibold ${link}`} href={`/exercise/${h.exerciseId}/`}>
                      {title(h.exerciseId)}
                    </Link>
                    <span className={meta}>{date(h.at)}</span>
                  </div>
                  <p className={`text-xs font-semibold ${h.outcome === 'failed' ? 'text-bad' : h.outcome === 'assisted' ? 'text-warn' : 'text-ok'}`}>
                    {OUTCOME_LABELS[h.outcome]}
                    {h.formal ? ' (formal check)' : ''}
                  </p>
                  <p className={meta}>
                    {SKILL_NAMES[h.skill]} · next set for {date(h.nextDue)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

const PURPOSES: [SessionMode, string, string][] = [
  ['revision', 'Keep skills fresh', 'Due reviews come first'],
  ['interview', 'Interview preparation', 'Mistakes and weak areas first'],
];

const option = (on: boolean) =>
  `relative cursor-pointer rounded-md border px-3 py-2 transition duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand ${on ? 'border-brand bg-low ring-1 ring-brand' : 'border-line bg-paper hover:border-brand hover:bg-low'}`;
const radio = 'absolute inset-0 h-full w-full cursor-pointer opacity-0';

function Session() {
  const { repository, events } = useProgress();
  const now = useNow();
  const at = situation(CONTENT, events, now);
  const suggested = suggestSession(at.preferences.minutes, at.close);
  const [mode, setMode] = useState<SessionMode>(suggested.mode);
  const [minutes, setMinutes] = useState(suggested.minutes);
  const session = openSession(events);

  if (session) {
    const items = sessionProgress(CONTENT, events, session);
    const next = items.find((i) => !i.done);
    const done = items.filter((i) => i.done).length;
    return (
      <Panel id="session" heading={session.mode === 'interview' ? 'Pre-interview session' : 'Revision session'} testId="session">
        <p className={`text-[13px] ${muted}`} data-testid="session-progress">
          {done} of {items.length} done. Started {date(session.started)}; you can leave and come back.
        </p>
        {!next && items.length > 0 && (
          <div className="flex items-center gap-3 rounded-md border-l-4 border-ok bg-ok-bg px-4 py-3 text-ok-ink">
            <Icon name="check" size={22} />
            <p>
              <span className="block font-heading text-base font-bold">Session checklist complete</span>
              <span className="text-[13px]">
                {done} of {items.length} items done. Finish to close the session.
              </span>
            </p>
          </div>
        )}
        <ol className="space-y-2">
          {items.map((i) => (
            <li key={i.key} className={row} data-testid="session-item" data-done={i.done}>
              <div className="flex items-start justify-between gap-2">
                <Link className={stretched} href={i.href}>
                  {i.title}
                </Link>
                {i.done ? <Chip tone="success">✓ Done</Chip> : <span className={`shrink-0 ${meta}`}>about {i.minutes} min</span>}
              </div>
              <p className={meta}>{i.reason}</p>
            </li>
          ))}
        </ol>
        {!items.length && <p className="text-sm">There is nothing suitable to revise yet.</p>}
        <div className="mt-auto flex gap-2">
          {next && (
            <Link className={`flex-1 ${primary}`} href={next.href}>
              {done ? 'Continue session' : 'Begin'}
            </Link>
          )}
          <button
            className={next ? plain : `flex-1 ${primary}`}
            onClick={() => void repository.record(sessionEvent(session.mode, session.minutes, session.items, session.started, true))}
          >
            {next ? 'End session' : 'Finish'}
          </button>
        </div>
      </Panel>
    );
  }

  // What a session would hold now; an empty one is not started.
  const available = buildSession(CONTENT, events, now, mode, minutes).length > 0;

  return (
    <Panel id="session" heading="Start a revision session" testId="session">
      <fieldset>
        <legend className="mb-1.5 text-xs font-semibold text-soft">Purpose</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {PURPOSES.map(([id, label, note]) => (
            <label key={id} className={option(mode === id)}>
              <input type="radio" name="mode" className={radio} checked={mode === id} onChange={() => setMode(id)} />
              <span className="block text-sm font-semibold">{label}</span>
              <span className={`block ${meta}`}>{note}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-1.5 text-xs font-semibold text-soft">Time available</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {SESSION_LENGTHS.map((l) => (
            <label key={l.minutes} className={`${option(minutes === l.minutes)} text-center`}>
              <input type="radio" name="time" className={radio} checked={minutes === l.minutes} onChange={() => setMinutes(l.minutes)} />
              <span className="block text-sm font-semibold">{l.label.split(' ')[0]}</span>
              <span className={`block whitespace-nowrap ${meta}`}>about {l.minutes} min</span>
            </label>
          ))}
        </div>
      </fieldset>
      {mode === 'interview' && (
        <p role="note" className={meta}>
          This is not a mock interview, covers only what this application teaches, in SQLite, and cannot tell you whether you are ready. For a timed one,
          see <Link className={link} href="/interview/">Mock Interviews</Link>.
        </p>
      )}
      <div className="mt-auto space-y-2">
        {!available && (
          <p role="note" data-testid="no-session" className="rounded-md bg-warn-bg p-2.5 text-[13px] text-warn-ink">
            There is nothing to revise yet: a session is built from ideas you have already practised. Solve a few{' '}
            <Link className="underline" href="/practice/">exercises</Link> first.
          </p>
        )}
        <button className={`w-full ${primary}`} disabled={!available} onClick={() => start(repository, mode, minutes)}>
          Start revision session
        </button>
      </div>
    </Panel>
  );
}
