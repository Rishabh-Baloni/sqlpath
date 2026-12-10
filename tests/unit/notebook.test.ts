import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/content';
import { ids } from '../../src/learning/events';
import { mistakes, needsAttention } from '../../src/learning/mistakes';
import { Student } from '../learningHelpers';

const A = 'null-email-only';
const B = 'g-nulls-undelivered';
const C = 'ind-active-cities';
const D = 'm-filter-library';

const book = (s: Student) => mistakes(CONTENT, s.events);
const equalsNull = (s: Student, id: string, tail = '') => s.attempt(id, 'wrong_answer', `SELECT 1 WHERE x = NULL ${tail}`);
const nulls = (s: Student) => book(s).find((g) => g.key === 'equals-null')!;
/** The same pattern on two problems. */
const recurring = () => {
  const s = new Student();
  equalsNull(s, A);
  equalsNull(s, B);
  return s;
};

describe('mistake notebook', () => {
  it('creates an entry from a graded wrong answer', () => {
    const s = equalsNull(new Student(), A);
    expect(book(s)).toHaveLength(1);
    expect(nulls(s)).toMatchObject({ certainty: 'identified', concept: 'nulls', area: 'filtering', status: 'new', exercises: [A], distinct: 1 });
    expect(needsAttention(nulls(s))).toBe(false);
  });

  it('groups the same pattern across problems and then asks for attention', () => {
    const s = recurring();
    expect(book(s)).toHaveLength(1);
    expect(nulls(s)).toMatchObject({ status: 'recurring', exercises: [A, B], distinct: 2 });
    expect(needsAttention(nulls(s))).toBe(true);
  });

  it('does not treat resubmitting the same query as more evidence', () => {
    const s = equalsNull(new Student(), A);
    equalsNull(s, A);
    equalsNull(s, A, ';  -- again');
    expect(nulls(s).distinct).toBe(1);
    expect(nulls(s).status).toBe('new');
  });

  it('keeps different patterns apart, and unclear ones per problem without a diagnosis', () => {
    const s = equalsNull(new Student(), A);
    s.attempt(C, 'wrong_answer', 'SELECT city FROM customers');
    s.attempt(D, 'wrong_answer', 'SELECT 1');
    const found = book(s);
    expect(found.map((g) => g.key).sort()).toEqual(['equals-null', `general:${C}`, `general:${D}`].sort());
    for (const g of found.filter((x) => x.key.startsWith('general:'))) {
      expect(g.certainty).toBe('uncertain');
      expect(g.concept).toBeUndefined();
      expect(g.mistakeId).toBeUndefined();
      expect(needsAttention(g)).toBe(false);
    }
  });

  it('keeps the submitted SQL, newest first', () => {
    const s = equalsNull(new Student(), A, 'first');
    equalsNull(s, A, 'second');
    expect(nulls(s).occurrences.map((o) => o.attempt.sql.split(' ').at(-1))).toEqual(['second', 'first']);
  });

  it('ignores syntax errors, engine problems and accepted answers', () => {
    const s = new Student();
    s.attempt(A, 'syntax_error', 'SELEC 1 WHERE x = NULL');
    s.attempt(A, 'time_limit', 'SELECT 2 WHERE x = NULL');
    s.attempt(A, 'result_limit', 'SELECT 3 WHERE x = NULL');
    s.attempt(A, 'execution_error', 'SELECT 4 WHERE x = NULL');
    s.attempt(A, 'accepted', 'SELECT 5');
    expect(book(s)).toEqual([]);
  });

  it('shows participation, then improvement, then resolution only by independent evidence', () => {
    const s = recurring();
    s.read('nulls');
    expect(nulls(s).status).toBe('reinforcing');
    s.solve('g-nulls-or-zero');
    expect(nulls(s).status).toBe('reinforcing'); // guided work is assisted progress
    s.solve(C);
    expect(nulls(s)).toMatchObject({ status: 'improved', resolvedAt: null });
    expect(needsAttention(nulls(s))).toBe(false);
    s.solve(D);
    expect(nulls(s).status).toBe('improved'); // same day is not retention
    s.wait(48).solve('r-filter-grades');
    expect(nulls(s).status).toBe('resolved');
  });

  it('is not improved by a solved problem it occurred on, nor by a revealed or hinted one', () => {
    const s = recurring();
    s.solve(A);
    s.reveal(C).solve(C);
    s.hint(D).solve(D);
    expect(nulls(s).improvedAt).toBeNull();
    expect(nulls(s).status).toBe('recurring');
  });

  it('records that a pattern came back after independent success', () => {
    const s = recurring();
    s.solve(C);
    equalsNull(s.wait(24), D);
    expect(nulls(s)).toMatchObject({ status: 'recurred', recurrences: 1, improvedAt: null, resolvedAt: null });
    expect(needsAttention(nulls(s))).toBe(true);
  });

  it('archives without removing evidence, and returns when the mistake is made again', () => {
    const s = recurring();
    s.add({ id: ids.archive('equals-null'), type: 'archive', key: 'equals-null', archived: true });
    expect(nulls(s)).toMatchObject({ archived: true, status: 'recurring' });
    expect(nulls(s).occurrences).toHaveLength(2);
    equalsNull(s, D);
    expect(nulls(s).archived).toBe(false);
  });

  it('puts the most actionable entry first', () => {
    const s = recurring();
    s.attempt(C, 'wrong_answer', 'SELECT city FROM customers');
    expect(book(s)[0].key).toBe('equals-null');
  });

  it('reads history without recorded details, and ignores other exercise versions', () => {
    const s = new Student().submit(A, 'wrong_answer', 'SELECT id FROM customers');
    expect(book(s)[0]).toMatchObject({ certainty: 'uncertain' });
    expect(book(s)[0].occurrences[0].attempt.diff).toBeUndefined();
    const changed = { ...CONTENT, exercises: CONTENT.exercises.map((e) => (e.id === A ? { ...e, version: 2 } : e)) };
    expect(mistakes(changed, s.events)).toEqual([]);
  });
});
