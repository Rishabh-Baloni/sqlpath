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
      <div className="mx-auto grid w-full max-w-6xl grid-cols-2 items-end gap-3 px-4 py-4 text-sm md:flex md:flex-wrap md:px-6">
        <label className="col-span-2 flex flex-col gap-1 text-xs font-medium">
          Search
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} className={`${control} w-full md:w-48`} />
        </label>
        <label className="flex min-w-0 flex-col gap-1 text-xs font-medium">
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
        <label className="flex min-w-0 flex-col gap-1 text-xs font-medium">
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
        <label className="col-span-2 flex min-w-0 flex-col gap-1 text-xs font-medium md:flex-1">
          Exercise
          <select value={selected} onChange={(event) => setSelected(event.target.value)} className={`${control} w-full`}>
            {listed.map((e) => (
              <option key={e.id} value={e.id}>
                {OPEN.indexOf(e) + 1}. {e.title}
              </option>
            ))}
            <option value={PLAYGROUND_ID}>Playground</option>
          </select>
        </label>
        <span role="status" className="col-span-2 pb-2 text-xs text-gray-600 dark:text-gray-400">{matches.length} matching</span>
      </div>
      <div className="border-t border-gray-200 dark:border-gray-800">
        {exercise ? <ExerciseWorkspace key={exercise.id} exercise={exercise} /> : <PlaygroundWorkspace />}
      </div>
    </>
  );
}
