import type { LearningEvent, Preferences } from './events';

export const DEFAULTS: Preferences = { experience: null, goal: null, deadline: null, minutes: 30 };

/** The saved preferences; `set` is false until onboarding is completed or skipped. */
export function preferencesFrom(events: LearningEvent[]): Preferences & { set: boolean } {
  const event = events.find((e) => e.type === 'preferences');
  return event?.type === 'preferences' ? { ...event.preferences, set: true } : { ...DEFAULTS, set: false };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Calendar date in the student's time zone. */
export function localDate(at: number): string {
  const d = new Date(at);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const parts = (date: string) => date.split('-').map(Number) as [number, number, number];

export function startOfDay(date: string): number {
  const [y, m, d] = parts(date);
  return new Date(y, m - 1, d).getTime();
}

export function addDays(at: number, days: number): string {
  const d = new Date(at);
  return localDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime());
}

/** Whole calendar days from today to the date; negative once it has passed. */
export const daysBetween = (from: string, to: string) => Math.round((startOfDay(to) - startOfDay(from)) / 86_400_000);

export const daysLeft = (preferences: Preferences, now: number) =>
  preferences.deadline ? daysBetween(localDate(now), preferences.deadline) : null;
