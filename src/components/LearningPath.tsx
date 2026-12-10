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
import { link, muted, page, primary, quiet } from './ui';

export default function LearningPath() {
  const { repository, events } = useProgress();
  const now = useNow();
  const at = situation(CONTENT, events, now);
  const { skills: all, records: map, concepts } = at;
  const next = recommend(CONTENT, events, now);
  const names = (list: ConceptId[]) => list.map((c) => CONCEPTS[c]).join(', ');
  const statuses = new Map(CONTENT.units.map((u) => [u.id, unitStatus(CONTENT, events, u, all.find((s) => s.area === u.area)!, map)]));
  const practised = [...statuses.values()].filter((s) => s === 'done').length;
  // The topic in focus is the one chosen, or the one the recommendation belongs to.
  const recommendedUnit = next.unitId ?? CONTENT.exercises.find((e) => e.id === next.exerciseId)?.unit;
  const current = at.focus ?? CONTENT.units.find((u) => u.id === recommendedUnit)?.area ?? AREAS[0].id;

  return (
    <div className={page}>
      <PageHeader
        eyebrow={`${CONTENT.units.length} interactive lessons · ${AREAS.length} topics`}
        title="Learning Path"
        intro="Follow the sequence from your first query to recursive CTEs, or open any lesson you like."
        actions={<span className={`font-mono text-xs ${muted}`}>{practised} / {CONTENT.units.length} practised</span>}
      />

      <div className="space-y-1 rounded-md border border-line bg-low px-4 py-3">
        <p data-testid="path-next">
          <span className="mr-3 font-mono text-xs uppercase tracking-wide text-brand">Recommended next</span>
          {next.href ? (
            <Link className="font-medium hover:underline" href={next.href}>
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

      <div className="space-y-5">
        {AREAS.map((a, index) => {
          const s = all.find((x) => x.area === a.id)!;
          const challenge = s.state === 'eligible' ? s.masteryLeft[0] : s.state === 'revision_due' ? s.reviewLeft[0] : undefined;
          // Only ideas from other areas that this area's lessons actually build on.
          const missing = [...new Set(CONTENT.units.filter((u) => u.area === a.id).flatMap(unitNeeds))].filter(
            (c) => areaOfConcept(c) !== a.id && !shown(concepts[c]),
          );
          const active = current === a.id;
          const units = CONTENT.units.filter((u) => u.area === a.id);
          const done = units.filter((u) => statuses.get(u.id) === 'done').length;
          return (
            <section
              key={a.id}
              id={a.id}
              aria-label={a.title}
              className={`scroll-mt-20 space-y-3 rounded-lg bg-paper p-4 md:p-5 ${active ? 'border-2 border-brand' : 'border border-line'}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="flex items-center gap-2 font-heading text-lg font-semibold">
                    {done === units.length && <Icon name="check" size={17} className="shrink-0 text-ok" />}
                    {index + 1}. {a.title}
                  </h2>
                  <p className={`text-[13px] ${muted}`}>{a.summary}</p>
                </div>
                <div className="flex items-center gap-2">
                  {s.state !== 'not_assessed' && <SkillChip state={s.state} />}
                  <span className={`font-mono text-xs ${done === units.length ? 'text-ok' : muted}`}>
                    {done} / {units.length} lessons
                  </span>
                </div>
              </div>
              {missing.length > 0 && (
                <p role="note" className="flex gap-2 rounded-md bg-warn-bg p-2 text-[13px] text-warn-ink">
                  <Icon name="info" size={15} className="mt-0.5 shrink-0" />
                  <span>Some lessons here build on ideas you have not yet shown: {names(missing)}. You can still start here.</span>
                </p>
              )}
              {s.exhausted && <p>No fresh {s.exhausted === 'mastery' ? 'mastery challenge' : 'retention check'} is left. Your progress is kept.</p>}
              <ol className={active ? 'divide-y divide-line border-y border-line' : 'grid gap-2 md:grid-cols-2'}>
                {units.map((u) => (
                  <li
                    key={u.id}
                    className={`relative flex flex-wrap items-center justify-between gap-x-3 gap-y-1 hover:bg-low ${
                      active ? `px-2 py-3 ${u.id === recommendedUnit ? 'bg-low' : ''}` : 'rounded-md border border-line px-3 py-2'
                    }`}
                    data-testid={`unit-${u.id}`}
                  >
                    <div className="min-w-0 flex-1 basis-48">
                      <span aria-hidden="true" className={`mr-2 font-mono text-xs ${muted}`}>
                        {String(CONTENT.units.indexOf(u) + 1).padStart(2, '0')}
                      </span>
                      <Link className="font-medium after:absolute after:inset-0" href={`/learn/${u.id}/`}>
                        {u.title}
                      </Link>
                      {active && <p className={`text-[13px] ${muted}`}>{u.objective}</p>}
                    </div>
                    <UnitChip status={statuses.get(u.id)!} />
                  </li>
                ))}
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
      <section aria-label="Not yet available" className="space-y-1 border-t border-line pt-6">
        <h2 className="font-heading text-base font-semibold">Not yet available</h2>
        <p className={muted}>Not taught or assessed here: {NOT_YET_COVERED.join(', ')}.</p>
      </section>
    </div>
  );
}
