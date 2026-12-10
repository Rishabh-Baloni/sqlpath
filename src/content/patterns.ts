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
  /** The main SQL features, short enough for a card. */
  label: string;
  techniques: string[];
  /** The lesson with the worked example and common mistakes. */
  unit: string;
  practice: string[];
  /** One of the lesson's own queries, laid out for reading. */
  sql: string;
  /** Set when the lesson's tables cannot show the pattern: the sample table the query reads. */
  sample?: string;
}

const p = (
  id: string, name: string, solves: string, recognise: string[], label: string, techniques: string[], unit: string, practice: string, sql: string, sample?: string,
): Pattern => ({ id, name, solves, recognise, label, techniques, unit, practice: practice.split(' '), sql: sql.trim(), sample });

export const PATTERNS: Pattern[] = [
  p('nth-highest', 'Nth highest value', 'Finding the second, third or Nth largest value.', ['“second highest”, “third most expensive”', 'Ties should not count twice'],
    'DISTINCT · OFFSET', ['DISTINCT with LIMIT and OFFSET', 'Maximum below the maximum', 'dense_rank'], 'pattern-top-n', 'g-pat-second', `
SELECT (
  SELECT DISTINCT amount
  FROM prizes
  ORDER BY amount DESC
  LIMIT 1 OFFSET 5
) AS sixth`),
  p('top-n-per-group', 'Top N per group', 'The best few rows inside each category.', ['“top 3 per”, “best in each”, “latest for every”'],
    'Window ranking', ['row_number, rank or dense_rank', 'PARTITION BY', 'Filter in an outer query'], 'pattern-top-n', 'ind-pat-top-two-league ind-win-best-per-region', `
SELECT stall, amount
FROM (
  SELECT stall, amount,
         dense_rank() OVER (PARTITION BY stall ORDER BY amount DESC) AS r
  FROM prizes
)
WHERE r <= 2
ORDER BY stall, amount DESC`),
  p('duplicates', 'Duplicates and deduplication', 'Finding repeated records and keeping one.', ['“appears more than once”, “keep the earliest”'],
    'GROUP BY · HAVING', ['GROUP BY with HAVING', 'row_number partitioned by the key'], 'pattern-duplicates', 'g-pat-duplicates ind-pat-keep-first', `
SELECT count(*) - count(DISTINCT email) AS extra_rows
FROM signups`),
  p('missing', 'Missing records', 'What should be there and is not.', ['“never”, “without”, “not yet”', 'The answer is about absent rows'],
    'NOT EXISTS · LEFT JOIN', ['LEFT JOIN … IS NULL', 'NOT EXISTS', 'All combinations minus the actual ones'], 'in-and-exists', 'g-sub-never-ordered ind-cross-unplayed ind-pat-missing', `
SELECT name
FROM runners r
WHERE NOT EXISTS (
  SELECT 1
  FROM entries e
  WHERE e.runner_id = r.id
)
ORDER BY name`),
  p('conditional-aggregation', 'Conditional aggregation and percentages', 'Several counts or shares from one pass over the data.', ['“how many of each kind side by side”, “what percentage”'],
    'CASE · SUM', ['SUM(CASE …)', 'FILTER', 'Multiply by 100.0'], 'conditional', 'ind-pat-conditional-share ind-cte-games-share', `
SELECT region,
       SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open_sales
FROM sales
GROUP BY region
ORDER BY region`),
  p('vs-group-average', 'Compare with a group figure', 'Rows judged against their own group.', ['“above their department’s average”'],
    'Correlated subquery', ['Correlated subquery', 'Join to a grouped result', 'Window aggregate'], 'correlated', 'g-sub-category-dearer ind-win-above-own-average', `
SELECT name, team
FROM runners r
WHERE seconds = (
  SELECT min(seconds)
  FROM runners t
  WHERE t.team = r.team
)
ORDER BY team`),
  p('consecutive', 'Consecutive rows and activity', 'Things that happen one after another.', ['“in a row”, “the next day”, “consecutive”'],
    'LAG · LEAD', ['Self join on the next value', 'lag and lead'], 'pattern-sequences', 'g-pat-consecutive ind-win-change', `
SELECT DISTINCT person
FROM (
  SELECT person, day,
         lag(day) OVER (PARTITION BY person ORDER BY day) AS before
  FROM checkins
)
WHERE day = before + 1`),
  p('gaps-and-islands', 'Gaps and islands', 'The length of runs and the breaks between them.', ['“longest streak”, “missing days”, “periods of activity”'],
    'ROW_NUMBER', ['value − row_number() labels a run', 'lead finds gaps'], 'pattern-sequences', 'ind-pat-longest-run ind-pat-gaps', `
SELECT person,
       min(day) AS first_day,
       max(day) AS last_day,
       count(*) AS days
FROM (
  SELECT person, day,
         day - row_number() OVER (
           PARTITION BY person ORDER BY day
         ) AS island
  FROM checkins
)
GROUP BY person, island
ORDER BY person, first_day`),
  p('running', 'Running totals and rolling averages', 'Accumulating over time.', ['“so far”, “cumulative”, “last 3 months”'],
    'Window frames', ['Window aggregates with ORDER BY', 'ROWS frames'], 'window-frames', 'g-win-running ind-win-region-running ind-win-moving', `
SELECT day,
       sum(amount) OVER (ORDER BY day) AS so_far
FROM takings
ORDER BY day`),
  p('growth', 'Period-over-period growth', 'Change from one period to the next.', ['“month over month”, “growth rate”'],
    'LAG · CTE', ['Totals per period', 'lag', 'Join on period − 1'], 'pattern-growth', 'g-pat-growth', `
WITH c AS (
  SELECT revenue,
         lag(revenue) OVER (ORDER BY month) AS previous
  FROM monthly
)
SELECT count(*) AS months_up
FROM c
WHERE revenue > previous`),
  p('retention', 'Retention and cohorts', 'Who came back, by when they started.', ['“returned”, “retention”, “cohort”'],
    'Cohorts · LEFT JOIN', ['First period per person', 'Share of the cohort', 'A clearly chosen denominator'], 'pattern-growth', 'ind-pat-retention ind-pat-new-customers', `
WITH joined AS (
  SELECT user_id, min(month) AS cohort
  FROM logins
  GROUP BY user_id
)
SELECT j.cohort,
       round(100.0 * count(DISTINCT l.user_id)
             / count(DISTINCT j.user_id), 1) AS returned_next_month
FROM joined j
LEFT JOIN logins l
  ON l.user_id = j.user_id AND l.month = j.cohort + 1
GROUP BY j.cohort
ORDER BY j.cohort`, 'logins(user_id, month)'),
  p('hierarchy', 'Hierarchies', 'Trees of unknown depth.', ['“all levels below”, “reporting chain”, “sub-parts”'],
    'Recursive CTE', ['Recursive CTE', 'Carry the root, level or path'], 'recursive-cte', 'g-rec-levels g-pat-chain ind-pat-chain-above', `
WITH RECURSIVE up(id, parent_id, folder) AS (
  SELECT id, parent_id, folder
  FROM folders
  WHERE folder = 'taxes'
  UNION ALL
  SELECT f.id, f.parent_id, f.folder
  FROM folders f
  JOIN up u ON f.id = u.parent_id
)
SELECT folder
FROM up
ORDER BY id`),
  p('division', 'Matching every item', 'Who has all of a required set.', ['“all of the”, “every required”'],
    'COUNT DISTINCT', ['Count distinct matches against the set’s size', 'Double NOT EXISTS'], 'pattern-structures', 'g-pat-division ind-pat-missing', `
SELECT pizza
FROM pizzas
WHERE topping IN (SELECT topping FROM wanted)
GROUP BY pizza
HAVING count(DISTINCT topping) = (SELECT count(*) FROM wanted)
ORDER BY pizza`),
  p('multi-stage', 'Multi-stage aggregation', 'Summaries of summaries.', ['“average of the totals”, “best monthly total”'],
    'CTE · GROUP BY', ['One CTE per level of grouping'], 'cte', 'ind-pat-stages ind-cte-above-average-total', `
WITH totals AS (
  SELECT driver, sum(km) AS km
  FROM trips
  GROUP BY driver
)
SELECT avg(km) AS average_total
FROM totals`),
];
