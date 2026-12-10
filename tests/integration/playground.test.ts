import { describe, expect, it } from 'vitest';
import { initialSchema, readSchema } from '../../src/components/playgroundSchema';
import { PLAYGROUND } from '../../src/content/playground';
import { setupSql } from '../../src/content/setupSql';
import { directExecutor } from '../helpers';

async function sandbox() {
  const execute = await directExecutor();
  let key = 0;
  const run = (sql: string) => execute({ sql, setupSql: setupSql(PLAYGROUND.tables, PLAYGROUND.data), mode: 'sandbox', sessionKey: `p:${key}` });
  return { run, reset: () => key++ };
}

describe('the playground explorer reads the live schema', () => {
  it('starts out matching the real database', async () => {
    const { run } = await sandbox();
    const found = (await readSchema(run))!;
    const bare = (tables: ReturnType<typeof initialSchema>) => tables.map((table) => ({ ...table, sql: undefined }));
    expect(bare(found.tables)).toEqual(bare(initialSchema()));
    expect(found.fresh).toBe(true);
  });

  it('follows new tables, keys, views, columns, rows and drops, until reset', async () => {
    const { run, reset } = await sandbox();
    await run(`CREATE TABLE "team ""a""" (id INTEGER PRIMARY KEY, lead INTEGER REFERENCES employee(emp_id));
      INSERT INTO "team ""a""" VALUES (1, 1), (2, 3);
      ALTER TABLE employee ADD COLUMN note TEXT;
      CREATE VIEW names AS SELECT emp_name FROM employee;`);
    const found = (await readSchema(run))!;
    expect(found.fresh).toBe(false);
    expect(found.tables.map((t) => [t.name, t.view, t.rows])).toEqual([
      ['employee', false, 8],
      ['team "a"', false, 2],
      ['names', true, null],
    ]);
    expect(found.tables[0].columns.at(-1)).toMatchObject({ name: 'note', type: 'TEXT' });
    expect(found.tables[1].columns).toEqual([
      { name: 'id', type: 'INTEGER', primaryKey: true, references: null },
      { name: 'lead', type: 'INTEGER', primaryKey: false, references: 'employee.emp_id' },
    ]);
    expect(found.tables[1].sql).toContain('CREATE TABLE "team ""a"""');

    // A view left without its table is still listed.
    await run('DROP TABLE "team ""a"""; DROP TABLE employee');
    expect((await readSchema(run))!.tables.map((t) => [t.name, t.columns.length])).toEqual([['names', 0]]);

    reset();
    expect((await readSchema(run))!.tables.map((t) => t.name)).toEqual(['employee']);
  });

  it('reports SQL errors without losing the database', async () => {
    const { run } = await sandbox();
    await run('DELETE FROM employee WHERE emp_id > 2');
    expect(await run('SELEC 1')).toMatchObject({ status: 'error', kind: 'syntax' });
    expect(await run('SELECT * FROM missing')).toMatchObject({ status: 'error', kind: 'runtime' });
    expect(await run('SELECT count(*) FROM employee')).toMatchObject({ status: 'ok', rows: [[2n]] });
  });
});
