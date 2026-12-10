'use client';

import Link from 'next/link';
import { CONTENT } from '../content';
import { AREAS, area, areaOfConcept as CONCEPT_AREA, conceptsOf, CONCEPTS, SKILL_NAMES } from '../content/curriculum';
import { conceptEvidence } from '../learning/concepts';
import { RULES } from '../learning/config';
import { records, skills, unitStatus, type Skill } from '../learning/evidence';
import { GOALS } from '../learning/interview';
import { outlook } from '../learning/plan';
import { preferencesFrom } from '../learning/preferences';
import { sessions } from '../learning/interview';
import { mistakes, needsAttention } from '../learning/mistakes';
import { situation } from '../learning/recommend';
import { Bar, PageHeader, SkillChip } from './kit';
import { CONCEPT_LABELS, date } from './labels';
import { useNow, useProgress } from './providers';
import { card, heading, link, muted, page } from './ui';

const title = (id: string) => CONTENT.exercises.find((e) => e.id === id)!.title;
const hours = RULES.reviewDelayMs / 3_600_000;

function explain(s: Skill): string {
  switch (s.state) {
    case 'not_assessed':
      return 'Nothing has been attempted yet.';
    case 'learning':
      return 'You have read or opened material but not submitted an answer.';
    case 'practising':
      return `${s.counted.length} of ${RULES.independentSolvesNeeded} unaided solves needed for the mastery challenge.`;
    case 'needs_reinforcement':
      return 'Recent attempts showed a gap. The recommended activities address it; afterwards your earlier evidence still counts.';
    case 'eligible':
      return s.masteryLeft.length
        ? 'You can take an unfamiliar mastery challenge.'
        : 'Every mastery challenge here has been used, so no new one can be offered. Your evidence is kept; repeating a problem is practice, not new proof.';
    case 'provisional':
      return `You passed a mastery challenge on ${date(s.provisionalAt!)}. A retention check opens ${date(s.reviewDueAt!)}.`;
    case 'revision_due':
      return s.reviewLeft.length
        ? 'A retention check is ready.'
        : 'Every retention check here has been used, so retention cannot be tested again yet. Your provisional mastery is kept.';
    case 'mastered':
      return `You solved an unfamiliar problem again on ${date(s.masteredAt!)}, at least ${hours} hours after provisional mastery.`;
  }
}

export default function ProgressView() {
  const { events } = useProgress();
  const now = useNow();
  const all = skills(CONTENT, events, now);
  const map = records(CONTENT, events);
  const concepts = conceptEvidence(CONTENT, events, map, all);
  const attempts = events.flatMap((e) => (e.type === 'attempt' ? [e] : [])).sort((a, b) => b.at - a.at).slice(0, 10);

  const solved = [...map.values()].filter((r) => r.solvedAt !== null);
  const lessons = CONTENT.units.filter((u) => unitStatus(CONTENT, events, u, all.find((s) => s.area === u.area)!, map) === 'done').length;
  const due = situation(CONTENT, events, now).revisions.filter((r) => r.activity).length;
  const attention = mistakes(CONTENT, events).filter((g) => needsAttention(g) && !g.archived).slice(0, 5);
  const interviews = sessions(events).filter((s) => s.end).length;
  const figures: [label: string, value: string, colour: string][] = [
    ['Lessons practised', `${lessons} / ${CONTENT.units.length}`, ''],
    ['Solved independently', String(solved.filter((r) => r.solvedUnaided).length), 'text-ok'],
    ['Solved with help', String(solved.filter((r) => !r.solvedUnaided).length), 'text-warn'],
    ['Reviews due', String(due), 'text-brand'],
  ];

  return (
    <div className={page}>
      <PageHeader eyebrow="Stored in this browser" title="Progress" intro="Only problems you solve without help count. This is a study guide, not a measure of ability." />

      <dl className="grid grid-cols-2 gap-4 border-b border-line pb-6 md:grid-cols-4">
        {figures.map(([label, value, colour]) => (
          <div key={label}>
            <dt className={`text-xs ${muted}`}>{label}</dt>
            <dd className={`font-heading text-[28px] font-semibold leading-[34px] tabular ${colour}`}>{value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="min-w-0">
      <h2 className={`mb-2 ${heading}`}>Mastery by topic</h2>
      <div className="divide-y divide-line border-y border-line">
      {AREAS.map((a) => {
        const s = all.find((x) => x.area === a.id)!;
        const assisted = [...map.values()].filter((r) => r.exercise.area === a.id && r.solvedAt !== null && !r.solvedUnaided);
        const units = CONTENT.units.filter((u) => u.area === a.id);
        const done = units.filter((u) => unitStatus(CONTENT, events, u, s, map) === 'done').length;
        return (
          <section key={a.id} aria-label={a.title} className="space-y-2 py-3" data-testid={`skill-${a.id}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">{a.title}</h3>
              <span data-testid={`state-${a.id}`}>
                <SkillChip state={s.state} testId="skill-state" />
              </span>
            </div>
            <Bar value={done} max={units.length} />
            <p className={`text-xs ${muted}`}>
              Lessons practised: {done} of {units.length} · Solved without help: {s.counted.length} ({RULES.independentSolvesNeeded} needed for the
              challenge){s.assisted > 0 && ` · Solved with help: ${s.assisted}`}
              {s.state === 'provisional' && s.reviewDueAt !== null && ` · Retention check opens ${date(s.reviewDueAt)}`}
            </p>
            <details data-testid={`concepts-${a.id}`}>
              <summary className="text-xs font-medium">Details</summary>
              <div className="mt-2 space-y-1">
                <p>{explain(s)}</p>
                {s.exhausted === 'mastery' && s.state !== 'eligible' && (
                  <p>Every mastery challenge here has been used, so no new one can be offered. Your evidence is kept and nothing needs resetting.</p>
                )}
                <p>Counted as independent: {s.counted.length ? s.counted.map(title).join(', ') : 'none yet'}.</p>
                <p>Solved with help (not counted): {assisted.length ? assisted.map((r) => r.exercise.title).join(', ') : 'none'}.</p>
                <p>
                  Ideas shown without help: {s.covered.length ? s.covered.map((c) => CONCEPTS[c]).join(', ') : 'none yet'}.
                  {s.missing.length > 0 && ` Still required: ${s.missing.map((c) => CONCEPTS[c]).join(', ')}.`}
                </p>
                {(Object.keys(SKILL_NAMES) as (keyof typeof SKILL_NAMES)[]).map((skillId) => {
                  const own = conceptsOf(skillId).filter((c) => CONCEPT_AREA(c) === a.id);
                  return own.length ? (
                    <div key={skillId}>
                      <p className="font-medium">{SKILL_NAMES[skillId]}</p>
                      <ul className="list-disc pl-5">
                        {own.map((c) => (
                          <li key={c} data-testid={`concept-${c}`}>
                            {CONCEPTS[c]}: {CONCEPT_LABELS[concepts[c].status]}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null;
                })}
                {s.reinforcement.map((r) => (
                  <p key={r.key}>
                    Reinforcing {r.concepts.map((c) => CONCEPTS[c]).join(', ')} after “{title(r.exerciseId)}”.
                  </p>
                ))}
              </div>
            </details>
          </section>
        );
      })}

      </div>
      </div>

      <section aria-labelledby="attention" className="min-w-0 space-y-2 lg:border-l lg:border-line lg:pl-8">
        <h2 id="attention" className={heading}>
          Needs attention
        </h2>
        {!attention.length && <p className={muted}>No recurring mistake right now.</p>}
        <ul className="divide-y divide-line border-y border-line empty:hidden">
          {attention.map((g) => (
            <li key={g.key}>
              <Link className="flex min-h-11 items-center justify-between gap-3 hover:text-brand" href="/notebook/">
                <span>{g.title}</span>
                <span className={`shrink-0 font-mono text-xs ${muted}`}>{g.distinct} wrong</span>
              </Link>
            </li>
          ))}
        </ul>
        <p>
          <Link className={link} href="/interview/">
            {interviews ? `Interview history (${interviews})` : 'Try a mock interview'}
          </Link>
        </p>
      </section>
      </div>

      <Goal />

      <section aria-labelledby="recent" className="border-t border-line pt-4">
        <h2 id="recent" className={heading}>
          Recent submissions
        </h2>
        {attempts.length === 0 && <p className={muted}>None yet.</p>}
        <ul>
          {attempts.map((e) => (
            <li key={e.id}>
              {date(e.at)} ·{' '}
              <Link className={link} href={`/exercise/${e.exerciseId}/`}>
                {map.get(e.exerciseId)?.exercise.title ?? e.exerciseId}
              </Link>{' '}
              · {e.verdict.replaceAll('_', ' ')}
            </li>
          ))}
        </ul>
      </section>

      <p>
        <Link className={link} href="/settings/">
          Back up, restore or reset your data in Settings
        </Link>
      </p>
    </div>
  );
}

/** The goal and deadline, with a rough view of what is left. Collapsed: it is reference, not a next step. */
function Goal() {
  const { events } = useProgress();
  const now = useNow();
  const view = outlook(CONTENT, events, now);
  const { goal, deadline, minutes } = preferencesFrom(events);
  const fits = { yes: 'fits', partly: 'only partly fits', no: 'will probably not be reached' };

  return (
    <details className={`${card} p-5`} data-testid="goal">
      <summary className="cursor-pointer font-medium">Goal and deadline</summary>
      <div className="mt-2 space-y-2">
        <p>
          {goal ? GOALS[goal] : 'No goal set'} · {minutes} minutes a day ·{' '}
          {view.daysLeft === null ? 'no deadline' : view.daysLeft < 0 ? `the date ${deadline} has passed` : `${view.daysLeft} days until ${deadline}`}
        </p>
        {view.daysLeft !== null && view.daysLeft < 0 && <p className="font-medium">Set a new date, or remove it, in Settings.</p>}
        {view.daysLeft !== null && view.daysLeft >= 0 && (
          <div data-testid="outlook" className="space-y-1">
            <p>
              Rough estimate: about {view.neededMinutes} minutes of work remain, and you have about {view.availableMinutes}. Taken in order:
            </p>
            <ul>
              {view.areas.map((a) => (
                <li key={a.area}>
                  {area(a.area).title}: {a.minutes ? `about ${a.minutes} min, ${fits[a.fits]}` : 'no required work left'}
                </li>
              ))}
            </ul>
            {view.daysLeft <= RULES.closeDeadlineDays && <p className={muted}>With little time left, optional lessons are put last.</p>}
          </div>
        )}
        <p className={muted}>This application cannot tell you that you are ready for an interview.</p>
        <p>Not covered: {view.notCovered.join(', ')}.</p>
        <p className="flex flex-wrap gap-x-4">
          <Link className={link} href="/settings/">
            Change preferences
          </Link>
          <Link className={link} href="/diagnostic/">
            Diagnostic
          </Link>
        </p>
      </div>
    </details>
  );
}
