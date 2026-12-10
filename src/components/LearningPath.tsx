'use client';

import Link from 'next/link';
import { CONTENT } from '../content';
import { AREAS, area, areaOfConcept, CONCEPTS, NOT_YET_COVERED, type ConceptId } from '../content/curriculum';
import { shown } from '../learning/concepts';
import { unitNeeds } from '../learning/prerequisites';
import { unitStatus } from '../learning/evidence';
import { recommend, situation } from '../learning/recommend';
import { chooseTopic } from './learningActions';
import { useNow, useProgress } from './providers';
import { Icon } from './icons';
import { PageHeader, SkillChip, UnitChip } from './kit';
import { card, link, muted, page, primary, quiet, rule } from './ui';

export default function LearningPath() {
  const { repository, events } = useProgress();
  const now = useNow();
  const at = situation(CONTENT, events, now);
  const { skills: all, records: map, concepts } = at;
  const next = recommend(CONTENT, events, now);
  const names = (list: ConceptId[]) => list.map((c) => CONCEPTS[c]).join(', ');

  return (
    <div className={page}>
      <PageHeader title="Learn" intro="Work from top to bottom, or open any lesson you like." />
      <div className={`${card} space-y-1 p-5`}>
        <p data-testid="path-next">
          <span className="block text-sm font-semibold text-blue-700 dark:text-blue-300">Recommended next</span>
          {next.href ? (
            <Link className="font-heading text-lg font-semibold hover:underline" href={next.href}>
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
      <div className="space-y-12">
        {AREAS.map((a, index) => {
          const s = all.find((x) => x.area === a.id)!;
          const challenge = s.state === 'eligible' ? s.masteryLeft[0] : s.state === 'revision_due' ? s.reviewLeft[0] : undefined;
          // Only ideas from other areas that this area's lessons actually build on.
          const missing = [...new Set(CONTENT.units.filter((u) => u.area === a.id).flatMap(unitNeeds))].filter(
            (c) => areaOfConcept(c) !== a.id && !shown(concepts[c]),
          );
          const focused = at.focus === a.id;
          return (
            <section key={a.id} id={a.id} aria-label={a.title} className={`scroll-mt-20 space-y-3 ${focused ? 'border-l-2 border-blue-700 pl-4 dark:border-blue-400' : ''}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="font-heading text-lg font-bold">
                  <span className={`mr-2 ${muted}`}>{index + 1}</span>
                  {a.title}
                </h3>
                {s.state !== 'not_assessed' && <SkillChip state={s.state} />}
              </div>
              <p className={muted}>{a.summary}</p>
              {missing.length > 0 && (
                <p role="note" className="flex gap-2 rounded-md bg-amber-100 p-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                  <Icon name="info" size={16} className="mt-0.5" />
                  <span>Some lessons here build on ideas you have not yet shown: {names(missing)}. You can still start here.</span>
                </p>
              )}
              {s.exhausted && <p>No fresh {s.exhausted === 'mastery' ? 'mastery challenge' : 'retention check'} is left. Your progress is kept.</p>}
              <ol className={`divide-y divide-gray-200 border-y dark:divide-gray-800 ${rule}`}>
                {CONTENT.units
                  .filter((u) => u.area === a.id)
                  .map((u) => {
                    const status = unitStatus(CONTENT, events, u, s, map);
                    return (
                      <li key={u.id} className="relative flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 py-4 hover:bg-gray-50 dark:hover:bg-gray-800/50" data-testid={`unit-${u.id}`}>
                        <div className="min-w-0 flex-1 basis-60">
                          <Link className="font-semibold after:absolute after:inset-0" href={`/learn/${u.id}/`}>
                            {u.title}
                          </Link>
                          <p className={`text-sm ${muted}`}>{u.objective}</p>
                        </div>
                        <UnitChip status={status} />
                      </li>
                    );
                  })}
              </ol>
              <div className="flex flex-wrap items-center gap-2">
                {challenge && (
                  <Link className={primary} href={`/exercise/${challenge}/`}>
                    {s.state === 'eligible' ? 'Take the mastery challenge' : 'Take the retention check'}
                  </Link>
                )}
                {at.focus !== a.id && (
                  <button className={quiet} onClick={() => void chooseTopic(repository, a.id)}>
                    Focus on this topic
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>
      <section aria-label="Not yet available" className={`space-y-1 border-t pt-6 ${rule}`}>
        <h3 className="font-heading text-base font-semibold">Not yet available</h3>
        <p className={muted}>Not taught or assessed here: {NOT_YET_COVERED.join(', ')}.</p>
      </section>
    </div>
  );
}
