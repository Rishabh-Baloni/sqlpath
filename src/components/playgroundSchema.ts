import { PLAYGROUND } from '../content/playground';
import { schemaSql } from '../content/setupSql';
import type { Cell, ExecReply } from '../engine/types';

export interface SchemaColumn {
  name: string;
  type: string;
  primaryKey: boolean;
  /** "table.column" for a foreign key. */
  references: string | null;
}

export interface SchemaTable {
  name: string;
  view: boolean;
  /** The CREATE statement. */
  sql: string;
  /** null for views, and when the count could not be read. */
  rows: number | null;
  columns: SchemaColumn[];
}

export const identifier = (name: string) => `"${name.replaceAll('"', '""')}"`;
const text = (value: string) => `'${value.replaceAll("'", "''")}'`;

/** The schema of a database that has not been changed. */
export const initialSchema = (): SchemaTable[] =>
  PLAYGROUND.tables.map((table) => ({
    name: table.name,
    view: false,
    sql: schemaSql([table]),
    rows: PLAYGROUND.data[table.name].length,
    columns: table.columns.map((c) => ({ name: c.name, type: c.type, primaryKey: !!c.primaryKey, references: null })),
  }));

/**
 * Reads the schema of the sandbox as it is now. `run` must execute in that same database.
 * `fresh` says the database had to be rebuilt. Returns null if the schema cannot be read.
 */
export async function readSchema(run: (sql: string) => Promise<ExecReply>): Promise<{ tables: SchemaTable[]; fresh: boolean } | null> {
  let fresh = false;
  const query = async (sql: string): Promise<Cell[][] | null> => {
    const reply = await run(sql);
    fresh ||= !!reply.freshDatabase;
    return reply.status === 'ok' ? reply.rows : null;
  };
  const objects = await query(
    "SELECT name, type, sql FROM sqlite_schema WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite^_%' ESCAPE '^' ORDER BY rowid LIMIT 50",
  );
  if (!objects) return null;
  const tables: SchemaTable[] = [];
  for (const [name, type, sql] of objects.map((row) => row.map(String))) {
    // A view whose table was dropped cannot be described; it is still listed.
    const columns = (await query(`SELECT name, type, pk FROM pragma_table_info(${text(name)})`)) ?? [];
    const keys = (await query(`SELECT "from", "table", "to" FROM pragma_foreign_key_list(${text(name)})`)) ?? [];
    const count = type === 'table' ? await query(`SELECT count(*) FROM ${identifier(name)}`) : null;
    tables.push({
      name,
      view: type === 'view',
      sql: `${sql};`,
      rows: count ? Number(count[0][0]) : null,
      columns: columns.map(([column, kind, pk]) => {
        const key = keys.find((k) => k[0] === column);
        return {
          name: String(column),
          type: String(kind),
          primaryKey: Number(pk) > 0,
          references: key ? `${key[1]}${key[2] === null ? '' : `.${key[2]}`}` : null,
        };
      }),
    });
  }
  return { tables, fresh };
}
