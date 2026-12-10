'use client';

import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import { CONTENT } from '../content';
import { AREAS, area, areaOfConcept, CONCEPTS, type AreaId } from '../content/curriculum';
import { shown } from '../learning/concepts';
import { unitStatus } from '../learning/evidence';
import { unitNeeds } from '../learning/prerequisites';
import { recommend, situation } from '../learning/recommend';
import { Icon } from './icons';
import { Bar, PageHeader, SkillChip, UnitChip } from './kit';
import { chooseTopic } from './learningActions';
import { useNow, useProgress } from './providers';
import { card, heading, link, muted, page, plain, primary } from './ui';

// A lesson's breadcrumb links to /learn/#<area>, which selects that module.
const onHashChange = (notify: () => void) => {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
};
const number = (index: number) => String(index + 1).padStart(2, '0');

export default function LearningPath() {
  const { repository, events } = useProgress();
  const now = useNow();
  const hash = useSyncExternalStore(onHashChange, () => window.location.hash.slice(1), () => '');
  const [picked, setPicked] = useState<AreaId | null>(null);
  const at = situation(CONTENT, events, now);
  const { skills: all, records: map, concepts } = at;
  const next = recommend(CONTENT, events, now);
  const statuses = new Map(CONTENT.units.map((u) => [u.id, unitStatus(CONTENT, events, u, all.find((s) => s.area === u.area)!, map)]));
  const modules = AREAS.map((a) => {
    const units = CONTENT.units.filter((u) => u.area === a.id);
    return { ...a, units, done: units.filter((u) => statuses.get(u.id) === 'done').length };
  });
  const completed = modules.reduce((sum, m) => sum + m.done, 0);

  // The module shown first is the topic in focus, or the one the recommendation belongs to.
  const recommendedUnit = next.unitId ?? CONTENT.exercises.find((e) => e.id === next.exerciseId)?.unit;
  const current = at.focus ?? CONTENT.units.find((u) => u.id === recommendedUnit)?.area ?? AREAS[0].id;
  const selected = picked ?? modules.find((m) => m.id === hash)?.id ?? current;
  const index = modules.findIndex((m) => m.id === selected);
  const shownModule = modules[index];
  const skill = all.find((s) => s.area === selected)!;
  const challenge = skill.state === 'eligible' ? skill.masteryLeft[0] : skill.state === 'revision_due' ? skill.reviewLeft[0] : undefined;
  // Only ideas from other areas that this module's lessons actually build on.
  const missing = [...new Set(shownModule.units.flatMap(unitNeeds))].filter((c) => areaOfConcept(c) !== selected && !shown(concepts[c]));

  const select = (id: AreaId) => {
    setPicked(id);
    // Where the lessons sit below the grid, bring them into view.
    if (window.matchMedia('(max-width: 1023px)').matches) {
      requestAnimationFrame(() => document.getElementById('lessons')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
    }
  };

  return (
    <div className={page}>
      <PageHeader title="Learning Path" actions={<p className="font-mono text-[13px] tabular">{completed} / {CONTENT.units.length} lessons completed</p>} />
      <div className="!mt-2">
        <Bar value={completed} max={CONTENT.units.length} />
      </div>

      <div className={`${card} flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-l-4 !border-l-brand px-4 py-2.5`} data-testid="path-next">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-wide text-brand">Recommended next</p>
          <p className="font-heading text-lg font-bold">{next.title}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {at.focus && (
            <p className="text-[13px]">
              <span className={muted}>Focused on {area(at.focus).title}. </span>
              <button className={`${link} min-h-11 md:min-h-8`} onClick={() => void chooseTopic(repository, null)}>
                Resume the recommended path
              </button>
            </p>
          )}
          {next.href && (
            <Link className={primary} href={next.href}>
              Continue
              <Icon name="arrow" size={16} />
            </Link>
          )}
        </div>
      </div>

      {/* Both columns stretch, so the grid and the lesson panel end level. */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="modules" className="flex flex-col gap-2">
          <h2 id="modules" className={heading}>
            Course modules
          </h2>
          <ul className="grid flex-1 auto-rows-fr grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
            {modules.map((m, i) => {
              const on = m.id === selected;
              const complete = m.done === m.units.length;
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    aria-controls="lessons"
                    onClick={() => select(m.id)}
                    className={`flex h-full w-full flex-col gap-2 rounded-lg border p-3 text-left shadow-card transition duration-150 hover:-translate-y-0.5 hover:border-brand hover:shadow-lift ${on ? 'border-brand bg-low ring-1 ring-brand' : 'border-line bg-paper'}`}
                  >
                    <span className="flex items-center justify-between">
                      <span className={`flex h-7 w-7 items-center justify-center rounded-md font-mono text-xs font-bold ${on ? 'bg-brand text-on-brand' : 'bg-mid text-brand'}`}>
                        {number(i)}
                      </span>
                      {complete && (
                        <span className="text-ok">
                          <Icon name="check" size={18} />
                        </span>
                      )}
                    </span>
                    <span className="text-sm font-semibold leading-5">{m.title}</span>
                    <span className="mt-auto block space-y-1.5">
                      <span className={`block font-mono text-xs ${complete ? 'text-ok' : muted}`}>
                        {m.done} / {m.units.length} lessons
                      </span>
                      <Bar value={m.done} max={m.units.length} tone={complete ? 'success' : 'accent'} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section id="lessons" aria-labelledby="module-title" className={`${card} flex scroll-mt-4 flex-col gap-3 p-4 lg:mt-9`}>
          <div className="space-y-1">
            <p className="font-mono text-[11px] uppercase tracking-wide text-brand">Module {number(index)}</p>
            <h2 id="module-title" className="font-heading text-xl font-bold leading-7">
              {shownModule.title}
            </h2>
            <p className={`flex flex-wrap items-center gap-2 text-[13px] ${muted}`}>
              {shownModule.units.length} lessons · {shownModule.done} completed
              {skill.state !== 'not_assessed' && <SkillChip state={skill.state} />}
            </p>
          </div>

          <ol className="space-y-1.5">
            {shownModule.units.map((u) => {
              const status = statuses.get(u.id)!;
              return (
                <li
                  key={u.id}
                  data-testid={`unit-${u.id}`}
                  className={`group relative flex min-h-11 items-center gap-3 rounded-md border px-3 py-1.5 transition-colors hover:border-brand hover:bg-low ${u.id === recommendedUnit ? 'border-brand/40 bg-low' : 'border-line'}`}
                >
                  <UnitChip status={status} compact />
                  <span className="min-w-0 flex-1">
                    <Link className="block text-sm font-semibold leading-5 after:absolute after:inset-0 group-hover:text-brand" href={`/learn/${u.id}/`}>
                      {u.title}
                    </Link>
                  </span>
                  {status !== 'not_started' && <UnitChip status={status} />}
                  <Icon name="chevronRight" size={16} className="shrink-0 text-soft group-hover:text-brand" />
                </li>
              );
            })}
          </ol>

          {missing.length > 0 && (
            <p role="note" className={`flex gap-2 text-[13px] ${muted}`}>
              <Icon name="info" size={16} />
              <span>Builds on {missing.map((c) => CONCEPTS[c]).join(', ')}. You can still start here.</span>
            </p>
          )}
          {skill.exhausted && (
            <p className="text-[13px]">No fresh {skill.exhausted === 'mastery' ? 'mastery challenge' : 'retention check'} is left. Your progress is kept.</p>
          )}
          {challenge && (
            <Link className={`w-full ${primary}`} href={`/exercise/${challenge}/`}>
              {skill.state === 'eligible' ? 'Take the mastery challenge' : 'Take the retention check'}
            </Link>
          )}
          {at.focus !== selected && (
            <button type="button" className={`mt-auto w-full ${plain}`} onClick={() => void chooseTopic(repository, selected)}>
              Focus on this topic
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
