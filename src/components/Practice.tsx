'use client';

import { useState } from 'react';
import { EXERCISES } from '../content';
import { AREAS, type AreaId } from '../content/curriculum';
import ExerciseWorkspace from './ExerciseWorkspace';
import { LEVELS } from './labels';
import PlaygroundWorkspace from './PlaygroundWorkspace';
import { field } from './ui';

const PLAYGROUND_ID = 'playground';
// Reserved challenges stay unseen until the application assigns them.
const OPEN = EXERCISES.filter((e) => e.role !== 'mastery' && e.role !== 'review' && e.role !== 'interview');
const control = `min-w-0 ${field}`;

export default function Practice() {
  const [selected, setSelected] = useState(OPEN[0].id);
  const [search, setSearch] = useState('');
  const [topic, setTopic] = useState<AreaId | ''>('');
  const [level, setLevel] = useState('');
  const exercise = OPEN.find((e) => e.id === selected);
  const words = search.trim().toLowerCase();
  const matches = OPEN.filter(
    (e) => (!topic || e.area === topic) && (!level || e.difficulty === level) && (!words || `${e.title} ${e.prompt}`.toLowerCase().includes(words)),
  );
  // The open exercise stays listed, so filtering never swaps it away.
  const listed = OPEN.filter((e) => e.id === selected || matches.includes(e));

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-gray-200 bg-white px-4 py-2.5 text-sm dark:border-gray-800 dark:bg-gray-900 md:px-6">
        <label className="flex items-center gap-2">
          Search
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} className={`${control} w-40`} />
        </label>
        <label className="flex min-w-0 items-center gap-2">
          Topic
          <select value={topic} onChange={(event) => setTopic(event.target.value as AreaId | '')} className={control}>
            <option value="">All topics</option>
            {AREAS.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          Level
          <select value={level} onChange={(event) => setLevel(event.target.value)} className={control}>
            <option value="">All levels</option>
            {Object.entries(LEVELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 items-center gap-2">
          Exercise
          <select value={selected} onChange={(event) => setSelected(event.target.value)} className={`${control} max-w-72`}>
            {listed.map((e) => (
              <option key={e.id} value={e.id}>
                {OPEN.indexOf(e) + 1}. {e.title}
              </option>
            ))}
            <option value={PLAYGROUND_ID}>Playground</option>
          </select>
        </label>
        <span role="status" className="rounded-full bg-gray-100 px-2.5 py-0.5 font-mono text-xs dark:bg-gray-800">{matches.length} matching</span>
      </div>
      {exercise ? <ExerciseWorkspace key={exercise.id} exercise={exercise} /> : <PlaygroundWorkspace />}
    </>
  );
}
