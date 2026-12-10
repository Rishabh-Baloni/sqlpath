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
import { Bar, PageHeader, SkillChip, UnitChip } from './kit';
import { link, muted, page, primary } from './ui';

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
        title="Learning Path"
        eyebrow={`${practised} / ${CONTENT.units.length} lessons practised`}
        actions={
          <p data-testid="path-next" className="text-[13px]">
            <span className="mr-2 font-mono text-xs uppercase tracking-wide text-brand">Recommended next</span>
            {next.href ? (
              <Link className={link} href={next.href}>
                {next.title}
              </Link>
            ) : (
              next.title
            )}
          </p>
        }
      />
      {at.focus && (
        <p>
          You chose {area(at.focus).title}.{' '}
          <button className={link} onClick={() => void chooseTopic(repository, null)}>
            Resume the recommended path
          </button>
        </p>
      )}

      <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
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
              className={`scroll-mt-20 space-y-2 rounded-lg bg-paper p-3 shadow-card ${active ? 'border-2 border-brand' : 'border border-line'}`}
            >
              <div className="flex items-start justify-between gap-2">
                <h2 className="flex items-center gap-2 font-heading text-[15px] font-bold leading-5" title={a.summary}>
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs ${active ? 'bg-brand text-on-brand' : 'bg-mid text-brand'}`}>{index + 1}</span>
                  {a.title}
                </h2>
                <span className={`shrink-0 font-mono text-xs ${done === units.length ? 'text-ok' : muted}`}>
                  {done} / {units.length}
                </span>
              </div>
              {s.state !== 'not_assessed' && <SkillChip state={s.state} />}
              {s.exhausted && <p className="text-xs">No fresh {s.exhausted === 'mastery' ? 'mastery challenge' : 'retention check'} is left. Your progress is kept.</p>}
              <Bar value={done} max={units.length} tone={done === units.length ? 'success' : 'accent'} />
              <ol className="divide-y divide-line border-b border-line">
                {units.map((u) => (
                  <li
                    key={u.id}
                    className={`relative flex min-h-9 items-center gap-2 px-1 py-1 hover:bg-low ${u.id === recommendedUnit ? 'bg-low' : ''}`}
                    data-testid={`unit-${u.id}`}
                  >
                    <span aria-hidden="true" className={`font-mono text-xs ${muted}`}>
                      {String(CONTENT.units.indexOf(u) + 1).padStart(2, '0')}
                    </span>
                    <Link className="min-w-0 flex-1 text-[13px] font-medium leading-5 after:absolute after:inset-0" href={`/learn/${u.id}/`}>
                      {u.title}
                    </Link>
                    <UnitChip status={statuses.get(u.id)!} compact />
                  </li>
                ))}
              </ol>
              {missing.length > 0 && (
                <p role="note" className="text-xs text-warn" title={`Not yet shown: ${names(missing)}`}>
                  Uses earlier ideas. You can still start here.<span className="sr-only"> Not yet shown: {names(missing)}.</span>
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {challenge && (
                  <Link className={primary} href={`/exercise/${challenge}/`}>
                    {s.state === 'eligible' ? 'Take the mastery challenge' : 'Take the retention check'}
                  </Link>
                )}
                {at.focus !== a.id && (
                  <button className={link + ' min-h-11 text-xs md:min-h-7'} onClick={() => void chooseTopic(repository, a.id)}>
                    Focus on this topic
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>
      <section aria-label="Not yet available" className="flex flex-wrap items-baseline gap-x-2 text-xs">
        <h2 className="font-heading text-xs font-semibold">Not yet available</h2>
        <p className={muted}>Not taught or assessed here: {NOT_YET_COVERED.join(', ')}.</p>
      </section>
    </div>
  );
}
