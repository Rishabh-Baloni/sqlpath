import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { describe, expect, it } from 'vitest';
import { UNITS } from '../../src/content';
import { PATTERNS } from '../../src/content/patterns';

// Compares queries by their words, ignoring how they are laid out.
const words = (sql: string) => sql.replace(/\s+/g, ' ').replace(/\( /g, '(').replace(/ \)/g, ')').trim();

describe('pattern examples', () => {
  it('are queries from the lesson they link to, which the content checks run', () => {
    for (const pattern of PATTERNS.filter((p) => !p.sample)) {
      const unit = UNITS.find((u) => u.id === pattern.unit)!;
      expect(JSON.stringify(unit, (_, v) => (typeof v === 'bigint' ? Number(v) : typeof v === 'string' ? words(v) : v)), pattern.id).toContain(
        JSON.stringify(words(pattern.sql)),
      );
    }
  });

  it('measure retention by cohort on their own sample table', async () => {
    const sqlite = await sqlite3InitModule();
    const db = new sqlite.oo1.DB(':memory:');
    db.exec('CREATE TABLE logins (user_id INTEGER, month INTEGER); INSERT INTO logins VALUES (1,1),(1,2),(2,1),(2,3),(3,2),(3,3),(4,3)');
    const sql = PATTERNS.find((p) => p.id === 'retention')!.sql;
    expect(db.exec({ sql, rowMode: 'array', returnValue: 'resultRows' })).toEqual([[1, 50], [2, 100], [3, 0]]);
    db.close();
  });
});
