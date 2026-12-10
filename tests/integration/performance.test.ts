/**
 * Derivation cost on large histories. `PERF=1` also measures 5,000 and 10,000
 * events and prints a table; the ordinary run only guards against gross slowness.
 */
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/content';
import { mistakes } from '../../src/learning/mistakes';
import { dailyPlan, outlook } from '../../src/learning/plan';
import { recommend, situation } from '../../src/learning/recommend';
import { schedules } from '../../src/learning/schedule';
import { buildSession } from '../../src/learning/sessions';
import { createBackup, parseBackup } from '../../src/storage/backup';
import { ProgressRepository } from '../../src/storage/repository';
import { history, HISTORY_END } from '../history';

const SIZES = process.env.PERF ? [100, 1000, 5000, 10_000] : [1000];
const RUNS = process.env.PERF ? 5 : 1;

describe('large histories', () => {
  it('derives, exports and restores without gross slowness', async () => {
    const table: Record<string, Record<string, number>> = {};
    for (const size of SIZES) {
      const data = history(size);
      const now = HISTORY_END;
      const row: Record<string, number> = {};
      const time = async (name: string, work: () => unknown) => {
        const times: number[] = [];
        for (let i = 0; i < RUNS; i++) {
          const start = performance.now();
          await work();
          times.push(performance.now() - start);
        }
        row[name] = Math.round(times.sort((a, b) => a - b)[times.length >> 1] * 10) / 10;
      };
      let file = '';
      // A copy of the array defeats the cache, so these are cold.
      await time('situation (cold)', () => situation(CONTENT, [...data.events], now));
      await time('dashboard (cold)', () => {
        const events = [...data.events];
        recommend(CONTENT, events, now);
        dailyPlan(CONTENT, events, now);
        outlook(CONTENT, events, now);
        schedules(CONTENT, events);
      });
      await time('mistakes', () => mistakes(CONTENT, data.events));
      await time('schedules', () => schedules(CONTENT, data.events));
      await time('session', () => buildSession(CONTENT, data.events, now, 'revision', 30));
      await time('export', () => (file = createBackup(data, CONTENT, now)));
      await time('parse', () => expect(parseBackup(file, CONTENT, now)).toMatchObject({ ok: true }));
      const repository = new ProgressRepository(new IDBFactory());
      await repository.open();
      await time('restore (fake db)', () => repository.restore(data));
      row['file MB'] = Math.round((file.length / 1048576) * 100) / 100;
      table[size] = row;
      expect(row['dashboard (cold)']).toBeLessThan(5000);
    }
    if (process.env.PERF) process.stdout.write(`${JSON.stringify(table, null, 1)}\n`);
  }, 300_000);
});
