'use client';

import Link from 'next/link';
import { Fragment, useState } from 'react';
import { CONTENT } from '../content';
import { AREAS, areaOfConcept as CONCEPT_AREA, conceptsOf, CONCEPTS, SKILL_NAMES } from '../content/curriculum';
import { conceptEvidence } from '../learning/concepts';
import { RULES } from '../learning/config';
import { records, skills, unitStatus, type Skill } from '../learning/evidence';
import { sessions } from '../learning/interview';
import { mistakes, needsAttention } from '../learning/mistakes';
import { situation } from '../learning/recommend';
import { Icon } from './icons';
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

const th = 'px-2 py-2 sm:px-3 text-left font-mono text-[11px] font-medium uppercase tracking-wide text-soft';

export default function ProgressView() {
  const { events } = useProgress();
  const now = useNow();
  const [open, setOpen] = useState<string | null>(null);
  const all = skills(CONTENT, events, now);
  const map = records(CONTENT, events);
  const concepts = conceptEvidence(CONTENT, events, map, all);
  const attempts = events.flatMap((e) => (e.type === 'attempt' ? [e] : [])).sort((a, b) => b.at - a.at).slice(0, 6);

  const solved = [...map.values()].filter((r) => r.solvedAt !== null);
  const topics = AREAS.map((a) => {
    const s = all.find((x) => x.area === a.id)!;
    const units = CONTENT.units.filter((u) => u.area === a.id);
    return { ...a, s, lessons: units.length, done: units.filter((u) => unitStatus(CONTENT, events, u, s, map) === 'done').length };
  });
  const lessonsDone = topics.reduce((sum, t) => sum + t.done, 0);
  const due = situation(CONTENT, events, now).revisions.filter((r) => r.activity).length;
  const attention = mistakes(CONTENT, events).filter((g) => needsAttention(g) && !g.archived).slice(0, 5);
  const interviews = sessions(events).filter((s) => s.end).length;
  const figures: [label: string, value: string, colour: string][] = [
    ['Lessons completed', `${lessonsDone}/${CONTENT.units.length}`, ''],
    ['Independent solves', String(solved.filter((r) => r.solvedUnaided).length), 'text-ok'],
    ['Assisted solves', String(solved.filter((r) => !r.solvedUnaided).length), 'text-warn'],
    ['Reviews due', String(due), 'text-brand'],
  ];

  return (
    <div className={page}>
      <PageHeader title="Progress" />

      <dl className="grid grid-cols-4 gap-2 md:gap-3">
        {figures.map(([label, value, colour]) => (
          <div key={label} className={`${card} flex flex-col-reverse justify-end px-2 py-2 md:flex-row-reverse md:items-center md:gap-3 md:px-4`}>
            <dt className={`text-[11px] leading-4 md:text-[13px] ${muted}`}>{label}</dt>
            <dd className={`font-heading text-xl font-semibold tabular md:text-[26px] ${colour}`}>{value}</dd>
          </div>
        ))}
      </dl>

      <div className={`${card} overflow-hidden`}>
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">Mastery by topic. Select a topic to see its evidence.</caption>
          <thead className="border-b border-line bg-low">
            <tr>
              <th scope="col" className={th}>Topic</th>
              <th scope="col" className={`${th} hidden sm:table-cell`}>Lessons</th>
              <th scope="col" className={`${th} hidden w-1/4 sm:table-cell`}>
                <span className="sr-only">Lesson completion</span>
              </th>
              <th scope="col" className={th}>Mastery</th>
            </tr>
          </thead>
          {topics.map(({ id, title: name, s, lessons, done }) => {
            const expanded = open === id;
            const assisted = [...map.values()].filter((r) => r.exercise.area === id && r.solvedAt !== null && !r.solvedUnaided);
            return (
              <tbody key={id} className="border-b border-line last:border-b-0" data-testid={`skill-${id}`}>
                <tr className="cursor-pointer hover:bg-low" onClick={() => setOpen(expanded ? null : id)}>
                  <th scope="row" className="px-2 py-1.5 text-left font-semibold sm:px-3">
                    <button type="button" aria-expanded={expanded} aria-controls={`evidence-${id}`} className="flex min-h-11 items-center gap-1.5 text-left md:min-h-7">
                      <Icon name="chevronRight" size={14} className={`shrink-0 text-soft transition-transform ${expanded ? 'rotate-90' : ''}`} />
                      <span>
                        {name}
                        <span className={`block font-mono text-xs font-normal sm:hidden ${muted}`}>{done}/{lessons} lessons</span>
                      </span>
                    </button>
                  </th>
                  <td className="hidden px-3 font-mono text-xs tabular sm:table-cell">{done}/{lessons}</td>
                  <td className="hidden px-3 sm:table-cell">
                    <Bar value={done} max={lessons} />
                  </td>
                  <td className="px-2 py-1 max-sm:[&_span]:whitespace-normal sm:px-3">
                    <span data-testid={`state-${id}`}>
                      <SkillChip state={s.state} testId="skill-state" />
                    </span>
                    {s.state === 'provisional' && s.reviewDueAt !== null && (
                      <span className={`block text-xs ${muted}`}>Retention check opens {date(s.reviewDueAt)}</span>
                    )}
                  </td>
                </tr>
                <tr id={`evidence-${id}`} hidden={!expanded} data-testid={`concepts-${id}`}>
                  <td colSpan={4} className="bg-low px-4 py-3 text-[13px]">
                    <p className="font-medium">
                      Solved without help: {s.counted.length} of {RULES.independentSolvesNeeded}
                      {s.assisted > 0 && ` · With help: ${s.assisted}`}
                    </p>
                    <p className={muted}>{explain(s)}</p>
                    {s.exhausted === 'mastery' && s.state !== 'eligible' && (
                      <p>Every mastery challenge here has been used, so no new one can be offered. Your evidence is kept and nothing needs resetting.</p>
                    )}
                    <div className="mt-2 grid gap-x-8 gap-y-2 md:grid-cols-2 lg:grid-cols-3">
                      <div className="space-y-1">
                        <p>Counted as independent: {s.counted.length ? s.counted.map(title).join(', ') : 'none yet'}.</p>
                        <p>Solved with help (not counted): {assisted.length ? assisted.map((r) => r.exercise.title).join(', ') : 'none'}.</p>
                        <p>
                          Ideas shown without help: {s.covered.length ? s.covered.map((c) => CONCEPTS[c]).join(', ') : 'none yet'}.
                          {s.missing.length > 0 && ` Still required: ${s.missing.map((c) => CONCEPTS[c]).join(', ')}.`}
                        </p>
                        {s.reinforcement.map((r) => (
                          <p key={r.key}>
                            Reinforcing {r.concepts.map((c) => CONCEPTS[c]).join(', ')} after “{title(r.exerciseId)}”.
                          </p>
                        ))}
                      </div>
                      {(Object.keys(SKILL_NAMES) as (keyof typeof SKILL_NAMES)[]).map((skillId) => {
                        const own = conceptsOf(skillId).filter((c) => CONCEPT_AREA(c) === id);
                        return (
                          <Fragment key={skillId}>
                            {own.length > 0 && (
                              <div>
                                <p className="font-semibold">{SKILL_NAMES[skillId]}</p>
                                <ul>
                                  {own.map((c) => (
                                    <li key={c} data-testid={`concept-${c}`}>
                                      {CONCEPTS[c]}: <span className={muted}>{CONCEPT_LABELS[concepts[c].status]}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </Fragment>
                        );
                      })}
                    </div>
                  </td>
                </tr>
              </tbody>
            );
          })}
        </table>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="focus" className={`${card} p-4`}>
          <h2 id="focus" className={heading}>
            Focus areas
          </h2>
          {attention.length ? (
            <ul className="divide-y divide-line">
              {attention.map((g) => (
                <li key={g.key}>
                  <Link className="flex min-h-11 items-center justify-between gap-3 hover:text-brand md:min-h-9" href="/notebook/">
                    <span>{g.title}</span>
                    <span className={`shrink-0 font-mono text-xs ${muted}`}>{g.distinct} wrong</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className={`mt-2 ${muted}`}>Nothing to focus on yet. Mistakes that keep coming back will appear here.</p>
          )}
        </section>

        <section aria-labelledby="recent" className={`${card} p-4`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="recent" className={heading}>
              Recent activity
            </h2>
            <Link className={`text-[13px] ${link}`} href="/interview/">
              {interviews ? `Interview history (${interviews})` : 'Try a mock interview'}
            </Link>
          </div>
          {attempts.length ? (
            <ul className="divide-y divide-line">
              {attempts.map((e) => (
                <li key={e.id} className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 md:min-h-9">
                  <Link className="hover:text-brand" href={`/exercise/${e.exerciseId}/`}>
                    {map.get(e.exerciseId)?.exercise.title ?? e.exerciseId}
                  </Link>
                  <span className={`font-mono text-xs ${muted}`}>
                    {e.verdict.replaceAll('_', ' ')} · {date(e.at)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={`mt-2 ${muted}`}>
              No submissions yet.{' '}
              <Link className={link} href="/practice/">
                Start practising
              </Link>
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
