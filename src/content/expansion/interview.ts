/**
 * Questions kept for mock interviews. No hints; each dataset says what failing it
 * suggests and which ideas it checks. Titles are shown only after the interview.
 */
import { build, table, world } from './kit';

const patients = table('patients', 'id:i! name:t ward:t admitted:i discharged:i? age:i');
const hospital = world(
  [patients],
  ['the sample data', 'basic', { patients: '1,Imani,east,3,9,71;2,Jonas,west,5,~,34;3,Keira,east,8,~,65;4,Liam,west,2,4,80;5,Mina,east,1,~,50' }],
  ['ages and stays exactly on the limits', 'boundary', { patients: '1,Noa,north,10,17,65;2,Omar,north,10,18,64;3,Pia,south,4,~,65;4,Quin,south,4,11,66;5,Rafa,south,12,~,12' }],
  ['a ward where nobody has left', 'nulls', { patients: '1,Sana,icu,6,~,90;2,Tariq,icu,7,~,22;3,Uli,day,7,7,67;4,Vera,day,2,20,40;5,Wim,lab,9,30,77' }],
);

const tracks = table('tracks', 'id:i! title:t artist:t seconds:i');
const plays = table('plays', 'id:i! track_id:i listener:t day:i');
const music = world(
  [tracks, plays],
  ['the sample data', 'basic', { tracks: '1,Tide,Ono,200;2,Ember,Ono,180;3,Glass,Paz,240;4,Moss,Paz,210', plays: '1,1,ann,1;2,1,bob,1;3,2,ann,2;4,3,ann,2;5,3,cat,3;6,1,ann,3' }],
  ['tracks and artists nobody played, and repeats by one listener', 'unmatched_rows duplicates', { tracks: '1,Dune,Rue,100;2,Fern,Rue,300;3,Opal,Sol,150;4,Rain,Tam,90', plays: '1,1,dee,1;2,1,dee,2;3,1,dee,3;4,2,dee,3;5,3,eli,4;6,3,fay,4' }],
  ['equal totals', 'ties', { tracks: '1,Arc,Uno,100;2,Bay,Uno,100;3,Cove,Vim,100;4,Dell,Wax,250;5,Elm,Wax,50', plays: '1,1,gus,1;2,2,gus,1;3,3,gus,1;4,3,hal,2;5,4,hal,2;6,5,ivy,5;7,4,ivy,6' }],
);

const accounts = table('accounts', 'id:i! owner:t opened:t');
const moves = table('movements', 'id:i! account_id:i day:i amount:i');
const bank = world(
  [accounts, moves],
  ['the sample data', 'basic', { accounts: '1,Asif,2023-04-01;2,Bela,2024-01-15;3,Chen,2024-06-30', movements: '1,1,1,500;2,1,3,-200;3,2,2,100;4,2,4,-150;5,1,5,50;6,2,6,300' }],
  ['an account with no movements and balances touching zero', 'unmatched_rows boundary', { accounts: '1,Dina,2024-12-31;2,Emre,2024-01-01;3,Fola,2022-02-02;4,Gita,2023-07-07', movements: '1,1,1,100;2,1,2,-100;3,1,3,-5;4,2,1,-20;5,2,2,20;6,4,4,70' }],
  ['several movements on one day', 'ties', { accounts: '1,Hana,2024-03-03;2,Ivo,2025-01-01', movements: '1,1,2,40;2,1,2,-90;3,1,3,200;4,2,1,10;5,2,1,10;6,2,5,-20;7,2,6,-1' }],
);

const flights = table('flights', 'id:i! origin:t destination:t price:i');
const airline = world(
  [flights],
  ['the sample data', 'basic', { flights: '1,ASH,BRK,100;2,BRK,CAL,80;3,ASH,CAL,250;4,CAL,ASH,90;5,BRK,ASH,110' }],
  ['one-way routes only', 'unmatched_rows', { flights: '1,DEN,ELM,50;2,ELM,FOX,60;3,FOX,GUM,70;4,DEN,FOX,130' }],
  ['equal fares and a return pair with several choices', 'ties duplicates', { flights: '1,HUB,IVY,40;2,HUB,IVY,40;3,IVY,HUB,45;4,IVY,JET,10;5,HUB,JET,50;6,JET,HUB,90' }],
);

const emps = table('employees', 'id:i! name:t team:t salary:i? manager_id:i?');
const company = world(
  [emps],
  ['the sample data', 'basic', { employees: '1,Ada,core,300,~;2,Ben,core,200,1;3,Cy,core,200,1;4,Dot,web,150,1;5,Eli,web,120,4;6,Fay,web,90,4' }],
  ['unknown salaries', 'nulls', { employees: '1,Gil,ops,100,~;2,Hal,ops,~,1;3,Ivy,ops,80,1;4,Jo,lab,~,~;5,Kit,lab,70,4;6,Lou,lab,60,4' }],
  ['a tie at the top and a longer chain', 'ties one_to_many', { employees: '1,Max,data,500,~;2,Nia,data,500,1;3,Ola,data,400,2;4,Pat,data,300,3;5,Quy,sec,200,~;6,Raj,sec,200,5' }],
);

const sensors = table('readings', 'sensor:t hour:i value:i');
const station = world(
  [sensors],
  ['the sample data', 'basic', { readings: 'a,1,10;a,2,12;a,3,15;a,4,11;a,5,14;b,1,7;b,2,7;b,3,9' }],
  ['missing hours', 'gaps', { readings: 'c,1,5;c,2,6;c,5,7;c,6,8;c,7,9;c,9,1;d,3,4;d,8,6' }],
  ['equal values and repeated peaks', 'ties', { readings: 'e,1,20;e,2,20;e,3,25;e,4,25;e,5,25;e,6,19;f,1,3;f,2,8;f,3,8;f,4,2' }],
);

export const INTERVIEW_EXERCISES = [
  ...build('filtering', hospital, [
    {
      id: 'iv-current-seniors', role: 'interview', unit: 'nulls', level: 'easy', needs: 'nulls comparison logic sorting',
      title: 'Older patients still admitted', ask: 'A patient with no discharge day is still in hospital. List the names and ages of current patients aged 65 or over, oldest first, then by name.',
      out: 'name age', order: [1, 0],
      sql: 'SELECT name, age FROM patients WHERE discharged IS NULL AND age >= 65 ORDER BY age DESC, name',
      alt: 'SELECT name, age FROM patients WHERE COALESCE(discharged, -1) = -1 AND NOT age < 65 ORDER BY age DESC, name ASC',
      wrong: [['SELECT name, age FROM patients WHERE discharged = NULL AND age >= 65 ORDER BY age DESC, name', '= NULL'], ['SELECT name, age FROM patients WHERE discharged IS NULL AND age > 65 ORDER BY age DESC, name', 'excludes exactly 65']],
      why: 'Missing values are tested with IS NULL, and "65 or over" includes 65.',
      fails: [['check how a missing discharge day is tested, and the ordering.', 'nulls sorting'], ['an age of exactly 65 belongs in the answer.', 'comparison'], ['only people with no discharge day are current patients.', 'nulls logic']],
    },
  ]),
  ...build('aggregation', hospital, [
    {
      id: 'iv-ward-occupancy', role: 'interview', unit: 'conditional', level: 'medium', needs: 'grouping conditional counting',
      title: 'Ward occupancy', ask: 'For every ward, show the number of patients ever admitted and the number still there (no discharge day).',
      out: 'ward admitted current',
      sql: 'SELECT ward, count(*), sum(CASE WHEN discharged IS NULL THEN 1 ELSE 0 END) FROM patients GROUP BY ward',
      alt: 'SELECT ward, count(id), count(*) - count(discharged) FROM patients GROUP BY ward',
      wrong: [['SELECT ward, count(*), count(*) FROM patients WHERE discharged IS NULL GROUP BY ward', 'removes discharged patients'], ['SELECT ward, count(*), count(discharged) FROM patients GROUP BY ward', 'counts those who left']],
      why: 'Both counts come from the same groups: filter inside the second count, not in WHERE.',
      fails: [['both numbers must be counted over the same wards.', 'grouping conditional'], ['check which patients each column counts.', 'counting conditional'], ['a ward with nobody currently in it, or nobody gone, must still appear correctly.', 'conditional', 'where-removes-groups']],
    },
  ]),
  ...build('expressions', hospital, [
    {
      id: 'iv-stay-bands', role: 'interview', unit: 'case-expressions', level: 'easy', needs: 'casewhen',
      title: 'Length of stay', ask: "Label every patient: 'staying' with no discharge day, 'long' when discharge minus admission is 7 days or more, otherwise 'short'.",
      out: 'name stay',
      sql: "SELECT name, CASE WHEN discharged IS NULL THEN 'staying' WHEN discharged - admitted >= 7 THEN 'long' ELSE 'short' END FROM patients",
      alt: "SELECT name, COALESCE(CASE WHEN discharged - admitted < 7 THEN 'short' WHEN discharged - admitted >= 7 THEN 'long' END, 'staying') FROM patients",
      wrong: [["SELECT name, CASE WHEN discharged - admitted >= 7 THEN 'long' ELSE 'short' END FROM patients", 'unknown falls into short'], ["SELECT name, CASE WHEN discharged IS NULL THEN 'staying' WHEN discharged - admitted > 7 THEN 'long' ELSE 'short' END FROM patients", 'exactly 7 excluded']],
      why: 'The unknown case is tested first, because arithmetic with NULL is never true.',
      fails: [['patients with no discharge day need their own label.', 'casewhen', 'case-null-branch'], ['a stay of exactly 7 days counts as long.'], ['check the label for patients who have not left.', 'casewhen', 'case-null-branch']],
    },
  ]),
  ...build('joins', music, [
    {
      id: 'iv-plays-per-track', role: 'interview', unit: 'left-join', level: 'easy', needs: 'outer grouping',
      title: 'Plays for every track', ask: 'Show every track title with the number of times it was played, including tracks never played.',
      out: 'title plays',
      sql: 'SELECT t.title, count(p.id) FROM tracks t LEFT JOIN plays p ON p.track_id = t.id GROUP BY t.id, t.title',
      alt: 'SELECT title, (SELECT count(*) FROM plays p WHERE p.track_id = t.id) FROM tracks t',
      wrong: [['SELECT t.title, count(p.id) FROM tracks t JOIN plays p ON p.track_id = t.id GROUP BY t.id, t.title', 'unplayed tracks lost'], ['SELECT t.title, count(*) FROM tracks t LEFT JOIN plays p ON p.track_id = t.id GROUP BY t.id, t.title', 'unplayed counted once']],
      why: 'Keep every track with an outer join and count a column from the plays side.',
      fails: [['every track must appear, with its own count.'], ['a track with no plays must show 0.', 'outer', 'count-star-outer'], ['check that rows are grouped by track.', 'grouping']],
    },
    {
      id: 'iv-artist-reach', role: 'interview', unit: 'cardinality', level: 'medium', needs: 'outer dupcount grouping',
      title: 'Listeners per artist', ask: 'For every artist, show the number of tracks they have and the number of different people who played any of them (0 if none).',
      out: 'artist tracks listeners',
      sql: 'SELECT t.artist, count(DISTINCT t.id), count(DISTINCT p.listener) FROM tracks t LEFT JOIN plays p ON p.track_id = t.id GROUP BY t.artist',
      alt: 'SELECT artist, count(*), (SELECT count(DISTINCT listener) FROM plays p JOIN tracks x ON x.id = p.track_id WHERE x.artist = t.artist) FROM tracks t GROUP BY artist',
      wrong: [['SELECT t.artist, count(t.id), count(p.listener) FROM tracks t LEFT JOIN plays p ON p.track_id = t.id GROUP BY t.artist', 'counts joined rows'], ['SELECT t.artist, count(DISTINCT t.id), count(DISTINCT p.listener) FROM tracks t JOIN plays p ON p.track_id = t.id GROUP BY t.artist', 'drops unplayed tracks and artists']],
      why: 'The join repeats a track once per play, so both counts must be of distinct values.',
      fails: [['the join repeats rows; check what each count counts.', 'dupcount'], ['unplayed tracks still belong to their artist.', 'outer dupcount'], ['check each artist is one row.', 'grouping dupcount']],
    },
  ]),
  ...build('windows', music, [
    {
      id: 'iv-top-track-per-artist', role: 'interview', unit: 'window-ranking', level: 'hard', needs: 'ranking partition outer',
      title: 'Most played per artist', ask: 'For each artist, show their most played track or tracks with the play count. An artist whose tracks were never played shows all of their tracks with 0.',
      out: 'artist title plays',
      sql: 'SELECT artist, title, n FROM (SELECT t.artist, t.title, count(p.id) AS n, rank() OVER (PARTITION BY t.artist ORDER BY count(p.id) DESC) AS r FROM tracks t LEFT JOIN plays p ON p.track_id = t.id GROUP BY t.id, t.artist, t.title) WHERE r = 1',
      alt: 'WITH c AS (SELECT artist, title, (SELECT count(*) FROM plays p WHERE p.track_id = t.id) AS n FROM tracks t) SELECT artist, title, n FROM c WHERE n = (SELECT max(n) FROM c x WHERE x.artist = c.artist)',
      wrong: [['SELECT artist, title, n FROM (SELECT t.artist, t.title, count(p.id) AS n, row_number() OVER (PARTITION BY t.artist ORDER BY count(p.id) DESC, t.id) AS r FROM tracks t LEFT JOIN plays p ON p.track_id = t.id GROUP BY t.id) WHERE r = 1', 'ties lost'], ['SELECT artist, title, n FROM (SELECT t.artist, t.title, count(p.id) AS n, rank() OVER (PARTITION BY t.artist ORDER BY count(p.id) DESC) AS r FROM tracks t JOIN plays p ON p.track_id = t.id GROUP BY t.id) WHERE r = 1', 'unplayed artists lost']],
      why: 'Count per track keeping unplayed ones, rank within the artist so ties share first place, then filter.',
      fails: [['when two tracks tie for an artist, both belong.', 'ranking', 'row-number-ties'], ['an artist with no plays must not disappear.', 'outer'], ['ties are common here.', 'ranking partition', 'row-number-ties']],
    },
  ]),
  ...build('subqueries', music, [
    {
      id: 'iv-long-tracks', role: 'interview', unit: 'scalar-subquery', level: 'easy', needs: 'scalar',
      title: 'Longer than typical', ask: 'List the tracks that are longer than the average track length.',
      out: 'title seconds',
      sql: 'SELECT title, seconds FROM tracks WHERE seconds > (SELECT avg(seconds) FROM tracks)',
      alt: 'WITH a AS (SELECT avg(seconds) AS m FROM tracks) SELECT title, seconds FROM tracks, a WHERE seconds > m',
      wrong: [['SELECT title, seconds FROM tracks WHERE seconds >= (SELECT min(seconds) FROM tracks)', 'compares with the shortest'], ['SELECT title, seconds FROM tracks WHERE seconds > 190', 'fixed threshold']],
      why: 'The average is computed by its own query and compared row by row.',
      fails: [['the threshold must be calculated from the data.'], ['the average differs for different data.'], ['only lengths strictly above the average count.']],
    },
    {
      id: 'iv-loyal-listeners', role: 'interview', unit: 'in-and-exists', level: 'hard', needs: 'exists',
      title: 'Only one artist', ask: 'Find listeners whose plays are all of tracks by a single artist. Show the listener once, with that artist.',
      out: 'listener artist',
      sql: 'SELECT DISTINCT p.listener, t.artist FROM plays p JOIN tracks t ON t.id = p.track_id WHERE NOT EXISTS (SELECT 1 FROM plays q JOIN tracks u ON u.id = q.track_id WHERE q.listener = p.listener AND u.artist <> t.artist)',
      alt: 'SELECT listener, min(artist) FROM plays JOIN tracks ON tracks.id = plays.track_id GROUP BY listener HAVING count(DISTINCT artist) = 1',
      wrong: [['SELECT listener, min(artist) FROM plays JOIN tracks ON tracks.id = plays.track_id GROUP BY listener HAVING count(*) = 1', 'one play, not one artist'], ['SELECT DISTINCT p.listener, t.artist FROM plays p JOIN tracks t ON t.id = p.track_id', 'every pairing']],
      why: '"All plays by one artist" means no play by the same listener has a different artist.',
      fails: [['a listener with two artists must not appear.'], ['repeated plays of one artist still qualify.'], ['check listeners who mix artists.']],
    },
  ]),
  ...build('windows', bank, [
    {
      id: 'iv-running-balance', role: 'interview', unit: 'window-frames', level: 'medium', needs: 'frames partition',
      title: 'Balance after each movement', ask: 'For every movement, show the account balance just after it. Movements are applied by day, and by id within a day.',
      out: 'id balance',
      sql: 'SELECT id, sum(amount) OVER (PARTITION BY account_id ORDER BY day, id) FROM movements',
      alt: 'SELECT id, (SELECT sum(amount) FROM movements p WHERE p.account_id = m.account_id AND (p.day, p.id) <= (m.day, m.id)) FROM movements m',
      wrong: [['SELECT id, sum(amount) OVER (PARTITION BY account_id ORDER BY day) FROM movements', 'same-day movements share a total'], ['SELECT id, sum(amount) OVER (ORDER BY day, id) FROM movements', 'accounts mixed']],
      why: 'A running sum per account, with a unique ordering so that same-day movements are applied one at a time.',
      fails: [['each account keeps its own balance.', 'frames partition'], ['check that accounts are not mixed.', 'partition'], ['two movements on one day must be applied one after the other.', 'frames']],
    },
    {
      id: 'iv-first-overdraft', role: 'interview', unit: 'window-frames', level: 'hard', needs: 'frames partition',
      title: 'First time below zero', ask: 'For each account that ever had a negative balance, show the id of the first movement that left it below zero. Movements are applied by day, then id.',
      out: 'account_id movement_id',
      sql: 'WITH b AS (SELECT id, account_id, sum(amount) OVER (PARTITION BY account_id ORDER BY day, id) AS bal FROM movements), r AS (SELECT account_id, id, row_number() OVER (PARTITION BY account_id ORDER BY id) AS n FROM b WHERE bal < 0) SELECT account_id, id FROM r WHERE n = 1',
      alt: 'SELECT account_id, min(id) FROM movements m WHERE (SELECT sum(amount) FROM movements p WHERE p.account_id = m.account_id AND (p.day, p.id) <= (m.day, m.id)) < 0 GROUP BY account_id',
      wrong: [['SELECT account_id, min(id) FROM movements WHERE amount < 0 GROUP BY account_id', 'first withdrawal'], ['SELECT account_id, min(id) FROM (SELECT id, account_id, sum(amount) OVER (PARTITION BY account_id ORDER BY day, id) AS bal FROM movements) WHERE bal <= 0 GROUP BY account_id', 'zero counted as negative']],
      why: 'Build the running balance first, then take the earliest movement where it is below zero.',
      fails: [['a withdrawal is not an overdraft unless the balance goes below zero.'], ['a balance of exactly zero is not below zero.'], ['apply same-day movements in id order.']],
    },
  ]),
  ...build('ctes', bank, [
    {
      id: 'iv-net-by-year', role: 'interview', unit: 'cte', level: 'medium', needs: 'cte dates outer',
      title: 'Balances by opening year', ask: 'An account’s balance is the sum of its movements, 0 if it has none. For each year in which accounts were opened, show the average balance of those accounts.',
      out: 'year average_balance',
      sql: "WITH b AS (SELECT a.id, strftime('%Y', a.opened) AS y, COALESCE(sum(m.amount), 0) AS bal FROM accounts a LEFT JOIN movements m ON m.account_id = a.id GROUP BY a.id) SELECT y, avg(bal) FROM b GROUP BY y",
      alt: 'SELECT substr(opened, 1, 4) AS y, avg(COALESCE((SELECT sum(amount) FROM movements m WHERE m.account_id = a.id), 0)) FROM accounts a GROUP BY y',
      wrong: [["SELECT strftime('%Y', a.opened) AS y, avg(m.amount) FROM accounts a JOIN movements m ON m.account_id = a.id GROUP BY y", 'average movement'], ["WITH b AS (SELECT a.id, strftime('%Y', a.opened) AS y, sum(m.amount) AS bal FROM accounts a JOIN movements m ON m.account_id = a.id GROUP BY a.id) SELECT y, avg(bal) FROM b GROUP BY y", 'empty accounts left out']],
      why: 'First one balance per account, including empty ones, then average those balances per year.',
      fails: [['average the balances per opening year, not the single movements.', 'cte dates'], ['an account with no movements has balance 0 and still counts.', 'outer'], ['summarise per account before summarising per year.', 'cte']],
    },
  ]),
  ...build('relations', airline, [
    {
      id: 'iv-return-routes', role: 'interview', unit: 'self-join', level: 'medium', needs: 'selfjoin',
      title: 'Cheapest return trips', ask: 'For each pair of airports with flights in both directions, show the pair once (alphabetically first airport first) and the cheapest total price of going and coming back.',
      out: 'first second price',
      sql: 'SELECT a.origin, a.destination, min(a.price + b.price) FROM flights a JOIN flights b ON b.origin = a.destination AND b.destination = a.origin WHERE a.origin < a.destination GROUP BY a.origin, a.destination',
      alt: 'WITH c AS (SELECT origin, destination, min(price) AS p FROM flights GROUP BY origin, destination) SELECT a.origin, a.destination, a.p + b.p FROM c a, c b WHERE a.origin = b.destination AND a.destination = b.origin AND a.origin < b.origin',
      wrong: [['SELECT a.origin, a.destination, min(a.price + b.price) FROM flights a JOIN flights b ON b.origin = a.destination AND b.destination = a.origin GROUP BY a.origin, a.destination', 'each pair twice'], ['SELECT a.origin, a.destination, min(a.price) FROM flights a JOIN flights b ON b.origin = a.destination AND b.destination = a.origin WHERE a.origin < a.destination GROUP BY a.origin, a.destination', 'one direction only']],
      why: 'Join each flight to its reverse, keep one orientation, and take the minimum total.',
      fails: [['each pair should appear once, with both fares added.'], ['one-way routes are not return trips.'], ['several flights on a route: the cheapest combination wins.']],
    },
  ]),
  ...build('ctes', airline, [
    {
      id: 'iv-reachable', role: 'interview', unit: 'recursive-cte', level: 'hard', needs: 'recursive',
      title: 'Everywhere you can get to', ask: 'Starting from the airport of flight 1’s origin, list every other airport that can be reached using at most two flights, with the smallest number of flights needed.',
      out: 'airport flights',
      sql: 'WITH RECURSIVE r(airport, n) AS (SELECT origin, 0 FROM flights WHERE id = 1 UNION SELECT f.destination, r.n + 1 FROM flights f JOIN r ON f.origin = r.airport WHERE r.n < 2) SELECT airport, min(n) FROM r WHERE airport <> (SELECT origin FROM flights WHERE id = 1) GROUP BY airport',
      alt: 'WITH s AS (SELECT origin AS o FROM flights WHERE id = 1), x AS (SELECT destination AS a, 1 AS n FROM flights, s WHERE origin = o UNION ALL SELECT g.destination, 2 FROM flights f JOIN flights g ON g.origin = f.destination, s WHERE f.origin = o) SELECT a, min(n) FROM x, s WHERE a <> o GROUP BY a',
      wrong: [['SELECT DISTINCT destination, 1 FROM flights WHERE origin = (SELECT origin FROM flights WHERE id = 1)', 'direct flights only'], ['WITH RECURSIVE r(airport, n) AS (SELECT origin, 0 FROM flights WHERE id = 1 UNION SELECT f.destination, r.n + 1 FROM flights f JOIN r ON f.origin = r.airport WHERE r.n < 2) SELECT airport, max(n) FROM r WHERE airport <> (SELECT origin FROM flights WHERE id = 1) GROUP BY airport', 'longest way, not shortest']],
      why: 'Walk outwards up to two steps and keep the smallest step count for each airport.',
      fails: [['include places that need one stop.'], ['do not go further than two flights.'], ['an airport reachable two ways is listed once, with the smaller number.']],
    },
  ]),
  ...build('subqueries', company, [
    {
      id: 'iv-above-team-average', role: 'interview', unit: 'correlated', level: 'medium', needs: 'correlated',
      title: 'Above the team average', ask: 'List people who earn more than the average known salary of their own team.',
      out: 'name team salary',
      sql: 'SELECT name, team, salary FROM employees e WHERE salary > (SELECT avg(salary) FROM employees t WHERE t.team = e.team)',
      alt: 'SELECT name, team, salary FROM (SELECT *, avg(salary) OVER (PARTITION BY team) AS a FROM employees) WHERE salary > a',
      wrong: [['SELECT name, team, salary FROM employees WHERE salary > (SELECT avg(salary) FROM employees)', 'company average'], ['SELECT name, team, salary FROM employees e WHERE salary > (SELECT avg(COALESCE(salary, 0)) FROM employees t WHERE t.team = e.team)', 'unknown treated as zero']],
      why: 'The comparison figure belongs to the person’s team, and AVG ignores unknown salaries.',
      fails: [['compare with the person’s own team.'], ['an unknown salary is not zero.'], ['check ties with the average.']],
    },
  ]),
  ...build('patterns', company, [
    {
      id: 'iv-second-salary-per-team', role: 'interview', unit: 'pattern-top-n', level: 'hard', needs: 'topn ranking',
      title: 'Second salary level', ask: 'For each team, list the people on the second highest distinct known salary. Teams without one are left out.',
      out: 'team name salary',
      sql: 'SELECT team, name, salary FROM (SELECT team, name, salary, dense_rank() OVER (PARTITION BY team ORDER BY salary DESC) AS r FROM employees WHERE salary IS NOT NULL) WHERE r = 2',
      alt: 'SELECT team, name, salary FROM employees e WHERE (SELECT count(DISTINCT salary) FROM employees x WHERE x.team = e.team AND x.salary > e.salary) = 1',
      wrong: [['SELECT team, name, salary FROM (SELECT team, name, salary, row_number() OVER (PARTITION BY team ORDER BY salary DESC, id) AS r FROM employees WHERE salary IS NOT NULL) WHERE r = 2', 'second row'], ['SELECT team, name, salary FROM (SELECT team, name, salary, rank() OVER (PARTITION BY team ORDER BY salary DESC) AS r FROM employees WHERE salary IS NOT NULL) WHERE r = 2', 'a tie for first hides second']],
      why: 'Rank distinct values within each team and keep the second.',
      fails: [['two people can share a salary level.', 'topn ranking'], ['unknown salaries are not a level.', 'topn'], ['a tie for first must not remove second place.', 'ranking']],
    },
    {
      id: 'iv-report-totals', role: 'interview', unit: 'pattern-structures', level: 'hard', needs: 'hierarchy',
      title: 'Size of every organisation', ask: 'For each person with at least one direct report, count everyone below them at any depth.',
      out: 'name below',
      sql: 'WITH RECURSIVE t(boss, id) AS (SELECT manager_id, id FROM employees WHERE manager_id IS NOT NULL UNION ALL SELECT t.boss, e.id FROM employees e JOIN t ON e.manager_id = t.id) SELECT name, count(*) FROM t JOIN employees m ON m.id = t.boss GROUP BY m.id, m.name',
      alt: 'WITH RECURSIVE up(id, boss) AS (SELECT id, manager_id FROM employees UNION ALL SELECT up.id, e.manager_id FROM up JOIN employees e ON e.id = up.boss) SELECT name, count(*) FROM up JOIN employees m ON m.id = up.boss GROUP BY m.id, m.name',
      wrong: [['SELECT m.name, count(*) FROM employees e JOIN employees m ON m.id = e.manager_id GROUP BY m.id, m.name', 'direct reports only'], ['SELECT m.name, count(g.id) + count(DISTINCT e.id) FROM employees m JOIN employees e ON e.manager_id = m.id LEFT JOIN employees g ON g.manager_id = e.id GROUP BY m.id', 'two levels only']],
      why: 'Walk the whole tree under every manager.',
      fails: [['include people more than one level down.'], ['check each manager’s indirect reports.'], ['the chain can be longer than two levels.']],
    },
  ]),
  ...build('patterns', station, [
    {
      id: 'iv-rising-runs', role: 'interview', unit: 'pattern-sequences', level: 'hard', needs: 'streaks offsets',
      title: 'Three rises in a row', ask: 'Find sensors and hours where the value is higher than one hour earlier, which was higher than the hour before that. All three hours must be consecutive. Show the sensor and the last of the three hours.',
      out: 'sensor hour',
      sql: 'SELECT c.sensor, c.hour FROM readings c JOIN readings b ON b.sensor = c.sensor AND b.hour = c.hour - 1 JOIN readings a ON a.sensor = c.sensor AND a.hour = c.hour - 2 WHERE c.value > b.value AND b.value > a.value',
      alt: 'SELECT sensor, hour FROM (SELECT sensor, hour, value, lag(value, 1) OVER w AS v1, lag(value, 2) OVER w AS v2, lag(hour, 2) OVER w AS h2 FROM readings WINDOW w AS (PARTITION BY sensor ORDER BY hour)) WHERE hour - h2 = 2 AND value > v1 AND v1 > v2',
      wrong: [['SELECT sensor, hour FROM (SELECT sensor, hour, value, lag(value, 1) OVER w AS v1, lag(value, 2) OVER w AS v2 FROM readings WINDOW w AS (PARTITION BY sensor ORDER BY hour)) WHERE value > v1 AND v1 > v2', 'ignores missing hours'], ['SELECT sensor, hour FROM (SELECT sensor, hour, value, lag(value) OVER (PARTITION BY sensor ORDER BY hour) AS v1 FROM readings) WHERE value > v1', 'a single rise']],
      why: 'Compare each hour with the two calendar hours before it, not merely the two previous rows.',
      fails: [['two successive rises are needed.'], ['rows next to each other are not always consecutive hours.', 'streaks'], ['equal values are not a rise.', 'offsets']],
    },
    {
      id: 'iv-biggest-jump', role: 'interview', unit: 'pattern-sequences', level: 'medium', needs: 'offsets partition',
      title: 'Largest change', ask: 'For each sensor, find the largest absolute change between one reading and its next reading in hour order. Sensors with a single reading are left out.',
      out: 'sensor change',
      sql: 'SELECT sensor, max(abs(next - value)) FROM (SELECT sensor, value, lead(value) OVER (PARTITION BY sensor ORDER BY hour) AS next FROM readings) WHERE next IS NOT NULL GROUP BY sensor',
      alt: 'SELECT a.sensor, max(abs(b.value - a.value)) FROM readings a JOIN readings b ON b.sensor = a.sensor AND b.hour = (SELECT min(hour) FROM readings c WHERE c.sensor = a.sensor AND c.hour > a.hour) GROUP BY a.sensor',
      wrong: [['SELECT sensor, max(value) - min(value) FROM readings GROUP BY sensor', 'range, not step'], ['SELECT sensor, max(next - value) FROM (SELECT sensor, value, lead(value) OVER (PARTITION BY sensor ORDER BY hour) AS next FROM readings) WHERE next IS NOT NULL GROUP BY sensor', 'ignores falls']],
      why: 'Pair every reading with the next one, take the absolute difference, then the largest per sensor.',
      fails: [['compare neighbouring readings only.'], ['the next reading may be several hours later.', 'offsets'], ['falls count as changes too.']],
    },
  ]),
];
