/**
 * Opens storage captured from the real Phase 2 build (before any Phase 3 change)
 * and checks that Phase 3 reads it without loss and derives the same standing.
 */
import { diagnosticState, extraChecks } from '../../src/learning/diagnostic';
import { situation } from '../../src/learning/recommend';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/content';
import { skills } from '../../src/learning/evidence';
import { ids } from '../../src/learning/events';
import { dailyPlan, planEvent } from '../../src/learning/plan';
import { preferencesFrom } from '../../src/learning/preferences';
import { recommend } from '../../src/learning/recommend';
import { finished, openDatabase } from '../../src/storage/db';
import { ProgressRepository } from '../../src/storage/repository';
import fixture from '../fixtures/phase2-storage.json';

/** Writes the captured records exactly as they were, bypassing today's code. */
async function phase2Database() {
  const factory = new IDBFactory();
  const db = await openDatabase(factory);
  for (const name of ['events', 'drafts', 'positions'] as const) {
    const transaction = db.transaction(name, 'readwrite');
    for (const record of fixture[name]) transaction.objectStore(name).put(record);
    await finished(transaction);
  }
  db.close();
  return factory;
}

async function open(factory: IDBFactory) {
  const repository = new ProgressRepository(factory);
  await repository.open();
  return repository;
}

const now = Math.max(...fixture.events.map((e) => e.at));

describe('Phase 2 progress', () => {
  it('is read completely', async () => {
    const snapshot = (await open(await phase2Database())).getSnapshot();
    expect(snapshot.warning).toBeNull();
    expect(snapshot.events).toHaveLength(fixture.events.length);
    expect(Object.keys(snapshot.drafts)).toHaveLength(fixture.drafts.length);
    expect(Object.keys(snapshot.positions)).toHaveLength(fixture.positions.length);
  });

  it('derives the standing Phase 2 showed', async () => {
    const { events } = (await open(await phase2Database())).getSnapshot();
    const [filtering, aggregation, joins] = skills(CONTENT, events, now);
    expect(filtering).toMatchObject({
      state: 'provisional',
      counted: ['filter-eng-sales-salary', 'null-email-only', 'ind-priciest-in-stock'],
      assisted: 0,
      reinforcement: [],
    });
    // Each area gained one variant of each kind; the earlier ones are still unused.
    expect(filtering.masteryLeft).toEqual(['m-filter-flights', 'm-filter-menu', 'm-filter-shelving']);
    expect(filtering.reviewLeft).toEqual(['r-filter-grades', 'r-filter-servers', 'r-filter-parking', 'r-filter-older']);
    expect(aggregation).toMatchObject({ state: 'practising', counted: [], assisted: 1 });
    expect(aggregation.masteryLeft).toEqual(['m-agg-courses', 'm-agg-energy', 'm-agg-venues', 'm-agg-arrears']);
    expect(joins).toMatchObject({ state: 'needs_reinforcement', counted: [] });
    expect(joins.reinforcement).toHaveLength(1);
    expect(joins.reinforcement[0]).toMatchObject({ exerciseId: 'leftjoin-department-headcount', stage: 'lesson', uncertain: true });
  });

  it('gets no invented preferences, and can add Phase 3 records without changing old ones', async () => {
    const factory = await phase2Database();
    const repository = await open(factory);
    const { events } = repository.getSnapshot();
    expect(preferencesFrom(events)).toMatchObject({ set: false, experience: null, minutes: 30 });
    expect(recommend(CONTENT, events, now)).toMatchObject({ kind: 'reinforce', areaId: 'joins' });

    const plan = dailyPlan(CONTENT, events, now);
    await repository.record(planEvent(plan, plan.items, now));
    await repository.record({ id: ids.preferences, type: 'preferences', at: now, preferences: { experience: 'basic', goal: null, deadline: null, minutes: 15 } });
    repository.close();

    const again = (await open(factory)).getSnapshot();
    expect(again.warning).toBeNull();
    for (const event of fixture.events) expect(again.events).toContainEqual(event);
    expect(again.events).toHaveLength(fixture.events.length + 2);
    const states = skills(CONTENT, again.events, now).map((s) => s.state);
    expect(states.slice(0, 3)).toEqual(['provisional', 'practising', 'needs_reinforcement']);
    // Topics added later get nothing from this history.
    expect(states.slice(3)).toEqual(Array(6).fill('not_assessed'));
  });
});

describe('after the curriculum grew', () => {
  const ladderIds = CONTENT.ladders.flatMap((l) => l.levels);
  const answered = ladderIds.map((itemId, i) => ({ id: `diagnostic:${itemId}`, type: 'diagnostic' as const, at: 1000 + i, itemId, correct: true, unsure: false }));

  it('keeps a finished diagnostic finished', () => {
    expect(diagnosticState(CONTENT, answered, 'new')).toMatchObject({ finished: true, inProgress: false });
    expect(extraChecks(CONTENT, answered)).toHaveLength(6);
  });

  it('does not let a topic check reopen a diagnostic that was stopped', () => {
    const stopped = [answered[0], { id: 'diagnostic-end', type: 'diagnostic-end' as const, at: 2000, reason: 'stopped' as const }];
    const later = { id: 'diagnostic:da-rank', type: 'diagnostic' as const, at: 3000, itemId: 'da-rank', correct: true, unsure: false };
    expect(diagnosticState(CONTENT, [...stopped, later], 'new')).toMatchObject({ finished: true, inProgress: false, answered: 1 });
  });

  it('treats a theory answer as limited evidence only', () => {
    const quiz = { id: 'quiz:p-window', type: 'quiz' as const, at: 1000, itemId: 'p-window', correct: true };
    const { concepts, skills: all } = situation(CONTENT, [quiz], 2000);
    expect(concepts.frames.status).toBe('limited');
    expect(all.every((s) => s.provisionalAt === null)).toBe(true);
  });
});
