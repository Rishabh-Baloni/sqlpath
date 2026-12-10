'use client';

import { useState } from 'react';
import type { Experience, Goal, Preferences } from '../learning/events';
import { addDays, preferencesFrom } from '../learning/preferences';
import { savePreferences } from './learningActions';
import { useNow, useProgress } from './providers';
import { muted, plain, primary, rule } from './ui';

const EXPERIENCE: [Experience, string][] = [
  ['new', 'I have never used SQL'],
  ['basic', 'I know some basics'],
  ['intermediate', 'I am comfortable with joins and grouping'],
  ['revising', 'I am revising for interviews'],
];
const GOALS: [Goal, string][] = [
  ['software', 'Software engineering'],
  ['analyst', 'Data analyst'],
  ['engineer', 'Data engineering'],
  ['general', 'General SQL'],
];
const DEADLINES = [7, 15, 30, 60];
const MINUTES = [15, 30, 60, 90, 120];

const field = `rounded border bg-transparent px-2 py-1 ${rule}`;

/** Used both for onboarding and for later changes. Changing these never touches evidence. */
export default function PreferencesForm({ onboarding, onSaved }: { onboarding?: boolean; onSaved?: () => void }) {
  const { repository, events } = useProgress();
  const now = useNow();
  const current = preferencesFrom(events);
  const [experience, setExperience] = useState<Experience | ''>(current.experience ?? '');
  const [goal, setGoal] = useState<Goal | ''>(current.goal ?? '');
  const [deadline, setDeadline] = useState(current.deadline ? 'date' : 'none');
  const [date, setDate] = useState(current.deadline ?? '');
  const [minutes, setMinutes] = useState(MINUTES.includes(current.minutes) ? String(current.minutes) : 'custom');
  const [custom, setCustom] = useState(String(current.minutes));
  const [problem, setProblem] = useState('');

  const save = async (preferences: Preferences) => {
    await savePreferences(repository, preferences);
    onSaved?.();
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const daily = Number(minutes === 'custom' ? custom : minutes);
    if (!Number.isInteger(daily) || daily < 5 || daily > 480) return setProblem('Daily time must be a whole number from 5 to 480 minutes.');
    if (deadline === 'date' && !date) return setProblem('Choose a date, or select another deadline option.');
    setProblem('');
    void save({
      experience: experience || null,
      goal: goal || null,
      deadline: deadline === 'none' ? null : deadline === 'date' ? date : addDays(now, Number(deadline)),
      minutes: daily,
    });
  };

  return (
    <form onSubmit={submit} className="space-y-3" aria-label="Preferences" noValidate>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          SQL experience
          <select className={field} value={experience} onChange={(e) => setExperience(e.target.value as Experience | '')}>
            <option value="">Prefer not to say</option>
            {EXPERIENCE.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Preparing for
          <select className={field} value={goal} onChange={(e) => setGoal(e.target.value as Goal | '')}>
            <option value="">Prefer not to say</option>
            {GOALS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Deadline
          <select className={field} value={deadline} onChange={(e) => setDeadline(e.target.value)}>
            <option value="none">No deadline</option>
            {DEADLINES.map((d) => (
              <option key={d} value={String(d)}>
                In {d} days
              </option>
            ))}
            <option value="date">On a date I choose</option>
          </select>
        </label>
        {deadline === 'date' && (
          <label className="flex flex-col gap-1">
            Date
            <input type="date" className={field} value={date} min={addDays(now, 0)} onChange={(e) => setDate(e.target.value)} />
          </label>
        )}
        <label className="flex flex-col gap-1">
          Time per day
          <select className={field} value={minutes} onChange={(e) => setMinutes(e.target.value)}>
            {MINUTES.map((m) => (
              <option key={m} value={String(m)}>
                {m} minutes
              </option>
            ))}
            <option value="custom">Another amount</option>
          </select>
        </label>
        {minutes === 'custom' && (
          <label className="flex flex-col gap-1">
            Minutes
            <input type="number" min={5} max={480} className={field} value={custom} onChange={(e) => setCustom(e.target.value)} />
          </label>
        )}
      </div>
      <p className={muted}>
        These shape where you start and what a day contains; your goal changes priorities only when a deadline is close. They are never treated as proof of what you know, and no name or account is asked for.
      </p>
      {problem && (
        <p role="alert" className="font-medium text-red-700 dark:text-red-400">
          {problem}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={primary}>
          {onboarding ? 'Save and continue' : 'Save preferences'}
        </button>
        {onboarding && (
          <button type="button" className={plain} onClick={() => void save({ experience: null, goal: null, deadline: null, minutes: 30 })}>
            Skip for now
          </button>
        )}
      </div>
    </form>
  );
}
