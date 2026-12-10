import { build, lesson, table, world } from './kit';

const crew = table('crew', 'id:i! name:t lead_id:i? rate:i');
const crewData = { crew: '1,Rana,~,90;2,Tomas,1,60;3,Uma,1,95;4,Viktor,2,50' };
const shirts = table('shirts', 'style:t');
const sizes = table('sizes', 'size:t position:i');
const stock = table('stock', 'style:t size:t qty:i');
const tees = { shirts: 'Plain;Striped', sizes: 'S,1;M,2', stock: 'Plain,S,4;Striped,M,2' };
const chefs = table('chefs', 'id:i! chef:t');
const dishes = table('dishes', 'id:i! dish:t price:i');
const cooks = table('cooks', 'chef_id:i dish_id:i');
const kitchen = { chefs: '1,Noor;2,Paulo;3,Quin', dishes: '1,Ramen,12;2,Tacos,9;3,Salad,7', cooks: '1,1;1,2;2,1;3,3' };

export const RELATION_UNITS = [
  lesson('relations', {
    id: 'self-join', title: 'Joining a table to itself', after: ['left-join'], concepts: ['selfjoin'],
    objective: 'Relate rows of one table to other rows of the same table.',
    problem: "Each crew member's row stores their lead as an id. The rota needs the lead's name.",
    idea: [
      'A table can be used twice in one query under two different aliases. Think of them as two copies with different roles.',
      'Here one copy is the member and the other is the lead: member.lead_id = lead.id.',
      'Use LEFT JOIN when rows without a partner, such as the top lead, must stay.',
      'The same idea compares rows with each other, such as finding pairs. Use a.id < b.id to list each pair once.',
    ],
    tables: [crew], data: crewData,
    steps: [
      ['One table, two roles', 'lead_id points at another row of crew. Rana has no lead.', 'SELECT * FROM crew ORDER BY id'],
      ['Match member to lead', 'm is the member, l is the lead. Rana has no match and drops out.', 'SELECT m.name, l.name AS lead FROM crew m JOIN crew l ON l.id = m.lead_id ORDER BY m.id'],
      ['Keep the top row', 'LEFT JOIN keeps Rana with NULL as lead.', 'SELECT m.name, l.name AS lead FROM crew m LEFT JOIN crew l ON l.id = m.lead_id ORDER BY m.id'],
    ],
    syntax: 'SELECT child.column, parent.column\nFROM t AS child\nJOIN t AS parent ON parent.id = child.parent_id;',
    clauses: [['AS child / AS parent', 'two aliases for the same table'], ['ON', 'links a row to the row it points at']],
    example: 'SELECT a.name, b.name AS other FROM crew a JOIN crew b ON b.lead_id = a.lead_id AND a.id < b.id ORDER BY a.id, b.id',
    mistakes: [
      {
        id: 'self-direction', title: 'Linking the wrong way round',
        why: 'l.lead_id = m.id finds the people that m leads, not who leads m.',
        wrong: 'SELECT m.name, l.name AS lead FROM crew m JOIN crew l ON l.lead_id = m.id ORDER BY m.id, l.id',
        right: 'SELECT m.name, l.name AS lead FROM crew m JOIN crew l ON l.id = m.lead_id ORDER BY m.id, l.id',
      },
    ],
  }),
  lesson('relations', {
    id: 'cross-and-range', title: 'Combinations and range joins', after: ['self-join'], concepts: ['crossjoin', 'rangejoin'],
    objective: 'Build every combination on purpose, and join on conditions other than equality.',
    problem: 'A shop must see the stock of every style in every size, including combinations that have none.',
    idea: [
      'CROSS JOIN pairs every row of one table with every row of another: 2 styles × 2 sizes = 4 rows.',
      'To report missing combinations, build all of them first, then LEFT JOIN the facts that exist.',
      'A join condition may be any true-or-false test, for example BETWEEN two columns. Such range joins put values into bands.',
      'A row can match several bands if they overlap, or none if there is a gap. Check the band limits.',
    ],
    tables: [shirts, sizes, stock], data: tees,
    steps: [
      ['Every combination', 'No ON clause: each style meets each size.', 'SELECT s.style, z.size FROM shirts s CROSS JOIN sizes z ORDER BY s.style, z.position'],
      ['Attach what exists', 'The facts are joined on both columns. Missing combinations get NULL.', 'SELECT s.style, z.size, k.qty FROM shirts s CROSS JOIN sizes z LEFT JOIN stock k ON k.style = s.style AND k.size = z.size ORDER BY s.style, z.position'],
      ['Compare, not equal', 'Each stock row is paired with every size that comes after its own.', 'SELECT k.style, k.size, z.size AS larger FROM stock k JOIN sizes own ON own.size = k.size JOIN sizes z ON z.position > own.position ORDER BY k.style, z.position'],
    ],
    syntax: 'SELECT ...\nFROM a\nCROSS JOIN b\nLEFT JOIN facts f ON f.a = a.key AND f.b = b.key;\n\n-- range join\nJOIN bands ON value BETWEEN bands.low AND bands.high',
    clauses: [['CROSS JOIN', 'all pairs'], ['BETWEEN low AND high', 'a range condition, both ends included']],
    example: 'SELECT s.style, count(k.size) AS sizes_in_stock FROM shirts s LEFT JOIN stock k ON k.style = s.style GROUP BY s.style ORDER BY s.style',
    mistakes: [
      {
        id: 'partial-key', title: 'Joining on only part of the combination',
        why: 'Matching on style alone gives a Plain S quantity to Plain M as well.',
        wrong: 'SELECT s.style, z.size, k.qty FROM shirts s CROSS JOIN sizes z LEFT JOIN stock k ON k.style = s.style ORDER BY s.style, z.position',
        right: 'SELECT s.style, z.size, k.qty FROM shirts s CROSS JOIN sizes z LEFT JOIN stock k ON k.style = s.style AND k.size = z.size ORDER BY s.style, z.position',
      },
    ],
  }),
  lesson('relations', {
    id: 'many-to-many', title: 'Many-to-many relationships', after: ['cross-and-range', 'cardinality'], concepts: ['manymany'],
    objective: 'Cross a linking table without losing or multiplying rows by accident.',
    problem: 'A chef cooks several dishes and a dish is cooked by several chefs. Neither table can hold the link.',
    idea: [
      'A many-to-many relationship is stored in a third, linking table with one row per pair.',
      'Joining through it needs two joins: one to each side.',
      'The result has one row per pair, so a chef appears once for each dish. Count with care.',
      'To find pairs that share something, join the linking table to itself on the shared side.',
    ],
    tables: [chefs, dishes, cooks], data: kitchen,
    steps: [
      ['The linking table', 'Each row says that one chef cooks one dish.', 'SELECT * FROM cooks ORDER BY chef_id, dish_id'],
      ['Cross it', 'Two joins turn the ids into names.', 'SELECT c.chef, d.dish FROM cooks k JOIN chefs c ON c.id = k.chef_id JOIN dishes d ON d.id = k.dish_id ORDER BY c.chef, d.dish'],
      ['Who shares a dish', 'Two copies of the linking table, matched on the dish.', 'SELECT a.chef_id, b.chef_id AS other_id, a.dish_id FROM cooks a JOIN cooks b ON b.dish_id = a.dish_id AND a.chef_id < b.chef_id ORDER BY a.chef_id, other_id'],
    ],
    syntax: 'FROM link\nJOIN left_side  ON left_side.id  = link.left_id\nJOIN right_side ON right_side.id = link.right_id',
    clauses: [['link', 'one row for each related pair'], ['two ON conditions', 'one for each side']],
    example: 'SELECT d.dish, count(*) AS chefs FROM dishes d JOIN cooks k ON k.dish_id = d.id GROUP BY d.id, d.dish ORDER BY d.dish',
    mistakes: [
      {
        id: 'count-pairs', title: 'Counting pairs when you meant things',
        why: 'After joining, there is one row per chef and dish. count(*) counts those pairs; count(DISTINCT chef) counts chefs.',
        wrong: 'SELECT count(*) AS busy_chefs FROM chefs c JOIN cooks k ON k.chef_id = c.id',
        right: 'SELECT count(DISTINCT c.id) AS busy_chefs FROM chefs c JOIN cooks k ON k.chef_id = c.id',
      },
    ],
  }),
];

const staff = table('staff', 'id:i! name:t manager_id:i? salary:i office:t');
const office = world(
  [staff],
  ['the sample data', 'basic', { staff: '1,Ada,~,200,Pune;2,Bo,1,150,Pune;3,Cai,1,210,Oslo;4,Dee,2,150,Pune;5,Eko,2,170,Oslo' }],
  ['equal salaries and two people with no manager', 'ties nulls', { staff: '1,Fen,~,100,Lima;2,Gia,~,300,Lima;3,Hu,1,100,Lima;4,Ira,1,120,Kyiv;5,Jo,2,300,Lima;6,Kit,2,310,Kyiv' }],
  ['a three-level chain', 'one_to_many', { staff: '10,Lee,~,500,Cairo;11,Mia,10,400,Cairo;12,Ned,11,450,Cairo;13,Oma,12,450,Quito;14,Pat,11,100,Cairo' }],
);

const parcels = table('parcels', 'id:i! label:t weight:i');
const bands = table('bands', 'band:t low:i high:i fee:i');
const post = world(
  [parcels, bands],
  ['the sample data', 'basic', { parcels: '1,books,3;2,lamp,12;3,desk,40', bands: 'light,0,4,5;medium,5,19,9;heavy,20,99,20' }],
  ['weights exactly on band limits', 'boundary', { parcels: '1,pen,0;2,vase,4;3,rug,5;4,chair,19;5,sofa,20;6,piano,99', bands: 'light,0,4,5;medium,5,19,9;heavy,20,99,20' }],
  ['a weight no band covers and an unused band', 'unmatched_rows', { parcels: '1,kite,2;2,anvil,150;3,drum,7;4,bell,8', bands: 'light,0,4,6;medium,5,19,11;heavy,20,99,25' }],
);

const teams = table('teams', 'id:i! team:t');
const matches = table('matches', 'home_id:i away_id:i home_goals:i away_goals:i');
const league = world(
  [teams, matches],
  ['the sample data', 'basic', { teams: '1,Ants;2,Bees;3,Crows', matches: '1,2,2,0;2,1,1,1;3,1,0,3' }],
  ['no match played yet', 'empty', { teams: '4,Does;5,Elks', matches: '' }],
  ['every fixture played', 'one_to_many', { teams: '1,Foxes;2,Gulls;3,Hares', matches: '1,2,1,0;2,1,2,2;1,3,0,1;3,1,4,2;2,3,3,0;3,2,0,0' }],
);

const people = table('people', 'id:i! person:t');
const skills = table('skills', 'id:i! skill:t');
const has = table('has_skill', 'person_id:i skill_id:i');
const crewSkills = world(
  [people, skills, has],
  ['the sample data', 'basic', { people: '1,Ola;2,Pim;3,Raj', skills: '1,welding;2,wiring;3,painting', has_skill: '1,1;1,2;2,1;3,3' }],
  ['people who share two skills', 'duplicates', { people: '1,Sol;2,Tam;3,Uri;4,Vee', skills: '1,sewing;2,dyeing;3,cutting', has_skill: '1,1;1,2;2,1;2,2;3,2' }],
  ['a person and a skill with no link', 'unmatched_rows', { people: '5,Wen;6,Xia;7,Yon', skills: '7,baking;8,brewing;9,curing', has_skill: '5,7;6,7;7,7;5,8' }],
);

export const RELATION_EXERCISES = [
  ...build('relations', office, [
    {
      id: 'g-self-manager', role: 'guided', unit: 'self-join', level: 'easy', needs: 'selfjoin',
      title: "Everyone and their manager", ask: "List every person with their manager's name. People with no manager appear with NULL.",
      out: 'name manager',
      sql: 'SELECT e.name, m.name FROM staff e LEFT JOIN staff m ON m.id = e.manager_id',
      alt: 'SELECT name, (SELECT name FROM staff m WHERE m.id = e.manager_id) FROM staff e',
      wrong: [['SELECT e.name, m.name FROM staff e JOIN staff m ON m.id = e.manager_id', 'drops people with no manager'], ['SELECT e.name, m.name FROM staff e LEFT JOIN staff m ON m.manager_id = e.id', 'link reversed']],
      hints: ['The manager is also a row of the same table.', 'Use the table twice with two aliases, keeping every person.', 'FROM staff e LEFT JOIN staff m ON m.id = e....'],
      why: 'Two aliases give the table two roles; LEFT JOIN keeps people without a manager.',
    },
    {
      id: 'ind-self-earns-more', role: 'independent', unit: 'self-join', level: 'medium', needs: 'selfjoin',
      title: 'Paid more than the boss', ask: 'Find people who earn strictly more than their own manager.',
      out: 'name salary manager_salary',
      sql: 'SELECT e.name, e.salary, m.salary FROM staff e JOIN staff m ON m.id = e.manager_id WHERE e.salary > m.salary',
      alt: 'SELECT name, salary, (SELECT salary FROM staff m WHERE m.id = e.manager_id) FROM staff e WHERE salary > (SELECT salary FROM staff m WHERE m.id = e.manager_id)',
      wrong: [['SELECT e.name, e.salary, m.salary FROM staff e JOIN staff m ON m.id = e.manager_id WHERE e.salary >= m.salary', 'equal pay included'], ['SELECT e.name, e.salary, m.salary FROM staff e JOIN staff m ON e.id = m.manager_id WHERE e.salary > m.salary', 'compares managers with their reports']],
      hints: ['Each comparison involves two rows of the same table.', 'Join each person to their manager, then compare the two salaries.', 'JOIN staff m ON m.id = e.manager_id WHERE e.salary ... m.salary'],
      why: 'After the self join both salaries are on one row and can be compared.',
    },
    {
      id: 'ind-self-report-count', role: 'independent', unit: 'self-join', level: 'medium', needs: 'selfjoin',
      title: 'Size of each team', ask: 'For everyone who manages at least one person, show their name and number of direct reports.',
      out: 'manager reports',
      sql: 'SELECT m.name, count(*) FROM staff e JOIN staff m ON m.id = e.manager_id GROUP BY m.id, m.name',
      alt: 'SELECT name, (SELECT count(*) FROM staff e WHERE e.manager_id = m.id) FROM staff m WHERE id IN (SELECT manager_id FROM staff)',
      wrong: [['SELECT m.name, count(e.id) FROM staff m LEFT JOIN staff e ON e.manager_id = m.id GROUP BY m.id, m.name', 'includes people with no reports'], ['SELECT e.name, count(*) FROM staff e JOIN staff m ON m.id = e.manager_id GROUP BY e.id, e.name', 'groups by the report']],
      hints: ['Count rows that point at each person.', 'Join reports to managers and group by the manager.', 'GROUP BY m.id after joining e.manager_id to m.id'],
      why: 'Grouping the joined rows by manager counts direct reports.',
    },
    {
      id: 'm-self-same-office', role: 'mastery', unit: 'self-join', level: 'medium', needs: 'selfjoin',
      title: 'Pairs in one office', ask: 'List each pair of people who work in the same office and earn the same salary. Show each pair once, with the person who has the smaller id first.',
      out: 'first second office',
      sql: 'SELECT a.name, b.name, a.office FROM staff a JOIN staff b ON b.office = a.office AND b.salary = a.salary AND a.id < b.id',
      alt: 'SELECT a.name, b.name, a.office FROM staff a, staff b WHERE a.office = b.office AND a.salary = b.salary AND b.id > a.id',
      wrong: [['SELECT a.name, b.name, a.office FROM staff a JOIN staff b ON b.office = a.office AND b.salary = a.salary AND a.id <> b.id', 'each pair twice'], ['SELECT a.name, b.name, a.office FROM staff a JOIN staff b ON b.salary = a.salary AND a.id < b.id', 'ignores the office']],
      hints: ['A pair is two rows of the same table.', 'Join the table to itself on both shared values and keep only one direction.', 'ON same office AND same salary AND a.id < b.id'],
      why: 'The a.id < b.id condition removes self-pairs and mirrored pairs.',
    },
    {
      id: 'm-self-two-levels', role: 'mastery', unit: 'self-join', level: 'hard', needs: 'selfjoin',
      title: "The manager's manager", ask: "For people who have a manager's manager, show the person and that second-level manager.",
      out: 'name grand_manager',
      sql: 'SELECT e.name, g.name FROM staff e JOIN staff m ON m.id = e.manager_id JOIN staff g ON g.id = m.manager_id',
      alt: 'SELECT e.name, g.name FROM staff g, staff m, staff e WHERE m.manager_id = g.id AND e.manager_id = m.id',
      wrong: [['SELECT e.name, m.name FROM staff e JOIN staff m ON m.id = e.manager_id', 'only one level up'], ['SELECT e.name, g.name FROM staff e LEFT JOIN staff m ON m.id = e.manager_id LEFT JOIN staff g ON g.id = m.manager_id', 'keeps people without a second level']],
      hints: ['Go up the chain twice.', 'Use the table three times: person, manager, manager above.', 'JOIN staff m ON ... JOIN staff g ON g.id = m.manager_id'],
      why: 'Each extra level is one more self join.',
    },
    {
      id: 'r-self-office-gap', role: 'review', unit: 'self-join', level: 'medium', needs: 'selfjoin',
      title: 'Managed from elsewhere', ask: "Find people whose manager works in a different office. Show the person, their office and the manager's office.",
      out: 'name office manager_office',
      sql: 'SELECT e.name, e.office, m.office FROM staff e JOIN staff m ON m.id = e.manager_id WHERE e.office <> m.office',
      alt: 'SELECT e.name, e.office, m.office FROM staff m JOIN staff e ON e.manager_id = m.id AND NOT e.office = m.office',
      wrong: [['SELECT e.name, e.office, m.office FROM staff e JOIN staff m ON m.id = e.manager_id', 'does not compare offices'], ['SELECT DISTINCT e.name, e.office, m.office FROM staff e JOIN staff m ON m.office <> e.office', 'compares with everyone, not the manager']],
      hints: ['Two rows must be compared: a person and one specific other row.', 'Join to the manager row, then filter on the two offices.', 'JOIN ... ON m.id = e.manager_id WHERE e.office <> m.office'],
      why: 'The join picks the right comparison row; WHERE keeps the mismatches.',
    },
  ]),
  ...build('relations', post, [
    {
      id: 'g-range-fee', role: 'guided', unit: 'cross-and-range', level: 'easy', needs: 'rangejoin',
      title: 'Postage for each parcel', ask: 'Each band covers weights from low to high, both included. Show each parcel that falls in a band with its band and fee.',
      out: 'label band fee',
      sql: 'SELECT p.label, b.band, b.fee FROM parcels p JOIN bands b ON p.weight BETWEEN b.low AND b.high',
      alt: 'SELECT p.label, b.band, b.fee FROM bands b JOIN parcels p ON p.weight >= b.low AND p.weight <= b.high',
      wrong: [['SELECT p.label, b.band, b.fee FROM parcels p JOIN bands b ON p.weight > b.low AND p.weight < b.high', 'band limits excluded'], ['SELECT p.label, b.band, b.fee FROM parcels p JOIN bands b ON p.weight >= b.low', 'upper limit forgotten']],
      hints: ['No column of one table equals a column of the other.', 'Join on a range condition.', 'ON p.weight BETWEEN b... AND b...'],
      why: 'The join condition tests whether the weight lies inside the band.',
    },
    {
      id: 'ind-range-band-count', role: 'independent', unit: 'cross-and-range', level: 'medium', needs: 'rangejoin',
      title: 'Parcels per band', ask: 'For every band, count the parcels that fall in it, including bands with none.',
      out: 'band parcels',
      sql: 'SELECT b.band, count(p.id) FROM bands b LEFT JOIN parcels p ON p.weight BETWEEN b.low AND b.high GROUP BY b.band',
      alt: 'SELECT band, (SELECT count(*) FROM parcels p WHERE p.weight >= b.low AND p.weight <= b.high) FROM bands b',
      wrong: [['SELECT b.band, count(*) FROM bands b LEFT JOIN parcels p ON p.weight BETWEEN b.low AND b.high GROUP BY b.band', 'empty band counted as one'], ['SELECT b.band, count(p.id) FROM bands b JOIN parcels p ON p.weight BETWEEN b.low AND b.high GROUP BY b.band', 'empty bands missing']],
      hints: ['Start from the table whose every row must appear.', 'LEFT JOIN on the range and count a column of the parcel side.', 'FROM bands LEFT JOIN parcels ON weight BETWEEN ... GROUP BY band'],
      why: 'Keeping all bands and counting the parcel key gives zero for empty bands.',
    },
  ]),
  ...build('relations', league, [
    {
      id: 'g-cross-fixtures', role: 'guided', unit: 'cross-and-range', level: 'easy', needs: 'crossjoin selfjoin',
      title: 'Full fixture list', ask: 'Every team plays every other team once at home. List all home and away pairs.',
      out: 'home away',
      sql: 'SELECT h.team, a.team FROM teams h CROSS JOIN teams a WHERE h.id <> a.id',
      alt: 'SELECT h.team, a.team FROM teams h JOIN teams a ON a.id <> h.id',
      wrong: [['SELECT h.team, a.team FROM teams h CROSS JOIN teams a', 'teams play themselves'], ['SELECT h.team, a.team FROM teams h JOIN teams a ON h.id < a.id', 'only one direction']],
      hints: ['All ordered pairs of rows from one table.', 'Combine the table with itself and remove one kind of pair.', 'FROM teams h CROSS JOIN teams a WHERE h.id ... a.id'],
      why: 'A cross join makes all pairs; excluding equal ids removes self-matches.',
    },
    {
      id: 'ind-cross-unplayed', role: 'independent', unit: 'cross-and-range', level: 'hard', needs: 'crossjoin selfjoin',
      title: 'Fixtures still to play', ask: 'Each team should play every other team once at home. List the home and away pairs that have not been played.',
      out: 'home away',
      sql: 'SELECT h.team, a.team FROM teams h JOIN teams a ON a.id <> h.id LEFT JOIN matches m ON m.home_id = h.id AND m.away_id = a.id WHERE m.home_id IS NULL',
      alt: 'SELECT h.team, a.team FROM teams h, teams a WHERE h.id <> a.id AND NOT EXISTS (SELECT 1 FROM matches m WHERE m.home_id = h.id AND m.away_id = a.id)',
      wrong: [['SELECT h.team, a.team FROM teams h JOIN teams a ON a.id <> h.id LEFT JOIN matches m ON m.home_id = h.id WHERE m.home_id IS NULL', 'matches on the home team only'], ['SELECT h.team, a.team FROM teams h JOIN teams a ON h.id < a.id LEFT JOIN matches m ON m.home_id = h.id AND m.away_id = a.id WHERE m.home_id IS NULL', 'only one direction checked']],
      hints: ['Missing rows cannot be selected from the matches table alone.', 'Build every expected pair first, then keep those with no matching match.', 'All pairs LEFT JOIN matches on both ids WHERE ... IS NULL'],
      why: 'Generate what should exist, then subtract what does exist.',
    },
    {
      id: 'm-cross-home-goals', role: 'mastery', unit: 'cross-and-range', level: 'hard', needs: 'crossjoin selfjoin',
      title: 'Results grid', ask: "For every ordered pair of different teams, show home, away and the score as text like '2-0', or 'not played'.",
      out: 'home away score',
      sql: "SELECT h.team, a.team, COALESCE(m.home_goals || '-' || m.away_goals, 'not played') FROM teams h JOIN teams a ON a.id <> h.id LEFT JOIN matches m ON m.home_id = h.id AND m.away_id = a.id",
      alt: "SELECT h.team, a.team, CASE WHEN EXISTS (SELECT 1 FROM matches m WHERE m.home_id = h.id AND m.away_id = a.id) THEN (SELECT home_goals || '-' || away_goals FROM matches m WHERE m.home_id = h.id AND m.away_id = a.id) ELSE 'not played' END FROM teams h, teams a WHERE h.id <> a.id",
      wrong: [["SELECT h.team, a.team, m.home_goals || '-' || m.away_goals FROM matches m JOIN teams h ON h.id = m.home_id JOIN teams a ON a.id = m.away_id", 'unplayed pairs missing'], ["SELECT h.team, a.team, COALESCE(m.home_goals || '-' || m.away_goals, 'not played') FROM teams h JOIN teams a ON a.id <> h.id LEFT JOIN matches m ON m.home_id = h.id", 'matches the home team only']],
      hints: ['The grid must contain pairs that have no data.', 'All pairs first, then attach results on both ids.', "pairs LEFT JOIN matches ... COALESCE(..., 'not played')"],
      why: 'The cross product is the skeleton; the matches fill it where they exist.',
    },
    {
      id: 'r-cross-never-met', role: 'review', unit: 'cross-and-range', level: 'hard', needs: 'crossjoin selfjoin',
      title: 'Teams that never met', ask: 'List pairs of teams with no match between them in either direction. Show each pair once, smaller team id first.',
      out: 'first second',
      sql: 'SELECT a.team, b.team FROM teams a JOIN teams b ON a.id < b.id WHERE NOT EXISTS (SELECT 1 FROM matches m WHERE (m.home_id = a.id AND m.away_id = b.id) OR (m.home_id = b.id AND m.away_id = a.id))',
      alt: 'SELECT a.team, b.team FROM teams a JOIN teams b ON a.id < b.id LEFT JOIN matches m ON min(m.home_id, m.away_id) = a.id AND max(m.home_id, m.away_id) = b.id WHERE m.home_id IS NULL',
      wrong: [['SELECT a.team, b.team FROM teams a JOIN teams b ON a.id < b.id LEFT JOIN matches m ON m.home_id = a.id AND m.away_id = b.id WHERE m.home_id IS NULL', 'checks one direction'], ['SELECT a.team, b.team FROM teams a JOIN teams b ON a.id <> b.id WHERE NOT EXISTS (SELECT 1 FROM matches m WHERE (m.home_id = a.id AND m.away_id = b.id) OR (m.home_id = b.id AND m.away_id = a.id))', 'each pair twice']],
      hints: ['A meeting can be recorded two ways round.', 'Build each pair once and check both directions for absence.', 'a.id < b.id, then no match with (a,b) or (b,a)'],
      why: 'Unordered pairs need both orientations of the match to be absent.',
    },
  ]),
  ...build('relations', crewSkills, [
    {
      id: 'g-many-list', role: 'guided', unit: 'many-to-many', level: 'easy', needs: 'manymany',
      title: 'Who can do what', ask: 'List every person with each skill they have.',
      out: 'person skill',
      sql: 'SELECT p.person, s.skill FROM has_skill h JOIN people p ON p.id = h.person_id JOIN skills s ON s.id = h.skill_id',
      alt: 'SELECT person, skill FROM people p, has_skill h, skills s WHERE p.id = h.person_id AND s.id = h.skill_id',
      wrong: [['SELECT p.person, s.skill FROM people p, skills s', 'every combination'], ['SELECT p.person, s.skill FROM people p JOIN skills s ON s.id = p.id', 'skips the link table']],
      hints: ['The link between people and skills is stored in its own table.', 'Join the link table to both sides.', 'FROM has_skill h JOIN people p ON ... JOIN skills s ON ...'],
      why: 'The linking table holds one row per person and skill.',
    },
    {
      id: 'ind-many-shared', role: 'independent', unit: 'many-to-many', level: 'hard', needs: 'manymany',
      title: 'Shared skills', ask: 'For each pair of people who share at least one skill, show both names (smaller id first) and how many skills they share.',
      out: 'first second shared',
      sql: 'SELECT p.person, q.person, count(*) FROM has_skill a JOIN has_skill b ON b.skill_id = a.skill_id AND a.person_id < b.person_id JOIN people p ON p.id = a.person_id JOIN people q ON q.id = b.person_id GROUP BY a.person_id, b.person_id, p.person, q.person',
      alt: 'SELECT p.person, q.person, (SELECT count(*) FROM has_skill a WHERE a.person_id = p.id AND a.skill_id IN (SELECT skill_id FROM has_skill WHERE person_id = q.id)) AS n FROM people p JOIN people q ON p.id < q.id WHERE n > 0',
      wrong: [['SELECT DISTINCT p.person, q.person, 1 FROM has_skill a JOIN has_skill b ON b.skill_id = a.skill_id AND a.person_id < b.person_id JOIN people p ON p.id = a.person_id JOIN people q ON q.id = b.person_id', 'does not count shared skills'], ['SELECT p.person, q.person, count(*) FROM has_skill a JOIN has_skill b ON b.skill_id = a.skill_id AND a.person_id <> b.person_id JOIN people p ON p.id = a.person_id JOIN people q ON q.id = b.person_id GROUP BY a.person_id, b.person_id, p.person, q.person', 'each pair twice']],
      hints: ['Two people are linked through a skill they both have.', 'Join the link table to itself on the skill, then group by the pair.', 'has_skill a JOIN has_skill b ON same skill AND a.person_id < b.person_id GROUP BY both'],
      why: 'Each joined row is one shared skill of one pair.',
    },
    {
      id: 'm-many-coverage', role: 'mastery', unit: 'many-to-many', level: 'medium', needs: 'manymany',
      title: 'Skill coverage', ask: 'For every skill, show how many people have it, including skills nobody has.',
      out: 'skill people',
      sql: 'SELECT s.skill, count(h.person_id) FROM skills s LEFT JOIN has_skill h ON h.skill_id = s.id GROUP BY s.id, s.skill',
      alt: 'SELECT skill, (SELECT count(*) FROM has_skill h WHERE h.skill_id = s.id) FROM skills s',
      wrong: [['SELECT s.skill, count(*) FROM skills s LEFT JOIN has_skill h ON h.skill_id = s.id GROUP BY s.id, s.skill', 'unused skill counted once'], ['SELECT s.skill, count(h.person_id) FROM skills s JOIN has_skill h ON h.skill_id = s.id GROUP BY s.id, s.skill', 'unused skills missing']],
      hints: ['Every skill must appear, used or not.', 'Start from skills, keep all, and count the link rows.', 'skills LEFT JOIN has_skill ... count(h....) GROUP BY s.id'],
      why: 'Only one side of the many-to-many is needed to count links.',
    },
    {
      id: 'r-many-multi', role: 'review', unit: 'many-to-many', level: 'medium', needs: 'manymany',
      title: 'People with several skills', ask: 'Show people who have two or more skills, with the number of skills.',
      out: 'person skills',
      sql: 'SELECT p.person, count(*) FROM people p JOIN has_skill h ON h.person_id = p.id GROUP BY p.id, p.person HAVING count(*) >= 2',
      alt: 'SELECT person, n FROM people p JOIN (SELECT person_id, count(*) AS n FROM has_skill GROUP BY person_id) c ON c.person_id = p.id WHERE n > 1',
      wrong: [['SELECT p.person, count(*) FROM people p JOIN has_skill h ON h.person_id = p.id GROUP BY p.id, p.person', 'includes single-skill people'], ['SELECT p.person, count(*) FROM people p JOIN has_skill h ON h.skill_id = p.id GROUP BY p.id, p.person HAVING count(*) >= 2', 'joins on the wrong key']],
      hints: ['Count link rows for each person.', 'Group by person and filter the groups.', 'GROUP BY p.id HAVING count(*) ...'],
      why: 'HAVING filters on the number of linked rows.',
    },
  ]),
];
