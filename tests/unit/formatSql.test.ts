import { describe, expect, it } from 'vitest';
import { formatSql, sqlParts } from '../../src/components/formatSql';
import { EXERCISES } from '../../src/content';

/** What the database sees: every part except the spacing between them. */
const meaning = (sql: string) => sqlParts(sql).filter((p) => !/^\s+$/.test(p));

describe('SQL shown on several lines', () => {
  it('only changes spacing, for every solution in the content', () => {
    const all = EXERCISES.flatMap((e) => [e.reference, ...e.alternatives, ...e.wrong.map((w) => w.sql)]);
    for (const sql of all) expect(meaning(formatSql(sql))).toEqual(meaning(sql));
  });

  it('leaves quoted text and BETWEEN together', () => {
    expect(formatSql("SELECT a FROM t WHERE b = 'x from y' AND c BETWEEN 1 AND 2")).toBe(
      "SELECT a\nFROM t\nWHERE b = 'x from y'\n  AND c BETWEEN 1 AND 2",
    );
  });

  it('does not touch a query with a comment', () => {
    for (const sql of ['SELECT a -- from where? FROM t', 'SELECT a /* from t */ FROM t']) expect(formatSql(sql)).toBe(sql);
  });
});
