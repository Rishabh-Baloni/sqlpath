'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CONTENT } from '../content';
import { AREAS, area as areaOf, CONCEPTS, type AreaId } from '../content/curriculum';
import { records, type ExerciseRecord } from '../learning/evidence';
import { recommend } from '../learning/recommend';
import { OPEN } from './catalogue';
import { Icon, type IconName } from './icons';
import { Difficulty, PageHeader } from './kit';
import { LEVELS } from './labels';
import { useNow, useProgress } from './providers';
import { card, eyebrow, field, muted, page, primary } from './ui';

type Status = 'solved' | 'assisted' | 'started' | 'new';

const STATUS: Record<Status, { label: string; icon: IconName; colour: string }> = {
  solved: { label: 'Solved', icon: 'check', colour: 'text-ok' },
  assisted: { label: 'Solved with help', icon: 'check', colour: 'text-warn' },
  started: { label: 'Attempted', icon: 'clock', colour: 'text-brand' },
  new: { label: 'Not started', icon: 'circleDashed', colour: 'text-outline' },
};

const statusOf = (r: ExerciseRecord): Status =>
  r.solvedAt !== null ? (r.solvedUnaided ? 'solved' : 'assisted') : r.wrong || r.hintLevel || r.revealed ? 'started' : 'new';

const columns = 'md:grid md:grid-cols-[9.5rem_minmax(0,3fr)_minmax(0,2fr)_6.5rem] md:items-center md:gap-3';

export default function Practice() {
  const { events } = useProgress();
  const now = useNow();
  const [search, setSearch] = useState('');
  const [topic, setTopic] = useState<AreaId | ''>('');
  const [level, setLevel] = useState('');
  const [status, setStatus] = useState<Status | ''>('');
  const map = records(CONTENT, events);
  const words = search.trim().toLowerCase();
  const matches = OPEN.filter(
    (e) =>
      (!topic || e.area === topic) &&
      (!level || e.difficulty === level) &&
      (!status || statusOf(map.get(e.id)!) === status) &&
      (!words || `${e.title} ${e.prompt} ${e.concepts.map((c) => CONCEPTS[c]).join(' ')}`.toLowerCase().includes(words)),
  );
  const next = recommend(CONTENT, events, now);
  const suggested = OPEN.find((e) => e.id === next.exerciseId);
  const solved = OPEN.filter((e) => map.get(e.id)!.solvedAt !== null).length;
  const select = `min-w-0 ${field}`;

  return (
    <div className={page}>
      <PageHeader
        eyebrow={`${OPEN.length} practice exercises`}
        title="Exercise Library"
        intro="Mastery challenges and retention checks are held back until you are ready for them."
        actions={<span className={`font-mono text-xs ${muted}`}>{solved} / {OPEN.length} solved</span>}
      />

      {suggested && next.href && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-line bg-low px-4 py-3">
          <span className={`uppercase tracking-wide ${eyebrow}`}>Recommended next</span>
          <span className="font-medium">{suggested.title}</span>
          <Link className={`${primary} ml-auto`} href={next.href}>
            Solve now
            <Icon name="arrow" size={14} />
          </Link>
        </div>
      )}

      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
          <input
            type="search"
            aria-label="Search"
            placeholder="Search exercises by title or SQL concept…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className={`col-span-2 md:col-span-1 ${field}`}
          />
          <select aria-label="Topic" value={topic} onChange={(event) => setTopic(event.target.value as AreaId | '')} className={`${select} md:w-48`}>
            <option value="">All topics</option>
            {AREAS.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title}
              </option>
            ))}
          </select>
          <select aria-label="Level" value={level} onChange={(event) => setLevel(event.target.value)} className={select}>
            <option value="">All levels</option>
            {Object.entries(LEVELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <select aria-label="Status" value={status} onChange={(event) => setStatus(event.target.value as Status | '')} className={`col-span-2 md:col-span-1 ${select}`}>
            <option value="">All statuses</option>
            {Object.entries(STATUS).map(([value, s]) => (
              <option key={value} value={value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <p role="status" className={`font-mono text-xs ${muted}`}>
          {matches.length} matching
        </p>

        <div className={`${card} overflow-hidden`}>
          <div aria-hidden="true" className={`hidden border-b border-line bg-low px-4 py-2 text-xs font-semibold text-soft ${columns}`}>
            <span>Status</span>
            <span>Exercise</span>
            <span>Topic and concepts</span>
            <span>Difficulty</span>
          </div>
          <ul className="divide-y divide-line">
            {matches.map((e) => {
              const s = STATUS[statusOf(map.get(e.id)!)];
              return (
                <li key={e.id} className={`relative flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 hover:bg-low ${columns}`}>
                  <span className={`flex items-center gap-1.5 text-xs ${s.colour}`}>
                    <Icon name={s.icon} size={15} />
                    <span className="sr-only md:not-sr-only">{s.label}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span aria-hidden="true" className={`mr-1.5 font-mono text-xs ${muted}`}>
                      {OPEN.indexOf(e) + 1}
                    </span>
                    <Link className="font-medium after:absolute after:inset-0" href={`/exercise/${e.id}/`}>
                      {e.title}
                    </Link>
                  </span>
                  <span className={`order-last w-full truncate font-mono text-xs md:order-none md:w-auto ${muted}`}>
                    {[...(e.area ? [areaOf(e.area).title] : []), ...e.concepts.map((c) => CONCEPTS[c])].join(' · ') || 'Open practice'}
                  </span>
                  <span>
                    <Difficulty level={e.difficulty} />
                  </span>
                </li>
              );
            })}
          </ul>
          {!matches.length && <p className={`p-4 ${muted}`}>No exercise matches these filters.</p>}
        </div>
      </div>
    </div>
  );
}
