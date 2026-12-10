import { build, lesson, table, world } from './kit';

const prizes = table('prizes', 'id:i! stall:t amount:i');
const signups = table('signups', 'id:i! email:t added:i');
const checkins = table('checkins', 'day:i person:t');
const monthly = table('monthly', 'month:i revenue:i');
const toppings = table('wanted', 'topping:t');
const has = table('pizzas', 'pizza:t topping:t');

export const PATTERN_UNITS = [
  lesson('patterns', {
    id: 'pattern-top-n', title: 'Pattern: top N and Nth value', after: ['window-ranking'], concepts: ['topn'],
    objective: 'Find the Nth value or the top N of each group, with ties handled on purpose.',
    problem: 'A fair wants the second highest prize, and the two best prizes of each stall.',
    idea: [
      'Recognise it by words such as "second highest", "top 3 per", "latest for each".',
      'First decide what ties mean. "Second highest amount" is about distinct values: use DISTINCT or dense_rank. "Two rows" is about rows: use row_number with a tie-breaker.',
      'For one answer overall, ORDER BY with LIMIT and OFFSET can work. For each group, rank inside a partition and filter outside.',
      'If there are fewer than N values, decide whether the answer is no row or NULL, as the question asks.',
    ],
    tables: [prizes], data: { prizes: '1,darts,50;2,darts,80;3,darts,80;4,hoops,30;5,hoops,60;6,hoops,10' },
    steps: [
      ['Why LIMIT alone fails', 'The two largest rows are both 80, so the second row is not the second highest amount.', 'SELECT amount FROM prizes ORDER BY amount DESC LIMIT 2'],
      ['Distinct values', 'Remove repeats before counting positions.', 'SELECT DISTINCT amount FROM prizes ORDER BY amount DESC LIMIT 1 OFFSET 1'],
      ['Top two per group', 'dense_rank inside each stall, filtered outside.', 'SELECT stall, amount FROM (SELECT stall, amount, dense_rank() OVER (PARTITION BY stall ORDER BY amount DESC) AS r FROM prizes) WHERE r <= 2 ORDER BY stall, amount DESC'],
    ],
    syntax: 'SELECT ... FROM (\n  SELECT ..., dense_rank() OVER (PARTITION BY g ORDER BY v DESC) AS r\n  FROM t\n)\nWHERE r <= N;',
    clauses: [['PARTITION BY g', '"per group"'], ['r <= N or r = N', 'top N, or exactly the Nth']],
    example: 'SELECT (SELECT DISTINCT amount FROM prizes ORDER BY amount DESC LIMIT 1 OFFSET 5) AS sixth',
    mistakes: [
      {
        id: 'nth-without-distinct', title: 'Skipping rows instead of values',
        why: 'With a tie at the top, OFFSET 1 returns the same highest amount again.',
        wrong: 'SELECT amount FROM prizes ORDER BY amount DESC LIMIT 1 OFFSET 1',
        right: 'SELECT DISTINCT amount FROM prizes ORDER BY amount DESC LIMIT 1 OFFSET 1',
      },
    ],
  }),
  lesson('patterns', {
    id: 'pattern-duplicates', title: 'Pattern: duplicates', after: ['having', 'window-ranking'], concepts: ['dedup'],
    objective: 'Detect repeated records and keep one of each.',
    problem: 'A mailing list contains some addresses more than once.',
    idea: [
      'Recognise it by "appears more than once", "keep the first", "remove duplicates".',
      'First define what makes two rows the same: which columns.',
      'To report duplicates, GROUP BY those columns with HAVING count(*) > 1.',
      'To keep one row of each, number the rows within each group and keep number 1. The ORDER BY decides which copy survives.',
      'In a real database you would DELETE the rows numbered above 1, after checking the SELECT. Exercises here only read.',
    ],
    tables: [signups], data: { signups: '1,a@x.com,5;2,b@x.com,3;3,a@x.com,2;4,c@x.com,9;5,a@x.com,7' },
    steps: [
      ['Report them', 'Groups with more than one row.', 'SELECT email, count(*) AS copies FROM signups GROUP BY email HAVING count(*) > 1 ORDER BY email'],
      ['Number the copies', 'The earliest added copy gets 1.', 'SELECT id, email, added, row_number() OVER (PARTITION BY email ORDER BY added, id) AS copy FROM signups ORDER BY email, copy'],
      ['Keep one of each', 'Only copy 1 remains.', 'SELECT id, email FROM (SELECT id, email, row_number() OVER (PARTITION BY email ORDER BY added, id) AS copy FROM signups) WHERE copy = 1 ORDER BY id'],
    ],
    syntax: 'GROUP BY key_columns HAVING count(*) > 1\n\nrow_number() OVER (PARTITION BY key_columns ORDER BY preference) = 1',
    clauses: [['HAVING count(*) > 1', 'which keys repeat'], ['row_number … = 1', 'one survivor per key']],
    example: 'SELECT count(*) - count(DISTINCT email) AS extra_rows FROM signups',
    mistakes: [
      {
        id: 'distinct-cannot-choose', title: 'Hoping DISTINCT removes them',
        why: 'The rows differ in id and date, so DISTINCT over those columns keeps all of them.',
        wrong: 'SELECT DISTINCT email, added FROM signups ORDER BY email, added',
        right: 'SELECT email, min(added) AS added FROM signups GROUP BY email ORDER BY email',
      },
    ],
  }),
  lesson('patterns', {
    id: 'pattern-sequences', title: 'Pattern: streaks, gaps and islands', after: ['window-offsets', 'recursive-cte'], concepts: ['streaks'],
    objective: 'Find runs of consecutive values and the gaps between them.',
    problem: 'A gym wants to reward people who came on several days in a row.',
    idea: [
      'Recognise it by "consecutive", "in a row", "streak", "missing days".',
      'A run of consecutive days is an "island"; the missing stretch between islands is a "gap".',
      'Trick: within one person, day minus row_number() stays the same while days are consecutive. Group by that difference to get one group per island.',
      'Remove repeated days first, or the numbering and the days drift apart.',
      'A gap starts where lead(day) is more than 1 ahead.',
      'Days here are whole numbers. With real dates, use julianday(date) as the number.',
    ],
    tables: [checkins], data: { checkins: '1,Ann;2,Ann;3,Ann;6,Ann;7,Ann;2,Raj;4,Raj' },
    steps: [
      ['The difference stays put', 'Within a run, day and row number rise together.', 'SELECT person, day, row_number() OVER (PARTITION BY person ORDER BY day) AS n, day - row_number() OVER (PARTITION BY person ORDER BY day) AS island FROM checkins ORDER BY person, day'],
      ['One row per island', 'Group by person and the difference.', 'SELECT person, min(day) AS first_day, max(day) AS last_day, count(*) AS days FROM (SELECT person, day, day - row_number() OVER (PARTITION BY person ORDER BY day) AS island FROM checkins) GROUP BY person, island ORDER BY person, first_day'],
      ['Find the gaps', 'Compare each day with the next.', 'SELECT person, day + 1 AS gap_from, next - 1 AS gap_to FROM (SELECT person, day, lead(day) OVER (PARTITION BY person ORDER BY day) AS next FROM checkins) WHERE next > day + 1 ORDER BY person, gap_from'],
    ],
    syntax: 'day - row_number() OVER (PARTITION BY who ORDER BY day) AS island\n... GROUP BY who, island',
    clauses: [['day - row_number()', 'constant inside a run'], ['GROUP BY who, island', 'one row per run']],
    example: 'SELECT DISTINCT person FROM (SELECT person, day, lag(day) OVER (PARTITION BY person ORDER BY day) AS before FROM checkins) WHERE day = before + 1',
    mistakes: [
      {
        id: 'span-not-streak', title: 'Measuring from first to last day',
        why: 'The span includes the days missed in between.',
        wrong: 'SELECT person, max(day) - min(day) + 1 AS days FROM checkins GROUP BY person ORDER BY person',
        right: 'SELECT person, max(days) AS days FROM (SELECT person, count(*) AS days FROM (SELECT person, day, day - row_number() OVER (PARTITION BY person ORDER BY day) AS island FROM checkins) GROUP BY person, island) GROUP BY person ORDER BY person',
      },
    ],
  }),
  lesson('patterns', {
    id: 'pattern-growth', title: 'Pattern: growth, percentages and retention', after: ['window-offsets', 'cte', 'conditional'], concepts: ['growth'],
    objective: 'Compare periods and groups as rates.',
    problem: 'A shop wants month-over-month growth as a percentage.',
    idea: [
      'Recognise it by "growth", "rate", "percentage of", "returned", "retention", "cohort".',
      'Growth = (this − previous) / previous. Get the previous period with lag().',
      'Write down the denominator first. Retention is: of the people who did X first, what share did Y later.',
      'A cohort is a group that started in the same period. Find each person’s first period, then count who comes back.',
      'Multiply by 100.0 to avoid integer division, and use nullif(x, 0) to avoid dividing by zero.',
      'lag() takes the previous row. If a period can be missing, join on period − 1 instead.',
    ],
    tables: [monthly], data: { monthly: '1,200;2,250;3,200;4,0;5,100' },
    steps: [
      ['Previous period', 'Put last month beside this month.', 'SELECT month, revenue, lag(revenue) OVER (ORDER BY month) AS previous FROM monthly ORDER BY month'],
      ['As a percentage', 'nullif makes the zero month give NULL, not an error.', 'SELECT month, round((revenue - lag(revenue) OVER (ORDER BY month)) * 100.0 / nullif(lag(revenue) OVER (ORDER BY month), 0), 1) AS growth FROM monthly ORDER BY month'],
      ['Share of the total', 'Each month against everything.', 'SELECT month, round(revenue * 100.0 / sum(revenue) OVER (), 1) AS share FROM monthly ORDER BY month'],
    ],
    syntax: 'round((value - previous) * 100.0 / nullif(previous, 0), 1)\n-- previous = lag(value) OVER (ORDER BY period)',
    clauses: [['* 100.0', 'decimal arithmetic'], ['nullif(previous, 0)', 'no division by zero']],
    example: 'WITH c AS (SELECT revenue, lag(revenue) OVER (ORDER BY month) AS previous FROM monthly) SELECT count(*) AS months_up FROM c WHERE revenue > previous',
    mistakes: [
      {
        id: 'integer-rate', title: 'Dividing whole numbers',
        why: '50 / 200 is 0 in integer arithmetic.',
        wrong: 'SELECT month, (revenue - lag(revenue) OVER (ORDER BY month)) / lag(revenue) OVER (ORDER BY month) * 100 AS growth FROM monthly WHERE month <= 3 ORDER BY month',
        right: 'SELECT month, (revenue - lag(revenue) OVER (ORDER BY month)) * 100.0 / lag(revenue) OVER (ORDER BY month) AS growth FROM monthly WHERE month <= 3 ORDER BY month',
      },
    ],
  }),
  lesson('patterns', {
    id: 'pattern-structures', title: 'Pattern: hierarchies, "all of", and stages', after: ['recursive-cte', 'pattern-duplicates'], concepts: ['hierarchy', 'division', 'multistage'],
    objective: 'Recognise tree questions, "has every item" questions and multi-step summaries.',
    problem: 'A pizzeria wants pizzas that contain every topping on a wanted list.',
    idea: [
      '"Has all of …" is called relational division. Keep the rows that are on the list, group, and require the distinct count to equal the size of the list.',
      'The same question can be asked as "there is no wanted item that is missing", with two NOT EXISTS.',
      '"Everyone under a manager, at any depth" is a hierarchy question: use a recursive CTE.',
      '"The average of the totals", "the largest of the counts": summarise in stages, one CTE per stage.',
    ],
    tables: [toppings, has], data: { wanted: 'basil;olive', pizzas: 'verde,basil;verde,olive;verde,onion;rossa,basil;nera,olive;nera,onion' },
    steps: [
      ['Keep wanted rows', 'Only toppings on the list matter.', 'SELECT pizza, topping FROM pizzas WHERE topping IN (SELECT topping FROM wanted) ORDER BY pizza, topping'],
      ['Count the matches', 'Compare each count with the size of the list.', 'SELECT pizza, count(DISTINCT topping) AS matched FROM pizzas WHERE topping IN (SELECT topping FROM wanted) GROUP BY pizza ORDER BY pizza'],
      ['Require all', 'Only verde has both.', 'SELECT pizza FROM pizzas WHERE topping IN (SELECT topping FROM wanted) GROUP BY pizza HAVING count(DISTINCT topping) = (SELECT count(*) FROM wanted) ORDER BY pizza'],
    ],
    syntax: 'SELECT who FROM facts\nWHERE item IN (SELECT item FROM required)\nGROUP BY who\nHAVING count(DISTINCT item) = (SELECT count(*) FROM required);',
    clauses: [['WHERE item IN', 'ignore irrelevant items'], ['HAVING count(DISTINCT …) =', 'nothing from the list is missing']],
    example: 'WITH counts AS (SELECT pizza, count(*) AS toppings FROM pizzas GROUP BY pizza) SELECT max(toppings) AS most FROM counts',
    mistakes: [
      {
        id: 'any-not-all', title: 'Finding "any" when asked for "all"',
        why: 'IN alone keeps a pizza with just one wanted topping.',
        wrong: 'SELECT DISTINCT pizza FROM pizzas WHERE topping IN (SELECT topping FROM wanted) ORDER BY pizza',
        right: 'SELECT pizza FROM pizzas WHERE topping IN (SELECT topping FROM wanted) GROUP BY pizza HAVING count(DISTINCT topping) = (SELECT count(*) FROM wanted) ORDER BY pizza',
      },
    ],
  }),
];

const scores = table('results', 'id:i! player:t league:t score:i');
const topWorld = world(
  [scores],
  ['the sample data', 'basic', { results: '1,Ari,east,90;2,Bea,east,90;3,Cal,east,70;4,Dov,east,60;5,Eve,west,55;6,Fin,west,40;7,Gia,west,30' }],
  ['many ties', 'ties', { results: '1,Hu,north,50;2,Ida,north,50;3,Jan,north,50;4,Kai,north,45;5,Lou,south,80;6,Mae,south,75;7,Nat,south,75;8,Ola,south,10' }],
  ['a league with a single distinct score', 'boundary', { results: '1,Pia,solo,20;2,Quin,solo,20;3,Rex,pair,99;4,Sam,pair,1;5,Tia,pair,99' }],
);

const accounts = table('accounts', 'id:i! email:t plan:t created:i');
const dupWorld = world(
  [accounts],
  ['the sample data', 'basic', { accounts: '1,a@x.io,free,10;2,b@x.io,pro,12;3,a@x.io,pro,15;4,c@x.io,free,16;5,a@x.io,free,11' }],
  ['the earliest copy is not the smallest id', 'ordering', { accounts: '1,d@x.io,free,30;2,d@x.io,free,20;3,e@x.io,pro,5;4,f@x.io,pro,8;5,f@x.io,team,8;6,g@x.io,free,1' }],
  ['one address repeated many times', 'duplicates', { accounts: '1,h@x.io,free,1;2,h@x.io,free,2;3,h@x.io,free,3;4,i@x.io,pro,4;5,j@x.io,team,9;6,j@x.io,pro,7' }],
);

const logins = table('logins', 'user:t day:i');
const loginWorld = world(
  [logins],
  ['the sample data', 'basic', { logins: 'amy,1;amy,2;amy,3;amy,5;bo,2;bo,4;cy,7;cy,8' }],
  ['several visits on one day', 'duplicates', { logins: 'dee,1;dee,1;dee,2;dee,2;dee,3;eli,4;eli,4;eli,6;fay,9;fay,10;fay,10;fay,11;fay,12' }],
  ['two runs for the same person', 'boundary', { logins: 'gil,1;gil,2;gil,3;gil,6;gil,7;gil,8;gil,9;hal,5;ivy,3;ivy,4;ivy,8;ivy,9;ivy,10' }],
);

const orders = table('orders', 'id:i! customer:t month:i amount:i');
const growthWorld = world(
  [orders],
  ['the sample data', 'basic', { orders: '1,kim,1,100;2,lee,1,100;3,kim,2,150;4,max,2,150;5,kim,3,90;6,nia,3,65' }],
  ['a customer ordering twice in a month', 'duplicates', { orders: '1,ana,1,40;2,ana,1,40;3,ben,1,20;4,cal,1,100;5,ben,2,50;6,ben,2,50;7,dot,2,100;8,ana,3,400;9,dot,3,100;10,cal,1,10' }],
  ['a month with no orders', 'boundary', { orders: '1,eve,1,80;2,fox,1,20;3,eve,3,60;4,gus,3,40;5,gus,4,300;6,hux,4,100;7,ivy,5,150' }],
);

const emp = table('employees', 'id:i! name:t boss_id:i? pay:i');
const orgWorld = world(
  [emp],
  ['the sample data', 'basic', { employees: '1,Root,~,300;2,Ann,1,200;3,Bob,1,180;4,Cat,2,120;5,Dan,4,90' }],
  ['two separate organisations', 'unmatched_rows', { employees: '1,Uma,~,500;2,Vic,~,400;3,Wes,1,100;4,Xan,2,120;5,Yara,2,90;6,Zed,5,80' }],
  ['one long chain', 'one_to_many', { employees: '10,Ola,~,90;11,Pim,10,80;12,Qui,11,70;13,Ros,12,60;14,Sy,10,50' }],
);

const need = table('required_courses', 'course:t');
const done = table('completions', 'student:t course:t');
const divWorld = world(
  [need, done],
  ['the sample data', 'basic', { required_courses: 'safety;law', completions: 'ada,safety;ada,law;ben,safety;cy,law;cy,safety;cy,art' }],
  ['extra courses and repeated completions', 'duplicates', { required_courses: 'safety;law;first aid', completions: 'dee,safety;dee,safety;dee,law;eli,safety;eli,law;eli,first aid;fay,art;fay,law;fay,music' }],
  ['a longer list of requirements', 'boundary', { required_courses: 'a;b;c;d', completions: 'gil,a;gil,b;gil,c;gil,d;hal,a;hal,b;hal,c;hal,e;ivy,a;ivy,b;ivy,c;ivy,d;ivy,e' }],
);

const ISLANDS = 'SELECT user, day, day - row_number() OVER (PARTITION BY user ORDER BY day) AS island FROM (SELECT DISTINCT user, day FROM logins)';

export const PATTERN_EXERCISES = [
  ...build('patterns', topWorld, [
    {
      id: 'g-pat-second', role: 'guided', unit: 'pattern-top-n', level: 'medium', needs: 'topn',
      title: 'Second highest score', ask: 'Return the second highest distinct score. If there is none, return one row containing NULL.',
      out: 'second',
      sql: 'SELECT max(score) FROM results WHERE score < (SELECT max(score) FROM results)',
      alt: 'SELECT (SELECT DISTINCT score FROM results ORDER BY score DESC LIMIT 1 OFFSET 1)',
      wrong: [['SELECT score FROM results ORDER BY score DESC LIMIT 1 OFFSET 1', 'counts rows, not values'], ['SELECT min(score) FROM results', 'lowest score']],
      hints: ['Think in distinct values, not rows.', 'Find the largest value below the largest.', 'SELECT max(score) ... WHERE score < (SELECT max(score) ...)'],
      why: 'max of an empty set is NULL, which covers the missing case.',
    },
    {
      id: 'ind-pat-top-two-league', role: 'independent', unit: 'pattern-top-n', level: 'medium', needs: 'topn',
      title: 'Medal scores', ask: 'In each league, show every player whose score is one of the league’s two highest distinct scores.',
      out: 'league player score',
      sql: 'SELECT league, player, score FROM (SELECT *, dense_rank() OVER (PARTITION BY league ORDER BY score DESC) AS r FROM results) WHERE r <= 2',
      alt: 'SELECT league, player, score FROM results x WHERE (SELECT count(DISTINCT score) FROM results y WHERE y.league = x.league AND y.score > x.score) <= 1',
      wrong: [['SELECT league, player, score FROM (SELECT *, row_number() OVER (PARTITION BY league ORDER BY score DESC, id) AS r FROM results) WHERE r <= 2', 'two rows, not two scores'], ['SELECT league, player, score FROM (SELECT *, rank() OVER (PARTITION BY league ORDER BY score DESC) AS r FROM results) WHERE r <= 2', 'a tie for first hides second']],
      hints: ['"Distinct scores" decides how ties behave.', 'Rank within each league without gaps and keep the first two ranks.', 'dense_rank() OVER (PARTITION BY league ORDER BY score DESC) <= 2'],
      why: 'dense_rank numbers distinct values.',
    },
    {
      id: 'm-pat-third', role: 'mastery', unit: 'pattern-top-n', level: 'hard', needs: 'topn',
      title: 'Third best in each league', ask: 'For each league that has at least three distinct scores, show the third highest.',
      out: 'league score',
      sql: 'SELECT DISTINCT league, score FROM (SELECT league, score, dense_rank() OVER (PARTITION BY league ORDER BY score DESC) AS r FROM results) WHERE r = 3',
      alt: 'SELECT DISTINCT league, score FROM results x WHERE (SELECT count(DISTINCT score) FROM results y WHERE y.league = x.league AND y.score > x.score) = 2',
      wrong: [['SELECT league, score FROM (SELECT league, score, row_number() OVER (PARTITION BY league ORDER BY score DESC, id) AS r FROM results) WHERE r = 3', 'third row'], ['SELECT league, min(score) FROM results GROUP BY league', 'lowest score']],
      hints: ['Exactly one position per league is wanted.', 'Number distinct values within the league and pick one number.', 'dense_rank ... = 3, then remove repeated rows'],
      why: 'Several players may share the third value, so DISTINCT gives one row per league.',
    },
  ]),
  ...build('patterns', dupWorld, [
    {
      id: 'g-pat-duplicates', role: 'guided', unit: 'pattern-duplicates', level: 'easy', needs: 'dedup',
      title: 'Repeated addresses', ask: 'List email addresses used by more than one account, with the number of accounts.',
      out: 'email accounts',
      sql: 'SELECT email, count(*) FROM accounts GROUP BY email HAVING count(*) > 1',
      alt: 'SELECT DISTINCT email, n FROM (SELECT email, count(*) OVER (PARTITION BY email) AS n FROM accounts) WHERE n >= 2',
      wrong: [['SELECT email, count(*) FROM accounts GROUP BY email', 'includes unique addresses'], ['SELECT email, count(*) FROM accounts GROUP BY email, plan HAVING count(*) > 1', 'groups too finely']],
      hints: ['Decide what makes two accounts duplicates.', 'Group by that column and keep groups with more than one row.', 'GROUP BY email HAVING count(*) ...'],
      why: 'HAVING filters groups by size.',
    },
    {
      id: 'ind-pat-keep-first', role: 'independent', unit: 'pattern-duplicates', level: 'medium', needs: 'dedup',
      title: 'One account per address', ask: 'For each email keep the account created first (smallest created value; smaller id if equal).',
      out: 'id email plan',
      sql: 'SELECT id, email, plan FROM (SELECT *, row_number() OVER (PARTITION BY email ORDER BY created, id) AS n FROM accounts) WHERE n = 1',
      alt: 'SELECT id, email, plan FROM accounts a WHERE NOT EXISTS (SELECT 1 FROM accounts b WHERE b.email = a.email AND (b.created < a.created OR (b.created = a.created AND b.id < a.id)))',
      wrong: [['SELECT min(id), email, plan FROM accounts GROUP BY email', 'smallest id, not earliest'], ['SELECT id, email, plan FROM (SELECT *, row_number() OVER (PARTITION BY email ORDER BY created DESC, id) AS n FROM accounts) WHERE n = 1', 'keeps the latest']],
      hints: ['Exactly one row per address must survive, chosen by a rule.', 'Number the rows of each address in the preferred order.', 'row_number() OVER (PARTITION BY email ORDER BY created, id) = 1'],
      why: 'The window order encodes which copy to keep.',
    },
    {
      id: 'm-pat-extra-rows', role: 'mastery', unit: 'pattern-duplicates', level: 'medium', needs: 'dedup',
      title: 'Rows to delete', ask: 'List the ids that would be deleted if only the latest account of each email were kept (largest created value; larger id if equal).',
      out: 'id',
      sql: 'SELECT id FROM (SELECT id, row_number() OVER (PARTITION BY email ORDER BY created DESC, id DESC) AS n FROM accounts) WHERE n > 1',
      alt: 'SELECT a.id FROM accounts a WHERE EXISTS (SELECT 1 FROM accounts b WHERE b.email = a.email AND (b.created, b.id) > (a.created, a.id))',
      wrong: [['SELECT id FROM (SELECT id, row_number() OVER (PARTITION BY email ORDER BY created, id) AS n FROM accounts) WHERE n > 1', 'keeps the earliest'], ['SELECT id FROM accounts WHERE email IN (SELECT email FROM accounts GROUP BY email HAVING count(*) > 1)', 'deletes every copy']],
      hints: ['You want everything except one survivor per address.', 'Number the copies with the survivor first and select the others.', 'row_number ... ORDER BY created DESC, id DESC, then > 1'],
      why: 'Rows numbered above 1 are the surplus copies.',
    },
    {
      id: 'r-pat-plans', role: 'review', unit: 'pattern-duplicates', level: 'medium', needs: 'dedup',
      title: 'Conflicting plans', ask: 'Find email addresses that appear with more than one different plan.',
      out: 'email',
      sql: 'SELECT email FROM accounts GROUP BY email HAVING count(DISTINCT plan) > 1',
      alt: 'SELECT DISTINCT a.email FROM accounts a JOIN accounts b ON b.email = a.email AND b.plan <> a.plan',
      wrong: [['SELECT email FROM accounts GROUP BY email HAVING count(*) > 1', 'any repeat, same plan or not'], ['SELECT a.email FROM accounts a JOIN accounts b ON b.email = a.email AND b.plan <> a.plan', 'repeats the address']],
      hints: ['Repetition alone is not a conflict.', 'Count different plans within each address.', 'HAVING count(DISTINCT plan) ...'],
      why: 'DISTINCT inside count looks for differing values.',
    },
  ]),
  ...build('patterns', loginWorld, [
    {
      id: 'g-pat-consecutive', role: 'guided', unit: 'pattern-sequences', level: 'medium', needs: 'streaks',
      title: 'Back the next day', ask: 'List users who logged in on two consecutive days at least once. A user may log in several times a day.',
      out: 'user',
      sql: 'SELECT DISTINCT a.user FROM logins a JOIN logins b ON b.user = a.user AND b.day = a.day + 1',
      alt: 'SELECT DISTINCT user FROM (SELECT user, day, lag(day) OVER (PARTITION BY user ORDER BY day) AS p FROM (SELECT DISTINCT user, day FROM logins)) WHERE day - p = 1',
      wrong: [['SELECT user FROM logins GROUP BY user HAVING count(*) >= 2', 'any two logins'], ['SELECT DISTINCT a.user FROM logins a JOIN logins b ON b.day = a.day + 1', 'another user’s next day']],
      hints: ['Two rows of the same user, one day apart.', 'Match each login to a login on the following day by the same user.', 'JOIN logins b ON same user AND b.day = a.day + 1, once per user'],
      why: 'DISTINCT reports each user once however many pairs exist.',
    },
    {
      id: 'ind-pat-longest-run', role: 'independent', unit: 'pattern-sequences', level: 'hard', needs: 'streaks',
      title: 'Longest streak', ask: 'For each user, give the length of their longest run of consecutive login days. Several logins on one day count once.',
      out: 'user days',
      sql: `SELECT user, max(n) FROM (SELECT user, count(*) AS n FROM (${ISLANDS}) GROUP BY user, island) GROUP BY user`,
      alt: 'WITH RECURSIVE r(user, day, n) AS (SELECT DISTINCT user, day, 1 FROM logins UNION ALL SELECT r.user, r.day + 1, r.n + 1 FROM r WHERE EXISTS (SELECT 1 FROM logins l WHERE l.user = r.user AND l.day = r.day + 1)) SELECT user, max(n) FROM r GROUP BY user',
      wrong: [['SELECT user, count(DISTINCT day) FROM logins GROUP BY user', 'all days, not a run'], ['SELECT user, max(n) FROM (SELECT user, count(*) AS n FROM (SELECT user, day, day - row_number() OVER (PARTITION BY user ORDER BY day) AS island FROM logins) GROUP BY user, island) GROUP BY user', 'repeated days break the numbering']],
      hints: ['First identify which days belong to the same run.', 'Remove repeated days; within a run, day minus row number is constant.', 'group by user and (day - row_number()), count, then max per user'],
      why: 'The constant difference labels each island.',
    },
    {
      id: 'ind-pat-gaps', role: 'independent', unit: 'pattern-sequences', level: 'hard', needs: 'streaks',
      title: 'Days away', ask: 'For every break between a user’s login days, show the first and last missing day.',
      out: 'user gap_from gap_to',
      sql: 'SELECT user, day + 1, next - 1 FROM (SELECT user, day, lead(day) OVER (PARTITION BY user ORDER BY day) AS next FROM logins) WHERE next > day + 1',
      alt: 'WITH d AS (SELECT DISTINCT user, day FROM logins) SELECT a.user, a.day + 1, min(b.day) - 1 FROM d a JOIN d b ON b.user = a.user AND b.day > a.day GROUP BY a.user, a.day HAVING min(b.day) > a.day + 1',
      wrong: [['SELECT user, day + 1, next - 1 FROM (SELECT user, day, lead(day) OVER (ORDER BY user, day) AS next FROM logins) WHERE next > day + 1', 'gaps between different users'], ['SELECT user, day, next FROM (SELECT user, day, lead(day) OVER (PARTITION BY user ORDER BY day) AS next FROM logins) WHERE next > day + 1', 'reports the present days']],
      hints: ['A break is visible when you compare a day with the next one.', 'Look ahead within each user and keep jumps larger than one.', 'lead(day) OVER (PARTITION BY user ORDER BY day), WHERE next > day + 1'],
      why: 'The missing days lie strictly between a day and the next one.',
    },
    {
      id: 'm-pat-three-in-row', role: 'mastery', unit: 'pattern-sequences', level: 'hard', needs: 'streaks',
      title: 'Three-day habit', ask: 'List each run of at least three consecutive login days: the user, the first day and the last day.',
      out: 'user first_day last_day',
      sql: `SELECT user, min(day), max(day) FROM (${ISLANDS}) GROUP BY user, island HAVING count(*) >= 3`,
      alt: 'WITH d AS (SELECT DISTINCT user, day FROM logins), s AS (SELECT user, day FROM d x WHERE NOT EXISTS (SELECT 1 FROM d p WHERE p.user = x.user AND p.day = x.day - 1)), e AS (SELECT user, day FROM d x WHERE NOT EXISTS (SELECT 1 FROM d n WHERE n.user = x.user AND n.day = x.day + 1)) SELECT s.user, s.day, min(e.day) FROM s JOIN e ON e.user = s.user AND e.day >= s.day GROUP BY s.user, s.day HAVING min(e.day) - s.day >= 2',
      wrong: [['SELECT user, min(day), max(day) FROM logins GROUP BY user HAVING count(DISTINCT day) >= 3', 'whole history, not a run'], [`SELECT user, min(day), max(day) FROM (${ISLANDS}) GROUP BY user, island HAVING count(*) > 3`, 'needs four days']],
      hints: ['Each run is a group of its own.', 'Label runs with day minus row number over distinct days, then filter groups by size.', 'GROUP BY user, island HAVING count(*) >= 3'],
      why: 'One user can have several qualifying runs.',
    },
    {
      id: 'r-pat-first-return', role: 'review', unit: 'pattern-sequences', level: 'medium', needs: 'streaks',
      title: 'Longest absence', ask: 'For each user with at least two different login days, find the largest number of days between one login day and the next.',
      out: 'user longest',
      sql: 'SELECT user, max(next - day) FROM (SELECT user, day, lead(day) OVER (PARTITION BY user ORDER BY day) AS next FROM (SELECT DISTINCT user, day FROM logins)) WHERE next IS NOT NULL GROUP BY user',
      alt: 'WITH d AS (SELECT DISTINCT user, day FROM logins), j AS (SELECT a.user, min(b.day) - a.day AS wait FROM d a JOIN d b ON b.user = a.user AND b.day > a.day GROUP BY a.user, a.day) SELECT user, max(wait) FROM j GROUP BY user',
      wrong: [['SELECT user, max(day) - min(day) FROM logins GROUP BY user HAVING count(DISTINCT day) > 1', 'first to last'], ['SELECT user, min(next - day) FROM (SELECT user, day, lead(day) OVER (PARTITION BY user ORDER BY day) AS next FROM (SELECT DISTINCT user, day FROM logins)) WHERE next IS NOT NULL GROUP BY user', 'shortest wait']],
      hints: ['Measure each step, then summarise the steps.', 'Pair every day with the next one for that user.', 'lead(day) over each user, then max(next - day)'],
      why: 'The differences are computed per row and summarised afterwards.',
    },
  ]),
  ...build('patterns', growthWorld, [
    {
      id: 'g-pat-growth', role: 'guided', unit: 'pattern-growth', level: 'medium', needs: 'growth',
      title: 'Month over month', ask: 'For each month with orders, show revenue and its percentage change from the previous month with orders, rounded to 1 decimal place (NULL for the first).',
      out: 'month revenue change',
      sql: 'SELECT month, sum(amount), round((sum(amount) - lag(sum(amount)) OVER (ORDER BY month)) * 100.0 / lag(sum(amount)) OVER (ORDER BY month), 1) FROM orders GROUP BY month',
      alt: 'WITH m AS (SELECT month, sum(amount) AS r FROM orders GROUP BY month), p AS (SELECT month, r, (SELECT r FROM m x WHERE x.month < m.month ORDER BY x.month DESC LIMIT 1) AS q FROM m) SELECT month, r, round(100.0 * r / q - 100, 1) FROM p',
      wrong: [['SELECT month, sum(amount), (sum(amount) - lag(sum(amount)) OVER (ORDER BY month)) * 100 / lag(sum(amount)) OVER (ORDER BY month) FROM orders GROUP BY month', 'integer division'], ['SELECT month, sum(amount), round((sum(amount) - lag(sum(amount)) OVER (ORDER BY month)) * 100.0 / sum(amount), 1) FROM orders GROUP BY month', 'divides by the current month']],
      hints: ['First one row per month, then compare neighbours.', 'Use lag on the monthly total and divide by the previous value.', '(total - previous) * 100.0 / previous'],
      why: 'Growth is measured against the earlier period.',
    },
    {
      id: 'ind-pat-retention', role: 'independent', unit: 'pattern-growth', level: 'hard', needs: 'growth',
      title: 'Did they come back', ask: 'Of the customers who ordered in month 1, what percentage also ordered in any later month? Round to 1 decimal place.',
      out: 'retention',
      sql: 'WITH first AS (SELECT DISTINCT customer FROM orders WHERE month = 1) SELECT round(100.0 * count(DISTINCT o.customer) / count(DISTINCT f.customer), 1) FROM first f LEFT JOIN orders o ON o.customer = f.customer AND o.month > 1',
      alt: 'SELECT round(avg(back) * 100, 1) FROM (SELECT customer, max(month > 1) AS back FROM orders GROUP BY customer HAVING min(month) = 1)',
      wrong: [['SELECT round(100.0 * count(DISTINCT CASE WHEN month > 1 THEN customer END) / count(DISTINCT customer), 1) FROM orders', 'denominator is every customer'], ['SELECT round(100.0 * count(o.customer) / count(DISTINCT f.customer), 1) FROM (SELECT DISTINCT customer FROM orders WHERE month = 1) f LEFT JOIN orders o ON o.customer = f.customer AND o.month > 1', 'counts orders, not people']],
      hints: ['Write down who is in the denominator.', 'Take the month-1 customers, then see which of them appear again.', 'month-1 customers LEFT JOIN later orders; count distinct people on both sides'],
      why: 'People are counted once on each side of the ratio.',
    },
    {
      id: 'ind-pat-new-customers', role: 'independent', unit: 'pattern-growth', level: 'medium', needs: 'growth',
      title: 'Cohort sizes', ask: 'A customer belongs to the month of their first order. For each such month, count the new customers.',
      out: 'cohort customers',
      sql: 'SELECT first_month, count(*) FROM (SELECT customer, min(month) AS first_month FROM orders GROUP BY customer) GROUP BY first_month',
      alt: 'SELECT month, count(DISTINCT customer) FROM orders o WHERE NOT EXISTS (SELECT 1 FROM orders e WHERE e.customer = o.customer AND e.month < o.month) GROUP BY month',
      wrong: [['SELECT month, count(DISTINCT customer) FROM orders GROUP BY month', 'all active customers'], ['SELECT first_month, count(*) FROM (SELECT customer, max(month) AS first_month FROM orders GROUP BY customer) GROUP BY first_month', 'uses the last order']],
      hints: ['Each customer belongs to exactly one month.', 'Find every customer’s first month, then count customers per month.', 'min(month) per customer in a first step, then GROUP BY it'],
      why: 'Two stages: assign the cohort, then size it.',
    },
    {
      id: 'ind-pat-conditional-share', role: 'independent', unit: 'pattern-growth', level: 'medium', needs: 'growth',
      title: 'Big-order share', ask: 'For each month, what percentage of orders were 100 or more? Round to 1 decimal place.',
      out: 'month percent',
      sql: 'SELECT month, round(100.0 * sum(CASE WHEN amount >= 100 THEN 1 ELSE 0 END) / count(*), 1) FROM orders GROUP BY month',
      alt: 'SELECT month, round(avg(amount >= 100) * 100, 1) FROM orders GROUP BY month',
      wrong: [['SELECT month, round(100.0 * count(*) / (SELECT count(*) FROM orders), 1) FROM orders WHERE amount >= 100 GROUP BY month', 'share of all orders'], ['SELECT month, round(100.0 * sum(CASE WHEN amount > 100 THEN 1 ELSE 0 END) / count(*), 1) FROM orders GROUP BY month', 'boundary excluded']],
      hints: ['Both numbers come from the same group.', 'Count the qualifying rows conditionally and divide by all rows of the month.', '100.0 * sum(CASE WHEN amount >= 100 THEN 1 ELSE 0 END) / count(*)'],
      why: 'Conditional aggregation gives the numerator without removing rows.',
    },
    {
      id: 'm-pat-cohort-return', role: 'mastery', unit: 'pattern-growth', level: 'hard', needs: 'growth',
      title: 'Return rate by cohort', ask: 'A customer’s cohort is the month of their first order. For each cohort, show the percentage who ordered again in a later month, rounded to 1 decimal place.',
      out: 'cohort percent',
      sql: 'SELECT first_month, round(100.0 * sum(last_month > first_month) / count(*), 1) FROM (SELECT customer, min(month) AS first_month, max(month) AS last_month FROM orders GROUP BY customer) GROUP BY first_month',
      alt: 'WITH c AS (SELECT customer, min(month) AS m FROM orders GROUP BY customer) SELECT m, round(100.0 * count(DISTINCT o.customer) / count(DISTINCT c.customer), 1) FROM c LEFT JOIN orders o ON o.customer = c.customer AND o.month > c.m GROUP BY m',
      wrong: [['SELECT first_month, round(100.0 * sum(n > 1) / count(*), 1) FROM (SELECT customer, min(month) AS first_month, count(*) AS n FROM orders GROUP BY customer) GROUP BY first_month', 'two orders in one month counted as returning'], ['WITH c AS (SELECT customer, min(month) AS m FROM orders GROUP BY customer) SELECT m, round(100.0 * count(o.customer) / count(*), 1) FROM c LEFT JOIN orders o ON o.customer = c.customer AND o.month > c.m GROUP BY m', 'counts later orders, not people']],
      hints: ['Each customer needs a first month and a yes-or-no for returning.', 'Summarise per customer, then per cohort.', 'min(month), max(month) per customer; then the share where max > min'],
      why: 'Reducing to one row per customer avoids counting orders.',
    },
    {
      id: 'r-pat-previous-calendar', role: 'review', unit: 'pattern-growth', level: 'hard', needs: 'growth',
      title: 'Against the calendar month before', ask: 'For each month with orders, show revenue minus the revenue of the calendar month just before it. If that month had no orders, show NULL.',
      out: 'month change',
      sql: 'WITH m AS (SELECT month, sum(amount) AS r FROM orders GROUP BY month) SELECT a.month, a.r - b.r FROM m a LEFT JOIN m b ON b.month = a.month - 1',
      alt: 'WITH m AS (SELECT month, sum(amount) AS r FROM orders GROUP BY month), p AS (SELECT month, r, lag(r) OVER (ORDER BY month) AS q, lag(month) OVER (ORDER BY month) AS qm FROM m) SELECT month, CASE WHEN qm = month - 1 THEN r - q END FROM p',
      wrong: [['SELECT month, sum(amount) - lag(sum(amount)) OVER (ORDER BY month) FROM orders GROUP BY month', 'previous row skips the empty month'], ['WITH m AS (SELECT month, sum(amount) AS r FROM orders GROUP BY month) SELECT a.month, a.r - COALESCE(b.r, 0) FROM m a LEFT JOIN m b ON b.month = a.month - 1', 'missing month treated as zero']],
      hints: ['The previous row is not always the previous month.', 'Match each month to the month numbered one less.', 'monthly totals LEFT JOIN themselves ON b.month = a.month - 1'],
      why: 'Joining on the period number respects missing periods.',
    },
  ]),
  ...build('patterns', orgWorld, [
    {
      id: 'g-pat-chain', role: 'guided', unit: 'pattern-structures', level: 'hard', needs: 'hierarchy',
      title: 'Whole team under each top boss', ask: 'For each person with no boss, count everyone below them at any depth.',
      out: 'name people',
      sql: 'WITH RECURSIVE t(top, id) AS (SELECT name, id FROM employees WHERE boss_id IS NULL UNION ALL SELECT t.top, e.id FROM employees e JOIN t ON e.boss_id = t.id) SELECT top, count(*) - 1 FROM t GROUP BY top',
      alt: 'WITH RECURSIVE up(id, boss) AS (SELECT id, boss_id FROM employees UNION ALL SELECT up.id, e.boss_id FROM up JOIN employees e ON e.id = up.boss WHERE e.boss_id IS NOT NULL) SELECT name, (SELECT count(*) FROM up WHERE up.boss = r.id) FROM employees r WHERE boss_id IS NULL',
      wrong: [['SELECT r.name, count(e.id) FROM employees r LEFT JOIN employees e ON e.boss_id = r.id WHERE r.boss_id IS NULL GROUP BY r.id', 'direct reports only'], ['WITH RECURSIVE t(top, id) AS (SELECT name, id FROM employees WHERE boss_id IS NULL UNION ALL SELECT t.top, e.id FROM employees e JOIN t ON e.boss_id = t.id) SELECT top, count(*) FROM t GROUP BY top', 'counts the boss']],
      hints: ['Depth is unknown.', 'Walk down from each top person, remembering who you started from.', 'WITH RECURSIVE (start name, id) UNION ALL (same name, report id)'],
      why: 'The recursion collects the whole tree under each starting row.',
    },
    {
      id: 'ind-pat-chain-above', role: 'independent', unit: 'pattern-structures', level: 'hard', needs: 'hierarchy',
      title: 'Top boss of everyone', ask: 'For every person, name the top boss of their line (a top boss is their own).',
      out: 'name top_boss',
      sql: 'WITH RECURSIVE t(id, name, top) AS (SELECT id, name, name FROM employees WHERE boss_id IS NULL UNION ALL SELECT e.id, e.name, t.top FROM employees e JOIN t ON e.boss_id = t.id) SELECT name, top FROM t',
      alt: 'WITH RECURSIVE up(person, id) AS (SELECT name, id FROM employees UNION ALL SELECT up.person, e.boss_id FROM up JOIN employees e ON e.id = up.id WHERE e.boss_id IS NOT NULL) SELECT person, name FROM up JOIN employees USING (id) WHERE boss_id IS NULL',
      wrong: [['SELECT e.name, COALESCE(b.name, e.name) FROM employees e LEFT JOIN employees b ON b.id = e.boss_id', 'immediate boss only'], ['WITH RECURSIVE t(id, name, top) AS (SELECT id, name, name FROM employees WHERE boss_id IS NULL UNION ALL SELECT e.id, e.name, t.name FROM employees e JOIN t ON e.boss_id = t.id) SELECT name, top FROM t', 'carries the immediate boss']],
      hints: ['The answer for a person is inherited from their boss.', 'Start at the top bosses and pass their name down.', 'start with name as top; each step keeps t.top'],
      why: 'A value set at the root travels down unchanged.',
    },
    {
      id: 'm-pat-team-pay', role: 'mastery', unit: 'pattern-structures', level: 'hard', needs: 'hierarchy',
      title: 'Cost of every team', ask: 'For each person who has at least one report, add up their own pay and the pay of everyone below them.',
      out: 'name team_pay',
      sql: 'WITH RECURSIVE t(lead, id, pay) AS (SELECT id, id, pay FROM employees UNION ALL SELECT t.lead, e.id, e.pay FROM employees e JOIN t ON e.boss_id = t.id) SELECT name, sum(t.pay) FROM t JOIN employees m ON m.id = t.lead WHERE m.id IN (SELECT boss_id FROM employees) GROUP BY m.id, name',
      alt: "WITH RECURSIVE t(id, path) AS (SELECT id, '/' || id || '/' FROM employees WHERE boss_id IS NULL UNION ALL SELECT e.id, t.path || e.id || '/' FROM employees e JOIN t ON e.boss_id = t.id) SELECT m.name, sum(e.pay) FROM employees m JOIN t ON instr(t.path, '/' || m.id || '/') > 0 JOIN employees e ON e.id = t.id GROUP BY m.id, m.name HAVING count(*) > 1",
      wrong: [['SELECT m.name, m.pay + sum(e.pay) FROM employees m JOIN employees e ON e.boss_id = m.id GROUP BY m.id', 'direct reports only'], ['WITH RECURSIVE t(lead, id, pay) AS (SELECT id, id, pay FROM employees UNION ALL SELECT t.lead, e.id, e.pay FROM employees e JOIN t ON e.boss_id = t.id) SELECT name, sum(t.pay) FROM t JOIN employees m ON m.id = t.lead GROUP BY m.id, name', 'includes people with no reports']],
      hints: ['Every manager is the root of their own smaller tree.', 'Start a walk from every person, then keep only those who are someone’s boss.', 'seed (lead = id) for all rows, step down, sum pay per lead'],
      why: 'Seeding all rows computes every subtree at once.',
    },
  ]),
  ...build('patterns', divWorld, [
    {
      id: 'g-pat-division', role: 'guided', unit: 'pattern-structures', level: 'hard', needs: 'division',
      title: 'Fully qualified', ask: 'List students who completed every required course.',
      out: 'student',
      sql: 'SELECT student FROM completions WHERE course IN (SELECT course FROM required_courses) GROUP BY student HAVING count(DISTINCT course) = (SELECT count(*) FROM required_courses)',
      alt: 'SELECT DISTINCT student FROM completions s WHERE NOT EXISTS (SELECT 1 FROM required_courses r WHERE NOT EXISTS (SELECT 1 FROM completions c WHERE c.student = s.student AND c.course = r.course))',
      wrong: [['SELECT DISTINCT student FROM completions WHERE course IN (SELECT course FROM required_courses)', 'any course'], ['SELECT student FROM completions GROUP BY student HAVING count(*) >= (SELECT count(*) FROM required_courses)', 'counts irrelevant and repeated courses']],
      hints: ['"Every" is stronger than "some".', 'Keep only required courses, then compare each student’s distinct count with the list size.', 'HAVING count(DISTINCT course) = (SELECT count(*) FROM required_courses)'],
      why: 'A student qualifies when nothing on the list is missing.',
    },
    {
      id: 'ind-pat-missing', role: 'independent', unit: 'pattern-structures', level: 'hard', needs: 'division',
      title: 'What is still missing', ask: 'For students who have completed at least one course but not every required one, list each required course they lack.',
      out: 'student course',
      sql: 'SELECT s.student, r.course FROM (SELECT DISTINCT student FROM completions) s CROSS JOIN required_courses r WHERE NOT EXISTS (SELECT 1 FROM completions c WHERE c.student = s.student AND c.course = r.course)',
      alt: 'SELECT student, course FROM (SELECT DISTINCT student FROM completions), required_courses EXCEPT SELECT student, course FROM completions',
      wrong: [['SELECT c.student, r.course FROM completions c JOIN required_courses r ON r.course <> c.course', 'any other course'], ['SELECT s.student, r.course FROM (SELECT DISTINCT student FROM completions) s CROSS JOIN required_courses r', 'ignores completions']],
      hints: ['Missing rows must be generated before they can be listed.', 'Make every student and requirement pair, then remove the completed ones.', 'students CROSS JOIN requirements, minus completions'],
      why: 'Expected pairs minus actual pairs gives what is missing.',
    },
    {
      id: 'r-pat-none', role: 'review', unit: 'pattern-structures', level: 'hard', needs: 'division',
      title: 'All but one', ask: 'List students who are missing exactly one required course.',
      out: 'student',
      sql: 'SELECT student FROM completions WHERE course IN (SELECT course FROM required_courses) GROUP BY student HAVING count(DISTINCT course) = (SELECT count(*) - 1 FROM required_courses)',
      alt: 'SELECT student FROM (SELECT student, course FROM (SELECT DISTINCT student FROM completions), required_courses EXCEPT SELECT student, course FROM completions) GROUP BY student HAVING count(*) = 1',
      wrong: [['SELECT student FROM completions GROUP BY student HAVING count(*) = (SELECT count(*) - 1 FROM required_courses)', 'counts all rows'], ['SELECT student FROM completions WHERE course IN (SELECT course FROM required_courses) GROUP BY student HAVING count(DISTINCT course) < (SELECT count(*) FROM required_courses)', 'any number missing']],
      hints: ['Count what they have from the list.', 'Compare the distinct matched count with one less than the list size.', 'HAVING count(DISTINCT course) = (list size) - 1'],
      why: 'Missing one means matching all but one distinct requirement.',
    },
  ]),
  ...build('patterns', growthWorld, [
    {
      id: 'ind-pat-stages', role: 'independent', unit: 'pattern-structures', level: 'hard', needs: 'multistage',
      title: 'Average monthly spend per customer', ask: 'For each customer, total each month in which they ordered, then average those monthly totals.',
      out: 'customer average_month',
      sql: 'WITH m AS (SELECT customer, month, sum(amount) AS t FROM orders GROUP BY customer, month) SELECT customer, avg(t) FROM m GROUP BY customer',
      alt: 'SELECT customer, sum(amount) * 1.0 / count(DISTINCT month) FROM orders GROUP BY customer',
      wrong: [['SELECT customer, avg(amount) FROM orders GROUP BY customer', 'average order'], ['SELECT customer, sum(amount) FROM orders GROUP BY customer', 'total spend']],
      hints: ['There are two levels of summary.', 'One stage per customer and month, a second per customer.', 'WITH monthly AS (...) SELECT customer, avg(total) ... GROUP BY customer'],
      why: 'The average is over months, so months must be formed first.',
    },
    {
      id: 'm-pat-best-month', role: 'mastery', unit: 'pattern-structures', level: 'hard', needs: 'multistage',
      title: 'Top spender of each month', ask: 'For each month, show the customer or customers whose total spend that month was highest.',
      out: 'month customer total',
      sql: 'WITH m AS (SELECT month, customer, sum(amount) AS t FROM orders GROUP BY month, customer) SELECT month, customer, t FROM m WHERE t = (SELECT max(t) FROM m x WHERE x.month = m.month)',
      alt: 'SELECT month, customer, t FROM (SELECT month, customer, sum(amount) AS t, rank() OVER (PARTITION BY month ORDER BY sum(amount) DESC) AS r FROM orders GROUP BY month, customer) WHERE r = 1',
      wrong: [['SELECT month, customer, max(amount) FROM orders GROUP BY month', 'largest single order'], ['SELECT month, customer, t FROM (SELECT month, customer, sum(amount) AS t, row_number() OVER (PARTITION BY month ORDER BY sum(amount) DESC, customer) AS r FROM orders GROUP BY month, customer) WHERE r = 1', 'drops ties']],
      hints: ['Total before comparing.', 'Totals per month and customer, then the best total within each month.', 'WITH m AS (...) WHERE total = (max total for that month)'],
      why: 'Stage one builds the totals that stage two compares.',
    },
    {
      id: 'r-pat-above-months', role: 'review', unit: 'pattern-structures', level: 'medium', needs: 'multistage',
      title: 'Strong months', ask: 'Show months whose revenue is above the average monthly revenue (over months that have orders).',
      out: 'month revenue',
      sql: 'WITH m AS (SELECT month, sum(amount) AS r FROM orders GROUP BY month) SELECT month, r FROM m WHERE r > (SELECT avg(r) FROM m)',
      alt: 'SELECT month, r FROM (SELECT month, sum(amount) AS r, avg(sum(amount)) OVER () AS a FROM orders GROUP BY month) WHERE r > a',
      wrong: [['SELECT month, sum(amount) FROM orders GROUP BY month HAVING sum(amount) > (SELECT avg(amount) FROM orders)', 'average order, not month'], ['SELECT month, sum(amount) FROM orders GROUP BY month HAVING avg(amount) > (SELECT avg(amount) FROM orders)', 'compares order averages']],
      hints: ['The benchmark is itself a summary of summaries.', 'Total per month, then compare with the average of those totals.', 'WITH m AS (...) WHERE r > (SELECT avg(r) FROM m)'],
      why: 'Both sides of the comparison are at month level.',
    },
  ]),
];
