import { exercise, table, type Draft } from '../author';
import type { AuthoredCell, Exercise } from '../types';

type Shared = Pick<Draft, 'area' | 'skills'>;
const a1: Shared = { area: 'aggregation', skills: ['A1'] };
const a2: Shared = { area: 'aggregation', skills: ['A2', 'A1'] };

const rows = (name: string) => (data: AuthoredCell[][]) => ({ [name]: data });

const visits = table('visits', 'id:i! patient:t fee:i?');
const v = rows('visits');
const totalsGuided = exercise({
  ...a1, id: 'g-agg-totals', role: 'guided', unit: 'aggregates', difficulty: 'easy',
  title: 'Clinic visit totals',
  prompt: 'In one row, report the number of visits, the number of visits that have a fee recorded, and the total of the fees.',
  rules: ['Return the three values in that order.', 'The total is 0 when no fee is recorded.'],
  tables: [visits], columns: 'visits with_fee total_fee',
  cases: [
    { label: 'the sample data', tags: 'basic nulls', data: v([[1, 'Ada', 30], [2, 'Ben', null], [3, 'Ada', 45]]), expected: [[3, 2, 75]], hint: 'check which COUNT includes visits without a fee.', review: 'count-nullable' },
    { label: 'no fee recorded anywhere', tags: 'nulls', data: v([[1, 'Cleo', null], [2, 'Dan', null]]), expected: [[2, 0, 0]], hint: 'check what your total shows when there is nothing to add.', review: 'empty-sum' },
    { label: 'no visits at all', tags: 'empty', data: v([]), expected: [[0, 0, 0]], review: 'empty-sum' },
  ],
  reference: 'SELECT COUNT(*), COUNT(fee), COALESCE(SUM(fee), 0) FROM visits',
  alternatives: ['SELECT COUNT(id), COUNT(fee), CAST(TOTAL(fee) AS INTEGER) FROM visits'],
  wrong: [
    ['SELECT COUNT(fee), COUNT(fee), COALESCE(SUM(fee), 0) FROM visits', 'counts only visits with a fee'],
    ['SELECT COUNT(*), COUNT(*), COALESCE(SUM(fee), 0) FROM visits', 'ignores missing fees'],
    ['SELECT COUNT(*), COUNT(fee), SUM(fee) FROM visits', 'NULL total'],
  ],
  hints: ['Two of the answers are counts, but they count different things.', 'COUNT(*) counts rows, COUNT(column) skips NULL, and COALESCE replaces a NULL total.', 'SELECT COUNT(*), COUNT(column), COALESCE(SUM(column), 0) FROM ...'],
  explanation: 'COUNT(*) counts visits, COUNT(fee) counts recorded fees, and COALESCE turns the NULL total of an empty set into 0.',
});

const plays = table('plays', 'id:i! song:t seconds:i');
const p = rows('plays');
const groupGuided = exercise({
  ...a1, id: 'g-agg-group', role: 'guided', unit: 'group-by', difficulty: 'easy',
  title: 'Listening time per song',
  prompt: 'For each song, report how many times it was played and the total number of seconds.',
  rules: ['Return song, number of plays, total seconds.'],
  tables: [plays], columns: 'song plays total_seconds',
  cases: [
    { label: 'the sample data', tags: 'basic', data: p([[1, 'Rain', 100], [2, 'Sun', 200], [3, 'Rain', 90]]), expected: [['Rain', 2, 190], ['Sun', 1, 200]] },
    { label: 'identical plays', tags: 'duplicates', data: p([[1, 'Echo', 50], [2, 'Echo', 50], [3, 'Echo', 50]]), expected: [['Echo', 3, 150]], hint: 'every play counts, even when it looks like another.' },
    { label: 'one play of each song', tags: 'boundary', data: p([[1, 'A', 1], [2, 'B', 2], [3, 'C', 3]]), expected: [['A', 1, 1], ['B', 1, 2], ['C', 1, 3]], review: 'too-fine' },
  ],
  reference: 'SELECT song, COUNT(*), SUM(seconds) FROM plays GROUP BY song',
  alternatives: ['SELECT song, COUNT(id) AS n, SUM(seconds) AS s FROM plays GROUP BY 1 ORDER BY 1'],
  wrong: [
    ['SELECT song, COUNT(*), SUM(seconds) FROM plays', 'no GROUP BY'],
    ['SELECT song, COUNT(DISTINCT seconds), SUM(DISTINCT seconds) FROM plays GROUP BY song', 'drops repeated plays'],
    ['SELECT song, COUNT(*), SUM(seconds) FROM plays GROUP BY id', 'groups by play'],
  ],
  hints: ['The answer needs one row per song.', 'GROUP BY the song, then use COUNT and SUM.', 'SELECT column, COUNT(*), SUM(...) FROM ... GROUP BY column'],
  explanation: 'GROUP BY song makes one pile per song; the aggregates are worked out inside each pile.',
});

const loans = table('loans', 'id:i! member:t days:i');
const l = rows('loans');
const havingGuided = exercise({
  ...a2, id: 'g-agg-having', role: 'guided', unit: 'having', difficulty: 'easy',
  title: 'Frequent borrowers',
  prompt: 'Find the members with three or more loans, and how many loans each has.',
  rules: ['Return member, then the number of loans.'],
  tables: [loans], columns: 'member loan_count',
  cases: [
    { label: 'the sample data', tags: 'basic', data: l([[1, 'Kit', 5], [2, 'Kit', 7], [3, 'Kit', 2], [4, 'Kit', 9], [5, 'Lee', 3]]), expected: [['Kit', 4]] },
    { label: 'exactly three and exactly two', tags: 'boundary', data: l([[1, 'Mo', 1], [2, 'Mo', 1], [3, 'Mo', 1], [4, 'Nia', 4], [5, 'Nia', 4]]), expected: [['Mo', 3]], hint: '"three or more" includes three.' },
    { label: 'several qualifying members', tags: 'grouping', data: l([[1, 'Oz', 30], [2, 'Oz', 30], [3, 'Oz', 30], [4, 'Pia', 1], [5, 'Pia', 2], [6, 'Pia', 3], [7, 'Q', 90]]), expected: [['Oz', 3], ['Pia', 3]] },
  ],
  reference: 'SELECT member, COUNT(*) FROM loans GROUP BY member HAVING COUNT(*) >= 3',
  alternatives: ['SELECT member, n FROM (SELECT member, COUNT(*) AS n FROM loans GROUP BY member) WHERE n > 2'],
  wrong: [
    ['SELECT member, COUNT(*) FROM loans GROUP BY member HAVING COUNT(*) > 3', 'excludes exactly three'],
    ['SELECT member, COUNT(*) FROM loans GROUP BY member', 'no group filter'],
    ['SELECT member, COUNT(*) FROM loans WHERE days >= 3 GROUP BY member', 'filters rows instead of groups'],
  ],
  hints: ['The condition is about a member as a whole, not about one loan.', 'Group by member, then keep groups with HAVING.', 'SELECT ... FROM ... GROUP BY ... HAVING COUNT(*) >= n'],
  explanation: 'The number of loans only exists after grouping, so the condition belongs in HAVING.',
});

const deliveries = table('deliveries', 'id:i! driver:t minutes_late:i');
const d = rows('deliveries');
const conditionalGuided = exercise({
  ...a1, id: 'g-agg-conditional', role: 'guided', unit: 'conditional', difficulty: 'easy',
  title: 'Late deliveries per driver',
  prompt: 'For each driver, report the number of deliveries and how many of them were late (more than 0 minutes late).',
  rules: ['Return driver, deliveries, late deliveries.', 'A driver who was never late shows 0.'],
  tables: [deliveries], columns: 'driver deliveries late',
  cases: [
    { label: 'the sample data', tags: 'basic', data: d([[1, 'Uma', 0], [2, 'Uma', 12], [3, 'Vik', 3]]), expected: [['Uma', 2, 1], ['Vik', 1, 1]], review: 'count-of-case' },
    { label: 'a driver who was never late', tags: 'zero', data: d([[1, 'Wes', 0], [2, 'Wes', 0], [3, 'Xia', 4]]), expected: [['Wes', 2, 0], ['Xia', 1, 1]], hint: 'check that a driver with no late deliveries still appears.', review: 'where-removes-groups' },
    { label: 'early arrivals', tags: 'boundary', data: d([[1, 'Yan', -5], [2, 'Yan', 1]]), expected: [['Yan', 2, 1]], hint: 'only a positive number of minutes is late.' },
  ],
  reference: 'SELECT driver, COUNT(*), SUM(CASE WHEN minutes_late > 0 THEN 1 ELSE 0 END) FROM deliveries GROUP BY driver',
  alternatives: ['SELECT driver, COUNT(*), COUNT(CASE WHEN minutes_late > 0 THEN 1 END) FROM deliveries GROUP BY driver', 'SELECT driver, COUNT(*), SUM(minutes_late > 0) FROM deliveries GROUP BY driver'],
  wrong: [
    ['SELECT driver, COUNT(*), COUNT(CASE WHEN minutes_late > 0 THEN 1 ELSE 0 END) FROM deliveries GROUP BY driver', 'COUNT counts zeros'],
    ['SELECT driver, COUNT(*), COUNT(*) FROM deliveries WHERE minutes_late > 0 GROUP BY driver', 'WHERE removes rows and drivers'],
    ['SELECT driver, COUNT(*), SUM(minutes_late) FROM deliveries GROUP BY driver', 'adds minutes'],
  ],
  hints: ['Both numbers are per driver, but only one of them looks at lateness.', 'Keep all rows and put CASE inside SUM.', 'SELECT driver, COUNT(*), SUM(CASE WHEN ... THEN 1 ELSE 0 END) FROM ... GROUP BY driver'],
  explanation: 'Every row stays in its group, and the CASE inside SUM adds 1 only for late deliveries.',
});

const reviews = table('reviews', 'id:i! product:t rating:i?');
const r = rows('reviews');
const averageGuided = exercise({
  ...a2, id: 'g-agg-average', role: 'guided', unit: 'having', difficulty: 'medium',
  title: 'Well rated products',
  prompt: 'Find the products whose average rating is at least 4, with that average. Some reviews have text but no rating.',
  rules: ['Return product, then the average rating.', 'Reviews without a rating do not affect the average.'],
  tables: [reviews], columns: 'product average_rating',
  cases: [
    { label: 'the sample data', tags: 'basic', data: r([[1, 'Lamp', 5], [2, 'Lamp', 4], [3, 'Desk', 2], [4, 'Desk', 5]]), expected: [['Lamp', 4.5]] },
    { label: 'a missing rating', tags: 'nulls', data: r([[1, 'Pen', 5], [2, 'Pen', null], [3, 'Ink', 3]]), expected: [['Pen', 5]], hint: 'an unknown rating is not a rating of zero.' },
    { label: 'an average of exactly 4', tags: 'boundary', data: r([[1, 'Mat', 3], [2, 'Mat', 5], [3, 'Rug', 4], [4, 'Rug', 3]]), expected: [['Mat', 4]], hint: 'check the boundary, and that you test the average rather than single reviews.' },
  ],
  reference: 'SELECT product, AVG(rating) FROM reviews GROUP BY product HAVING AVG(rating) >= 4',
  alternatives: ['SELECT product, SUM(rating) * 1.0 / COUNT(rating) AS a FROM reviews GROUP BY product HAVING a >= 4'],
  wrong: [
    ['SELECT product, AVG(COALESCE(rating, 0)) FROM reviews GROUP BY product HAVING AVG(COALESCE(rating, 0)) >= 4', 'treats missing as zero'],
    ['SELECT product, AVG(rating) FROM reviews GROUP BY product HAVING AVG(rating) > 4', 'excludes exactly 4'],
    ['SELECT product, AVG(rating) FROM reviews WHERE rating >= 4 GROUP BY product', 'filters reviews instead of products'],
  ],
  hints: ['The test applies to each product’s average, not to single reviews.', 'Group by product, use AVG, and filter groups.', 'SELECT product, AVG(...) FROM ... GROUP BY ... HAVING AVG(...) >= ...'],
  explanation: 'AVG skips NULL ratings, and HAVING tests the average after each product has been grouped.',
});

const requests = table('requests', 'id:i! team:t state:t');
const q = rows('requests');
const breakdown = exercise({
  ...a1, id: 'ind-agg-state-breakdown', role: 'independent', unit: 'conditional', difficulty: 'medium',
  title: 'Request status by team',
  prompt: "For each team, report the total number of requests, how many are 'done', and how many are not done.",
  rules: ['Return team, total, done, not done.', 'Show 0 where a team has none of a kind.'],
  tables: [requests], columns: 'team total done not_done',
  cases: [
    { label: 'the sample data', tags: 'basic', data: q([[1, 'Red', 'done'], [2, 'Red', 'open'], [3, 'Blue', 'done']]), expected: [['Red', 2, 1, 1], ['Blue', 1, 1, 0]] },
    { label: 'a team with nothing done', tags: 'zero', data: q([[1, 'Gold', 'open'], [2, 'Gold', 'blocked']]), expected: [['Gold', 2, 0, 2]], review: 'where-removes-groups' },
    { label: 'several kinds of unfinished state', tags: 'logic', data: q([[1, 'Jade', 'blocked'], [2, 'Jade', 'done'], [3, 'Jade', 'waiting'], [4, 'Jade', 'done'], [5, 'Jade', 'done']]), expected: [['Jade', 5, 3, 2]], hint: '"not done" covers every other state.', review: 'count-of-case' },
  ],
  reference: "SELECT team, COUNT(*), SUM(CASE WHEN state = 'done' THEN 1 ELSE 0 END), SUM(CASE WHEN state <> 'done' THEN 1 ELSE 0 END) FROM requests GROUP BY team",
  alternatives: ["SELECT team, COUNT(*), COUNT(CASE WHEN state = 'done' THEN 1 END), COUNT(*) - COUNT(CASE WHEN state = 'done' THEN 1 END) FROM requests GROUP BY team"],
  wrong: [
    ["SELECT team, COUNT(*), COUNT(state = 'done'), COUNT(state <> 'done') FROM requests GROUP BY team", 'COUNT counts false values'],
    ["SELECT team, COUNT(*), SUM(state = 'done'), SUM(state = 'open') FROM requests GROUP BY team", 'only counts open as unfinished'],
    ["SELECT team, COUNT(*), COUNT(*), 0 FROM requests WHERE state = 'done' GROUP BY team", 'WHERE removes unfinished requests'],
  ],
  hints: ['One row per team must carry three different counts.', 'Group once and make each count conditional.', 'SELECT team, COUNT(*), SUM(CASE ... END), SUM(CASE ... END) FROM ... GROUP BY team'],
  explanation: 'Conditional aggregation lets one pass over each team produce several counts, including zeros.',
});

const shipments = table('shipments', 'id:i! region:t month:i product:t');
const s = rows('shipments');
const regionMonth = exercise({
  ...a1, id: 'ind-agg-region-month', role: 'independent', unit: 'group-by', difficulty: 'medium',
  title: 'Product variety by region and month',
  prompt: 'For each region in each month, report the number of shipments and the number of different products shipped.',
  rules: ['Return region, month, shipments, different products.'],
  tables: [shipments], columns: 'region month shipments products',
  cases: [
    { label: 'the sample data', tags: 'basic', data: s([[1, 'East', 1, 'tea'], [2, 'East', 1, 'jam'], [3, 'West', 1, 'tea']]), expected: [['East', 1, 2, 2], ['West', 1, 1, 1]] },
    { label: 'the same product shipped twice', tags: 'duplicates', data: s([[1, 'East', 2, 'tea'], [2, 'East', 2, 'tea'], [3, 'East', 2, 'oil']]), expected: [['East', 2, 3, 2]], hint: 'count each product once, but every shipment.' },
    { label: 'one region in two months', tags: 'grouping', data: s([[1, 'North', 1, 'tea'], [2, 'North', 2, 'tea'], [3, 'North', 2, 'jam']]), expected: [['North', 1, 1, 1], ['North', 2, 2, 2]], hint: 'each month needs its own row.' },
  ],
  reference: 'SELECT region, month, COUNT(*), COUNT(DISTINCT product) FROM shipments GROUP BY region, month',
  alternatives: ['SELECT region, month, SUM(n), COUNT(*) FROM (SELECT region, month, product, COUNT(*) AS n FROM shipments GROUP BY region, month, product) GROUP BY region, month'],
  wrong: [
    ['SELECT region, month, COUNT(*), COUNT(product) FROM shipments GROUP BY region, month', 'counts repeats'],
    ['SELECT region, month, COUNT(*), COUNT(DISTINCT product) FROM shipments GROUP BY region', 'months merged'],
    ['SELECT region, month, COUNT(*), COUNT(DISTINCT product) FROM shipments GROUP BY region, month, product', 'grouped too finely'],
  ],
  hints: ['Decide exactly what one result row stands for.', 'Group by two columns, and use DISTINCT inside one of the counts.', 'SELECT a, b, COUNT(*), COUNT(DISTINCT c) FROM ... GROUP BY a, b'],
  explanation: 'Grouping by region and month gives one row per combination; COUNT(DISTINCT) counts each product once within it.',
});

const enrolments = table('enrolments', 'id:i! course:t student:t score:i?');
const e = rows('enrolments');
const masteryCourses = exercise({
  ...a2, id: 'm-agg-courses', role: 'mastery', unit: 'having', difficulty: 'hard',
  title: 'Course results summary',
  prompt: 'Summarise the courses that have at least three enrolments: how many enrolments, how many have been marked, and how many passed. A pass is a score of 50 or more; an unmarked enrolment has no score.',
  rules: ['Return course, enrolments, marked, passed.', 'Courses with fewer than three enrolments are left out.'],
  tables: [enrolments], columns: 'course enrolled marked passed',
  cases: [
    { label: 'the sample data', tags: 'basic', data: e([[1, 'Art', 'a', 70], [2, 'Art', 'b', 40], [3, 'Art', 'c', null], [4, 'Bio', 'a', 90], [5, 'Bio', 'd', 80]]), expected: [['Art', 3, 2, 1]] },
    { label: 'scores on and just below the pass mark', tags: 'boundary', data: e([[1, 'Geo', 'a', 50], [2, 'Geo', 'b', 49], [3, 'Geo', 'c', 100]]), expected: [['Geo', 3, 3, 2]], hint: 'check the pass mark itself.' },
    { label: 'courses with nothing marked or nobody passing', tags: 'nulls zero', data: e([[1, 'Law', 'a', null], [2, 'Law', 'b', null], [3, 'Law', 'c', null], [4, 'Mus', 'a', 10], [5, 'Mus', 'b', 20], [6, 'Mus', 'c', null], [7, 'Mus', 'd', null]]), expected: [['Law', 3, 0, 0], ['Mus', 4, 2, 0]], hint: 'check what happens to courses where no one passed or nothing is marked.', review: 'count-nullable' },
  ],
  reference: 'SELECT course, COUNT(*), COUNT(score), SUM(CASE WHEN score >= 50 THEN 1 ELSE 0 END) FROM enrolments GROUP BY course HAVING COUNT(*) >= 3',
  alternatives: ['SELECT course, COUNT(*), COUNT(score), COUNT(CASE WHEN score >= 50 THEN 1 END) FROM enrolments GROUP BY course HAVING COUNT(id) > 2'],
  wrong: [
    ['SELECT course, COUNT(*), COUNT(score), COUNT(*) FROM enrolments WHERE score >= 50 GROUP BY course HAVING COUNT(*) >= 3', 'WHERE removes enrolments'],
    ['SELECT course, COUNT(*), COUNT(score), SUM(score >= 50) FROM enrolments GROUP BY course HAVING COUNT(*) >= 3', 'NULL pass count when nothing is marked'],
    ['SELECT course, COUNT(*), COUNT(score), SUM(CASE WHEN score > 50 THEN 1 ELSE 0 END) FROM enrolments GROUP BY course HAVING COUNT(*) >= 3', 'excludes the pass mark'],
    ['SELECT course, COUNT(score), COUNT(score), SUM(CASE WHEN score >= 50 THEN 1 ELSE 0 END) FROM enrolments GROUP BY course HAVING COUNT(score) >= 3', 'counts only marked'],
  ],
  hints: ['Each course needs one row with three different counts, and small courses are dropped.', 'Group by course; combine COUNT, a conditional SUM and HAVING.', 'SELECT course, COUNT(*), COUNT(score), SUM(CASE ... END) FROM ... GROUP BY course HAVING ...'],
  explanation: 'COUNT(*) and COUNT(score) separate enrolments from marked ones, the CASE counts passes without removing rows, and HAVING drops small courses.',
});

const readings = table('readings', 'id:i! building:t month:i kwh:i?');
const m = rows('readings');
const masteryEnergy = exercise({
  ...a2, id: 'm-agg-energy', role: 'mastery', unit: 'having', difficulty: 'hard',
  title: 'High use in the first quarter',
  prompt: 'Looking only at months 1 to 3, find buildings whose recorded use adds up to more than 100. For each, give that total and how many readings in those months are missing a value.',
  rules: ['Return building, total, missing readings.', 'Missing readings add nothing to the total.'],
  tables: [readings], columns: 'building total missing',
  cases: [
    { label: 'the sample data', tags: 'basic', data: m([[1, 'A', 1, 80], [2, 'A', 2, 40], [3, 'A', 3, null], [4, 'B', 1, 30]]), expected: [['A', 120, 1]] },
    { label: 'large readings outside the quarter', tags: 'filtering', data: m([[1, 'C', 1, 50], [2, 'C', 4, 500], [3, 'D', 3, 101], [4, 'D', 5, null]]), expected: [['D', 101, 0]], hint: 'only months 1 to 3 should take part, in the total and in the count.', review: 'row-filter-missing' },
    { label: 'a total of exactly 100', tags: 'boundary nulls', data: m([[1, 'E', 1, 60], [2, 'E', 2, 40], [3, 'F', 1, null], [4, 'F', 2, null], [5, 'F', 3, 150]]), expected: [['F', 150, 2]], hint: '"more than 100" excludes 100.' },
  ],
  reference: 'SELECT building, SUM(kwh), SUM(CASE WHEN kwh IS NULL THEN 1 ELSE 0 END) FROM readings WHERE month BETWEEN 1 AND 3 GROUP BY building HAVING SUM(kwh) > 100',
  alternatives: ['SELECT building, SUM(kwh) AS t, COUNT(*) - COUNT(kwh) FROM readings WHERE month <= 3 AND month >= 1 GROUP BY building HAVING t > 100'],
  wrong: [
    ['SELECT building, SUM(kwh), SUM(kwh IS NULL) FROM readings GROUP BY building HAVING SUM(kwh) > 100', 'months not filtered'],
    ['SELECT building, SUM(kwh), SUM(kwh IS NULL) FROM readings WHERE month <= 3 GROUP BY building HAVING SUM(kwh) >= 100', 'boundary included'],
    ['SELECT building, SUM(kwh), COUNT(kwh) FROM readings WHERE month <= 3 GROUP BY building HAVING SUM(kwh) > 100', 'counts present values'],
    ['SELECT building, SUM(kwh), 0 FROM readings WHERE month <= 3 AND kwh IS NOT NULL GROUP BY building HAVING SUM(kwh) > 100', 'drops missing readings'],
  ],
  hints: ['One condition is about which readings take part; another is about a building’s total.', 'Filter months first, group, then filter on the total. Count the gaps without removing them.', 'SELECT building, SUM(...), ... FROM ... WHERE ... GROUP BY building HAVING SUM(...) > ...'],
  explanation: 'WHERE limits the readings to the quarter, HAVING tests each building’s total, and COUNT(*) − COUNT(kwh) or a CASE counts the gaps.',
});

const calls = table('calls', 'id:i! agent:t outcome:t minutes:i?');
const c = rows('calls');
const reviewCalls = exercise({
  ...a2, id: 'r-agg-calls', role: 'review', unit: 'having', difficulty: 'medium',
  title: 'Solved calls by agent',
  prompt: "For agents with at least two calls whose outcome is 'solved', report how many solved calls they have and the average minutes of those calls. Some durations were not logged.",
  rules: ['Return agent, solved calls, average minutes.', 'Unlogged durations are left out of the average but the call still counts.'],
  tables: [calls], columns: 'agent solved average_minutes',
  cases: [
    { label: 'the sample data', tags: 'basic', data: c([[1, 'Ali', 'solved', 10], [2, 'Ali', 'solved', 20], [3, 'Ali', 'dropped', 90], [4, 'Bea', 'solved', 5]]), expected: [['Ali', 2, 15]], review: 'row-filter-missing' },
    { label: 'an unlogged duration', tags: 'nulls', data: c([[1, 'Cai', 'solved', 8], [2, 'Cai', 'solved', null], [3, 'Dot', 'escalated', 4], [4, 'Dot', 'solved', 4]]), expected: [['Cai', 2, 8]], hint: 'the call without a duration is still a solved call.', review: 'count-nullable' },
    { label: 'several agents', tags: 'grouping', data: c([[1, 'Eli', 'solved', 1], [2, 'Eli', 'solved', 2], [3, 'Fen', 'solved', 7], [4, 'Fen', 'solved', 7], [5, 'Fen', 'solved', 7]]), expected: [['Eli', 2, 1.5], ['Fen', 3, 7]] },
  ],
  reference: "SELECT agent, COUNT(*), AVG(minutes) FROM calls WHERE outcome = 'solved' GROUP BY agent HAVING COUNT(*) >= 2",
  alternatives: ["SELECT agent, COUNT(id) AS n, SUM(minutes) * 1.0 / COUNT(minutes) FROM calls WHERE outcome = 'solved' GROUP BY agent HAVING n > 1"],
  wrong: [
    ['SELECT agent, COUNT(*), AVG(minutes) FROM calls GROUP BY agent HAVING COUNT(*) >= 2', 'all outcomes counted'],
    ["SELECT agent, COUNT(minutes), AVG(minutes) FROM calls WHERE outcome = 'solved' GROUP BY agent HAVING COUNT(minutes) >= 2", 'skips unlogged calls'],
    ["SELECT agent, COUNT(*), AVG(COALESCE(minutes, 0)) FROM calls WHERE outcome = 'solved' GROUP BY agent HAVING COUNT(*) >= 2", 'treats unlogged as zero'],
  ],
  hints: ['Decide what to remove before summarising and what to remove after.', 'Rows are filtered before grouping; agents are filtered after.', 'SELECT agent, COUNT(*), AVG(...) FROM ... WHERE ... GROUP BY agent HAVING ...'],
  explanation: 'The outcome is a row filter, the minimum number of calls is a group filter, and AVG ignores unlogged durations.',
});

const bins = table('bins', 'id:i! warehouse:t quantity:i');
const bn = rows('bins');
const reviewStock = exercise({
  ...a2, id: 'r-agg-stock', role: 'review', unit: 'conditional', difficulty: 'medium',
  title: 'Warehouses with empty bins',
  prompt: 'For each warehouse that has at least one empty bin (quantity 0), report its number of bins, its number of empty bins and the total quantity it holds.',
  rules: ['Return warehouse, bins, empty bins, total quantity.', 'Warehouses with no empty bin are left out.'],
  tables: [bins], columns: 'warehouse bins empty_bins total',
  cases: [
    { label: 'the sample data', tags: 'basic', data: bn([[1, 'Dock', 0], [2, 'Dock', 5], [3, 'Hill', 9]]), expected: [['Dock', 2, 1, 5]], review: 'where-removes-groups' },
    { label: 'a warehouse that is completely empty', tags: 'zero', data: bn([[1, 'Pier', 0], [2, 'Pier', 0], [3, 'Quay', 1]]), expected: [['Pier', 2, 2, 0]] },
    { label: 'several warehouses with gaps', tags: 'grouping', data: bn([[1, 'R', 3], [2, 'R', 0], [3, 'R', 4], [4, 'S', 0], [5, 'S', 8], [6, 'T', 2]]), expected: [['R', 3, 1, 7], ['S', 2, 1, 8]], review: 'count-of-case' },
  ],
  reference: 'SELECT warehouse, COUNT(*), SUM(CASE WHEN quantity = 0 THEN 1 ELSE 0 END), SUM(quantity) FROM bins GROUP BY warehouse HAVING SUM(CASE WHEN quantity = 0 THEN 1 ELSE 0 END) > 0',
  alternatives: ['SELECT warehouse, COUNT(*), SUM(quantity = 0) AS z, SUM(quantity) FROM bins GROUP BY warehouse HAVING MIN(quantity) = 0'],
  wrong: [
    ['SELECT warehouse, COUNT(*), COUNT(*), SUM(quantity) FROM bins WHERE quantity = 0 GROUP BY warehouse', 'WHERE removes stocked bins'],
    ['SELECT warehouse, COUNT(*), SUM(quantity = 0), SUM(quantity) FROM bins GROUP BY warehouse', 'keeps every warehouse'],
    ['SELECT warehouse, COUNT(*), COUNT(quantity = 0), SUM(quantity) FROM bins GROUP BY warehouse HAVING MIN(quantity) = 0', 'counts every bin as empty'],
  ],
  hints: ['The empty bins decide which warehouses appear, but all their bins still count.', 'Count empty bins conditionally and filter the groups on that count.', 'SELECT warehouse, COUNT(*), SUM(CASE ... END), SUM(...) FROM ... GROUP BY warehouse HAVING ...'],
  explanation: 'Keeping all rows preserves the bin count and total; the conditional count is then used in HAVING to choose warehouses.',
});

export const AGGREGATION: Exercise[] = [
  totalsGuided, groupGuided, havingGuided, conditionalGuided, averageGuided,
  breakdown, regionMonth, masteryCourses, masteryEnergy, reviewCalls, reviewStock,
];
