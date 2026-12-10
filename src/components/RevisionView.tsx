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
import { date } from './labels';
import { Chip, PageHeader } from './kit';
import { useNow, useProgress } from './providers';
import { OUTCOME_LABELS } from './revisionLabels';
import { card, chip, heading, link, muted, plain, primary, page } from './ui';

function start(repository: ProgressRepository, mode: SessionMode, minutes: number) {
  const now = Date.now();
  const { events } = repository.getSnapshot();
  const items = buildSession(CONTENT, events, now, mode, minutes);
  // Only recent sessions are of any use.
  const old = events.flatMap((e) => (e.type === 'session' ? [e] : [])).sort((a, b) => b.started - a.started).slice(19);
  void repository.forget(old.map((e) => e.id));
  void repository.record(sessionEvent(mode, minutes, items, now));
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
  const history = schedules(CONTENT, events)
    .flatMap((s) => s.history.map((review) => ({ ...review, skill: s.skill })))
    .sort((a, b) => b.at - a.at)
    .slice(0, 10);
  const weak = (Object.keys(CONCEPT_INFO) as ConceptId[]).filter(
    (c) => at.concepts[c].gap || at.concepts[c].status === 'needs_reinforcement' || at.revisions.some((r) => r.schedule.weak.includes(c)),
  );

  return (
    <div className={page}>
      <PageHeader title="Revision" eyebrow={`${formal.length + due.length} due now`} />

      <div className="grid items-start gap-6 lg:grid-cols-2">
      <div className="min-w-0 space-y-4">
      <Session />

      <section aria-labelledby="due" className="space-y-2" data-testid="due-now">
        <h2 id="due" className={heading}>
          Due now
        </h2>
        {!formal.length && !due.length && <p className={muted}>Nothing is due.</p>}
        <ul className="divide-y divide-line border-y border-line empty:hidden">
          {formal.map((a) => (
            <li key={a.key} className="py-3">
              <Link className={`font-medium ${link}`} href={a.href}>
                {a.title}
              </Link>
              <p>Formal check: it counts towards mastery of the area. About {a.minutes} minutes.</p>
              <p className={muted}>{a.observed}</p>
            </li>
          ))}
          {due.map((r) => (
            <li key={r.skill} className="py-3" data-testid={`due-${r.skill}`}>
              <span className="float-right">
                <Chip tone="warning">Due</Chip>
              </span>
              <Link className={`font-medium ${link}`} href={r.activity!.href}>
                {r.activity!.title}
              </Link>
              <p>
                {SKILL_NAMES[r.skill]} · {r.status === 'overdue' ? 'Overdue' : 'Due'} · about {r.activity!.minutes} minutes · Practice review: it
                does not change area mastery.
              </p>
              <p className={muted}>{r.activity!.reason}</p>
            </li>
          ))}
        </ul>
      </section>

      </div>
      <div className="min-w-0 space-y-4">
      <section aria-labelledby="upcoming" className="space-y-2" data-testid="upcoming">
        <h2 id="upcoming" className={heading}>
          Upcoming
        </h2>
        {!upcoming.length && !upcomingFormal.length && (
          <p className={muted}>
            {at.revisions.length ? 'Nothing further is scheduled until what is due has been reviewed.' : 'Nothing is scheduled yet. Solving a problem without help starts a schedule.'}
          </p>
        )}
        <ul className="divide-y divide-line border-y border-line empty:hidden [&>li]:py-2">
          {upcomingFormal.map((s) => (
            <li key={s.area}>
              {areaOf(s.area).title}: formal check opens {date(s.reviewDueAt!)} · about {MINUTES.review} minutes · counts towards mastery ·
              checks that it stayed with you
            </li>
          ))}
          {upcoming.map((r) => (
            <li key={r.skill} data-testid={`upcoming-${r.skill}`}>
              {SKILL_NAMES[r.skill]}: {date(r.dueAt)} · not due yet · about {MINUTES.revise} to {MINUTES.medium} minutes · practice review · {r.why}
            </li>
          ))}
        </ul>
        {exhausted.map((s) => (
          <p key={s.area}>
            {areaOf(s.area).title}: every formal retention check has been used. Your standing is kept; practice reviews continue.
          </p>
        ))}
      </section>

      <section aria-labelledby="weak" className="space-y-2" data-testid="weak-concepts">
        <h2 id="weak" className={heading}>
          Weak concepts
        </h2>
        {!weak.length && <p className={muted}>None identified.</p>}
        <ul className="divide-y divide-line border-y border-line empty:hidden [&>li]:py-2">
          {weak.map((c) => (
            <li key={c}>
              <Link className={link} href={`/learn/${CONCEPT_INFO[c].unit}/`}>
                {CONCEPTS[c]}
              </Link>{' '}
              · needs work · {at.concepts[c].gap ? 'missed in the diagnostic' : 'recent answers or a review went wrong'} · lesson about{' '}
              {MINUTES.lesson} minutes · practice
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="reviewed" className="space-y-2" data-testid="reviewed">
        <h2 id="reviewed" className={heading}>
          Recently reviewed
        </h2>
        {!history.length && <p className={muted}>No reviews yet.</p>}
        <ul className="divide-y divide-line border-y border-line empty:hidden [&>li]:py-2">
          {history.map((h) => (
            <li key={`${h.skill}:${h.at}`}>
              {date(h.at)} · {SKILL_NAMES[h.skill]} · {OUTCOME_LABELS[h.outcome]}
              {h.formal ? ' (formal check)' : ''} · next set for {date(h.nextDue)}
            </li>
          ))}
        </ul>
      </section>
      </div>
      </div>
    </div>
  );
}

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
      <section aria-labelledby="session" className={`${card} space-y-2 border-l-4 border-l-brand p-4`} data-testid="session">
        <h2 id="session" className={heading}>
          {session.mode === 'interview' ? 'Pre-interview session' : 'Revision session'}
        </h2>
        <p data-testid="session-progress">
          {done} of {items.length} done. Started {date(session.started)}; you can leave and come back.
        </p>
        <ol className="space-y-2">
          {items.map((i) => (
            <li key={i.key} data-testid="session-item" data-done={i.done}>
              <Link className={`font-medium ${link}`} href={i.href}>
                {i.title}
              </Link>{' '}
              <span className={muted}>{i.done ? '✓ Done' : `about ${i.minutes} min`}</span>
              <p className={muted}>{i.reason}</p>
            </li>
          ))}
        </ol>
        {!items.length && <p>There is nothing suitable to revise yet.</p>}
        <div className="flex flex-wrap gap-2">
          {next && (
            <Link className={primary} href={next.href}>
              {done ? 'Continue session' : 'Begin'}
            </Link>
          )}
          <button
            className={plain}
            onClick={() => void repository.record(sessionEvent(session.mode, session.minutes, session.items, session.started, true))}
          >
            {next ? 'End session' : 'Finish'}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="session" className={`${card} space-y-3 p-4`} data-testid="session">
      <h2 id="session" className={heading}>
        Revision session
      </h2>
      <fieldset className="flex flex-wrap gap-x-5 gap-y-1">
        <legend className="mb-1 font-medium">Purpose</legend>
        <label className="flex gap-2">
          <input type="radio" name="mode" checked={mode === 'revision'} onChange={() => setMode('revision')} />
          Keep things fresh
        </label>
        <label className="flex gap-2">
          <input type="radio" name="mode" checked={mode === 'interview'} onChange={() => setMode('interview')} />
          Revise before an interview
        </label>
      </fieldset>
      <fieldset>
        <legend className="mb-1 font-medium">Time available</legend>
        <div className="flex flex-wrap gap-1.5">
          {SESSION_LENGTHS.map((l) => (
            <button key={l.minutes} type="button" aria-pressed={minutes === l.minutes} className={chip(minutes === l.minutes)} onClick={() => setMinutes(l.minutes)}>
              {l.label}
            </button>
          ))}
        </div>
      </fieldset>
      {mode === 'interview' && (
        <p role="note">
          This puts recurring mistakes and weak areas first. It is not a mock interview, it covers only what this application teaches, in SQLite, and it
          cannot tell you whether you are ready. For a timed one, see <Link className={link} href="/interview/">Mock Interviews</Link>.
        </p>
      )}
      <button className={primary} onClick={() => start(repository, mode, minutes)}>
        Start session
      </button>
    </section>
  );
}
