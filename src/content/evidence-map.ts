/**
 * What solving each exercise can and cannot show. One table, so that the
 * attribution can be reviewed in one place.
 *
 * requires: without these an answer cannot pass every dataset.
 * optional: a valid answer may or may not use them.
 * checks:   per dataset (same order), what that data is built to catch.
 * family:   problems that need the same reasoning.
 */
import type { ConceptId } from './curriculum';
import type { Exercise } from './types';

export interface Evidence {
  family: string;
  requires: ConceptId[];
  optional?: ConceptId[];
  /** Space-separated concept ids, one string per dataset. */
  checks: string[];
}

const map = (family: string, requires: string, checks: string[], optional = ''): Evidence => ({
  family,
  requires: requires.split(' ') as ConceptId[],
  checks,
  ...(optional ? { optional: optional.split(' ') as ConceptId[] } : {}),
});

export const EVIDENCE: Record<string, Evidence> = {
  // Filtering and fundamentals
  'g-select-price-list': map('projection', 'select', ['select', 'select', 'select']),
  'g-where-urgent-tickets': map('combined-filter', 'logic comparison', ['logic', 'logic', 'comparison'], 'ranges precedence'),
  'filter-eng-sales-salary': map('combined-filter', 'comparison logic', ['logic', 'comparison', 'logic'], 'ranges precedence'),
  'g-sorting-leaderboard': map('top-n', 'sorting', ['sorting', 'sorting', 'sorting']),
  'ind-priciest-in-stock': map('top-n', 'sorting comparison logic', ['sorting logic', 'comparison', 'sorting'], 'ranges'),
  'g-nulls-undelivered': map('null-presence', 'nulls', ['nulls', 'nulls', 'nulls']),
  'null-email-only': map('null-presence', 'nulls logic', ['nulls logic', 'nulls', 'nulls']),
  'g-nulls-or-zero': map('null-or-value', 'nulls logic', ['nulls logic', 'nulls', 'nulls']),
  'ind-active-cities': map('distinct-values', 'distinct nulls sorting', ['sorting', 'nulls', 'distinct']),
  'm-filter-library': map('two-situations', 'nulls logic sorting', ['logic sorting', 'nulls', 'logic'], 'precedence'),
  'm-filter-flights': map('alternatives-in-filter', 'logic precedence nulls sorting', ['logic sorting', 'precedence', 'nulls'], 'ranges'),
  'r-filter-grades': map('alternatives-in-filter', 'nulls logic precedence distinct sorting', ['logic sorting', 'distinct nulls', 'precedence']),
  'r-filter-servers': map('unknown-or-old', 'nulls logic precedence sorting', ['logic sorting', 'precedence', 'nulls'], 'ranges'),
  'm-filter-menu': map('exclude-with-unknowns', 'logic precedence nulls sorting', ['logic sorting nulls', 'precedence', 'sorting'], 'ranges'),
  'r-filter-parking': map('alternatives-in-filter', 'nulls logic precedence distinct sorting', ['logic sorting', 'precedence', 'distinct nulls']),

  // Aggregation
  'g-agg-totals': map('whole-table-summary', 'counting aggnulls aggregates', ['counting aggregates', 'aggnulls', 'aggnulls']),
  'g-agg-group': map('per-group-summary', 'grouping aggregates', ['grouping aggregates', 'aggregates', 'grouping']),
  'agg-orders-per-customer': map('per-group-summary', 'grouping counting aggnulls', ['grouping counting', 'counting aggnulls', 'grouping']),
  'ind-agg-region-month': map('distinct-per-group', 'grouping counting', ['grouping', 'counting', 'grouping']),
  'g-agg-having': map('group-filter', 'having grouping', ['having grouping', 'having', 'grouping']),
  'g-agg-average': map('group-filter', 'having grouping aggregates aggnulls', ['having grouping aggregates', 'aggnulls', 'having']),
  'having-repeat-payers': map('row-and-group-filter', 'having grouping aggregates', ['having grouping aggregates', 'having', 'having']),
  'g-agg-conditional': map('conditional-counts', 'conditional grouping', ['conditional grouping', 'conditional', 'conditional']),
  'ind-agg-state-breakdown': map('conditional-counts', 'conditional grouping', ['conditional grouping', 'conditional', 'conditional']),
  'm-agg-courses': map('multi-count-summary', 'grouping having counting conditional', ['grouping having counting', 'conditional', 'counting conditional']),
  'm-agg-energy': map('row-and-group-filter', 'grouping having counting aggregates', ['grouping aggregates', 'having', 'counting having'], 'conditional'),
  'r-agg-calls': map('row-and-group-filter', 'grouping having aggnulls', ['grouping having', 'aggnulls', 'grouping']),
  'r-agg-stock': map('multi-count-summary', 'grouping having conditional', ['conditional having', 'conditional', 'grouping']),
  'm-agg-venues': map('group-variety-summary', 'grouping having counting aggnulls', ['grouping counting', 'aggnulls', 'having counting']),
  'r-agg-trips': map('multi-count-summary', 'grouping having conditional aggregates', ['grouping having aggregates', 'conditional', 'having']),

  // Joins
  'g-join-inner': map('lookup', 'inner keys', ['keys', 'inner', 'inner']),
  'g-join-three': map('link-table', 'inner keys multitable', ['keys multitable', 'multitable', 'inner']),
  'g-join-left': map('keep-all-list', 'outer', ['outer', 'outer', 'outer']),
  'leftjoin-department-headcount': map('count-per-parent', 'outer grouping counting', ['outer', 'outer grouping', 'outer counting']),
  'ind-join-never-ordered': map('no-partner', 'antijoin', ['antijoin', 'antijoin', 'antijoin'], 'outer'),
  'g-join-count': map('count-after-join', 'inner cardinality dupcount', ['dupcount inner', 'dupcount', 'cardinality']),
  'join-spend-per-customer': map('total-per-parent', 'inner keys grouping cardinality', ['inner grouping cardinality', 'keys cardinality', 'inner']),
  'g-join-on': map('count-per-parent', 'outer onwhere', ['onwhere', 'outer', 'onwhere']),
  'ind-join-year-count': map('count-per-parent', 'outer onwhere keys', ['onwhere', 'outer', 'keys']),
  'm-join-library': map('two-level-summary', 'outer cardinality dupcount multitable', ['cardinality dupcount', 'outer', 'dupcount multitable']),
  'm-join-shops': map('two-level-summary', 'outer onwhere dupcount multitable cardinality', ['onwhere multitable', 'outer', 'dupcount cardinality']),
  'r-join-teams': map('two-level-summary', 'outer cardinality dupcount multitable', ['cardinality multitable', 'outer', 'dupcount']),
  'r-join-safety': map('no-partner', 'antijoin onwhere', ['onwhere antijoin', 'antijoin', 'antijoin']),
  'm-join-clinic': map('conditional-after-join', 'outer onwhere antijoin dupcount multitable', ['onwhere antijoin multitable', 'dupcount', 'outer']),
  'r-join-parts': map('no-partner-count', 'outer antijoin multitable', ['antijoin multitable', 'outer', 'multitable']),
};

/** Applies the table. Open-practice exercises outside an area earn no concept evidence. */
export function withEvidence(exercise: Exercise): Exercise {
  const evidence = EVIDENCE[exercise.id];
  if (!evidence) return { ...exercise, concepts: [], family: exercise.id };
  return {
    ...exercise,
    family: evidence.family,
    concepts: evidence.requires,
    optional: evidence.optional ?? [],
    datasets: exercise.datasets.map((d, i) => ({
      ...d,
      checks: (evidence.checks[i]?.split(' ') ?? []) as ConceptId[],
    })) as Exercise['datasets'],
  };
}
