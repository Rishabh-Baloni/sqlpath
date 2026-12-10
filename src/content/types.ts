import type { CompareRules } from '../grading/compare';
import type { AreaId, ConceptId } from './curriculum';

/** Values as authored. Integers beyond 2^53 must be written as bigint literals. */
export type AuthoredCell = number | bigint | string | null;

export type SkillId =
  | 'F1' | 'F2' | 'F3' | 'A1' | 'A2' | 'J1' | 'J2' | 'J3' | 'J4' | 'S1' | 'S2'
  | 'C1' | 'C2' | 'W1' | 'W2' | 'P1' | 'P2' | 'P3' | 'T1';

export interface Table {
  name: string;
  columns: { name: string; type: 'INTEGER' | 'REAL' | 'TEXT'; primaryKey?: boolean; notNull?: boolean }[];
  /** Column lists to index, e.g. 'customer_id, day'. Used where query plans are discussed. */
  indexes?: string[];
}

export type TableData = Record<string, AuthoredCell[][]>;

export interface Dataset {
  id: string;
  /** What this data is designed to test; shown in feedback. */
  label: string;
  tags: string[];
  data: TableData;
  expected: AuthoredCell[][];
  /** A possible cause if only this kind of data fails. Phrase it as a suggestion. */
  hint?: string;
  /** Id of the lesson mistake worth reviewing when this data fails. */
  review?: string;
  /** Concepts this data is designed to catch out. Filled in from the evidence map. */
  checks?: ConceptId[];
}

/**
 * guided/independent: practice. mastery/review: reserved assessments.
 * extra: open practice outside the guided path. diagnostic: placement only.
 */
export type Role = 'guided' | 'independent' | 'mastery' | 'review' | 'extra' | 'diagnostic' | 'interview';

export interface Exercise {
  id: string;
  version: number;
  title: string;
  prompt: string;
  /** The first entry is the primary skill. */
  skills: [SkillId, ...SkillId[]];
  difficulty: 'easy' | 'medium' | 'hard';
  role: Role;
  /** Required unless the role is extra. */
  area?: AreaId;
  /** Lesson that teaches this; required unless the role is extra. */
  unit?: string;
  /** Concepts a correct answer requires. Only these earn evidence. */
  concepts: ConceptId[];
  /** Concepts that may be used but that results cannot prove. */
  optional?: ConceptId[];
  /** Problems needing the same reasoning share a family. */
  family?: string;
  /** Direction, technique, structure. The full solution is `reference`. Empty only for extra. */
  hints: string[];
  explanationId: string;
  explanation: string;
  /** Required behaviour, shown to the student. */
  rules: string[];
  tables: Table[];
  columns: string[];
  compare: CompareRules;
  /** The first dataset is the visible sample. */
  datasets: [Dataset, ...Dataset[]];
  reference: string;
  alternatives: string[];
  wrong: { sql: string; mistake: string }[];
}

export interface ResultTable {
  columns: string[];
  rows: AuthoredCell[][];
}

/** One stage of a visual demonstration. Everything authored here is verified by running it. */
export interface DemoStep {
  title: string;
  text: string;
  /** Rows of an input table to highlight: those for which `where` is true, as 0-based positions. */
  highlight?: { table: string; where: string; rows: number[] }[];
  sql?: string;
  result?: ResultTable;
}

export interface Mistake {
  id: string;
  title: string;
  explanation: string;
  wrongSql: string;
  /** Result of the wrong query, or omitted when SQLite rejects it. */
  wrong?: ResultTable;
  rightSql: string;
  right: ResultTable;
}

export interface Unit {
  id: string;
  version: number;
  area: AreaId;
  title: string;
  objective: string;
  /** Units worth doing first. A recommendation, not a lock. */
  after: string[];
  concepts: ConceptId[];
  /** The real-world question that motivates the lesson. */
  problem: string;
  idea: string[];
  tables: Table[];
  data: TableData;
  steps: DemoStep[];
  syntax: { sql: string; clauses: { part: string; meaning: string }[] };
  example: { sql: string; result: ResultTable };
  mistakes: Mistake[];
}
