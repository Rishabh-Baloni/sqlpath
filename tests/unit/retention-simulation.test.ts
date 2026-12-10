/** Simulated students: behaviour over weeks, on a controlled clock. */
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/content';
import { skill } from '../../src/learning/evidence';
import { ids } from '../../src/learning/events';
import { mistakes, needsAttention } from '../../src/learning/mistakes';
import { dailyPlan } from '../../src/learning/plan';
import { localDate } from '../../src/learning/preferences';
import { activities, recommend, situation } from '../../src/learning/recommend';
import { mistakeStep } from '../../src/learning/revision';
import { DAY, schedules } from '../../src/learning/schedule';
import { buildSession } from '../../src/learning/sessions';
import { createBackup, parseBackup } from '../../src/storage/backup';
import { history, HISTORY_END } from '../history';
import { Student } from '../learningHelpers';

const START = Date.UTC(2026, 0, 5, 9);
const state = (s: Student) => situation(CONTENT, s.events, s.now);
const next = (s: Student) => recommend(CONTENT, s.events, s.now);
const prefs = (s: Student, deadline: string | null, minutes = 30) =>
  s.add({ id: ids.preferences, type: 'preferences', preferences: { experience: 'basic', goal: 'general', deadline, minutes } });
const filtering = (s: Student) => skill(CONTENT, s.events, 'filtering', s.now);
const PRACTICE = ['filter-eng-sales-salary', 'null-email-only', 'ind-priciest-in-stock'];

/** Provisional mastery of filtering. */
function mastered() {
  const s = prefs(new Student(START), null);
  s.solve(...PRACTICE).start('m-filter-library').solve('m-filter-library');
  return s;
}
const passCheck = (s: Student) => {
  const id = filtering(s).reviewLeft[0];
  s.start(id).solve(id);
};

describe('retention simulations', () => {
  it('A: strong retention gives mastery and ever longer gaps', () => {
    const s = mastered();
    const gaps: number[] = [];
    for (let i = 0; i < 3; i++) {
      s.wait((filtering(s).reviewDueAt! - s.now) / 3_600_000 + 1);
      passCheck(s);
      if (filtering(s).reviewDueAt) gaps.push(Math.round((filtering(s).reviewDueAt! - s.now) / DAY));
    }
    expect(filtering(s).state).toBe('mastered');
    expect(gaps).toEqual([...gaps].sort((a, b) => a - b));
    expect(state(s).skills.find((x) => x.area === 'filtering')!.reinforcement).toEqual([]);
  });

  it('B: a forgotten concept is checked sooner and reinforced, without erasing earlier mastery evidence', () => {
    const s = mastered();
    const counted = filtering(s).counted;
    s.wait(48);
    const id = filtering(s).reviewLeft[0];
    s.start(id);
    for (const n of [1, 2, 3]) s.attempt(id, 'wrong_answer', `SELECT ${n}`, ['case-1']);
    expect(filtering(s).reinforcement.length).toBeGreaterThan(0);
    expect(filtering(s).counted).toEqual(counted);
    expect(next(s).kind).toBe('reinforce');
    const f2 = schedules(CONTENT, s.events).find((x) => x.history.some((h) => h.outcome === 'failed'))!;
    expect((f2.dueAt - f2.lastAt) / DAY).toBeLessThanOrEqual(1);
  });

  it('C: hint-dependent revision never lengthens the gap', () => {
    const s = prefs(new Student(START), null).solve('null-email-only');
    const level = () => schedules(CONTENT, s.events).find((x) => x.skill === 'F2')!;
    for (const id of ['g-nulls-undelivered', 'g-nulls-or-zero', 'g-where-urgent-tickets']) {
      s.wait(72).hint(id).solve(id);
    }
    expect(level().level).toBe(0);
    expect(level().history.every((h) => h.outcome === 'assisted')).toBe(true);
  });

  it('D: a recurring misconception gets a different kind of help each time, never the same lesson forever', () => {
    const s = prefs(new Student(START), null);
    const wrong = (id: string) => s.attempt(id, 'wrong_answer', `SELECT 1 WHERE x = NULL -- ${s.now}`);
    wrong('null-email-only');
    wrong('g-nulls-or-zero');
    const step = () => {
      const group = mistakes(CONTENT, s.events).find((g) => g.key === 'equals-null')!;
      return mistakeStep(CONTENT, s.events, state(s).records, group)!;
    };
    expect(step().href).toBe('/learn/nulls/#mistakes:equals-null');
    s.read('nulls', 'mistakes');
    expect(step()).toMatchObject({ kind: 'guided', exerciseId: 'g-nulls-undelivered' });
    // It happens again after the lesson: the explanation offered is a different one.
    s.wait(24);
    wrong('g-nulls-undelivered');
    expect(step().href).toBe('/learn/nulls/#demo');
    s.read('nulls', 'demo');
    expect(step().exerciseId).not.toBe('g-nulls-undelivered');
    expect(activities(CONTENT, s.events, s.now).filter((a) => a.href === '/learn/nulls/#mistakes:equals-null')).toHaveLength(0);
  });

  it('E: a mistake is resolved only by later independent work, and then leaves the plan', () => {
    const s = prefs(new Student(START), null);
    for (const id of ['null-email-only', 'g-nulls-undelivered']) s.attempt(id, 'wrong_answer', `SELECT 1 WHERE x = NULL -- ${id}`);
    s.read('nulls').solve('ind-active-cities').wait(48).solve('m-filter-library');
    const group = mistakes(CONTENT, s.events)[0];
    expect(group.status).toBe('resolved');
    expect(needsAttention(group)).toBe(false);
    expect(activities(CONTENT, s.events, s.now).some((a) => a.key.startsWith('mistake:'))).toBe(false);
  });

  it('F: returning after a month gives one fresh plan, with no pile of missed reviews', () => {
    const s = mastered();
    s.wait(24 * 35);
    const plan = dailyPlan(CONTENT, s.events, s.now);
    expect(plan.away).toBeGreaterThanOrEqual(30);
    expect(plan.items.length).toBeLessThanOrEqual(6);
    expect(plan.items.filter((i) => i.key.startsWith('revision:')).length).toBeLessThanOrEqual(1);
    expect(plan.items.reduce((n, i) => n + i.minutes, 0)).toBeLessThanOrEqual(45);
    const revisions = state(s).revisions;
    expect(new Set(revisions.map((r) => r.skill)).size).toBe(revisions.length);
  });

  it('G: with an interview tomorrow, a short session leads with what is weak and promises nothing', () => {
    const s = mastered();
    for (const id of ['g-agg-group', 'g-agg-totals']) s.attempt(id, 'wrong_answer', `SELECT COUNT(*) FROM t WHERE x = NULL -- ${id}`);
    prefs(s.wait(72), localDate(s.now + DAY), 15);
    const items = buildSession(CONTENT, s.events, s.now, 'interview', 15);
    expect(items[0].key).toMatch(/^mistake:/);
    expect(items.reduce((n, i) => n + i.minutes, 0)).toBeLessThanOrEqual(15);
    expect(JSON.stringify(items)).not.toMatch(/you are ready|guarantee/i);
  });

  it('H: an exhausted pool keeps standing and history, and revision continues as practice', () => {
    const s = mastered();
    let guard = 0;
    while (filtering(s).reviewLeft.length && guard++ < 10) {
      s.wait(24 * 90);
      passCheck(s);
    }
    s.wait(24 * 200);
    expect(filtering(s)).toMatchObject({ state: 'mastered', exhausted: 'review', reviewDueAt: null });
    expect(activities(CONTENT, s.events, s.now).some((a) => a.kind === 'review' && a.areaId === 'filtering')).toBe(false);
    const due = state(s).revisions.filter((r) => r.area === 'filtering');
    expect(due.length).toBeGreaterThan(0);
    expect(due.every((r) => r.activity !== null)).toBe(true);
    expect(next(s).key.startsWith('review:')).toBe(false);
  });

  it('I: a large history gives the same answer every time', () => {
    const data = history(2000);
    const once = recommend(CONTENT, data.events, HISTORY_END);
    expect(recommend(CONTENT, [...data.events].reverse(), HISTORY_END)).toEqual(once);
    const all = mistakes(CONTENT, data.events);
    expect(new Set(all.map((g) => g.key)).size).toBe(all.length);
  });

  it('J: a restored backup carries on exactly where it was', () => {
    const data = history(500);
    const parsed = parseBackup(createBackup(data, CONTENT, HISTORY_END), CONTENT, HISTORY_END);
    if (!parsed.ok) throw new Error(parsed.error);
    for (const now of [HISTORY_END, HISTORY_END + 30 * DAY]) {
      expect(recommend(CONTENT, parsed.data.events, now)).toEqual(recommend(CONTENT, data.events, now));
      expect(situation(CONTENT, parsed.data.events, now).revisions).toEqual(situation(CONTENT, data.events, now).revisions);
    }
  });
});
