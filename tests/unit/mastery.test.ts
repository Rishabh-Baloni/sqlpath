import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/content';
import { skill } from '../../src/learning/evidence';
import { recommend } from '../../src/learning/recommend';
import { Student } from '../learningHelpers';

const state = (s: Student) => skill(CONTENT, s.events, 'filtering', s.now);
const next = (s: Student) => recommend(CONTENT, s.events, s.now);

const EASY = ['filter-eng-sales-salary', 'null-email-only', 'ind-priciest-in-stock'];
const eligible = () => new Student().solve(...EASY);
const provisional = () => eligible().start('m-filter-library').solve('m-filter-library');
const due = () => provisional().wait(25);

describe('states', () => {
  it('starts unassessed and recommends the first lesson', () => {
    const s = new Student();
    expect(state(s).state).toBe('not_assessed');
    expect(next(s)).toMatchObject({ kind: 'lesson', unitId: 'select-basics' });
  });

  it('treats reading as learning, never as mastery', () => {
    const s = new Student().read('select-basics').read('where').read('sorting').read('nulls');
    expect(state(s)).toMatchObject({ state: 'learning', counted: [] });
  });

  it('moves from practising to eligible only with three unaided solves covering the required concepts', () => {
    const s = new Student().solve(EASY[0], EASY[1]);
    expect(state(s)).toMatchObject({ state: 'practising', missing: ['sorting'] });
    s.solve(EASY[2]);
    expect(state(s)).toMatchObject({ state: 'eligible', missing: [] });
    expect(next(s)).toMatchObject({ kind: 'mastery', exerciseId: 'm-filter-library' });
  });

  it('needs the missing concept even with enough solves', () => {
    const s = new Student().solve('filter-eng-sales-salary', 'ind-priciest-in-stock', 'g-where-urgent-tickets', 'g-select-price-list');
    expect(state(s)).toMatchObject({ missing: ['nulls'] });
    expect(state(s).state).not.toBe('eligible');
    expect(next(s).exerciseId).toMatch(/ind-active-cities|null-email-only/);
  });

  it('counts only one guided problem while independent problems remain', () => {
    const s = new Student().solve('g-where-urgent-tickets', 'g-sorting-leaderboard', 'g-nulls-undelivered', 'g-nulls-or-zero');
    expect(state(s).counted).toHaveLength(1);
    expect(state(s).state).toBe('practising');
  });

  it('reaches provisional mastery, then revision due after a day, then mastered', () => {
    const s = provisional();
    expect(state(s).state).toBe('provisional');
    expect(next(s).areaId).not.toBe('filtering');
    s.wait(23);
    expect(state(s).state).toBe('provisional');
    s.wait(2);
    expect(state(s).state).toBe('revision_due');
    expect(next(s)).toMatchObject({ kind: 'review', exerciseId: 'r-filter-grades' });
    s.start('r-filter-grades').solve('r-filter-grades');
    expect(state(s).state).toBe('mastered');
  });
});

describe('help and repetition add no independent evidence', () => {
  it.each([1, 2, 3] as const)('a level %i hint makes the solve assisted', (level) => {
    const s = new Student().hint(EASY[0], level).solve(EASY[0]);
    expect(state(s)).toMatchObject({ counted: [], assisted: 1 });
  });

  it('a revealed solution never counts, however often it is submitted', () => {
    const s = new Student().reveal(EASY[0]).solve(EASY[0]).solve(EASY[0]).solve(EASY[0]);
    expect(state(s)).toMatchObject({ counted: [], assisted: 1 });
  });

  it('solving one problem repeatedly counts once', () => {
    const s = new Student().solve(EASY[0], EASY[0], EASY[0], EASY[0]);
    expect(state(s).counted).toEqual([EASY[0]]);
  });

  it('help opened after solving does not remove the evidence', () => {
    const s = new Student().solve(EASY[0]).reveal(EASY[0]).hint(EASY[0]);
    expect(state(s).counted).toEqual([EASY[0]]);
  });

  it('treats help recorded in the same millisecond as coming before the answer', () => {
    for (const help of ['hint', 'reveal'] as const) {
      const s = new Student()[help](EASY[0]).solve(EASY[0]);
      const same = s.events.map((e) => ({ ...e, at: 42 })).reverse();
      expect(skill(CONTENT, same, 'filtering', 100)).toMatchObject({ counted: [], assisted: 1 });
    }
  });

  it('records a pass even if the same query failed to finish before', () => {
    const s = new Student().submit(EASY[0], 'time_limit', 'same').submit(EASY[0], 'accepted', 'same');
    expect(state(s).counted).toEqual([EASY[0]]);
  });

  it('records an identical submission once', () => {
    const s = new Student().submit(EASY[1], 'wrong_answer', 'same').submit(EASY[1], 'wrong_answer', 'same').submit(EASY[1], 'wrong_answer', 'same');
    expect(s.events).toHaveLength(1);
    expect(state(s).reinforcement).toEqual([]);
  });
});

describe('reserved challenges', () => {
  it('does not count a challenge opened before eligibility, and does not offer it again', () => {
    const s = new Student().start('m-filter-library').solve('m-filter-library', ...EASY);
    expect(state(s).state).toBe('eligible');
    expect(state(s).masteryLeft).toEqual(['m-filter-flights', 'm-filter-menu', 'm-filter-shelving']);
  });

  it('does not count a challenge whose solution or hint was opened', () => {
    for (const help of ['reveal', 'hint'] as const) {
      const s = eligible().start('m-filter-library')[help]('m-filter-library').solve('m-filter-library');
      expect(state(s).provisionalAt).toBeNull();
      expect(state(s).state).toBe('needs_reinforcement');
      expect(state(s).masteryLeft).toEqual(['m-filter-flights', 'm-filter-menu', 'm-filter-shelving']);
    }
  });

  it('allows a few attempts, then treats the challenge as failed', () => {
    const two = eligible().start('m-filter-library').fail('m-filter-library', 2).solve('m-filter-library');
    expect(state(two).state).toBe('provisional');
    const three = eligible().start('m-filter-library').fail('m-filter-library', 3).solve('m-filter-library');
    expect(state(three).provisionalAt).toBeNull();
  });

  it('keeps an opened, unfinished challenge as the one to do', () => {
    const s = eligible().start('m-filter-library');
    expect(next(s)).toMatchObject({ kind: 'mastery', exerciseId: 'm-filter-library' });
  });

  it('does not accept a review solved before it was due', () => {
    const s = provisional().start('r-filter-grades').solve('r-filter-grades').wait(48);
    expect(state(s).state).toBe('revision_due');
    expect(state(s).reviewLeft).toEqual(['r-filter-servers', 'r-filter-older', 'r-filter-parking']);
  });
});

describe('reinforcement', () => {
  const NULLS = 'null-email-only';

  it('starts after three wrong answers, not two, and syntax errors do not count', () => {
    const s = new Student().fail(NULLS, 2).submit(NULLS, 'syntax_error').submit(NULLS, 'execution_error');
    expect(state(s).state).toBe('practising');
    s.fail(NULLS, 1);
    expect(state(s).state).toBe('needs_reinforcement');
  });

  it('walks through lesson, a different guided problem, then an independent one', () => {
    const s = new Student().solve('filter-eng-sales-salary').fail(NULLS);
    expect(next(s)).toMatchObject({ kind: 'reinforce', unitId: 'nulls', stage: 'mistakes' });
    s.read('nulls', 'idea');
    expect(next(s)).toMatchObject({ stage: 'mistakes' });
    s.read('nulls', 'mistakes');
    expect(next(s)).toMatchObject({ kind: 'reinforce', exerciseId: 'g-nulls-undelivered' });
    s.hint('g-nulls-undelivered').solve('g-nulls-undelivered');
    expect(next(s)).toMatchObject({ kind: 'reinforce', exerciseId: 'ind-active-cities' });
    s.solve('ind-active-cities');
    expect(state(s).state).toBe('practising');
    expect(next(s).kind).toBe('independent');
  });

  it('is settled by solving the same problem without help', () => {
    const s = new Student().fail(NULLS).solve(NULLS);
    expect(state(s).reinforcement).toEqual([]);
  });

  it('blocks eligibility until the weak concept is dealt with', () => {
    const s = new Student().fail(NULLS).solve('filter-eng-sales-salary', 'ind-priciest-in-stock', 'ind-active-cities');
    expect(state(s).state).toBe('needs_reinforcement');
  });

  it('never traps a student when there is nothing left to practise', () => {
    const all = CONTENT.exercises.filter((e) => e.area === 'filtering' && e.role !== 'mastery' && e.role !== 'review');
    const s = new Student();
    all.filter((e) => e.id !== NULLS).forEach((e) => s.reveal(e.id));
    s.fail(NULLS).read('nulls', 'mistakes');
    expect(state(s).reinforcement).toEqual([]);
  });

  it('returns after a failed review and schedules a new one once recovered', () => {
    const s = due().start('r-filter-grades').fail('r-filter-grades');
    expect(state(s).state).toBe('needs_reinforcement');
    expect(next(s)).toMatchObject({ kind: 'reinforce', stage: 'mistakes' });
    s.read('nulls', 'demo').solve('g-nulls-undelivered', 'ind-active-cities');
    const recovered = state(s);
    expect(recovered.state).toBe('provisional');
    expect(recovered.reviewDueAt).toBeGreaterThan(s.now);
    s.wait(25);
    expect(next(s)).toMatchObject({ kind: 'review', exerciseId: 'r-filter-servers' });
  });

  it('reopens a mastered skill when later evidence shows weakness', () => {
    const s = due().start('r-filter-grades').solve('r-filter-grades').fail('ind-active-cities');
    expect(state(s)).toMatchObject({ state: 'needs_reinforcement' });
    expect(state(s).masteredAt).not.toBeNull();
  });
});

describe('recommendations differ with history', () => {
  it('lets a strong student move on without reading lessons', () => {
    const s = new Student().solve('filter-eng-sales-salary');
    expect(next(s).kind).toBe('independent');
  });

  it('continues an unfinished lesson, then offers its guided practice', () => {
    const s = new Student().read('select-basics', 'idea', 'demo');
    expect(next(s)).toMatchObject({ kind: 'continue_lesson', unitId: 'select-basics' });
    s.read('select-basics');
    expect(next(s)).toMatchObject({ kind: 'guided', exerciseId: 'g-select-price-list' });
    s.solve('g-select-price-list');
    expect(next(s)).toMatchObject({ kind: 'lesson', unitId: 'where' });
  });

  it('never offers a revealed problem as an unfamiliar challenge', () => {
    const s = eligible().reveal('m-filter-library');
    expect(state(s).masteryLeft).toEqual(['m-filter-flights', 'm-filter-menu', 'm-filter-shelving']);
    expect(next(s).exerciseId).toBe('m-filter-flights');
  });
});
