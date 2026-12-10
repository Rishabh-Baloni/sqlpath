/** Compact helpers for writing content. */
import type { AreaId } from './curriculum';
import type { AuthoredCell, Dataset, Exercise, Role, SkillId, Table, TableData } from './types';

const TYPES = { i: 'INTEGER', r: 'REAL', t: 'TEXT' } as const;

/** table('staff', 'id:i! name:t bonus:i?') — "!" primary key, "?" nullable. */
export function table(name: string, spec: string): Table {
  return {
    name,
    columns: spec.split(' ').map((part) => {
      const [column, type] = part.split(':');
      const primaryKey = type.endsWith('!');
      const nullable = type.endsWith('?');
      return {
        name: column,
        type: TYPES[type[0] as keyof typeof TYPES],
        ...(primaryKey ? { primaryKey: true } : nullable ? {} : { notNull: true }),
      };
    }),
  };
}

export interface Case {
  label: string;
  tags: string;
  data: TableData;
  expected: AuthoredCell[][];
  hint?: string;
  review?: string;
}

export interface Draft {
  id: string;
  role: Role;
  area: AreaId;
  unit: string;
  skills: [SkillId, ...SkillId[]];
  difficulty: Exercise['difficulty'];
  title: string;
  prompt: string;
  rules: string[];
  tables: Table[];
  /** Space-separated output column names. */
  columns: string;
  /** Column positions that define the required order; omit when order is free. */
  orderBy?: number[];
  names?: boolean;
  cases: [Case, Case, Case, ...Case[]];
  reference: string;
  alternatives?: string[];
  wrong: [sql: string, mistake: string][];
  /** Direction, technique, structure. Diagnostic questions have none. */
  hints?: [string, string, string];
  explanation: string;
}

export function exercise(d: Draft): Exercise {
  const datasets = d.cases.map(
    (c, i): Dataset => ({
      id: i === 0 ? 'sample' : `case-${i}`,
      label: c.label,
      tags: c.tags.split(' '),
      data: c.data,
      expected: c.expected,
      ...(c.hint ? { hint: c.hint } : {}),
      ...(c.review ? { review: c.review } : {}),
    }),
  ) as Exercise['datasets'];
  return {
    id: d.id,
    version: 1,
    title: d.title,
    prompt: d.prompt,
    skills: d.skills,
    difficulty: d.difficulty,
    role: d.role,
    area: d.area,
    unit: d.unit,
    // Filled in from the evidence map.
    concepts: [],
    hints: d.hints ?? [],
    explanationId: d.id,
    explanation: d.explanation,
    rules: [...d.rules, ...(d.orderBy ? [] : ['Row order does not matter.'])],
    tables: d.tables,
    columns: d.columns.split(' '),
    compare: { orderBy: d.orderBy ?? null, requireColumnNames: d.names ?? false, tolerance: 1e-9 },
    datasets,
    reference: d.reference,
    alternatives: d.alternatives ?? [],
    wrong: d.wrong.map(([sql, mistake]) => ({ sql, mistake })),
  };
}
