'use client';

import { useState } from 'react';
import { Icon } from './icons';
import type { Experience, Goal, Preferences } from '../learning/events';
import { addDays, preferencesFrom } from '../learning/preferences';
import { savePreferences } from './learningActions';
import { useNow, useProgress } from './providers';
import { field, primary, quiet } from './ui';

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

/** A dropdown with the application's own arrow in place of the browser's. */
function Dropdown({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="relative block w-full sm:w-auto">
      <select {...props} className={`${className} w-full cursor-pointer appearance-none truncate !pr-9 font-medium`} />
      <Icon name="chevronRight" size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rotate-90 text-brand" />
    </span>
  );
}

/** Used both for onboarding and for later changes. Changing these never touches evidence. */
export default function PreferencesForm({ onboarding, onSaved, actions }: { onboarding?: boolean; onSaved?: () => void; actions?: React.ReactNode }) {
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

  // First-time choices sit in a grid; in Settings each one is a row.
  const label = onboarding ? 'flex flex-col gap-1 text-xs font-medium' : 'flex flex-col gap-1 py-2 text-sm font-medium sm:flex-row sm:items-center sm:justify-between sm:gap-4';
  const control = onboarding ? field : `${field} sm:w-64`;
  const Select = onboarding ? Dropdown : 'select';

  return (
    <form onSubmit={submit} className="space-y-3" aria-label="Preferences" noValidate>
      <div className={onboarding ? 'grid grid-cols-2 gap-3 lg:grid-cols-4' : 'divide-y divide-line border-y border-line'}>
        <label className={label}>
          SQL experience
          <Select className={control} value={experience} onChange={(e) => setExperience(e.target.value as Experience | '')}>
            <option value="">Prefer not to say</option>
            {EXPERIENCE.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </label>
        <label className={label}>
          Preparing for
          <Select className={control} value={goal} onChange={(e) => setGoal(e.target.value as Goal | '')}>
            <option value="">Prefer not to say</option>
            {GOALS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </label>
        <label className={label}>
          {onboarding ? 'Deadline' : 'Interview deadline'}
          <Select className={control} value={deadline} onChange={(e) => setDeadline(e.target.value)}>
            <option value="none">No deadline</option>
            {DEADLINES.map((d) => (
              <option key={d} value={String(d)}>
                In {d} days
              </option>
            ))}
            <option value="date">On a date I choose</option>
          </Select>
        </label>
        {deadline === 'date' && (
          <label className={label}>
            Date
            <input type="date" className={control} value={date} min={addDays(now, 0)} onChange={(e) => setDate(e.target.value)} />
          </label>
        )}
        <label className={label}>
          {onboarding ? 'Time per day' : 'Daily learning time'}
          <Select className={control} value={minutes} onChange={(e) => setMinutes(e.target.value)}>
            {MINUTES.map((m) => (
              <option key={m} value={String(m)}>
                {m} minutes
              </option>
            ))}
            <option value="custom">Another amount</option>
          </Select>
        </label>
        {minutes === 'custom' && (
          <label className={label}>
            Minutes
            <input type="number" min={5} max={480} className={control} value={custom} onChange={(e) => setCustom(e.target.value)} />
          </label>
        )}
      </div>
      {problem && (
        <p role="alert" className="font-medium text-bad">
          {problem}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className={primary}>
          {onboarding ? 'Save and continue' : 'Save preferences'}
        </button>
        {onboarding && (
          <button type="button" className={quiet} onClick={() => void save({ experience: null, goal: null, deadline: null, minutes: 30 })}>
            Skip for now
          </button>
        )}
        {actions}
      </div>
    </form>
  );
}
