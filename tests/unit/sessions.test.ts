import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/content';
import { buildSession, openSession, sessionEvent, sessionProgress, SESSION_LENGTHS, suggestSession } from '../../src/learning/sessions';
import { isEvent } from '../../src/storage/schema';
import { Student } from '../learningHelpers';

const A = 'null-email-only';

function history() {
  const s = new Student(Date.UTC(2026, 0, 5, 12)).solve(A, 'g-agg-group', 'g-join-inner');
  s.attempt('g-nulls-undelivered', 'wrong_answer', 'SELECT 1 WHERE x = NULL');
  s.attempt('m-filter-library', 'wrong_answer', 'SELECT 2 WHERE x = NULL');
  return s.wait(24 * 4);
}

describe('revision sessions', () => {
  it('fits the chosen length, lists each problem once, and produces storable items', () => {
    const s = history();
    for (const mode of ['revision', 'interview'] as const) {
      for (const { minutes } of SESSION_LENGTHS) {
        const items = buildSession(CONTENT, s.events, s.now, mode, minutes);
        expect(items.length).toBeGreaterThan(0);
        expect(items.reduce((n, i) => n + i.minutes, 0)).toBeLessThanOrEqual(minutes);
        const targets = items.map((i) => i.exerciseId ?? i.href);
        expect(new Set(targets).size).toBe(targets.length);
        expect(isEvent(sessionEvent(mode, minutes, items, s.now))).toBe(true);
      }
    }
  });

  it('puts overdue reviews first, and recurring mistakes first before an interview', () => {
    const s = history();
    expect(buildSession(CONTENT, s.events, s.now, 'revision', 30)[0].key).toMatch(/^revision:/);
    expect(buildSession(CONTENT, s.events, s.now, 'interview', 30)[0].key).toMatch(/^mistake:equals-null/);
  });

  it('suggests a length within the daily time, and interview revision when the date is near', () => {
    expect(suggestSession(5, false)).toEqual({ mode: 'revision', minutes: 10 });
    expect(suggestSession(20, false).minutes).toBe(15);
    expect(suggestSession(120, true)).toEqual({ mode: 'interview', minutes: 30 });
  });

  it('still offers something with no history', () => {
    const s = new Student();
    expect(buildSession(CONTENT, s.events, s.now, 'interview', 15).length).toBeGreaterThan(0);
  });

  it('tracks partial progress and can be resumed until ended', () => {
    const s = history();
    const items = buildSession(CONTENT, s.events, s.now, 'revision', 30);
    const started = s.now;
    s.add(sessionEvent('revision', 30, items, started));
    const session = openSession(s.events)!;
    expect(sessionProgress(CONTENT, s.events, session).every((i) => !i.done)).toBe(true);
    const first = items.find((i) => i.exerciseId)!;
    s.wait(1).solve(first.exerciseId!);
    const progress = sessionProgress(CONTENT, s.events, openSession(s.events)!);
    expect(progress.filter((i) => i.done).map((i) => i.key)).toEqual([first.key]);
    s.add(sessionEvent('revision', 30, items, started, true));
    expect(openSession(s.events)).toBeNull();
  });
});
