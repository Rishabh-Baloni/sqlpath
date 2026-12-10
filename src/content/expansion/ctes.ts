import { build, lesson, table, world } from './kit';

const trips = table('trips', 'id:i! driver:t km:i');
const online = table('online_orders', 'email:t item:t');
const instore = table('store_orders', 'email:t item:t');
const folders = table('folders', 'id:i! parent_id:i? folder:t');

export const CTE_UNITS = [
  lesson('ctes', {
    id: 'cte', title: 'Naming steps with WITH', after: ['group-by'], concepts: ['cte'],
    objective: 'Write a query as a series of named steps.',
    problem: 'A firm wants drivers whose total distance is above the average total. That is a summary of a summary.',
    idea: [
      'WITH name AS (SELECT …) creates a named result that the rest of the statement can use like a table. It is called a common table expression (CTE).',
      'Several CTEs are separated by commas, and a later one may use an earlier one.',
      'Use one CTE per step: first shape the data, then summarise, then compare. This is often called staging.',
      'A CTE exists only for that one statement. It is mainly about readability; it is not automatically faster or slower than a subquery.',
    ],
    tables: [trips], data: { trips: '1,Ana,120;2,Ben,40;3,Ana,60;4,Cal,90;5,Ben,20' },
    steps: [
      ['Step one: totals', 'One row per driver.', 'WITH totals AS (SELECT driver, sum(km) AS km FROM trips GROUP BY driver) SELECT * FROM totals ORDER BY driver'],
      ['Step two: summarise the summary', 'The average of the totals, not of the single trips.', 'WITH totals AS (SELECT driver, sum(km) AS km FROM trips GROUP BY driver) SELECT avg(km) AS average_total FROM totals'],
      ['Step three: compare', 'The named step is used twice.', 'WITH totals AS (SELECT driver, sum(km) AS km FROM trips GROUP BY driver) SELECT driver, km FROM totals WHERE km > (SELECT avg(km) FROM totals) ORDER BY driver'],
    ],
    syntax: 'WITH first_step AS (\n  SELECT ...\n), second_step AS (\n  SELECT ... FROM first_step\n)\nSELECT ... FROM second_step;',
    clauses: [['WITH', 'starts the list of named steps'], [', name AS (…)', 'another step, which may use earlier ones']],
    example: 'WITH counts AS (SELECT driver, count(*) AS trips FROM trips GROUP BY driver), busy AS (SELECT driver FROM counts WHERE trips > 1) SELECT driver FROM busy ORDER BY driver',
    mistakes: [
      {
        id: 'avg-of-rows', title: 'Averaging rows when you meant averaging groups',
        why: 'The average single trip and the average driver total are different figures.',
        wrong: 'WITH totals AS (SELECT driver, sum(km) AS km FROM trips GROUP BY driver) SELECT driver FROM totals WHERE km > (SELECT avg(km) FROM trips) ORDER BY driver',
        right: 'WITH totals AS (SELECT driver, sum(km) AS km FROM trips GROUP BY driver) SELECT driver FROM totals WHERE km > (SELECT avg(km) FROM totals) ORDER BY driver',
      },
    ],
  }),
  lesson('ctes', {
    id: 'set-operations', title: 'UNION, INTERSECT and EXCEPT', after: ['cte'], concepts: ['setops'],
    objective: 'Combine the rows of two queries.',
    problem: 'A shop keeps online and in-store orders in two tables and wants to compare the customers.',
    idea: [
      'Set operations stack results on top of each other. Both queries must return the same number of columns, matched by position.',
      'UNION keeps rows from either side and removes duplicates. UNION ALL keeps every row, duplicates included.',
      'INTERSECT keeps rows found on both sides. EXCEPT keeps rows of the first that are not in the second.',
      'ORDER BY goes once, at the very end.',
      'Use UNION ALL when duplicates matter, for example when adding up amounts.',
    ],
    tables: [online, instore],
    data: { online_orders: 'a@x.com,pen;b@x.com,cup;a@x.com,pad', store_orders: 'b@x.com,cup;c@x.com,ink' },
    steps: [
      ['All customers once', 'UNION removes the repeats.', 'SELECT email FROM online_orders UNION SELECT email FROM store_orders ORDER BY email'],
      ['Every order', 'UNION ALL keeps all five rows.', 'SELECT email FROM online_orders UNION ALL SELECT email FROM store_orders ORDER BY email'],
      ['Both and only one', 'EXCEPT removes anyone who also bought in store.', 'SELECT email FROM online_orders EXCEPT SELECT email FROM store_orders ORDER BY email'],
    ],
    syntax: 'SELECT a, b FROM first\nUNION      -- or UNION ALL, INTERSECT, EXCEPT\nSELECT a, b FROM second\nORDER BY a;',
    clauses: [['UNION / UNION ALL', 'either side, without or with duplicates'], ['INTERSECT', 'both sides'], ['EXCEPT', 'first side only']],
    example: 'SELECT email FROM online_orders INTERSECT SELECT email FROM store_orders',
    mistakes: [
      {
        id: 'union-loses-rows', title: 'Using UNION before counting',
        why: 'The cup bought by b@x.com online and in store is one identical row, so UNION counts it once.',
        wrong: 'SELECT count(*) AS orders FROM (SELECT email, item FROM online_orders UNION SELECT email, item FROM store_orders)',
        right: 'SELECT count(*) AS orders FROM (SELECT email, item FROM online_orders UNION ALL SELECT email, item FROM store_orders)',
      },
    ],
  }),
  lesson('ctes', {
    id: 'recursive-cte', title: 'Recursive queries', after: ['set-operations', 'self-join'], concepts: ['recursive'],
    objective: 'Repeat a step until there is nothing new, to walk chains and generate series.',
    problem: 'Folders can contain folders to any depth. A fixed number of joins cannot list everything inside one.',
    idea: [
      'A recursive CTE has two parts joined by UNION ALL: a starting query, and a step that uses the CTE itself.',
      'The step runs on the rows produced last time, and stops when it produces none.',
      'Always make sure it can stop: add a limit on the level, or walk data that has no cycles.',
      'It can also generate series, such as every day between two dates.',
    ],
    tables: [folders], data: { folders: '1,~,home;2,1,docs;3,2,taxes;4,1,photos;5,~,tmp' },
    steps: [
      ['Generate numbers', 'Start at 1; keep adding 1 while below 4.', 'WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n WHERE x < 4) SELECT x FROM n ORDER BY x'],
      ['Walk down a tree', 'Start with home, then repeatedly add the children of what was just found.', "WITH RECURSIVE inside(id, folder) AS (SELECT id, folder FROM folders WHERE folder = 'home' UNION ALL SELECT f.id, f.folder FROM folders f JOIN inside i ON f.parent_id = i.id) SELECT folder FROM inside ORDER BY id"],
      ['Remember the depth', 'Carry a level column and add 1 at each step.', 'WITH RECURSIVE tree(id, folder, level) AS (SELECT id, folder, 1 FROM folders WHERE parent_id IS NULL UNION ALL SELECT f.id, f.folder, t.level + 1 FROM folders f JOIN tree t ON f.parent_id = t.id) SELECT folder, level FROM tree ORDER BY id'],
    ],
    syntax: 'WITH RECURSIVE r AS (\n  starting_query\n  UNION ALL\n  SELECT ... FROM table JOIN r ON ...\n)\nSELECT * FROM r;',
    clauses: [['starting_query', 'the first rows'], ['UNION ALL … r', 'the step, applied to the newest rows until none appear']],
    example: "WITH RECURSIVE up(id, parent_id, folder) AS (SELECT id, parent_id, folder FROM folders WHERE folder = 'taxes' UNION ALL SELECT f.id, f.parent_id, f.folder FROM folders f JOIN up u ON f.id = u.parent_id) SELECT folder FROM up ORDER BY id",
    mistakes: [
      {
        id: 'wrong-direction', title: 'Stepping in the wrong direction',
        why: 'f.id = i.parent_id climbs to parents. To go down, the new row’s parent must be a row already found.',
        wrong: "WITH RECURSIVE inside(id, parent_id, folder) AS (SELECT id, parent_id, folder FROM folders WHERE folder = 'home' UNION ALL SELECT f.id, f.parent_id, f.folder FROM folders f JOIN inside i ON f.id = i.parent_id) SELECT folder FROM inside ORDER BY id",
        right: "WITH RECURSIVE inside(id, parent_id, folder) AS (SELECT id, parent_id, folder FROM folders WHERE folder = 'home' UNION ALL SELECT f.id, f.parent_id, f.folder FROM folders f JOIN inside i ON f.parent_id = i.id) SELECT folder FROM inside ORDER BY id",
      },
    ],
  }),
];

const scores = table('scores', 'id:i! player:t game:t points:i');
const arcade = world(
  [scores],
  ['the sample data', 'basic', { scores: '1,Ace,maze,40;2,Ace,maze,50;3,Bix,maze,70;4,Cleo,race,30;5,Bix,race,20;6,Ace,race,90' }],
  ['equal totals', 'ties', { scores: '1,Dov,maze,10;2,Dov,maze,10;3,Eli,maze,20;4,Fay,race,20;5,Fay,race,5;8,Hux,race,50;6,Gil,race,25;7,Dov,race,5' }],
  ['one player far ahead and one game', 'one_to_many', { scores: '1,Hal,pong,500;2,Hal,pong,400;3,Ida,pong,10;4,Jed,pong,30;5,Kay,pong,20;6,Ida,pong,10' }],
);

const gym = table('gym', 'member:t visits:i');
const pool = table('pool', 'member:t visits:i');
const club = world(
  [gym, pool],
  ['the sample data', 'basic', { gym: 'Ari,3;Bo,1;Cai,5', pool: 'Bo,2;Cai,5;Dee,4' }],
  ['repeated rows inside one list', 'duplicates', { gym: 'Eve,1;Eve,1;Fin,2;Fin,2;Gus,7', pool: 'Eve,1;Hue,3;Hue,3;Gus,7' }],
  ['nobody in common', 'unmatched_rows', { gym: 'Ike,4;Jon,6', pool: 'Kim,4;Lea,1;Mo,2' }],
);

const parts = table('parts', 'id:i! parent_id:i? part:t cost:i');
const assembly = world(
  [parts],
  ['the sample data', 'basic', { parts: '1,~,bike,0;2,1,wheel,40;3,2,tyre,15;4,1,frame,100;5,2,spoke,1' }],
  ['a longer chain', 'one_to_many', { parts: '1,~,pc,10;2,1,board,50;3,2,socket,5;4,3,pin,1;5,~,desk,30' }],
  ['two separate trees', 'unmatched_rows', { parts: '10,~,lamp,5;11,10,shade,8;12,10,base,12;20,~,chair,9;21,20,leg,3;22,21,foot,1;23,22,pad,2' }],
);

const TOTALS = 'WITH t AS (SELECT player, sum(points) AS total FROM scores GROUP BY player)';

export const CTE_EXERCISES = [
  ...build('ctes', arcade, [
    {
      id: 'g-cte-totals', role: 'guided', unit: 'cte', level: 'easy', needs: 'cte',
      title: 'Players over 50', ask: 'Using a named step for each player’s total, list players whose total is more than 50.',
      out: 'player total',
      sql: `${TOTALS} SELECT player, total FROM t WHERE total > 50`,
      alt: 'SELECT player, sum(points) FROM scores GROUP BY player HAVING sum(points) > 50',
      wrong: [['SELECT player, points FROM scores WHERE points > 50', 'filters single games'], [`${TOTALS} SELECT player, total FROM t WHERE total >= 50`, 'boundary included'], [`${TOTALS} SELECT player, total FROM t`, 'no filter']],
      hints: ['First work out one total per player.', 'Name that result with WITH, then filter it.', 'WITH t AS (SELECT player, sum(points) ... GROUP BY player) SELECT ... WHERE total > 50'],
      why: 'After the totals are a named result, an ordinary WHERE can filter them.',
    },
    {
      id: 'ind-cte-above-average-total', role: 'independent', unit: 'cte', level: 'medium', needs: 'cte',
      title: 'Above the typical player', ask: 'List players whose total points are above the average of all players’ totals.',
      out: 'player total',
      sql: `${TOTALS} SELECT player, total FROM t WHERE total > (SELECT avg(total) FROM t)`,
      alt: 'SELECT player, total FROM (SELECT player, total, avg(total) OVER () AS a FROM (SELECT player, sum(points) AS total FROM scores GROUP BY player)) WHERE total > a',
      wrong: [[`${TOTALS} SELECT player, total FROM t WHERE total > (SELECT avg(points) FROM scores)`, 'average single score'], [`${TOTALS} SELECT player, total FROM t WHERE total > (SELECT min(total) FROM t)`, 'compares with the minimum']],
      hints: ['You need a summary of a summary.', 'Total per player first, then compare with the average of those totals.', 'WITH t AS (...) ... WHERE total > (SELECT avg(total) FROM t)'],
      why: 'The average must be taken over the per-player totals.',
    },
    {
      id: 'ind-cte-best-game', role: 'independent', unit: 'cte', level: 'hard', needs: 'cte',
      title: 'Winner of each game', ask: 'For each game, find the player or players with the highest total points in that game.',
      out: 'game player total',
      sql: 'WITH t AS (SELECT game, player, sum(points) AS total FROM scores GROUP BY game, player), best AS (SELECT game, max(total) AS total FROM t GROUP BY game) SELECT t.game, t.player, t.total FROM t JOIN best b ON b.game = t.game AND b.total = t.total',
      alt: 'SELECT game, player, total FROM (SELECT game, player, sum(points) AS total, rank() OVER (PARTITION BY game ORDER BY sum(points) DESC) AS r FROM scores GROUP BY game, player) WHERE r = 1',
      wrong: [['SELECT game, player, max(points) FROM scores GROUP BY game', 'best single score, not total'], ['WITH t AS (SELECT game, player, sum(points) AS total FROM scores GROUP BY game, player) SELECT game, player, total FROM t WHERE total = (SELECT max(total) FROM t)', 'only the overall best']],
      hints: ['There are two levels of summary.', 'One step totals per game and player; a second finds the best total per game.', 'WITH totals AS (...), best AS (... max per game) SELECT ... JOIN on game and total'],
      why: 'The second step summarises the first, and the join brings back the names.',
    },
    {
      id: 'ind-cte-games-share', role: 'independent', unit: 'cte', level: 'medium', needs: 'cte',
      title: 'Share of all points', ask: 'For each player show their total as a percentage of all points, rounded to 1 decimal place.',
      out: 'player percent',
      sql: `${TOTALS}, g AS (SELECT sum(total) AS everything FROM t) SELECT player, round(total * 100.0 / everything, 1) FROM t CROSS JOIN g`,
      alt: 'SELECT player, round(sum(points) * 100.0 / (SELECT sum(points) FROM scores), 1) FROM scores GROUP BY player',
      wrong: [[`${TOTALS} SELECT player, round(total * 100 / (SELECT sum(total) FROM t), 1) FROM t`, 'integer division'], [`${TOTALS} SELECT player, round(total * 100.0 / (SELECT max(total) FROM t), 1) FROM t`, 'share of the best total']],
      hints: ['Each player’s figure is divided by one overall figure.', 'Make a step for totals and take their sum.', 'total * 100.0 / (SELECT sum(total) FROM t)'],
      why: 'Two named steps keep the per-player and overall figures apart.',
    },
    {
      id: 'm-cte-second-total', role: 'mastery', unit: 'cte', level: 'hard', needs: 'cte',
      title: 'Runner-up total', ask: 'Show the player or players who have the second highest distinct total.',
      out: 'player total',
      sql: `${TOTALS} SELECT player, total FROM t WHERE total = (SELECT max(total) FROM t WHERE total < (SELECT max(total) FROM t))`,
      alt: 'SELECT player, total FROM (SELECT player, sum(points) AS total, dense_rank() OVER (ORDER BY sum(points) DESC) AS r FROM scores GROUP BY player) WHERE r = 2',
      wrong: [[`${TOTALS} SELECT player, total FROM t ORDER BY total DESC LIMIT 1 OFFSET 1`, 'position, not distinct value'], [`${TOTALS} SELECT player, total FROM t WHERE total < (SELECT max(total) FROM t)`, 'everyone but the leader']],
      hints: ['Ties matter: think in distinct values.', 'Total per player, then the largest total below the largest.', 'WHERE total = (SELECT max(total) FROM t WHERE total < (SELECT max(total) FROM t))'],
      why: 'The second distinct value is the maximum of those below the maximum.',
    },
    {
      id: 'm-cte-multi-game', role: 'mastery', unit: 'cte', level: 'medium', needs: 'cte',
      title: 'All-rounders', ask: 'Find players who played at least two different games, with their overall total.',
      out: 'player total',
      sql: 'WITH per_game AS (SELECT player, game, sum(points) AS points FROM scores GROUP BY player, game) SELECT player, sum(points) FROM per_game GROUP BY player HAVING count(*) >= 2',
      alt: 'SELECT player, sum(points) FROM scores GROUP BY player HAVING count(DISTINCT game) > 1',
      wrong: [['SELECT player, sum(points) FROM scores GROUP BY player HAVING count(*) >= 2', 'counts plays, not games'], ['SELECT player, sum(points) FROM scores GROUP BY player, game HAVING count(*) >= 2', 'groups too finely']],
      hints: ['Repeated plays of one game should count once.', 'First one row per player and game, then count those rows.', 'WITH per_game AS (... GROUP BY player, game) ... HAVING count(*) >= 2'],
      why: 'Staging removes repeats before counting games.',
    },
    {
      id: 'r-cte-below', role: 'review', unit: 'cte', level: 'medium', needs: 'cte',
      title: 'Furthest from the leader', ask: 'For every player, show how many points their total is behind the highest total.',
      out: 'player behind',
      sql: `${TOTALS} SELECT player, (SELECT max(total) FROM t) - total FROM t`,
      alt: 'SELECT player, max(sum(points)) OVER () - sum(points) FROM scores GROUP BY player',
      wrong: [[`${TOTALS} SELECT player, (SELECT max(points) FROM scores) - total FROM t`, 'uses the best single score'], [`${TOTALS} SELECT player, total - (SELECT min(total) FROM t) FROM t`, 'ahead of last, not behind first']],
      hints: ['The leader’s total is needed on every row.', 'Compute totals once, then subtract each from the maximum.', '(SELECT max(total) FROM t) - total'],
      why: 'The same named step supplies both the rows and the maximum.',
    },
    {
      id: 'r-cte-average-by-game', role: 'review', unit: 'cte', level: 'medium', needs: 'cte',
      title: 'Typical total per game', ask: 'For each game, find the average of the players’ totals in that game.',
      out: 'game average_total',
      sql: 'WITH t AS (SELECT game, player, sum(points) AS total FROM scores GROUP BY game, player) SELECT game, avg(total) FROM t GROUP BY game',
      alt: 'SELECT game, sum(points) * 1.0 / count(DISTINCT player) FROM scores GROUP BY game',
      wrong: [['SELECT game, avg(points) FROM scores GROUP BY game', 'average single score'], ['WITH t AS (SELECT game, player, sum(points) AS total FROM scores GROUP BY game, player) SELECT game, max(total) FROM t GROUP BY game', 'maximum, not average']],
      hints: ['Averaging the raw rows answers a different question.', 'Total per game and player first, then average those per game.', 'WITH t AS (... GROUP BY game, player) SELECT game, avg(total) ... GROUP BY game'],
      why: 'Two stages of grouping are needed.',
    },
  ]),
  ...build('ctes', club, [
    {
      id: 'g-set-anyone', role: 'guided', unit: 'set-operations', level: 'easy', needs: 'setops',
      title: 'Everyone who came', ask: 'List each member who used the gym or the pool, once.',
      out: 'member',
      sql: 'SELECT member FROM gym UNION SELECT member FROM pool',
      alt: 'SELECT DISTINCT member FROM (SELECT member FROM gym UNION ALL SELECT member FROM pool)',
      wrong: [['SELECT member FROM gym UNION ALL SELECT member FROM pool', 'keeps duplicates'], ['SELECT member FROM gym INTERSECT SELECT member FROM pool', 'only those in both']],
      hints: ['Two lists must become one.', 'Stack the two queries and remove repeats.', 'SELECT member FROM gym ... SELECT member FROM pool'],
      why: 'UNION combines both lists without duplicates.',
    },
    {
      id: 'ind-set-gym-only', role: 'independent', unit: 'set-operations', level: 'easy', needs: 'setops',
      title: 'Gym but never the pool', ask: 'List members who used the gym and did not use the pool, each once.',
      out: 'member',
      sql: 'SELECT member FROM gym EXCEPT SELECT member FROM pool',
      alt: 'SELECT DISTINCT member FROM gym g WHERE NOT EXISTS (SELECT 1 FROM pool p WHERE p.member = g.member)',
      wrong: [['SELECT member FROM pool EXCEPT SELECT member FROM gym', 'the other way round'], ['SELECT member FROM gym WHERE member NOT IN (SELECT member FROM pool)', 'keeps repeats']],
      hints: ['Remove one list from another.', 'There is a set operation for "in the first but not the second".', 'gym query EXCEPT pool query'],
      why: 'EXCEPT subtracts the second result from the first and removes duplicates.',
    },
    {
      id: 'ind-set-total-visits', role: 'independent', unit: 'set-operations', level: 'medium', needs: 'setops',
      title: 'Visits across both', ask: 'For every member, add up visits from both tables.',
      out: 'member visits',
      sql: 'SELECT member, sum(visits) FROM (SELECT member, visits FROM gym UNION ALL SELECT member, visits FROM pool) GROUP BY member',
      alt: 'WITH a AS (SELECT * FROM gym UNION ALL SELECT * FROM pool) SELECT member, total(visits) FROM a GROUP BY member',
      wrong: [['SELECT member, sum(visits) FROM (SELECT member, visits FROM gym UNION SELECT member, visits FROM pool) GROUP BY member', 'UNION drops equal rows'], ['SELECT g.member, g.visits + p.visits FROM gym g JOIN pool p ON p.member = g.member', 'only members in both']],
      hints: ['Put all the rows in one place before adding.', 'Stack both tables without removing anything, then group.', 'sum over (gym UNION ALL pool) GROUP BY member'],
      why: 'UNION ALL keeps identical rows, which must both be added.',
    },
    {
      id: 'm-set-exactly-one', role: 'mastery', unit: 'set-operations', level: 'hard', needs: 'setops',
      title: 'Exactly one facility', ask: 'List members who used one facility but not both, with the name of the facility (‘gym’ or ‘pool’).',
      out: 'member facility',
      sql: "SELECT member, 'gym' FROM (SELECT member FROM gym EXCEPT SELECT member FROM pool) UNION ALL SELECT member, 'pool' FROM (SELECT member FROM pool EXCEPT SELECT member FROM gym)",
      alt: "SELECT member, min(f) FROM (SELECT member, 'gym' AS f FROM gym UNION SELECT member, 'pool' FROM pool) GROUP BY member HAVING count(*) = 1",
      wrong: [["SELECT member, 'gym' FROM gym UNION SELECT member, 'pool' FROM pool", 'includes those in both'], ["SELECT member, 'gym' FROM (SELECT member FROM gym EXCEPT SELECT member FROM pool)", 'one side only']],
      hints: ['It is two differences, one in each direction.', 'Subtract each list from the other and label the halves.', '(gym EXCEPT pool) labelled gym UNION ALL (pool EXCEPT gym) labelled pool'],
      why: 'The symmetric difference is two EXCEPTs stacked.',
    },
    {
      id: 'r-set-both', role: 'review', unit: 'set-operations', level: 'easy', needs: 'setops',
      title: 'Same member, same count', ask: 'Find member and visit count pairs that appear identically in both tables.',
      out: 'member visits',
      sql: 'SELECT member, visits FROM gym INTERSECT SELECT member, visits FROM pool',
      alt: 'SELECT DISTINCT g.member, g.visits FROM gym g JOIN pool p ON p.member = g.member AND p.visits = g.visits',
      wrong: [['SELECT member, visits FROM gym UNION SELECT member, visits FROM pool', 'either side'], ['SELECT g.member, g.visits FROM gym g JOIN pool p ON p.member = g.member', 'ignores the count']],
      hints: ['A row must be present on both sides.', 'Use the set operation for common rows.', 'SELECT member, visits FROM gym ... SELECT member, visits FROM pool'],
      why: 'INTERSECT compares whole rows.',
    },
  ]),
  ...build('ctes', assembly, [
    {
      id: 'g-rec-levels', role: 'guided', unit: 'recursive-cte', level: 'medium', needs: 'recursive',
      title: 'Depth of every part', ask: 'Top parts (no parent) are level 1, their children level 2, and so on. Show each part with its level.',
      out: 'part level',
      sql: 'WITH RECURSIVE t(id, part, level) AS (SELECT id, part, 1 FROM parts WHERE parent_id IS NULL UNION ALL SELECT p.id, p.part, t.level + 1 FROM parts p JOIN t ON p.parent_id = t.id) SELECT part, level FROM t',
      alt: "WITH RECURSIVE up(part, parent_id, level) AS (SELECT part, parent_id, 1 FROM parts UNION ALL SELECT up.part, p.parent_id, up.level + 1 FROM up JOIN parts p ON p.id = up.parent_id) SELECT part, max(level) FROM up GROUP BY part",
      wrong: [['SELECT part, CASE WHEN parent_id IS NULL THEN 1 ELSE 2 END FROM parts', 'only two levels'], ['WITH RECURSIVE t(id, part, level) AS (SELECT id, part, 0 FROM parts WHERE parent_id IS NULL UNION ALL SELECT p.id, p.part, t.level + 1 FROM parts p JOIN t ON p.parent_id = t.id) SELECT part, level FROM t', 'starts at zero']],
      hints: ['The depth is not limited, so fixed joins will not do.', 'Start with the top parts at 1 and repeatedly add children at one more.', 'WITH RECURSIVE t AS (tops UNION ALL children JOIN t) ...'],
      why: 'Each recursive step adds one level of children.',
    },
    {
      id: 'ind-rec-descendants', role: 'independent', unit: 'recursive-cte', level: 'hard', needs: 'recursive',
      title: 'Cost of a whole assembly', ask: 'For each top part (no parent), add up its own cost and the cost of everything under it.',
      out: 'part total',
      sql: 'WITH RECURSIVE t(root, id, cost) AS (SELECT part, id, cost FROM parts WHERE parent_id IS NULL UNION ALL SELECT t.root, p.id, p.cost FROM parts p JOIN t ON p.parent_id = t.id) SELECT root, sum(cost) FROM t GROUP BY root',
      alt: 'WITH RECURSIVE up(id, parent_id, cost) AS (SELECT id, parent_id, cost FROM parts UNION ALL SELECT p.id, p.parent_id, up.cost FROM up JOIN parts p ON p.id = up.parent_id) SELECT part, sum(up.cost) FROM up JOIN parts USING (id) WHERE up.parent_id IS NULL GROUP BY part',
      wrong: [['SELECT r.part, r.cost + total(c.cost) FROM parts r LEFT JOIN parts c ON c.parent_id = r.id WHERE r.parent_id IS NULL GROUP BY r.id', 'only direct children'], ['WITH RECURSIVE t(root, id, cost) AS (SELECT part, id, 0 FROM parts WHERE parent_id IS NULL UNION ALL SELECT t.root, p.id, p.cost FROM parts p JOIN t ON p.parent_id = t.id) SELECT root, sum(cost) FROM t GROUP BY root', 'leaves out the top part’s own cost']],
      hints: ['Every part belongs to exactly one top part, however deep it is.', 'Carry the name of the starting part down the recursion, then group by it.', 'start (name, id, cost) UNION ALL (same name, child id, child cost), then sum'],
      why: 'Carrying the root through the recursion lets the final step group by it.',
    },
    {
      id: 'm-rec-leaves', role: 'mastery', unit: 'recursive-cte', level: 'hard', needs: 'recursive',
      title: 'Path to each part', ask: "Show every part with its full path from the top, names joined by '/'.",
      out: 'part path',
      sql: "WITH RECURSIVE t(id, part, path) AS (SELECT id, part, part FROM parts WHERE parent_id IS NULL UNION ALL SELECT p.id, p.part, t.path || '/' || p.part FROM parts p JOIN t ON p.parent_id = t.id) SELECT part, path FROM t",
      alt: "WITH RECURSIVE up(part, parent_id, path) AS (SELECT part, parent_id, part FROM parts UNION ALL SELECT up.part, p.parent_id, p.part || '/' || up.path FROM up JOIN parts p ON p.id = up.parent_id) SELECT part, path FROM up WHERE parent_id IS NULL",
      wrong: [["SELECT c.part, COALESCE(p.part || '/', '') || c.part FROM parts c LEFT JOIN parts p ON p.id = c.parent_id", 'only one level of path'], ["WITH RECURSIVE t(id, part, path) AS (SELECT id, part, part FROM parts WHERE parent_id IS NULL UNION ALL SELECT p.id, p.part, p.part || '/' || t.path FROM parts p JOIN t ON p.parent_id = t.id) SELECT part, path FROM t", 'path written backwards']],
      hints: ['The path grows by one name at each level.', 'Start with the top name and append the child name at each step.', "t.path || '/' || p.part"],
      why: 'Text can be accumulated through a recursion just like a level number.',
    },
    {
      id: 'r-rec-under', role: 'review', unit: 'recursive-cte', level: 'hard', needs: 'recursive',
      title: 'How much is underneath', ask: 'For every part, count all parts below it at any depth (0 for parts with nothing below).',
      out: 'part below',
      sql: 'WITH RECURSIVE t(top, id) AS (SELECT id, id FROM parts UNION ALL SELECT t.top, p.id FROM parts p JOIN t ON p.parent_id = t.id) SELECT part, count(*) - 1 FROM t JOIN parts ON parts.id = t.top GROUP BY t.top, part',
      alt: 'WITH RECURSIVE t(top, id) AS (SELECT parent_id, id FROM parts WHERE parent_id IS NOT NULL UNION ALL SELECT t.top, p.id FROM t JOIN parts p ON p.parent_id = t.id) SELECT part, count(t.id) FROM parts LEFT JOIN t ON t.top = parts.id GROUP BY parts.id, part',
      wrong: [['SELECT p.part, count(c.id) FROM parts p LEFT JOIN parts c ON c.parent_id = p.id GROUP BY p.id', 'direct children only'], ['WITH RECURSIVE t(top, id) AS (SELECT id, id FROM parts UNION ALL SELECT t.top, p.id FROM parts p JOIN t ON p.parent_id = t.id) SELECT part, count(*) FROM t JOIN parts ON parts.id = t.top GROUP BY t.top, part', 'counts the part itself']],
      hints: ['Every part can be the start of its own walk.', 'Seed the recursion with all parts, remember where each walk began, then count.', 'start (id, id) for every part, step down, group by the start'],
      why: 'One recursion can start from every row at once.',
    },
  ]),
];
