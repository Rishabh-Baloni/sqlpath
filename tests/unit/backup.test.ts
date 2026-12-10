import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import pkg from '../../package.json';
import { CONTENT } from '../../src/content';
import { ids, type LearningEvent } from '../../src/learning/events';
import { mistakes } from '../../src/learning/mistakes';
import { dailyPlan, planEvent } from '../../src/learning/plan';
import { recommend, situation } from '../../src/learning/recommend';
import { buildSession, sessionEvent } from '../../src/learning/sessions';
import { APP_VERSION, checksum, createBackup, MAX_BYTES, parseBackup, type BackupData } from '../../src/storage/backup';
import { ProgressRepository } from '../../src/storage/repository';
import fixture from '../fixtures/legacy-storage.json';
import { Student } from '../learningHelpers';

/** Preferences, diagnostic, lessons, drafts, independent, assisted and revealed work, mistakes and reviews. */
function representative(): { data: BackupData; now: number } {
  const s = new Student(Date.UTC(2026, 5, 1, 9));
  s.add({ id: ids.preferences, type: 'preferences', preferences: { experience: 'basic', goal: 'analyst', deadline: '2026-07-01', minutes: 30 } });
  s.add({ id: ids.diagnostic('dq-filter-basic'), type: 'diagnostic', itemId: 'dq-filter-basic', correct: true, unsure: false });
  s.read('select-basics').read('where', 'idea', 'demo');
  s.solve('null-email-only', 'filter-eng-sales-salary', 'ind-priciest-in-stock').start('m-filter-library').solve('m-filter-library');
  s.hint('g-agg-group').solve('g-agg-group').reveal('g-join-inner').solve('g-join-inner');
  s.attempt('g-nulls-undelivered', 'wrong_answer', "SELECT 'é ✓ <script>' WHERE x = NULL");
  s.attempt('g-nulls-or-zero', 'wrong_answer', 'SELECT 2 WHERE x = NULL');
  s.wait(48).start('r-filter-grades').solve('r-filter-grades');
  s.wait(72);
  const items = buildSession(CONTENT, s.events, s.now, 'revision', 30);
  s.add(sessionEvent('revision', 30, items, s.now));
  const plan = dailyPlan(CONTENT, s.events, s.now);
  s.add(planEvent(plan, plan.items, s.now));
  s.add({ id: ids.archive('equals-null'), type: 'archive', key: 'equals-null', archived: true });
  // Accepted results pass every dataset, as the application records them.
  const events = s.events.map((e) => (e.type === 'attempt' && e.verdict === 'accepted' ? { ...e, passed: 3 } : e));
  return {
    now: s.now,
    data: {
      events,
      drafts: [{ exerciseId: 'where', sql: 'SELECT 1', updatedAt: s.now }, { exerciseId: 'revise:null-email-only:2026-06-02', sql: '', updatedAt: s.now }],
      positions: [{ unitId: 'where', stage: 'demo', step: 2, updatedAt: s.now }],
    },
  };
}

const sorted = (d: BackupData) => ({
  events: [...d.events].sort((a, b) => a.id.localeCompare(b.id)),
  drafts: [...d.drafts].sort((a, b) => a.exerciseId.localeCompare(b.exerciseId)),
  positions: [...d.positions].sort((a, b) => a.unitId.localeCompare(b.unitId)),
});
const derived = (events: LearningEvent[], now: number) => {
  const at = situation(CONTENT, events, now);
  return {
    recommendation: recommend(CONTENT, events, now),
    plan: dailyPlan(CONTENT, events, now).items,
    revisions: at.revisions,
    skills: at.skills,
    mistakes: mistakes(CONTENT, events).map((g) => [g.key, g.status, g.archived]),
  };
};
const parse = (text: string, now: number) => parseBackup(text, CONTENT, now);

/** A file with a correct checksum and counts around altered records. */
function forge(change: (file: { data: Record<string, unknown[]>; [k: string]: unknown }) => void, keepChecksum = false) {
  const { data, now } = representative();
  const file = JSON.parse(createBackup(data, CONTENT, now));
  change(file);
  if (!keepChecksum) {
    file.checksum = checksum(JSON.stringify(file.data));
    file.counts = Object.fromEntries(Object.entries(file.data as Record<string, unknown[]>).map(([k, v]) => [k, v?.length]));
  }
  return { text: JSON.stringify(file), now };
}

const open = async (factory = new IDBFactory()) => {
  const repository = new ProgressRepository(factory);
  await repository.open();
  return repository;
};
const dataOf = (r: ProgressRepository): BackupData => {
  const s = r.getSnapshot();
  return { events: s.events, drafts: Object.values(s.drafts), positions: Object.values(s.positions) };
};

describe('backup and restore', () => {
  it('records the application version', () => {
    expect(APP_VERSION).toBe(pkg.version);
  });

  it('round-trips all data and gives the same recommendations on the same clock', async () => {
    const { data, now } = representative();
    const parsed = parse(createBackup(data, CONTENT, now), now);
    if (!parsed.ok) throw new Error(parsed.error);
    expect(parsed.warnings).toEqual([]);
    const target = await open();
    await target.record({ id: 'reveal:g-join-left', type: 'reveal', at: 1, exerciseId: 'g-join-left' });
    expect(await target.restore(parsed.data)).toBe(true);
    // Replaced, not merged.
    expect(sorted(dataOf(target))).toEqual(sorted(data));
    expect(derived(dataOf(target).events, now)).toEqual(derived(data.events, now));
    // Restoring twice duplicates nothing.
    await target.restore(parsed.data);
    expect(dataOf(target).events).toHaveLength(data.events.length);
  });

  it('accepts history saved by an earlier version', () => {
    const data = { events: fixture.events as LearningEvent[], drafts: fixture.drafts ?? [], positions: fixture.positions ?? [] } as BackupData;
    const now = Math.max(...data.events.map((e) => e.at)) + 1000;
    const parsed = parse(createBackup(data, CONTENT, now), now);
    expect(parsed).toMatchObject({ ok: true });
    if (parsed.ok) expect(parsed.data.events).toHaveLength(data.events.length);
  });

  it('keeps but reports history for removed or changed problems', () => {
    const { data, now } = representative();
    const changed = { ...CONTENT, exercises: CONTENT.exercises.filter((e) => e.id !== 'null-email-only').map((e) => (e.id === 'm-filter-library' ? { ...e, version: 2 } : e)) };
    const parsed = parseBackup(createBackup(data, CONTENT, now), changed, now);
    expect(parsed.ok && parsed.warnings).toHaveLength(2);
    expect(parsed.ok && parsed.data.events).toHaveLength(data.events.length);
  });

  const attempt = { id: 'attempt:x:1:accepted:z', type: 'attempt', at: 1, exerciseId: 'x', version: 1, sql: 'SELECT 1', verdict: 'accepted', passed: 1, total: 1, failedTags: [] };
  it.each([
    ['an unknown record type', { id: 'other:1', type: 'other', at: 1 }],
    ['a missing field', { ...attempt, sql: undefined }],
    ['a bad verdict', { ...attempt, verdict: 'excellent' }],
    ['a huge string', { ...attempt, sql: 'x'.repeat(100_000) }],
    ['a negative time', { ...attempt, at: -1 }],
    ['a time far after the export', { ...attempt, at: 8e12 }],
    ['an accepted result that failed data', { ...attempt, passed: 0 }],
    ['more datasets passed than exist', { ...attempt, verdict: 'wrong_answer', passed: 5 }],
    ['an id that does not match its type', { ...attempt, id: 'preferences' }],
    ['a reference that could leave the app', { ...attempt, exerciseId: '../../evil' }],
    ['an external link', { id: 'plan:2026-01-01', type: 'plan', at: 1, date: '2026-01-01', signature: '', items: [{ key: 'k', kind: 'lesson', title: 't', reason: 'r', href: 'https://example.com/', minutes: 1 }] }],
    ['a script link', { id: 'plan:2026-01-01', type: 'plan', at: 1, date: '2026-01-01', signature: '', items: [{ key: 'k', kind: 'lesson', title: 't', reason: 'r', href: 'javascript:alert(1)', minutes: 1 }] }],
    ['a record that is not an object', 'hello'],
  ])('rejects %s', (_, record) => {
    const { text, now } = forge((f) => f.data.events.push(record));
    expect(parse(text, now).ok).toBe(false);
  });

  it('rejects broken, foreign, damaged and oversized files', () => {
    const { data, now } = representative();
    const good = createBackup(data, CONTENT, now);
    for (const text of ['', 'not json', good.slice(0, -20), 'null', '[]', '{}', '{"format":"other"}', ' '.repeat(MAX_BYTES + 1)]) {
      expect(parse(text, now).ok).toBe(false);
    }
    expect(parse(good.replace('SELECT 1', 'SELECT 2'), now)).toMatchObject({ ok: false, error: expect.stringContaining('checksum') });
    expect(parse(forge((f) => (f.schema = 2)).text, now).ok).toBe(false);
    expect(parse(forge((f) => (f.exportedAt = now * 2)).text, now).ok).toBe(false);
    expect(parse(forge((f) => f.data.events.push(f.data.events[0])).text, now).ok).toBe(false);
    expect(parse(forge((f) => (f.data.drafts = undefined as never), false).text, now).ok).toBe(false);
    expect(parse(forge((f) => (f.counts = { events: 0, drafts: 0, positions: 0 }), true).text, now).ok).toBe(false);
  });

  it('copies only known fields, so extra keys and prototype tricks go nowhere', () => {
    const { text, now } = forge((f) => {
      f.data.events.push(JSON.parse('{"id":"reveal:x","type":"reveal","at":1,"exerciseId":"x","__proto__":{"polluted":true},"html":"<img onerror=1>"}'));
    });
    const parsed = parse(text, now);
    if (!parsed.ok) throw new Error(parsed.error);
    const found = parsed.data.events.find((e) => e.id === 'reveal:x')!;
    expect(Object.keys(found).sort()).toEqual(['at', 'exerciseId', 'id', 'type']);
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
  });

  it('keeps existing data when a restore fails part way', async () => {
    const target = await open();
    await target.record({ id: 'reveal:keep', type: 'reveal', at: 1, exerciseId: 'keep' });
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { data } = representative();
    // The last record has no key, so the database refuses it after the others were queued.
    const broken = { ...data, positions: [...data.positions, { stage: 'demo', step: 0, updatedAt: 1 } as never] };
    expect(await target.restore(broken)).toBe(false);
    await target.reload();
    expect(dataOf(target).events.map((e) => e.id)).toEqual(['reveal:keep']);
    quiet.mockRestore();
  });

  it('refuses to restore when storage is unavailable', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    const repository = new ProgressRepository(undefined);
    await repository.open();
    expect(repository.persistent).toBe(false);
    expect(await repository.restore(representative().data)).toBe(false);
    expect(repository.getSnapshot().events).toEqual([]);
    quiet.mockRestore();
  });
});
