/** Simulated students. Pure: no browser, engine or storage. */
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/content';
import { conceptEvidence } from '../../src/learning/concepts';
import { diagnosticState, nextQuestion } from '../../src/learning/diagnostic';
import { rank } from '../../src/learning/difficulty';
import { records, skills } from '../../src/learning/evidence';
import { isEvent } from '../../src/storage/schema';
import { ids, type Preferences } from '../../src/learning/events';
import { dailyPlan, outlook, planEvent } from '../../src/learning/plan';
import { addDays, localDate } from '../../src/learning/preferences';
import { activities, recommend } from '../../src/learning/recommend';
import { HOUR, Student } from '../learningHelpers';

const DAY = 24 * HOUR;
const exercise = (id: string) => CONTENT.exercises.find((e) => e.id === id)!;
const item = (id: string) => CONTENT.diagnostic.find((d) => d.id === id)!;

function prefs(s: Student, p: Partial<Preferences>) {
  const preferences: Preferences = { experience: null, goal: null, deadline: null, minutes: 30, ...p };
  s.add({ id: ids.preferences, type: 'preferences', preferences });
  return s;
}

/** Answers the diagnostic as a student who gets the listed questions wrong. */
function diagnose(s: Student, experience: Preferences['experience'], wrong: string[] = []): string[] {
  const asked: string[] = [];
  for (let q = nextQuestion(CONTENT, s.events, experience); q; q = nextQuestion(CONTENT, s.events, experience)) {
    asked.push(q.id);
    s.add({ id: ids.diagnostic(q.id), type: 'diagnostic', itemId: q.id, correct: !wrong.includes(q.id), unsure: false });
  }
  return asked;
}

const state = (s: Student, area: string) => skills(CONTENT, s.events, s.now).find((k) => k.area === area)!;
const concepts = (s: Student) => conceptEvidence(CONTENT, s.events, records(CONTENT, s.events), skills(CONTENT, s.events, s.now));
const next = (s: Student) => recommend(CONTENT, s.events, s.now);
const areaOfExercise = (id?: string) => (id ? exercise(id).area : undefined);

/** Fails a problem on specific datasets. */
function wrongOn(s: Student, id: string, failed: string[], n = 1) {
  for (let i = 0; i < n; i++) s.attempt(id, 'wrong_answer', `SELECT ${i} /* ${failed} ${s.events.length} */`, failed);
}

/** Datasets of an exercise built to catch a concept. */
const catching = (id: string, concept: string) => exercise(id).datasets.filter((d) => d.checks?.includes(concept as never)).map((d) => d.id);

const finishLessons = (s: Student, area: string) => CONTENT.units.filter((u) => u.area === area).forEach((u) => s.read(u.id));

describe('simulated students', () => {
  it('A: a complete beginner starts at the first lesson', () => {
    const s = prefs(new Student(), { experience: 'new' });
    expect(next(s)).toMatchObject({ kind: 'lesson', unitId: 'select-basics' });
    expect(activities(CONTENT, s.events, s.now).some((a) => a.kind === 'diagnostic')).toBe(false);
    expect(Object.values(concepts(s)).every((c) => c.status === 'not_assessed')).toBe(true);
  });

  it('A: a beginner trying the diagnostic is not asked about later topics after missing basics', () => {
    const s = prefs(new Student(), { experience: 'new' });
    const asked = diagnose(s, 'new', ['dq-filter-basic']);
    expect(asked.every((id) => item(id).area === 'filtering')).toBe(true);
    expect(asked.length).toBeLessThanOrEqual(3);
    expect(concepts(s).grouping.status).toBe('not_assessed');
    expect(next(s).areaId).toBe('filtering');
  });

  it('B: strong filtering and little aggregation skips filtering explanations without claiming mastery', () => {
    const s = prefs(new Student(), { experience: 'intermediate' });
    expect(next(s).kind).toBe('diagnostic');
    diagnose(s, 'intermediate', ['dq-agg-group', 'dp-count']);
    expect(concepts(s).nulls.status).toBe('demonstrated');
    expect(state(s, 'filtering').state).toBe('learning');
    expect(state(s, 'filtering').counted).toEqual([]);
    const first = next(s);
    expect(first.areaId).toBe('filtering');
    expect(first.kind).toMatch(/independent|harder/);
    // After showing filtering independently, aggregation starts with its lesson, not more filtering.
    for (const id of ['filter-eng-sales-salary', 'null-email-only', 'ind-priciest-in-stock', 'ind-active-cities']) s.solve(id);
    const queue = activities(CONTENT, s.events, s.now);
    expect(queue.find((a) => a.areaId === 'aggregation')).toBeTruthy();
    expect(queue.filter((a) => a.kind === 'lesson' && a.areaId === 'filtering').map((a) => a.unitId)).toEqual([]);
  });

  it('C: repeated unmatched-row failures bring targeted LEFT JOIN work, not the whole area', () => {
    const s = new Student();
    s.solve('g-join-inner');
    const id = 'leftjoin-department-headcount';
    wrongOn(s, id, catching(id, 'outer').slice(0, 1).concat(catching(id, 'counting')), 3);
    const [r] = state(s, 'joins').reinforcement;
    expect(r.stage).toBe('lesson');
    expect(r.uncertain).toBe(false);
    expect(r.concepts.length).toBeLessThan(exercise(id).concepts.length);
    const first = next(s);
    expect(first.kind).toBe('reinforce');
    expect(first.unitId).toBe(r.unitId);
    expect(first.observed).toBeTruthy();
    expect(first.meaning).toContain('may');
    // Review that part, then a different guided problem, then a new independent one.
    s.read(r.unitId, 'mistakes');
    const guided = next(s);
    expect(guided.exerciseId).not.toBe(id);
    s.solve(guided.exerciseId!);
    const independent = next(s);
    expect(independent.exerciseId).toBeTruthy();
    expect([id, guided.exerciseId]).not.toContain(independent.exerciseId);
    s.solve(independent.exerciseId!);
    expect(state(s, 'joins').reinforcement).toEqual([]);
  });

  it('D: a hint-dependent student is steered to independent work and gains no mastery', () => {
    const s = new Student();
    finishLessons(s, 'filtering');
    for (const id of ['g-where-urgent-tickets', 'null-email-only', 'filter-eng-sales-salary']) {
      s.hint(id);
      s.solve(id);
    }
    const f = state(s, 'filtering');
    expect(f.counted).toEqual([]);
    expect(f.state).not.toBe('eligible');
    const first = next(s);
    expect(first.kind).toBe('independent');
    expect(first.meaning).toMatch(/without help/i);
  });

  it('E: a fast student gets harder problems and then the mastery challenge', () => {
    const s = new Student();
    finishLessons(s, 'filtering');
    s.solve('null-email-only');
    s.solve('filter-eng-sales-salary');
    const harder = next(s);
    expect(harder.kind).toBe('harder');
    const unsolved = CONTENT.exercises.filter((e) => e.area === 'filtering' && e.role === 'independent' && !['null-email-only', 'filter-eng-sales-salary'].includes(e.id));
    expect(rank(exercise(harder.exerciseId!))).toBeGreaterThanOrEqual(Math.min(...unsolved.map(rank)));
    s.solve(harder.exerciseId!);
    for (let k = next(s); k.kind !== 'mastery'; k = next(s)) {
      expect(areaOfExercise(k.exerciseId)).toBe('filtering');
      s.solve(k.exerciseId!);
    }
  });

  it('F: NULL failures across different exercises start focused reinforcement', () => {
    const s = new Student();
    for (const id of ['null-email-only', 'g-nulls-or-zero']) wrongOn(s, id, catching(id, 'nulls').slice(1, 2), 2);
    const [r] = state(s, 'filtering').reinforcement;
    expect(r).toMatchObject({ unitId: 'nulls', concepts: ['nulls'], problems: 2, stage: 'lesson' });
    expect(concepts(s).nulls.status).toBe('needs_reinforcement');
    expect(concepts(s).grouping.status).toBe('not_assessed');
    expect(next(s)).toMatchObject({ kind: 'reinforce', unitId: 'nulls' });
  });

  it('G: a short deadline with little time gives a realistic, honest plan', () => {
    const s = new Student(Date.UTC(2026, 11, 8, 9));
    prefs(s, { experience: 'basic', goal: 'software', minutes: 15, deadline: addDays(s.now, 7) });
    s.add({ id: ids.diagnosticEnd, type: 'diagnostic-end', reason: 'skipped' });
    const plan = dailyPlan(CONTENT, s.events, s.now);
    expect(plan.items.length).toBeGreaterThan(0);
    expect(plan.items.reduce((n, i) => n + i.minutes, 0)).toBeLessThanOrEqual(20);
    expect(plan.items[0].unitId).not.toBe('select-basics');
    const view = outlook(CONTENT, s.events, s.now);
    expect(view.availableMinutes).toBe(105);
    expect(view.neededMinutes).toBeGreaterThan(view.availableMinutes!);
    expect(view.areas.some((a) => a.fits !== 'yes')).toBe(true);
    expect(view.notCovered).toContain('stored procedures and triggers');
  });

  it('H: a returning student gets revision and new material, without a backlog', () => {
    const s = new Student();
    finishLessons(s, 'filtering');
    for (const id of ['filter-eng-sales-salary', 'null-email-only', 'ind-priciest-in-stock']) s.solve(id);
    s.start('m-filter-library');
    s.solve('m-filter-library');
    expect(state(s, 'filtering').provisionalAt).not.toBeNull();
    s.add(planEvent(dailyPlan(CONTENT, s.events, s.now), dailyPlan(CONTENT, s.events, s.now).items, s.now));
    s.wait(20 * 24);
    const plan = dailyPlan(CONTENT, s.events, s.now);
    expect(plan.away).toBeGreaterThanOrEqual(19);
    expect(plan.items.some((i) => i.kind === 'review')).toBe(true);
    expect(plan.items.some((i) => i.kind === 'lesson')).toBe(true);
    expect(plan.items.reduce((n, i) => n + i.minutes, 0)).toBeLessThanOrEqual(45);
    // A review left undone does not keep blocking new material.
    s.read('aggregates', 'idea');
    expect(next(s).kind).not.toBe('review');
    expect(activities(CONTENT, s.events, s.now).some((a) => a.kind === 'review')).toBe(true);
  });

  it('I: with every mastery challenge used there is no fake fresh one and no reset', () => {
    const s = new Student();
    finishLessons(s, 'filtering');
    const solved = ['filter-eng-sales-salary', 'null-email-only', 'ind-priciest-in-stock'];
    for (const id of solved) s.solve(id);
    const challenges = CONTENT.exercises.filter((e) => e.area === 'filtering' && e.role === 'mastery');
    for (const c of challenges) s.reveal(c.id);
    const f = state(s, 'filtering');
    expect(f.exhausted).toBe('mastery');
    expect(f.masteryLeft).toEqual([]);
    expect(f.provisionalAt).toBeNull();
    expect(f.counted).toEqual(solved);
    for (const c of challenges) s.solve(c.id, 'SELECT 1 /* copied */');
    expect(state(s, 'filtering').provisionalAt).toBeNull();
    const queue = activities(CONTENT, s.events, s.now);
    expect(queue.some((a) => a.kind === 'mastery' && a.areaId === 'filtering')).toBe(false);
    expect(queue.some((a) => a.kind === 'revise' && a.observed?.includes('used'))).toBe(true);
    expect(queue.some((a) => a.areaId === 'aggregation')).toBe(true);
  });

  it('J: engine and storage failures cause no penalty or diagnosis', () => {
    const s = new Student();
    s.solve('null-email-only');
    const before = skills(CONTENT, s.events, s.now);
    // The history cannot even express them: storage rejects such records.
    for (const verdict of ['internal_error', 'cancelled', 'unavailable']) {
      const record = { id: 'x', at: s.now, type: 'attempt', exerciseId: 'filter-eng-sales-salary', version: 1, sql: 'SELECT 1', verdict, passed: 0, total: 3, failedTags: [] };
      expect(isEvent(record)).toBe(false);
    }
    // Runs that did not finish are recorded but diagnose nothing.
    for (let i = 0; i < 6; i++) s.submit('filter-eng-sales-salary', i % 2 ? 'time_limit' : 'result_limit');
    expect(state(s, 'filtering').reinforcement).toEqual([]);
    expect(state(s, 'filtering').counted).toEqual(before[0].counted);
    expect(concepts(s).comparison.status).not.toBe('needs_reinforcement');
  });
});

describe('edge cases', () => {
  it('syntax errors alone never start reinforcement or lower difficulty', () => {
    const s = new Student();
    for (let i = 0; i < 8; i++) s.attempt('null-email-only', 'syntax_error', `SELEC ${i}`);
    expect(state(s, 'filtering').reinforcement).toEqual([]);
  });

  it('says when evidence cannot single out a concept', () => {
    const s = new Student();
    const id = 'leftjoin-department-headcount';
    wrongOn(s, id, exercise(id).datasets.map((d) => d.id), 3);
    expect(state(s, 'joins').reinforcement[0].uncertain).toBe(true);
    expect(next(s).meaning).toMatch(/do not show which/);
  });

  it('keeps a chosen topic and postponed activities', () => {
    const s = new Student();
    s.add({ id: ids.focus, type: 'focus', area: 'joins' });
    expect(next(s).areaId).toBe('joins');
    const key = next(s).key;
    s.add({ id: ids.defer(key), type: 'defer', key, until: s.now + DAY });
    expect(next(s).key).not.toBe(key);
    s.wait(2 * 24);
    expect(next(s).key).toBe(key);
  });

  it('keeps completed items when the plan changes and adds nothing for mere runs', () => {
    const s = prefs(new Student(), { experience: 'new', minutes: 60 });
    const first = dailyPlan(CONTENT, s.events, s.now);
    s.add(planEvent(first, first.items, s.now));
    s.attempt(first.items.find((i) => i.exerciseId)!.exerciseId!, 'syntax_error', 'SELEC');
    expect(dailyPlan(CONTENT, s.events, s.now).signature).toBe(first.signature);
    expect(dailyPlan(CONTENT, s.events, s.now).changed).toBe(false);
    s.read(first.items[0].unitId!, 'idea', 'demo', 'try', 'mistakes', 'practice');
    expect(dailyPlan(CONTENT, s.events, s.now).items[0].done).toBe(true);
    prefs(s, { experience: 'new', minutes: 15 });
    const smaller = dailyPlan(CONTENT, s.events, s.now);
    expect(smaller.changed).toBe(true);
    expect(smaller.items[0]).toMatchObject({ key: first.items[0].key, done: true });
    expect(smaller.items.length).toBeLessThan(first.items.length);
  });

  it('treats a passed deadline as no deadline', () => {
    const s = new Student();
    prefs(s, { deadline: addDays(s.now, -3) });
    expect(outlook(CONTENT, s.events, s.now).daysLeft).toBe(-3);
    expect(next(s).reason).not.toMatch(/days away/);
    expect(localDate(s.now)).toMatch(/^\d{4}-\d\d-\d\d$/);
  });

  it('resumes the diagnostic where it stopped and respects skipping', () => {
    const s = new Student();
    const first = nextQuestion(CONTENT, s.events, 'basic')!;
    s.add({ id: ids.diagnostic(first.id), type: 'diagnostic', itemId: first.id, correct: true, unsure: false });
    expect(diagnosticState(CONTENT, s.events, 'basic')).toMatchObject({ inProgress: true, answered: 1 });
    expect(next(s).kind).toBe('diagnostic');
    s.wait(1);
    s.add({ id: ids.diagnosticEnd, type: 'diagnostic-end', reason: 'skipped' });
    expect(next(s).kind).not.toBe('diagnostic');
  });
});

describe('naming a specific mistake', () => {
  const id = 'null-email-only';
  const confused = "SELECT id, name FROM customers WHERE (phone IS NULL OR phone = '') AND email IS NOT NULL";
  const other = 'SELECT id, name FROM customers WHERE phone IS NULL';
  const answers = (sql: string[]) => {
    const s = new Student();
    sql.forEach((q, i) => s.attempt(id, 'wrong_answer', `${q} -- ${i}`, ['empty-string']));
    return state(s, 'filtering').reinforcement[0].mistakeId;
  };

  it('needs at least half of the wrong answers to point to it', () => {
    expect(answers([confused, other, other])).toBeUndefined();
    expect(answers([confused, confused, other])).toBe('null-not-zero');
  });

  it('is not named from failing datasets alone', () => {
    expect(answers([other, other, other])).toBeUndefined();
  });
});
