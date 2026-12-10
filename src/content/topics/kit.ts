/**
 * Compact authoring for the expansion content. Result tables are not typed by hand:
 * `npm run content:generate` runs the trusted queries on the real engine and freezes
 * the results into expected.json, which is then reviewed. Each exercise also has an
 * independently written alternative query that must agree, and wrong queries that must not.
 */
import { table } from '../author';
import { CONCEPT_INFO, type AreaId, type ConceptId } from '../curriculum';
import type { AuthoredCell, Dataset, Exercise, Role, SkillId, Table, TableData, Unit } from '../types';
import generated from './expected.json';

export { table };

type Rows = AuthoredCell[][];
const frozen = generated as unknown as {
  exercises: Record<string, Rows[]>;
  queries: Record<string, { columns: string[]; rows: Rows } | null>;
};

/** 'rows' are separated by ';' and cells by ','; '~' is NULL. Types come from the table. */
export function parseRows(definition: Table, text: string): Rows {
  if (!text.trim()) return [];
  return text.split(';').map((line) => {
    const cells = line.split(',').map((c) => c.trim());
    if (cells.length !== definition.columns.length) throw new Error(`${definition.name}: bad row "${line}"`);
    return cells.map((cell, i) => (cell === '~' ? null : definition.columns[i].type === 'TEXT' ? cell : Number(cell)));
  });
}

export function parseData(tables: Table[], data: Record<string, string>): TableData {
  return Object.fromEntries(tables.map((t) => [t.name, parseRows(t, data[t.name] ?? '')]));
}

export interface World {
  tables: Table[];
  datasets: { label: string; tags: string[]; data: TableData }[];
}

/** One schema with several datasets, shared by problems that need different reasoning. */
export function world(tables: Table[], ...datasets: [label: string, tags: string, data: Record<string, string>][]): World {
  return { tables, datasets: datasets.map(([label, tags, data]) => ({ label, tags: tags.split(' '), data: parseData(tables, data) })) };
}

export interface Item {
  id: string;
  role: Role;
  unit: string;
  level: Exercise['difficulty'];
  /** Space-separated concepts a correct answer needs. */
  needs: string;
  title: string;
  ask: string;
  /** Space-separated output columns. */
  out: string;
  /** Column positions defining the required order; omit when order is free. */
  order?: number[];
  rules?: string[];
  sql: string;
  /** A differently built query that must give the same results. */
  alt: string;
  wrong: [sql: string, mistake: string][];
  /** Interview questions have none. */
  hints?: [string, string, string];
  why: string;
  /** Per dataset: what a failure there suggests, what it checks, and the lesson mistake if it targets one. */
  fails?: [hint: string, checks?: string, review?: string][];
  /** Problems that need the same reasoning share a family. */
  family?: string;
}

export function build(area: AreaId, w: World, items: Item[]): Exercise[] {
  return items.map((item) => {
    const concepts = item.needs.split(' ') as ConceptId[];
    const skills = [...new Set(concepts.map((c) => CONCEPT_INFO[c].skill))] as [SkillId, ...SkillId[]];
    const columns = item.out.split(' ');
    return {
      id: item.id,
      version: 1,
      title: item.title,
      prompt: item.ask,
      skills,
      difficulty: item.level,
      role: item.role,
      area,
      unit: item.unit,
      concepts,
      family: item.family ?? item.id,
      hints: item.hints ?? [],
      explanationId: item.id,
      explanation: item.why,
      rules: [`Return ${columns.join(', ')}.`, ...(item.rules ?? []), ...(item.order ? [] : ['Row order does not matter.'])],
      tables: w.tables,
      columns,
      compare: { orderBy: item.order ?? null, requireColumnNames: false, tolerance: 1e-9 },
      datasets: w.datasets.map(
        (d, i): Dataset => ({
          id: i === 0 ? 'sample' : `case-${i}`,
          label: d.label,
          tags: d.tags,
          data: d.data,
          expected: frozen.exercises[item.id]?.[i] ?? [],
          checks: (item.fails?.[i]?.[1]?.split(' ') as ConceptId[] | undefined) ?? concepts,
          ...(item.fails?.[i]?.[0] ? { hint: item.fails[i][0] } : {}),
          ...(item.fails?.[i]?.[2] ? { review: item.fails[i][2] } : {}),
        }),
      ) as Exercise['datasets'],
      reference: item.sql,
      alternatives: [item.alt],
      wrong: item.wrong.map(([sql, mistake]) => ({ sql, mistake })),
    };
  });
}

/** The frozen result of a query shown in a lesson; null means it is meant to fail. */
export const shown = (key: string) => frozen.queries[key] ?? { columns: [], rows: [] };

export interface Lesson {
  id: string;
  title: string;
  after: string[];
  concepts: ConceptId[];
  objective: string;
  problem: string;
  idea: string[];
  tables: Table[];
  data: Record<string, string>;
  /** Demonstration steps. Queries must fix their row order. */
  steps: [title: string, text: string, sql: string][];
  syntax: string;
  clauses: [part: string, meaning: string][];
  example: string;
  mistakes: { id: string; title: string; why: string; wrong: string; right: string }[];
}

export function lesson(area: AreaId, l: Lesson): Unit {
  return {
    id: l.id,
    version: 1,
    area,
    title: l.title,
    objective: l.objective,
    after: l.after,
    concepts: l.concepts,
    problem: l.problem,
    idea: l.idea,
    tables: l.tables,
    data: parseData(l.tables, l.data),
    steps: l.steps.map(([title, text, sql], i) => ({ title, text, sql, result: shown(`${l.id}:step:${i + 1}`) })),
    syntax: { sql: l.syntax, clauses: l.clauses.map(([part, meaning]) => ({ part, meaning })) },
    example: { sql: l.example, result: shown(`${l.id}:example`) },
    mistakes: l.mistakes.map((m) => {
      const wrong = frozen.queries[`${l.id}:wrong:${m.id}`];
      return {
        id: m.id,
        title: m.title,
        explanation: m.why,
        wrongSql: m.wrong,
        ...(wrong ? { wrong } : {}),
        rightSql: m.right,
        right: shown(`${l.id}:right:${m.id}`),
      };
    }),
  };
}
