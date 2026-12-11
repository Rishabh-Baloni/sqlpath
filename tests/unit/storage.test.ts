import { IDBDatabase as FakeDatabase, IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import type { LearningEvent } from '../../src/learning/events';
import { finished, MIGRATIONS, openDatabase, readAll } from '../../src/storage/db';
import { ProgressRepository } from '../../src/storage/repository';

const reveal: LearningEvent = { id: 'reveal:x', type: 'reveal', at: 5, exerciseId: 'x' };
const hint: LearningEvent = { id: 'hint:x:1', type: 'hint', at: 4, exerciseId: 'x', level: 1 };

const open = async (factory: IDBFactory) => {
  const repository = new ProgressRepository(factory);
  await repository.open();
  return repository;
};

describe('progress storage', () => {
  it('keeps events, drafts and positions across reopening', async () => {
    const factory = new IDBFactory();
    const first = await open(factory);
    await first.record(hint);
    await first.record(reveal);
    await first.saveDraft('x', 'SELECT 1', 10);
    await first.savePosition({ unitId: 'u', stage: 'demo', step: 2, updatedAt: 11 });
    first.close();

    const again = (await open(factory)).getSnapshot();
    expect(again.events).toHaveLength(2);
    expect(again.drafts.x.sql).toBe('SELECT 1');
    expect(again.positions.u.step).toBe(2);
    expect(again.warning).toBeNull();
  });

  it('does not let a read that began before a write replace what was written', async () => {
    const repository = await open(new IDBFactory());
    const reading = repository.reload();
    const writing = Promise.all([repository.record(reveal), repository.saveDraft('x', 'SELECT 1', 10)]);
    await reading;
    expect(repository.getSnapshot().events).toEqual([reveal]);
    expect(repository.getSnapshot().drafts.x?.sql).toBe('SELECT 1');
    await writing;
  });

  it('records an event once, even from two tabs, and lets lesson visits update', async () => {
    const factory = new IDBFactory();
    const a = await open(factory);
    const b = await open(factory);
    expect(await a.record(reveal)).toBe(true);
    expect(await a.record({ ...reveal, at: 99 })).toBe(false);
    await b.record({ ...reveal, at: 50 }); // b has not reloaded yet
    expect(b.saved).toBe(true);
    await b.reload();
    expect(b.getSnapshot().events).toEqual([reveal]);
    expect(b.getSnapshot().warning).toBeNull();

    const visit: LearningEvent = { id: 'lesson:u:demo', type: 'lesson', at: 1, unitId: 'u', stage: 'demo' };
    await a.record(visit);
    await a.record({ ...visit, at: 7 });
    await b.reload();
    expect(b.getSnapshot().events.find((e) => e.type === 'lesson')?.at).toBe(7);
  });

  it('skips corrupted records without deleting them', async () => {
    const factory = new IDBFactory();
    const first = await open(factory);
    await first.record(reveal);
    first.close();
    const db = await openDatabase(factory);
    const tx = db.transaction('events', 'readwrite');
    tx.objectStore('events').put({ id: 'junk', type: 'attempt', at: 'yesterday' });
    await finished(tx);
    db.close();

    const again = await open(factory);
    expect(again.getSnapshot().events).toEqual([reveal]);
    expect(again.getSnapshot().warning).toContain('1 saved record');
    const raw = await openDatabase(factory);
    expect(await readAll(raw, 'events')).toHaveLength(2);
  });

  it('reports write failures and keeps the work in memory', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const factory = new IDBFactory();
    const repository = await open(factory);
    repository['db']!.transaction = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
    await repository.record(reveal);
    expect(repository.getSnapshot().events).toEqual([reveal]);
    expect(repository.getSnapshot().warning).toContain('could not be saved');
    expect(await repository.reset()).toBe(false);
    expect(repository.getSnapshot().events).toEqual([reveal]);
    vi.restoreAllMocks();
  });

  it('works in memory, with a warning, when storage is unavailable or from a newer version', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const none = new ProgressRepository(undefined);
    await none.open();
    await none.record(reveal);
    expect(none.getSnapshot()).toMatchObject({ loaded: true, events: [reveal] });
    expect(none.getSnapshot().warning).toContain('cannot be opened');

    const factory = new IDBFactory();
    const newer = await openDatabase(factory, 'sqlmentor', [...MIGRATIONS, () => {}]);
    newer.close();
    const old = await open(factory);
    expect(old.getSnapshot().warning).toContain('has not been changed');
    vi.restoreAllMocks();
  });

  it('upgrades an existing database without losing records', async () => {
    const factory = new IDBFactory();
    const first = await open(factory);
    await first.record(reveal);
    first.close();
    const upgraded = await openDatabase(factory, 'sqlmentor', [...MIGRATIONS, (db) => db.createObjectStore('later')]);
    expect(upgraded.version).toBe(MIGRATIONS.length + 1);
    expect([...upgraded.objectStoreNames]).toContain('later');
    expect(await readAll(upgraded, 'events')).toEqual([reveal]);
  });

  it('refuses malformed events and clears everything on reset', async () => {
    const repository = await open(new IDBFactory());
    await expect(repository.record({ id: 'x', type: 'reveal' } as LearningEvent)).rejects.toThrow('malformed');
    await repository.record(reveal);
    await repository.saveDraft('x', 'q', 1);
    expect(await repository.reset()).toBe(true);
    expect(repository.getSnapshot()).toMatchObject({ events: [], drafts: {} });
  });
});

describe('saved plans', () => {
  const plan = (href: string): LearningEvent => ({
    id: 'plan:2026-12-08', type: 'plan', at: 1, date: '2026-12-08', signature: 's',
    items: [{ key: 'k', kind: 'lesson', title: 't', reason: 'r', href, minutes: 5 }],
  });

  it('may only link inside the application', async () => {
    const repository = await open(new IDBFactory());
    for (const href of ['javascript:alert(1)', '//example.com/', 'https://example.com/']) {
      await expect(repository.record(plan(href))).rejects.toThrow();
    }
    expect(await repository.record(plan('/learn/where/'))).toBe(true);
  });

  it('can be forgotten, unlike learning history', async () => {
    const factory = new IDBFactory();
    const repository = await open(factory);
    await repository.record(plan('/learn/where/'));
    await repository.record(reveal);
    await repository.forget(['plan:2026-12-08', reveal.id]);
    expect((await open(factory)).getSnapshot().events).toEqual([reveal]);
  });
});

describe('storage failures', () => {
  it('keeps saying that work is unsaved after other tabs trigger a reload', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    const repository = await open(new IDBFactory());
    const full = vi.spyOn(FakeDatabase.prototype, 'transaction').mockImplementationOnce(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    await repository.record(reveal);
    full.mockRestore();
    expect(repository.saved).toBe(false);
    await repository.reload();
    expect(repository.getSnapshot().warning).toContain('could not be saved');
    quiet.mockRestore();
  });

  it('leaves existing records alone when a migration fails', async () => {
    const factory = new IDBFactory();
    const first = await open(factory);
    await first.record(reveal);
    first.close();
    const broken = [
      ...MIGRATIONS,
      (db: IDBDatabase, transaction: IDBTransaction) => {
        transaction.objectStore('events').clear();
        db.createObjectStore('events', { keyPath: 'id' }); // already exists, so this throws
      },
    ];
    await expect(openDatabase(factory, 'sqlmentor', broken)).rejects.toBeTruthy();
    expect((await open(factory)).getSnapshot().events).toEqual([reveal]);
  });
});
