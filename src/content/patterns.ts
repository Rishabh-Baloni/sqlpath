/**
 * The Pattern Library: how to recognise a problem shape and where to learn it.
 * Worked examples and mistakes stay in the lessons; practice lists never
 * include mastery challenges or retention checks.
 */
export interface Pattern {
  id: string;
  name: string;
  solves: string;
  recognise: string[];
  techniques: string;
  /** The lesson with the worked example and common mistakes. */
  unit: string;
  practice: string[];
}

const p = (id: string, name: string, solves: string, recognise: string[], techniques: string, unit: string, practice: string): Pattern => ({
  id, name, solves, recognise, techniques, unit, practice: practice.split(' '),
});

export const PATTERNS: Pattern[] = [
  p('nth-highest', 'Nth highest value', 'Finding the second, third or Nth largest value.', ['“second highest”, “third most expensive”', 'Ties should not count twice'], 'DISTINCT with LIMIT and OFFSET, or a maximum below the maximum, or dense_rank.', 'pattern-top-n', 'g-pat-second'),
  p('top-n-per-group', 'Top N per group', 'The best few rows inside each category.', ['“top 3 per”, “best in each”, “latest for every”'], 'row_number, rank or dense_rank with PARTITION BY, filtered in an outer query.', 'pattern-top-n', 'ind-pat-top-two-league ind-win-best-per-region'),
  p('duplicates', 'Duplicates and deduplication', 'Finding repeated records and keeping one.', ['“appears more than once”, “keep the earliest”'], 'GROUP BY with HAVING; row_number partitioned by the key.', 'pattern-duplicates', 'g-pat-duplicates ind-pat-keep-first'),
  p('missing', 'Missing records', 'What should be there and is not.', ['“never”, “without”, “not yet”', 'The answer is about absent rows'], 'LEFT JOIN … IS NULL, NOT EXISTS, or all combinations minus the actual ones.', 'in-and-exists', 'g-sub-never-ordered ind-cross-unplayed ind-pat-missing'),
  p('conditional-aggregation', 'Conditional aggregation and percentages', 'Several counts or shares from one pass over the data.', ['“how many of each kind side by side”, “what percentage”'], 'SUM(CASE …), FILTER, multiplying by 100.0.', 'conditional', 'ind-pat-conditional-share ind-cte-games-share'),
  p('vs-group-average', 'Compare with a group figure', 'Rows judged against their own group.', ['“above their department’s average”'], 'A correlated subquery, a join to a grouped result, or a window aggregate.', 'correlated', 'g-sub-category-dearer ind-win-above-own-average'),
  p('consecutive', 'Consecutive rows and activity', 'Things that happen one after another.', ['“in a row”, “the next day”, “consecutive”'], 'A self join on the next value, or lag and lead.', 'pattern-sequences', 'g-pat-consecutive ind-win-change'),
  p('gaps-and-islands', 'Gaps and islands', 'The length of runs and the breaks between them.', ['“longest streak”, “missing days”, “periods of activity”'], 'value − row_number() labels a run; lead finds gaps.', 'pattern-sequences', 'ind-pat-longest-run ind-pat-gaps'),
  p('running', 'Running totals and rolling averages', 'Accumulating over time.', ['“so far”, “cumulative”, “last 3 months”'], 'Window aggregates with ORDER BY and ROWS frames.', 'window-frames', 'g-win-running ind-win-region-running ind-win-moving'),
  p('growth', 'Period-over-period growth', 'Change from one period to the next.', ['“month over month”, “growth rate”'], 'Totals per period, then lag or a join on period − 1.', 'pattern-growth', 'g-pat-growth'),
  p('retention', 'Retention and cohorts', 'Who came back, by when they started.', ['“returned”, “retention”, “cohort”'], 'First period per person, then a share with a clearly chosen denominator.', 'pattern-growth', 'ind-pat-retention ind-pat-new-customers'),
  p('hierarchy', 'Hierarchies', 'Trees of unknown depth.', ['“all levels below”, “reporting chain”, “sub-parts”'], 'Recursive CTE carrying the root, level or path.', 'recursive-cte', 'g-rec-levels g-pat-chain ind-pat-chain-above'),
  p('division', 'Matching every item', 'Who has all of a required set.', ['“all of the”, “every required”'], 'Count distinct matches and compare with the set’s size, or double NOT EXISTS.', 'pattern-structures', 'g-pat-division ind-pat-missing'),
  p('multi-stage', 'Multi-stage aggregation', 'Summaries of summaries.', ['“average of the totals”, “best monthly total”'], 'One CTE per level of grouping.', 'cte', 'ind-pat-stages ind-cte-above-average-total'),
];
