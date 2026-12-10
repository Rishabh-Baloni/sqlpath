'use client';

import Link from 'next/link';
import { CONTENT } from '../content';
import { AREAS, area, areaOfConcept, CONCEPTS, NOT_YET_COVERED, type ConceptId } from '../content/curriculum';
import { shown } from '../learning/concepts';
import { unitNeeds } from '../learning/prerequisites';
import { unitStatus } from '../learning/evidence';
import { recommend, situation } from '../learning/recommend';
import { SKILL_LABELS } from './labels';
import { chooseTopic } from './learningActions';
import { useNow, useProgress } from './providers';
import { Icon } from './icons';
import { Chip, PageHeader, SkillChip, UnitChip } from './kit';
import { card, link, muted, plain, primary } from './ui';

export default function LearningPath() {
  const { repository, events } = useProgress();
  const now = useNow();
  const at = situation(CONTENT, events, now);
  const { skills: all, records: map, concepts } = at;
  const next = recommend(CONTENT, events, now);
  const names = (list: ConceptId[]) => (list.length ? list.map((c) => CONCEPTS[c]).join(', ') : 'none');
  const title = (id: string) => CONTENT.units.find((u) => u.id === id)!.title;

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-5 p-4 md:p-6">
      <PageHeader title="Learning Path" intro="This is the recommended order. Nothing is locked: open any lesson you like." />
      <div className={`${card} flex flex-wrap items-center justify-between gap-3 border-l-4 border-l-blue-700 p-4 dark:border-l-blue-400`}>
        <p data-testid="path-next">
          <Chip tone="accent" icon="flag">
            Recommended next
          </Chip>{' '}
          {next.href ? (
            <Link className={`font-medium ${link}`} href={next.href}>
              {next.title}
            </Link>
          ) : (
            next.title
          )}
        </p>
        {at.focus && (
          <p>
            You chose {area(at.focus).title}.{' '}
            <button className={link} onClick={() => void chooseTopic(repository, null)}>
              Resume the recommended path
            </button>
          </p>
        )}
      </div>
      <nav aria-label="Topics">
        <ul className="flex flex-wrap gap-2">
          {AREAS.map((a, i) => (
            <li key={a.id}>
              <a className="inline-flex items-center gap-1.5 rounded-full border border-gray-300 bg-white px-3 py-1 text-xs font-medium hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:hover:bg-gray-800" href={`#${a.id}`}>
                <span className="font-mono text-gray-600 dark:text-gray-400">{i + 1}</span>
                {a.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        {AREAS.map((a, index) => {
          const s = all.find((x) => x.area === a.id)!;
          const challenge = s.state === 'eligible' ? s.masteryLeft[0] : s.state === 'revision_due' ? s.reviewLeft[0] : undefined;
          // An area-level state overrides lesson progress once the skill itself has moved on.
          const overall = s.state === 'provisional' || s.state === 'mastered' || s.state === 'revision_due' || s.state === 'eligible';
          const ideas = (Object.keys(concepts) as ConceptId[]).filter((c) => CONTENT.units.some((u) => u.area === a.id && u.concepts.includes(c)));
          // Only ideas from other areas that this area's lessons actually build on.
          const missing = [...new Set(CONTENT.units.filter((u) => u.area === a.id).flatMap(unitNeeds))].filter(
            (c) => areaOfConcept(c) !== a.id && !shown(concepts[c]),
          );
          const focused = at.focus === a.id;
          return (
            <section key={a.id} id={a.id} aria-label={a.title} className={`${card} scroll-mt-4 space-y-3 p-5 ${focused ? 'ring-2 ring-blue-700 dark:ring-blue-400' : ''}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="font-heading text-base font-semibold">
                  <span className={`mr-2 font-mono text-sm ${muted}`}>{index + 1}</span>
                  {a.title}
                </h3>
                <SkillChip state={s.state} />
              </div>
              <p>{a.summary}</p>
              <div className="space-y-1 rounded-md bg-gray-100 p-3 text-sm dark:bg-gray-800/60">
                <p>Strengths: {names(ideas.filter((c) => shown(concepts[c])))}</p>
                <p>Weak: {names(ideas.filter((c) => concepts[c].status === 'needs_reinforcement' || concepts[c].gap))}</p>
                <p>Not assessed: {names(ideas.filter((c) => concepts[c].status === 'not_assessed'))}</p>
              </div>
              {missing.length > 0 && (
                <p role="note" className="flex gap-2 rounded-md bg-amber-100 p-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                  <Icon name="info" size={16} className="mt-0.5" />
                  <span>Some lessons here build on ideas you have not yet shown: {names(missing)}. You can still start here.</span>
                </p>
              )}
              {s.exhausted && <p>No fresh {s.exhausted === 'mastery' ? 'mastery challenge' : 'retention check'} is left. Your progress is kept.</p>}
              <div className="flex flex-wrap items-center gap-2">
                {at.focus !== a.id && (
                  <button className={plain} onClick={() => void chooseTopic(repository, a.id)}>
                    Focus on this topic
                  </button>
                )}
                {challenge && (
                  <Link className={primary} href={`/exercise/${challenge}/`}>
                    {s.state === 'eligible' ? 'Take the mastery challenge' : 'Take the retention check'}
                  </Link>
                )}
              </div>
              <ol className="relative ml-2 space-y-2 border-l-2 border-gray-200 pl-4 dark:border-gray-800">
                {CONTENT.units
                  .filter((u) => u.area === a.id)
                  .map((u) => {
                    const status = unitStatus(CONTENT, events, u, s, map);
                    return (
                      <li key={u.id} className="relative rounded-md border border-gray-200 p-3 dark:border-gray-800" data-testid={`unit-${u.id}`}>
                        <span className="absolute -left-[23px] top-4 h-2.5 w-2.5 rounded-full border-2 border-white bg-gray-400 dark:border-gray-900" aria-hidden="true" />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Link className={`font-semibold ${link}`} href={`/learn/${u.id}/`}>
                            {u.title}
                          </Link>
                          <UnitChip status={status} />
                        </div>
                        {status !== 'reinforce' && overall && <p className={`text-xs ${muted}`}>Area: {SKILL_LABELS[s.state].toLowerCase()}</p>}
                        <p className={`text-sm ${muted}`}>
                          {u.objective}
                          {u.after.length > 0 && ` Builds on: ${u.after.map(title).join(', ')}.`}
                        </p>
                      </li>
                    );
                  })}
              </ol>
            </section>
          );
        })}
      </div>
      <section aria-label="Not yet available" className={`${card} space-y-1 p-4`}>
        <h3 className="font-heading text-base font-semibold">Not yet available</h3>
        <p className={muted}>Not taught or assessed here: {NOT_YET_COVERED.join(', ')}.</p>
      </section>
    </div>
  );
}
