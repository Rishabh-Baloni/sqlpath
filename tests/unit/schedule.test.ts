import { afterEach, describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/content';
import { records } from '../../src/learning/evidence';
import { ids } from '../../src/learning/events';
import { freshness, pickProblem } from '../../src/learning/revision';
import { activities, recommend, situation } from '../../src/learning/recommend';
import { DAY, effectiveDue, schedules } from '../../src/learning/schedule';
import { localDate } from '../../src/learning/preferences';
import { Student } from '../learningHelpers';

// null-email-only practises "nulls" and "logic", both tracked under F2.
const A = 'null-email-only';
const B = 'g-nulls-undelivered';
const C = 'g-nulls-or-zero';

const f2 = (s: Student) => schedules(CONTENT, s.events).find((x) => x.skill === 'F2')!;
const gap = (s: Student) => (f2(s).dueAt - f2(s).lastAt) / DAY;
const started = () => new Student(Date.UTC(2026, 0, 5, 12)).solve(A);
/** Moves the clock to the due time. */
const toDue = (s: Student) => s.wait(Math.max(0, f2(s).dueAt - s.now) / 3_600_000 + 1);
const prefs = (s: Student, deadline: string | null, minutes = 30) =>
  s.add({ id: ids.preferences, type: 'preferences', preferences: { experience: 'basic', goal: 'general', deadline, minutes } });
const item = (s: Student) => situation(CONTENT, s.events, s.now).revisions.find((r) => r.skill === 'F2')!;

describe('review scheduling', () => {
  it('starts one day after the first unaided success, one schedule per skill', () => {
    const s = started();
    expect(f2(s)).toMatchObject({ level: 0, history: [] });
    expect(gap(s)).toBe(1);
    s.solve(B, C);
    const skills = schedules(CONTENT, s.events).map((x) => x.skill);
    expect(new Set(skills).size).toBe(skills.length);
  });

  it('does not start from assisted work, hints or revealed solutions', () => {
    const s = new Student().hint(A).solve(A).reveal(B).solve(B);
    expect(schedules(CONTENT, s.events)).toEqual([]);
  });

  it('lengthens the interval with each successful review: 1, 3, 7, 14, 30, 60 days', () => {
    const s = started();
    const seen = [gap(s)];
    for (const id of [B, C, A, B, C, A]) {
      toDue(s).solve(id);
      // The same SQL text is a duplicate record, so each solve uses new text.
      seen.push(gap(s));
    }
    expect(seen).toEqual([1, 3, 7, 14, 30, 60, 60]);
    expect(f2(s).history.map((h) => h.outcome).slice(0, 3)).toEqual(['verified', 'verified', 'recalled']);
  });

  it('ignores success before the date', () => {
    const s = started();
    const due = f2(s).dueAt;
    s.solve(B, C);
    expect(f2(s).dueAt).toBe(due);
  });

  it('keeps the level and shortens the next interval after assisted review', () => {
    const s = started();
    toDue(s).solve(B);
    toDue(s).hint(C).solve(C);
    expect(f2(s)).toMatchObject({ level: 1 });
    expect(gap(s)).toBe(1);
    expect(f2(s).history.at(-1)!.outcome).toBe('assisted');
  });

  it('counts a revealed solution as assisted, and picks another problem afterwards', () => {
    const s = started();
    toDue(s).reveal(B).solve(B);
    expect(f2(s).history.map((h) => h.outcome)).toEqual(['assisted']);
    expect(f2(s).level).toBe(0);
    const picked = pickProblem(records(CONTENT, s.events), ['nulls'], s.now + 2 * DAY)!;
    expect(picked.exercise.id).not.toBe(B);
  });

  it('reduces the level after a clear failure and checks again next day, keeping history', () => {
    const s = started();
    toDue(s).solve(B);
    toDue(s).solve(C);
    expect(f2(s).level).toBe(2);
    toDue(s);
    for (const n of [1, 2, 3]) s.attempt('r-filter-grades', 'wrong_answer', `SELECT ${n}`, ['case-1']);
    expect(f2(s)).toMatchObject({ level: 0 });
    expect(f2(s).weak.length).toBeGreaterThan(0);
    expect(gap(s)).toBe(1);
    expect(f2(s).history).toHaveLength(3);
  });

  it('does not label anything weak from one wrong answer or an unclear failure', () => {
    const s = started();
    toDue(s).solve(B);
    toDue(s).submit(C, 'wrong_answer');
    expect(f2(s)).toMatchObject({ level: 1, weak: [] });
    s.fail(C, 2);
    expect(f2(s)).toMatchObject({ level: 1, weak: [] });
    expect(gap(s)).toBeLessThanOrEqual(1);
  });

  it('records a failed due review even when the evidence points to another skill', () => {
    const s = started();
    toDue(s);
    // ind-active-cities checks F1 and F2; these datasets implicate sorting and duplicates (F1).
    const exercise = CONTENT.exercises.find((e) => e.id === 'ind-active-cities')!;
    const elsewhere = exercise.datasets.filter((d) => d.checks?.length && d.checks.every((c) => c === 'sorting' || c === 'distinct')).map((d) => d.id);
    for (const n of [1, 2, 3]) s.attempt(exercise.id, 'wrong_answer', `SELECT ${n}`, elsewhere.length ? elsewhere : ['sample']);
    expect(f2(s).history.map((h) => h.outcome)).toEqual(['failed']);
    expect(f2(s)).toMatchObject({ level: 0 });
  });

  it('ignores syntax and engine errors', () => {
    const s = started();
    const before = { ...f2(s) };
    toDue(s);
    for (const v of ['syntax_error', 'execution_error', 'time_limit', 'result_limit'] as const) s.submit(B, v).submit(B, v).submit(B, v);
    expect(f2(s)).toEqual(before);
  });

  it('records a duplicated submission once', () => {
    const s = started();
    toDue(s).submit(B, 'accepted', 'same');
    const once = f2(s);
    s.submit(B, 'accepted', 'same');
    expect(f2(s)).toEqual(once);
  });

  it('calls a review overdue after a missed day, with one item per skill after any absence', () => {
    const s = started();
    toDue(s);
    expect(item(s).status).toBe('due');
    s.wait(24);
    expect(item(s).status).toBe('overdue');
    s.wait(24 * 400);
    const items = situation(CONTENT, s.events, s.now).revisions;
    expect(items.filter((r) => r.skill === 'F2')).toHaveLength(1);
    expect(item(s).activity).not.toBeNull();
    // Opening the application again changes nothing.
    expect(situation(CONTENT, s.events, s.now).revisions).toEqual(items);
  });

  it('does not let an overdue practice review displace the current lesson', () => {
    const s = prefs(new Student(), null);
    s.solve(A).wait(24 * 40);
    const queue = activities(CONTENT, s.events, s.now);
    // Listed once, whether as a review or as the same problem already next in study.
    const review = item(s).activity!;
    expect(queue.filter((a) => a.exerciseId === review.exerciseId)).toHaveLength(1);
    expect(recommend(CONTENT, s.events, s.now).key.startsWith('revision:')).toBe(false);
  });

  it('orders several due skills by date without giving two of them the same problem', () => {
    const s = new Student(Date.UTC(2026, 0, 5)).solve(A);
    s.wait(5).solve('g-agg-group').wait(5).solve('g-join-inner').wait(24 * 3);
    const due = situation(CONTENT, s.events, s.now).revisions.filter((r) => r.activity);
    expect(due.length).toBeGreaterThanOrEqual(3);
    expect(due.map((r) => r.dueAt)).toEqual([...due.map((r) => r.dueAt)].sort((a, b) => a - b));
    const chosen = due.flatMap((r) => (r.activity!.exerciseId ? [r.activity!.exerciseId] : []));
    expect(new Set(chosen).size).toBe(chosen.length);
  });

  it('prefers a problem not seen before, then recall, and revealed solutions last', () => {
    const s = started();
    const at = () => pickProblem(records(CONTENT, s.events), ['nulls'], s.now + 2 * DAY)!;
    expect(records(CONTENT, s.events).get(at().exercise.id)!.submissions).toBe(0);
    expect(['mastery', 'review']).not.toContain(at().exercise.role);
  });

  it('remembers a solution opened after solving, and does not call it clean recall', () => {
    const s = started().reveal(A);
    expect(records(CONTENT, s.events).get(A)).toMatchObject({ solvedUnaided: true, solutionSeen: true });
    const only = new Map([[A, records(CONTENT, s.events).get(A)!]]);
    expect(freshness(pickProblem(only, ['nulls'], s.now + 2 * DAY)!)).toBe('revealed');
  });

  it('offers a worked example when nothing suits, and never resets history', () => {
    const s = started();
    toDue(s);
    const pool = CONTENT.exercises.filter((e) => (e.role === 'guided' || e.role === 'independent') && e.concepts.some((c) => ['comparison', 'logic', 'precedence', 'ranges', 'nulls'].includes(c)));
    // Everything has just been tried, so no problem would be retrieval.
    pool.forEach((e) => s.submit(e.id, 'syntax_error'));
    expect(item(s).activity!.kind).toBe('reinforce');
    expect(item(s).activity!.exerciseId).toBeUndefined();
    expect(item(s).activity!.href).toMatch(/^\/learn\/[a-z-]+\/#demo$/);
    expect(records(CONTENT, s.events).get(A)!.solvedAt).not.toBeNull();
  });

  it('brings a later review forward for a near date, never before a day has passed', () => {
    const s = started();
    for (const id of [B, C, A]) toDue(s).solve(id);
    const schedule = f2(s);
    const inThreeDays = localDate(s.now + 3 * DAY);
    const pulled = effectiveDue(schedule, inThreeDays, s.now);
    expect(pulled).toBeLessThan(schedule.dueAt);
    expect(pulled).toBeGreaterThanOrEqual(schedule.lastAt + DAY);
    expect(effectiveDue(schedule, localDate(s.now), s.now)).toBeGreaterThanOrEqual(schedule.lastAt + DAY);
    // A passed or removed date restores the original one: nothing was overwritten.
    expect(effectiveDue(schedule, localDate(s.now - 3 * DAY), s.now)).toBe(schedule.dueAt);
    expect(effectiveDue(schedule, null, s.now)).toBe(schedule.dueAt);
  });

  it('leaves dates alone when daily availability changes', () => {
    const s = prefs(started(), null, 15);
    const before = f2(s);
    prefs(s, null, 60);
    expect(f2(s)).toEqual(before);
  });

  describe('time zones and clock changes', () => {
    const zone = process.env.TZ;
    afterEach(() => {
      process.env.TZ = zone;
    });

    it('measures intervals in elapsed time, whatever the zone or daylight saving', () => {
      const results = ['UTC', 'Asia/Kolkata', 'America/New_York', 'Pacific/Auckland'].map((tz) => {
        process.env.TZ = tz;
        // Spans the March 2026 daylight-saving change in New York.
        const s = new Student(Date.UTC(2026, 2, 7, 12)).solve(A);
        return f2(s).dueAt - f2(s).lastAt;
      });
      expect(new Set(results)).toEqual(new Set([DAY]));
    });

    it('keeps one dated schedule when the clock is set back', () => {
      const s = started();
      const due = f2(s).dueAt;
      s.now -= 3 * DAY;
      expect(item(s).status).toBe('upcoming');
      expect(f2(s).dueAt).toBe(due);
      s.solve(B);
      // Events are ordered by their stamps; there is still exactly one date, and it is finite.
      expect(schedules(CONTENT, s.events).filter((x) => x.skill === 'F2')).toHaveLength(1);
      expect(Number.isFinite(f2(s).dueAt)).toBe(true);
    });
  });

  it('brings a mastered skill forward when a mistake recurs', () => {
    const s = started();
    for (const id of [B, C, A]) toDue(s).solve(id);
    const wrong = (id: string) => s.attempt(id, 'wrong_answer', `SELECT 1 WHERE x = NULL -- ${id}`);
    s.wait(1);
    wrong('m-filter-library');
    wrong('r-filter-servers');
    const found = item(s);
    expect(found.dueAt).toBeLessThan(found.schedule.dueAt);
  });
});
