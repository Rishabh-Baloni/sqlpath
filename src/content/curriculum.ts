import type { SkillId } from './types';

/**
 * Three levels: area (formal mastery) → tracked skill (grouping) → concept
 * (simple evidence status). Concepts are abilities that results can verify,
 * not proof that a particular keyword was typed.
 */
export const AREA_IDS = ['filtering', 'aggregation', 'joins', 'expressions', 'relations', 'subqueries', 'ctes', 'windows', 'patterns'] as const;
export type AreaId = (typeof AREA_IDS)[number];

/** `skill` is the tracked skill, `unit` the lesson that teaches the concept. */
export const CONCEPT_INFO = {
  select: { name: 'choosing and naming columns', skill: 'F1', unit: 'select-basics' },
  sorting: { name: 'sorting and limits', skill: 'F1', unit: 'sorting' },
  distinct: { name: 'removing duplicates', skill: 'F1', unit: 'sorting' },
  comparison: { name: 'comparisons and boundaries', skill: 'F2', unit: 'where' },
  logic: { name: 'combining conditions', skill: 'F2', unit: 'where' },
  precedence: { name: 'grouping OR with parentheses', skill: 'F2', unit: 'where' },
  ranges: { name: 'BETWEEN, IN and LIKE', skill: 'F2', unit: 'where' },
  nulls: { name: 'NULL (missing values)', skill: 'F2', unit: 'nulls' },
  aggregates: { name: 'totals, averages and other summaries', skill: 'A1', unit: 'aggregates' },
  counting: { name: 'counting rows, values and distinct values', skill: 'A1', unit: 'aggregates' },
  aggnulls: { name: 'NULL inside summaries', skill: 'A1', unit: 'aggregates' },
  grouping: { name: 'GROUP BY', skill: 'A1', unit: 'group-by' },
  having: { name: 'filtering groups (HAVING)', skill: 'A2', unit: 'having' },
  conditional: { name: 'conditional aggregation', skill: 'A2', unit: 'conditional' },
  keys: { name: 'table relationships and keys', skill: 'J1', unit: 'inner-join' },
  inner: { name: 'matching rows with joins', skill: 'J1', unit: 'inner-join' },
  outer: { name: 'keeping unmatched rows', skill: 'J2', unit: 'left-join' },
  antijoin: { name: 'finding rows with no match', skill: 'J2', unit: 'left-join' },
  onwhere: { name: 'ON versus WHERE', skill: 'J2', unit: 'on-where' },
  multitable: { name: 'joining three tables', skill: 'J3', unit: 'inner-join' },
  cardinality: { name: 'join multiplication', skill: 'J3', unit: 'cardinality' },
  dupcount: { name: 'counting without duplicates after a join', skill: 'J3', unit: 'cardinality' },
  casewhen: { name: 'CASE expressions', skill: 'F3', unit: 'case-expressions' },
  strings: { name: 'string functions', skill: 'F3', unit: 'text-and-dates' },
  dates: { name: 'date functions', skill: 'F3', unit: 'text-and-dates' },
  paging: { name: 'logical order and pagination', skill: 'F3', unit: 'logical-order' },
  selfjoin: { name: 'self joins', skill: 'J4', unit: 'self-join' },
  crossjoin: { name: 'all combinations (CROSS JOIN)', skill: 'J4', unit: 'cross-and-range' },
  rangejoin: { name: 'joining on a condition other than equality', skill: 'J4', unit: 'cross-and-range' },
  manymany: { name: 'many-to-many relationships', skill: 'J4', unit: 'many-to-many' },
  scalar: { name: 'single-value subqueries', skill: 'S1', unit: 'scalar-subquery' },
  insub: { name: 'IN and NOT IN with subqueries', skill: 'S1', unit: 'in-and-exists' },
  exists: { name: 'EXISTS and NOT EXISTS', skill: 'S2', unit: 'in-and-exists' },
  correlated: { name: 'correlated subqueries', skill: 'S2', unit: 'correlated' },
  cte: { name: 'common table expressions', skill: 'C1', unit: 'cte' },
  setops: { name: 'UNION, INTERSECT and EXCEPT', skill: 'C2', unit: 'set-operations' },
  recursive: { name: 'recursive queries', skill: 'C2', unit: 'recursive-cte' },
  partition: { name: 'windows and PARTITION BY', skill: 'W1', unit: 'window-ranking' },
  ranking: { name: 'ranking functions and ties', skill: 'W1', unit: 'window-ranking' },
  offsets: { name: 'LEAD, LAG and first or last values', skill: 'W2', unit: 'window-offsets' },
  frames: { name: 'running totals and window frames', skill: 'W2', unit: 'window-frames' },
  topn: { name: 'top N and Nth value problems', skill: 'P1', unit: 'pattern-top-n' },
  dedup: { name: 'finding and removing duplicates', skill: 'P1', unit: 'pattern-duplicates' },
  streaks: { name: 'consecutive rows, gaps and islands', skill: 'P2', unit: 'pattern-sequences' },
  growth: { name: 'growth, percentages, retention and cohorts', skill: 'P2', unit: 'pattern-growth' },
  hierarchy: { name: 'hierarchies', skill: 'P3', unit: 'pattern-structures' },
  division: { name: 'matching every item (relational division)', skill: 'P3', unit: 'pattern-structures' },
  multistage: { name: 'summarising in several stages', skill: 'P3', unit: 'pattern-structures' },
} as const satisfies Record<string, { name: string; skill: SkillId; unit: string }>;

export type ConceptId = keyof typeof CONCEPT_INFO;

export const CONCEPTS = Object.fromEntries(
  Object.entries(CONCEPT_INFO).map(([id, c]) => [id, c.name]),
) as Record<ConceptId, string>;

export const SKILL_NAMES: Partial<Record<SkillId, string>> = {
  F1: 'Selecting and ordering',
  F2: 'Filtering and missing values',
  A1: 'Aggregates and grouping',
  A2: 'Filtering and conditional summaries',
  J1: 'Matching related tables',
  J2: 'Unmatched rows',
  J3: 'Multiple tables and duplication',
  F3: 'Expressions, text and dates',
  J4: 'Advanced joins',
  S1: 'Subqueries returning values and lists',
  S2: 'Correlated subqueries and EXISTS',
  C1: 'Common table expressions',
  C2: 'Set operations and recursion',
  W1: 'Ranking within groups',
  W2: 'Comparing and accumulating rows',
  P1: 'Top N and duplicates',
  P2: 'Sequences and change over time',
  P3: 'Hierarchies, division and stages',
};

export const conceptsOf = (skill: SkillId) =>
  (Object.keys(CONCEPT_INFO) as ConceptId[]).filter((c) => CONCEPT_INFO[c].skill === skill);

const SKILL_AREA: Partial<Record<SkillId, AreaId>> = {
  F1: 'filtering', F2: 'filtering', F3: 'expressions', A1: 'aggregation', A2: 'aggregation', J1: 'joins', J2: 'joins', J3: 'joins',
  J4: 'relations', S1: 'subqueries', S2: 'subqueries', C1: 'ctes', C2: 'ctes', W1: 'windows', W2: 'windows',
  P1: 'patterns', P2: 'patterns', P3: 'patterns',
};

export const areaOfConcept = (concept: ConceptId): AreaId => SKILL_AREA[CONCEPT_INFO[concept].skill]!;

/** Interview topics this version does not teach or assess. */
export const NOT_YET_COVERED = ['stored procedures and triggers', 'writing data (INSERT, UPDATE, DELETE) beyond theory', 'features specific to other databases'];

export interface Area {
  id: AreaId;
  title: string;
  summary: string;
  concepts: ConceptId[];
  /** Unaided solutions must cover these before the mastery challenge. */
  required: ConceptId[];
}

export const AREAS: Area[] = [
  {
    id: 'filtering',
    title: 'Fundamentals and filtering',
    summary: 'Read tables, choose rows and columns, sort, and handle missing values.',
    concepts: ['select', 'sorting', 'distinct', 'comparison', 'logic', 'precedence', 'ranges', 'nulls'],
    required: ['logic', 'sorting', 'nulls'],
  },
  {
    id: 'aggregation',
    title: 'Aggregation',
    summary: 'Count and total rows, group them, and filter the groups.',
    concepts: ['aggregates', 'counting', 'aggnulls', 'grouping', 'having', 'conditional'],
    required: ['counting', 'grouping', 'having'],
  },
  {
    id: 'joins',
    title: 'Joins',
    summary: 'Combine tables, keep unmatched rows, and avoid accidental duplicates.',
    concepts: ['keys', 'inner', 'outer', 'antijoin', 'onwhere', 'multitable', 'cardinality', 'dupcount'],
    required: ['inner', 'outer', 'cardinality'],
  },
  { id: 'expressions', title: 'Expressions, text and dates', summary: 'Turn values into categories, work with text and dates, and page through results.', concepts: ['casewhen', 'strings', 'dates', 'paging'], required: ['casewhen', 'strings', 'dates'] },
  { id: 'relations', title: 'Advanced joins', summary: 'Join a table to itself, build combinations, join on ranges and cross many-to-many links.', concepts: ['selfjoin', 'crossjoin', 'rangejoin', 'manymany'], required: ['selfjoin', 'crossjoin', 'manymany'] },
  { id: 'subqueries', title: 'Subqueries', summary: 'Use one query inside another: single values, lists, existence tests and per-row lookups.', concepts: ['scalar', 'insub', 'exists', 'correlated'], required: ['scalar', 'exists', 'correlated'] },
  { id: 'ctes', title: 'CTEs and set operations', summary: 'Build a query in named stages, combine result sets and walk recursive data.', concepts: ['cte', 'setops', 'recursive'], required: ['cte', 'setops'] },
  { id: 'windows', title: 'Window functions', summary: 'Rank, compare and accumulate rows without collapsing them.', concepts: ['partition', 'ranking', 'offsets', 'frames'], required: ['ranking', 'offsets', 'frames'] },
  { id: 'patterns', title: 'Interview patterns', summary: 'Recognise the problem shapes that interviews return to, and choose a way in.', concepts: ['topn', 'dedup', 'streaks', 'growth', 'hierarchy', 'division', 'multistage'], required: ['topn', 'streaks', 'growth'] },
];

/**
 * What a concept builds on. Dependencies are between ideas, not whole areas:
 * basic joins need no aggregation. The order of AREAS stays the recommended
 * beginner sequence, and nothing is locked.
 */
export const REQUIRES: Partial<Record<ConceptId, ConceptId[]>> = {
  comparison: ['select'],
  logic: ['comparison'],
  precedence: ['logic'],
  ranges: ['comparison'],
  nulls: ['comparison'],
  sorting: ['select'],
  distinct: ['select'],
  aggregates: ['select'],
  counting: ['select'],
  aggnulls: ['aggregates', 'nulls'],
  grouping: ['aggregates'],
  having: ['grouping', 'comparison'],
  conditional: ['grouping', 'comparison'],
  keys: ['select'],
  inner: ['keys', 'comparison'],
  outer: ['inner', 'nulls'],
  antijoin: ['outer'],
  onwhere: ['outer', 'comparison'],
  multitable: ['inner'],
  casewhen: ['comparison'],
  strings: ['select'],
  dates: ['comparison'],
  paging: ['sorting'],
  selfjoin: ['inner'],
  crossjoin: ['inner'],
  rangejoin: ['inner', 'comparison'],
  manymany: ['multitable'],
  scalar: ['aggregates', 'comparison'],
  insub: ['comparison', 'nulls'],
  exists: ['comparison'],
  correlated: ['scalar'],
  cte: ['grouping'],
  setops: ['select'],
  recursive: ['cte', 'selfjoin'],
  partition: ['grouping'],
  ranking: ['partition', 'sorting'],
  offsets: ['partition', 'sorting'],
  frames: ['partition', 'aggregates'],
  topn: ['ranking'],
  dedup: ['grouping'],
  streaks: ['offsets'],
  growth: ['offsets', 'cte'],
  hierarchy: ['recursive'],
  division: ['grouping', 'having'],
  multistage: ['cte', 'grouping'],
  cardinality: ['inner'],
  dupcount: ['cardinality', 'counting', 'grouping'],
};

export const area = (id: AreaId) => AREAS.find((a) => a.id === id)!;
