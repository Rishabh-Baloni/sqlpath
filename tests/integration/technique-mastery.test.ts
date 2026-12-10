/** Area mastery of a technique needs the technique to have been used independently. */
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/content';
import { area } from '../../src/content/curriculum';
import { demonstrates } from '../../src/learning/demonstrates';
import { skill } from '../../src/learning/evidence';
import { ids, type LearningEvent } from '../../src/learning/events';
import { activities } from '../../src/learning/recommend';

const practice = CONTENT.exercises.filter((e) => e.area === 'windows' && (e.role === 'guided' || e.role === 'independent'));
const technique = area('windows').required;

const solved = (id: string, sql: string, at: number): LearningEvent => ({
  id: ids.attempt(id, 1, sql, 'accepted'), type: 'attempt', at, exerciseId: id, version: CONTENT.exercises.find((e) => e.id === id)!.version,
  sql, verdict: 'accepted', passed: 3, total: 3, failedTags: [],
});
// Stands for any correct answer that avoids window functions; grading looks only at results.
const other = practice.map((e, i) => solved(e.id, `SELECT ${i} FROM sales`, i + 1));
const withTechnique = practice.map((e, i) => solved(e.id, e.reference, 100 + i));

describe('technique mastery', () => {
  it('is not unlocked by correct answers that never used the technique', () => {
    const s = skill(CONTENT, other, 'windows', 1000);
    expect(s.counted.length).toBeGreaterThanOrEqual(3);
    expect(s.missing).toEqual(technique);
    expect(s.state).not.toBe('eligible');
  });

  it('offers a way to show it, rather than leaving the student stuck', () => {
    const next = activities(CONTENT, other, 1000).filter((a) => a.areaId === 'windows' && a.kind === 'revise' && a.key.startsWith('technique:'));
    expect(next.length).toBeGreaterThan(0);
  });

  it('is unlocked by using it later without help', () => {
    expect(technique.every((c) => withTechnique.some((e) => e.type === 'attempt' && demonstrates(c, e.sql)))).toBe(true);
    const s = skill(CONTENT, [...other, ...withTechnique], 'windows', 1000);
    expect(s.missing).toEqual([]);
    expect(s.state).toBe('eligible');
  });

  it('is not unlocked by a repeat made after seeing the solution', () => {
    const seen: LearningEvent[] = practice.map((e, i) => ({ id: ids.reveal(e.id), type: 'reveal', at: 50 + i, exerciseId: e.id }));
    expect(skill(CONTENT, [...other, ...seen, ...withTechnique], 'windows', 1000).missing).toEqual(technique);
  });
});
