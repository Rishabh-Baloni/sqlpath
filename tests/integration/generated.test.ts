/**
 * expected.json must be exactly what the trusted queries produce.
 * `npm run content:generate` rewrites it; the result must then be reviewed.
 */
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import stored from '../../src/content/expansion/expected.json';
import { EXPANSION_EXERCISES, EXPANSION_UNITS } from '../../src/content/expansion';
import { setupSql } from '../../src/content/setupSql';
import type { Executor } from '../../src/engine/types';
import { directExecutor } from '../helpers';

type Cell = string | number | null;

async function run(execute: Executor, setup: string, sql: string) {
  const outcome = await execute({ sql, setupSql: setup, mode: 'readonly', sessionKey: null });
  if (outcome.status === 'error') return null;
  const rows = outcome.rows.map((r) => r.map((v) => (typeof v === 'bigint' ? Number(v) : (v as Cell))));
  return { columns: outcome.columns, rows };
}

async function generate() {
  const execute = await directExecutor();
  const exercises: Record<string, Cell[][][]> = {};
  const queries: Record<string, Awaited<ReturnType<typeof run>>> = {};
  const failures: string[] = [];
  for (const e of EXPANSION_EXERCISES) {
    exercises[e.id] = [];
    for (const d of e.datasets) {
      const result = await run(execute, setupSql(e.tables, d.data), e.reference);
      if (!result) failures.push(`${e.id} ${d.id}`);
      exercises[e.id].push(result?.rows ?? []);
    }
  }
  for (const u of EXPANSION_UNITS) {
    const setup = setupSql(u.tables, u.data);
    const record = async (key: string, sql: string, mayFail = false) => {
      queries[key] = await run(execute, setup, sql);
      if (!queries[key] && !mayFail) failures.push(key);
    };
    for (const [i, step] of u.steps.entries()) await record(`${u.id}:step:${i + 1}`, step.sql!);
    await record(`${u.id}:example`, u.example.sql);
    for (const m of u.mistakes) {
      await record(`${u.id}:wrong:${m.id}`, m.wrongSql, true);
      await record(`${u.id}:right:${m.id}`, m.rightSql);
    }
  }
  return { data: { exercises, queries }, failures };
}

describe('generated expected results', () => {
  it('match what the trusted queries produce', async () => {
    const { data, failures } = await generate();
    expect(failures).toEqual([]);
    if (process.env.GENERATE) {
      writeFileSync('src/content/expansion/expected.json', JSON.stringify(data) + '\n');
      return;
    }
    expect(stored).toEqual(data);
  });
});
