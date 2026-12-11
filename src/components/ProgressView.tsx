'use client';

import Link from 'next/link';
import { Fragment, useState, type ReactNode } from 'react';
import { CONTENT } from '../content';
import { AREAS, areaOfConcept as CONCEPT_AREA, conceptsOf, CONCEPTS, SKILL_NAMES } from '../content/curriculum';
import { conceptEvidence } from '../learning/concepts';
import { RULES } from '../learning/config';
import { records, skills, unitStatus, type Skill } from '../learning/evidence';
import { sessions } from '../learning/interview';
import { mistakes, needsAttention } from '../learning/mistakes';
import { situation } from '../learning/recommend';
import { Icon, type IconName } from './icons';
import { Bar, PageHeader, SkillChip } from './kit';
import { CONCEPT_LABELS, date, SKILL_LABELS } from './labels';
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

const th = 'px-2 py-2 sm:px-4 text-left font-mono text-[11px] font-medium uppercase tracking-wide text-soft';
const row = 'flex min-h-11 items-center gap-3 border-t border-line text-sm hover:text-brand md:min-h-10';
const action = 'inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand hover:underline md:min-h-8';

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
  const figures: [label: string, value: string, icon: IconName, colour: string][] = [
    ['Lessons completed', `${lessonsDone}/${CONTENT.units.length}`, 'book', 'text-brand'],
    ['Independent solves', String(solved.filter((r) => r.solvedUnaided).length), 'check', 'text-ok'],
    ['Assisted solves', String(solved.filter((r) => !r.solvedUnaided).length), 'bulb', 'text-warn'],
    ['Reviews due', String(due), 'history', 'text-brand'],
  ];

  return (
    <div className={page}>
      <PageHeader title="Progress" />

      <ul className="grid grid-cols-4 gap-2 md:gap-4">
        {figures.map(([label, value, icon, colour]) => (
          <li key={label} className={`${card} flex flex-col items-start gap-2 p-2.5 md:flex-row md:items-center md:gap-3.5 md:px-4 md:py-3`}>
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-md bg-low md:h-11 md:w-11 ${colour}`}>
              <Icon name={icon} size={20} />
            </span>
            <div className="min-w-0">
              <p className="font-heading text-2xl font-bold leading-8 tabular md:text-[34px] md:leading-10">{value}</p>
              <p className={`text-[11px] leading-4 md:text-[13px] ${muted}`}>{label}</p>
            </div>
          </li>
        ))}
      </ul>

      <section aria-labelledby="topics" className="space-y-2">
      <h2 id="topics" className={heading}>
        Topic progress
      </h2>
      <div className={`${card} overflow-hidden`}>
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">Mastery by topic. Select a topic to see its evidence.</caption>
          <thead className="border-b border-line bg-low">
            <tr>
              <th scope="col" className={`${th} sm:w-[36%]`}>Topic</th>
              <th scope="col" className={`${th} hidden sm:table-cell sm:w-[12%]`}>Lessons</th>
              <th scope="col" className={`${th} hidden sm:table-cell sm:w-[28%]`}>Progress</th>
              <th scope="col" className={`${th} sm:w-[24%]`}>Mastery</th>
            </tr>
          </thead>
          {topics.map(({ id, title: name, s, lessons, done }) => {
            const expanded = open === id;
            const assisted = [...map.values()].filter((r) => r.exercise.area === id && r.solvedAt !== null && !r.solvedUnaided);
            return (
              <tbody key={id} className="border-b border-line last:border-b-0" data-testid={`skill-${id}`}>
                <tr className="group cursor-pointer transition-colors hover:bg-low hover:shadow-[inset_3px_0_0_var(--color-brand)]" onClick={() => setOpen(expanded ? null : id)}>
                  <th scope="row" className="px-2 py-0.5 text-left font-semibold group-hover:text-brand sm:px-4">
                    <button type="button" aria-expanded={expanded} aria-controls={`evidence-${id}`} className="flex min-h-11 items-center gap-1.5 text-left md:min-h-7">
                      <Icon name="chevronRight" size={14} className={`shrink-0 text-soft transition-transform ${expanded ? 'rotate-90' : ''}`} />
                      <span>
                        {name}
                        <span className={`block font-mono text-xs font-normal sm:hidden ${muted}`}>{done}/{lessons} lessons</span>
                      </span>
                    </button>
                  </th>
                  <td className="hidden px-4 font-mono text-[13px] tabular sm:table-cell">{done}/{lessons}</td>
                  <td className="hidden px-4 sm:table-cell">
                    <div className="max-w-52">
                      <Bar value={done} max={lessons} />
                    </div>
                  </td>
                  <td className="px-2 py-0.5 max-sm:[&_span]:whitespace-normal sm:px-4">
                    <span data-testid={`state-${id}`}>
                      {s.state === 'not_assessed' ? (
                        <span data-testid="skill-state" className={`!whitespace-nowrap text-[13px] sm:pl-2.5 ${muted}`}>
                          {SKILL_LABELS.not_assessed}
                        </span>
                      ) : (
                        <SkillChip state={s.state} testId="skill-state" />
                      )}
                    </span>
                    {s.state === 'provisional' && s.reviewDueAt !== null && (
                      <span className={`block text-xs ${muted}`}>Retention check opens {date(s.reviewDueAt)}</span>
                    )}
                  </td>
                </tr>
                <tr id={`evidence-${id}`} hidden={!expanded} data-testid={`concepts-${id}`}>
                  <td colSpan={4} className="space-y-3 bg-low px-4 py-4 text-sm leading-6">
                    <div>
                      <p className="font-semibold">
                        Solved without help: {s.counted.length} of {RULES.independentSolvesNeeded}
                        {s.assisted > 0 && ` · With help: ${s.assisted}`}
                      </p>
                      <p className={muted}>{explain(s)}</p>
                      {s.exhausted === 'mastery' && s.state !== 'eligible' && (
                        <p>Every mastery challenge here has been used, so no new one can be offered. Your evidence is kept and nothing needs resetting.</p>
                      )}
                    </div>
                    <dl className="grid gap-2 md:grid-cols-3">
                      {[
                        ['Counted as independent', s.counted.length ? s.counted.map(title).join(', ') : 'none yet'],
                        ['Solved with help (not counted)', assisted.length ? assisted.map((r) => r.exercise.title).join(', ') : 'none'],
                        ['Ideas shown without help', s.covered.length ? s.covered.map((c) => CONCEPTS[c]).join(', ') : 'none yet'],
                        ...(s.missing.length ? [['Still required', s.missing.map((c) => CONCEPTS[c]).join(', ')]] : []),
                        ...s.reinforcement.map((r) => [`Reinforcing after “${title(r.exerciseId)}”`, r.concepts.map((c) => CONCEPTS[c]).join(', ')]),
                      ].map(([label, value]) => (
                        <div key={label} className="rounded-md border border-line bg-paper px-3 py-2">
                          <dt className={`text-xs font-semibold ${muted}`}>{label}</dt>
                          <dd>{value}</dd>
                        </div>
                      ))}
                    </dl>
                    <div className="grid items-start gap-2 md:grid-cols-2 lg:grid-cols-3">
                      {(Object.keys(SKILL_NAMES) as (keyof typeof SKILL_NAMES)[]).map((skillId) => {
                        const own = conceptsOf(skillId).filter((c) => CONCEPT_AREA(c) === id);
                        return (
                          <Fragment key={skillId}>
                            {own.length > 0 && (
                              <div className="rounded-md border border-line bg-paper px-3 py-2">
                                <p className="border-b border-line pb-1 font-semibold">{SKILL_NAMES[skillId]}</p>
                                <ul className="divide-y divide-line">
                                  {own.map((c) => (
                                    <li key={c} data-testid={`concept-${c}`} className="flex flex-wrap justify-between gap-x-3 py-1">
                                      <span>{CONCEPTS[c]}<span className="sr-only">: </span></span>
                                      <span className={`text-xs font-semibold ${concepts[c].status === 'needs_reinforcement' ? 'text-bad' : concepts[c].status === 'demonstrated' || concepts[c].status === 'strong' ? 'text-ok' : muted}`}>
                                        {CONCEPT_LABELS[concepts[c].status]}
                                      </span>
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
      </section>

      <div className="grid items-start gap-4 md:grid-cols-2">
        <Panel
          id="focus"
          title="Focus areas"
          icon="target"
          aside={attention.length > 0 && <Link className={`text-[13px] ${link}`} href="/notebook/">Mistake notebook</Link>}
        >
          {due > 0 && (
            <Link className={row} href="/revision/">
              <Icon name="history" size={16} />
              <span className="mr-auto">
                {due} {due === 1 ? 'review' : 'reviews'} due
              </span>
              <Icon name="arrow" size={16} />
            </Link>
          )}
          {attention.map((g) => (
            <Link key={g.key} className={row} href="/notebook/">
              <Icon name="wrench" size={16} />
              <span className="mr-auto">{g.title}</span>
              <span className={`shrink-0 font-mono text-xs ${muted}`}>{g.distinct} wrong</span>
              <Icon name="arrow" size={16} />
            </Link>
          ))}
          {!due && !attention.length && <Empty text="No recurring mistakes." href="/practice/" label="Practise exercises" />}
        </Panel>

        <Panel
          id="recent"
          title="Recent activity"
          icon="clock"
          aside={<Link className={`text-[13px] ${link}`} href="/interview/">{interviews ? `Interview history (${interviews})` : 'Try a mock interview'}</Link>}
        >
          {attempts.map((e) => (
            <Link key={e.id} className={row} href={`/exercise/${e.exerciseId}/`}>
              <span className={e.verdict === 'accepted' ? 'text-ok' : 'text-warn'}>
                <Icon name={e.verdict === 'accepted' ? 'check' : 'alert'} size={16} />
              </span>
              <span className="mr-auto">{map.get(e.exerciseId)?.exercise.title ?? e.exerciseId}</span>
              <span className={`text-right font-mono text-xs ${muted}`}>
                {e.verdict.replaceAll('_', ' ')} · {date(e.at)}
              </span>
            </Link>
          ))}
          {!attempts.length && <Empty text="No submissions yet." href="/practice/" label="Start practising" />}
        </Panel>
      </div>
    </div>
  );
}

function Panel({ id, title: text, icon, aside, children }: { id: string; title: string; icon: IconName; aside?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={`${card} px-4 py-2`}>
      <div className="flex min-h-10 flex-wrap items-center gap-x-2">
        <span className="text-brand">
          <Icon name={icon} />
        </span>
        <h2 id={id} className={`mr-auto ${heading}`}>
          {text}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** One line saying there is nothing, and the way to change that. */
function Empty({ text, href, label }: { text: string; href: string; label: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 border-t border-line pt-1">
      <p className={`text-sm ${muted}`}>{text}</p>
      <Link className={action} href={href}>
        {label}
        <Icon name="arrow" size={16} />
      </Link>
    </div>
  );
}
