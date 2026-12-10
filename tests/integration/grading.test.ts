import { describe, expect, it } from 'vitest';
import { EXERCISES } from '../../src/content';
import { hardcodedAnswer } from '../../src/content/validate';
import { evaluate } from '../../src/grading/evaluate';
import type { Executor } from '../../src/engine/types';
import { directExecutor } from '../helpers';

const byId = (id: string) => EXERCISES.find((e) => e.id === id)!;
const grade = async (id: string, sql: string, limits = {}) => evaluate(byId(id), sql, await directExecutor(limits));

describe('every exercise', () => {
  it.each(EXERCISES.map((e) => [e.id, e] as const))('%s accepts valid and rejects wrong solutions', async (_, exercise) => {
    const execute = await directExecutor();
    for (const sql of [exercise.reference, ...exercise.alternatives]) {
      expect((await evaluate(exercise, sql, execute)).verdict, sql).toBe('accepted');
    }
    for (const { sql, mistake } of exercise.wrong) {
      expect((await evaluate(exercise, sql, execute)).verdict, mistake).toBe('wrong_answer');
    }
  });
});

describe('regressions from the old grading code', () => {
  it('cannot be given the submitted query as its own answer key', async () => {
    const report = await grade('filter-eng-sales-salary', 'SELECT 1 AS x');
    expect(report.verdict).toBe('wrong_answer');
    expect(report.passed).toBe(0);
  });

  it.each(EXERCISES.map((e) => e.id))('%s rejects an empty result with the right column names', async (id) => {
    const columns = byId(id).columns.map((c) => `NULL AS ${c}`).join(', ');
    expect((await grade(id, `SELECT ${columns} WHERE 0`)).verdict).toBe('wrong_answer');
  });

  it.each(EXERCISES.map((e) => e.id))('%s rejects matching column names with wrong values', async (id) => {
    const columns = byId(id).columns.map((c) => `'zzz' AS ${c}`).join(', ');
    expect((await grade(id, `SELECT ${columns}`)).verdict).toBe('wrong_answer');
  });

  it.each(EXERCISES.map((e) => e.id))('%s rejects the hardcoded sample answer on other data', async (id) => {
    const report = await grade(id, hardcodedAnswer(byId(id)));
    expect(report.datasets[0].verdict).toBe('accepted'); // it really does match the sample
    expect(report.verdict).toBe('wrong_answer');
  });
});

describe('verdicts and feedback', () => {
  const id = 'leftjoin-department-headcount';

  it('describes a failure from observed results and hedges the cause', async () => {
    const report = await grade(id, 'SELECT d.name, COUNT(e.id) FROM departments d JOIN employees e ON e.department_id = d.id GROUP BY d.id');
    expect(report).toMatchObject({ exerciseId: id, exerciseVersion: 1, skills: ['J2', 'A1'], verdict: 'wrong_answer', total: 3 });
    expect(report.feedback.join(' ')).toMatch(/Passed 1 of 3.*Expected 3 rows and got 2: 1 missing.*Possible cause/);
    expect(report.datasets[0].mismatch).toMatchObject({ missing: [['Legal', 0]] });
  });

  it('offers no cause when the query handles none of the data', async () => {
    const report = await grade(id, "SELECT 'zzz', 99");
    expect(report.passed).toBe(0);
    expect(report.feedback.join(' ')).not.toContain('Possible cause');
  });

  it.each([
    ['SELEC', 'syntax_error'],
    ['SELECT * FROM nope', 'execution_error'],
    ['DELETE FROM departments', 'execution_error'],
  ])('%j gives %s and stops early', async (sql, verdict) => {
    const report = await grade(id, sql);
    expect(report.verdict).toBe(verdict);
    expect(report.datasets).toHaveLength(1);
  });

  it('reports time and result limits', async () => {
    const endless = 'WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM c) SELECT count(*), 1 FROM c';
    expect((await grade(id, endless, { timeoutMs: 100 })).verdict).toBe('time_limit');
  });

  it('never accepts a truncated result, even if the visible part is right', async () => {
    // With a limit of 3 rows the first three rows equal the expected answer.
    const sql = `SELECT d.name, COUNT(e.id) FROM departments d LEFT JOIN employees e ON e.department_id = d.id GROUP BY d.id
                 UNION ALL SELECT 'extra', 1`;
    const report = await grade(id, sql, { maxRows: 3 });
    expect(report.verdict).toBe('result_limit');
    expect(report.passed).toBe(0);
  });

  it('keeps cancellation and infrastructure failures apart from wrong answers', async () => {
    const exercise = byId(id);
    const failing = (kind: 'cancelled' | 'internal' | 'busy'): Executor => async () => ({ status: 'error', kind, message: 'x', elapsedMs: 0 });
    expect((await evaluate(exercise, 'SELECT 1', failing('cancelled'))).verdict).toBe('cancelled');
    expect((await evaluate(exercise, 'SELECT 1', failing('internal'))).verdict).toBe('internal_error');
    expect((await evaluate(exercise, 'SELECT 1', failing('busy'))).verdict).toBe('internal_error');
    expect((await evaluate(exercise, 'SELECT 1', async () => { throw new Error('boom'); })).verdict).toBe('internal_error');
    const aborted = new AbortController();
    aborted.abort();
    expect((await evaluate(exercise, 'SELECT 1', await directExecutor(), aborted.signal)).verdict).toBe('cancelled');
  });

  it('does not let one attempt affect the next', async () => {
    const execute = await directExecutor();
    const exercise = byId(id);
    await evaluate(exercise, 'DROP TABLE departments', execute);
    expect((await evaluate(exercise, exercise.reference, execute)).verdict).toBe('accepted');
  });
});

describe('large integers through grading', () => {
  it('distinguishes values that JavaScript numbers would merge', async () => {
    const base = byId('null-email-only');
    const big = 9007199254740993n;
    const exercise = {
      ...base,
      datasets: [{ ...base.datasets[0], data: { customers: [[big, 'Pia', null, 'p@example.com']] }, expected: [[big, 'Pia']] }] as typeof base.datasets,
    };
    const execute = await directExecutor();
    expect((await evaluate(exercise, base.reference, execute)).verdict).toBe('accepted');
    expect((await evaluate(exercise, "SELECT 9007199254740992, 'Pia'", execute)).verdict).toBe('wrong_answer');
  });
});
