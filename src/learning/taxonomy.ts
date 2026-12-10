/**
 * What kind of mistake an incorrect result shows. Precise labels come only from
 * the query's own text, the shape of the result, or datasets authored to catch
 * one thing; otherwise the answer is "we cannot tell".
 */
import type { ConceptId } from '../content/curriculum';
import type { Dataset, Exercise, Unit } from '../content/types';
import type { ResultDiff } from './events';

/** The idea behind each lesson mistake; the ids are the lessons' own. */
export const MISTAKE_CONCEPT: Record<string, ConceptId> = {
  'missing-comma': 'select',
  precedence: 'precedence',
  boundary: 'comparison',
  'limit-without-order': 'sorting',
  'equals-null': 'nulls',
  'null-not-zero': 'nulls',
  'not-equal-drops-null': 'nulls',
  'count-nullable': 'counting',
  'empty-sum': 'aggnulls',
  'too-fine': 'grouping',
  'where-aggregate': 'having',
  'row-filter-missing': 'having',
  'count-of-case': 'conditional',
  'where-removes-groups': 'conditional',
  'no-condition': 'inner',
  'wrong-key': 'keys',
  'inner-drops-unmatched': 'outer',
  'count-star-outer': 'outer',
  'fan-out-count': 'dupcount',
  'join-keeps-row-count': 'cardinality',
  'where-undoes-left': 'onwhere',
  duplicates: 'distinct',
  'case-order': 'casewhen',
  'case-null-branch': 'casewhen',
  'month-as-number': 'dates',
  'offset-pages': 'paging',
  'self-direction': 'selfjoin',
  'partial-key': 'crossjoin',
  'count-pairs': 'manymany',
  'aggregate-in-where': 'scalar',
  'not-in-null': 'exists',
  'lost-correlation': 'correlated',
  'avg-of-rows': 'cte',
  'union-loses-rows': 'setops',
  'wrong-direction': 'recursive',
  'row-number-ties': 'ranking',
  'window-in-where': 'ranking',
  'last-value-frame': 'offsets',
  'frame-too-wide': 'frames',
  'nth-without-distinct': 'topn',
  'distinct-cannot-choose': 'dedup',
  'span-not-streak': 'streaks',
  'integer-rate': 'growth',
  'any-not-all': 'division',
};

/**
 * identified: visible in the query or the shape of the result.
 * likely: only data built to catch this failed.
 * uncertain: an incorrect result that could have several causes.
 */
export type Certainty = 'identified' | 'likely' | 'uncertain';

export interface Classification {
  /** Mistakes with the same key are the same pattern. */
  key: string;
  title: string;
  certainty: Certainty;
  concept?: ConceptId;
  mistakeId?: string;
  unitId?: string;
}

const code = (sql: string) => sql.replace(/'(?:[^']|'')*'|--[^\n]*|\/\*[\s\S]*?\*\//g, (m) => (m === "''" ? " '' " : m[0] === "'" ? " 's' " : ' ')).toLowerCase();

/** An OR and an AND side by side outside any parentheses. */
function ungroupedOr(q: string): boolean {
  let outside = q.replace(/\bbetween\s+\S+\s+and\b/g, ' ');
  while (/\([^()]*\)/.test(outside)) outside = outside.replace(/\([^()]*\)/g, ' ');
  return /\bor\b/.test(outside) && /\band\b/.test(outside);
}

/** Columns counted by plain and by DISTINCT counts, without table prefixes. */
function counted(q: string, distinct: boolean): string[] {
  const pattern = distinct ? /\bcount\s*\(\s*distinct\s+(?:\w+\.)?(\w+)\s*\)/g : /\bcount\s*\(\s*(?:\w+\.)?(\w+)\s*\)/g;
  return [...q.matchAll(pattern)].map((m) => m[1]);
}

const has = (q: string, pattern: RegExp) => pattern.test(q);
const outerJoin = /\bleft\s+(outer\s+)?join\b|\bright\s+(outer\s+)?join\b|\bfull\s+(outer\s+)?join\b/;

interface Rule {
  key: string;
  /** Used when the lessons have no mistake of this name. */
  title?: string;
  concept: ConceptId;
  /** Something in the query consistent with this mistake. */
  query: (q: string, reference: string) => boolean;
  /** The correct solution must actually call for the thing that is missing. */
  reference?: (q: string) => boolean;
  /** Extra condition on the failed data. */
  data?: (failed: Dataset[]) => boolean;
}

const RULES: Rule[] = [
  { key: 'precedence', concept: 'precedence', query: ungroupedOr },
  { key: 'not-in-null', concept: 'exists', query: (q) => has(q, /\bnot\s+in\s*\(\s*select\b/) && !has(q, /\bis\s+not\s+null\b/), data: (f) => f.every((d) => d.tags.includes('nulls')) },
  { key: 'union-loses-rows', concept: 'setops', reference: (r) => has(r, /\bunion\s+all\b/), query: (q) => has(q, /\bunion\b(?!\s+all)/) && has(q, /\b(sum|count|total|avg)\s*\(/) },
  { key: 'boundary', concept: 'comparison', query: (q) => has(q, /[<>]=?|\bbetween\b/), data: (f) => f.every((d) => d.tags.includes('boundary')) },
  { key: 'duplicates', title: 'Repeated rows left in the result', concept: 'distinct', query: (q) => !has(q, /\bdistinct\b|\bgroup\s+by\b/) },
  { key: 'limit-without-order', concept: 'sorting', query: (q) => has(q, /\blimit\b/) && !has(q, /\border\s+by\b/) },
  // A range test (value <= 0) is a different fault, even with COALESCE around it.
  { key: 'null-not-zero', concept: 'nulls', query: (q) => has(q, /\bcoalesce\b|\bifnull\b|''/) && !has(q, /<(?!>)|(?<!<)>/) },
  { key: 'not-equal-drops-null', concept: 'nulls', query: (q) => has(q, /<>|!=/) && !has(q, /\bis\s+(not\s+)?null\b|\bcoalesce\b|''/) },
  {
    key: 'count-nullable', concept: 'counting', reference: (r) => has(r, /\bcount\s*\(\s*\*/),
    query: (q, r) => !has(q, /\bjoin\b/) && counted(q, false).some((c) => !counted(r, false).includes(c) && !counted(r, true).includes(c)),
  },
  { key: 'empty-sum', concept: 'aggnulls', reference: (r) => has(r, /\bcoalesce\b|\btotal\s*\(/), query: (q) => has(q, /\bsum\s*\(/) && !has(q, /\bcoalesce\b|\bifnull\b|\btotal\s*\(/) },
  { key: 'row-filter-missing', concept: 'having', reference: (r) => has(r, /\bwhere\b/), query: (q) => has(q, /\bgroup\s+by\b/) && !has(q, /\bwhere\b/) },
  { key: 'count-of-case', concept: 'conditional', query: (q) => has(q, /\bcount\s*\(\s*case\b[\s\S]*\belse\b/) },
  { key: 'where-removes-groups', concept: 'conditional', reference: (r) => !has(r, /\bwhere\b/), query: (q) => has(q, /\bwhere\b/) && !has(q, /\bcase\b|\bfilter\s*\(/) },
  { key: 'inner-drops-unmatched', concept: 'outer', reference: (r) => has(r, outerJoin), query: (q) => has(q, /\bjoin\b/) && !has(q, outerJoin) && !has(q, /\bunion\b|\bexists\b|\bnot\s+in\b|\(\s*select\b|\bon\b[\s\S]*(<>|!=)/) },
  { key: 'count-star-outer', concept: 'outer', query: (q) => has(q, outerJoin) && has(q, /\bcount\s*\(\s*\*/) },
  { key: 'fan-out-count', concept: 'dupcount', query: (q) => (q.match(/\bjoin\b/g)?.length ?? 0) >= 1 && has(q, /\bcount\s*\(\s*(?!distinct\b|\*)\w/) },
  { key: 'where-undoes-left', concept: 'onwhere', query: (q) => has(q, outerJoin) && has(q, /\bwhere\b/) && !has(q, /\bis\s+null\b/) },
  { key: 'no-condition', concept: 'inner', query: (q) => (has(q, /\bfrom\s+\w+(\s+\w+)?\s*,/) && !has(q, /\w+\.\w+\s*=\s*\w+\.\w+/)) || has(q, /\bcross\s+join\b/) },
];

export interface Wrong {
  sql: string;
  failed?: string[];
  diff?: ResultDiff[];
}

export function classify(exercise: Exercise, units: Unit[], wrong: Wrong): Classification {
  const forConcept = (concept: ConceptId) => units.find((u) => u.concepts.includes(concept))?.id;
  const named = (key: string, certainty: Certainty, concept: ConceptId, title?: string): Classification | null => {
    const unit = units.find((u) => u.mistakes.some((m) => m.id === key));
    const mistake = unit?.mistakes.find((m) => m.id === key);
    if (mistake) return { key, title: mistake.title, certainty, concept, mistakeId: key, unitId: unit!.id };
    return title ? { key, title, certainty, concept, unitId: forConcept(concept) } : null;
  };
  const q = code(wrong.sql);
  const general: Classification = {
    // Unclear results are never pooled across problems: that would invent a pattern.
    key: `general:${exercise.id}`, title: `Incorrect result: ${exercise.title}`, certainty: 'uncertain', unitId: exercise.unit,
  };

  if (/(=|<>|!=)\s*null\b/.test(q)) {
    const found = named('equals-null', 'identified', 'nulls');
    if (found) return found;
  }
  const types = new Set(wrong.diff?.map((d) => d.type));
  if (types.size && [...types].every((t) => t === 'order')) {
    return { key: 'order', title: 'Right rows, wrong order', certainty: 'identified', concept: 'sorting', unitId: forConcept('sorting') };
  }
  if (types.size && [...types].every((t) => t === 'column_count' || t === 'column_names')) {
    return { key: 'columns', title: 'Different output columns from those asked for', certainty: 'identified', concept: 'select', unitId: forConcept('select') };
  }

  // Otherwise the data and the query must point the same way. If nothing passed, too much is wrong to say.
  const failed = exercise.datasets.filter((d) => wrong.failed?.includes(d.id));
  if (!failed.length || failed.length === exercise.datasets.length) return general;
  const reference = code(exercise.reference);
  const matching = RULES.filter(
    (r) =>
      r.query(q, reference) &&
      (r.reference?.(reference) ?? true) &&
      (r.data?.(failed) ?? true) &&
      failed.some((d) => d.review === r.key || d.checks?.includes(r.concept)),
  );
  // Data authored for this very mistake outranks data that merely touches its concept.
  const mapped = matching.filter((r) => failed.some((d) => d.review === r.key));
  const best = mapped.length ? mapped : matching;
  if (best.length !== 1) return general;
  return named(best[0].key, 'likely', best[0].concept, best[0].title) ?? general;
}
