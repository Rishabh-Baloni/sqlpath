/**
 * Placement questions. They are separate from practice and from the reserved
 * challenges, so the diagnostic can never use those up.
 */
import { exercise, table } from './author';
import type { AreaId, ConceptId } from './curriculum';
import type { AuthoredCell, Exercise, Table, TableData } from './types';

type Rows = AuthoredCell[][];

interface Base {
  id: string;
  area: AreaId;
  concepts: ConceptId[];
}

export type DiagnosticItem = Base &
  (
    | { format: 'write'; exercise: Exercise }
    /** Which result does this query give? Options are result tables, verified by running. */
    | { format: 'predict'; question: string; tables: Table[]; data: TableData; sql: string; options: Rows[]; answer: number }
    /** Which replacement gives the wanted result? Options are queries, verified by running. */
    | { format: 'fix'; question: string; tables: Table[]; data: TableData; sql: string; wanted: Rows; options: string[]; answer: number }
  );

export interface Ladder {
  area: AreaId;
  /** Easiest first. */
  levels: [string, string, string];
  /** Smaller question asked after missing the item, to narrow down the cause. */
  probes: Record<string, string>;
}

const write = (area: AreaId, concepts: ConceptId[], e: Exercise): DiagnosticItem => ({
  id: e.id, area, concepts, format: 'write', exercise: { ...e, concepts },
});

const pets = table('pets', 'id:i! name:t kind:t age:i');
const pt = (rows: Rows) => ({ pets: rows });
const f1 = write('filtering', ['comparison', 'logic'], exercise({
  id: 'dq-filter-basic', role: 'diagnostic', area: 'filtering', unit: 'where', skills: ['F2'], difficulty: 'easy',
  title: 'Older cats', prompt: 'List the names of pets that are cats and older than 3.', rules: ['Return the name only.'],
  tables: [pets], columns: 'name',
  cases: [
    { label: 'the sample data', tags: 'basic', data: pt([[1, 'Miso', 'cat', 5], [2, 'Rex', 'dog', 7], [3, 'Pip', 'cat', 2]]), expected: [['Miso']] },
    { label: 'an age of exactly 3', tags: 'boundary', data: pt([[1, 'A', 'cat', 3], [2, 'B', 'cat', 4]]), expected: [['B']] },
    { label: 'old animals of other kinds', tags: 'logic', data: pt([[1, 'C', 'dog', 9], [2, 'D', 'cat', 1], [3, 'E', 'cat', 8]]), expected: [['E']] },
  ],
  reference: "SELECT name FROM pets WHERE kind = 'cat' AND age > 3",
  wrong: [["SELECT name FROM pets WHERE kind = 'cat' AND age >= 3", 'boundary'], ["SELECT name FROM pets WHERE kind = 'cat' OR age > 3", 'OR instead of AND']],
  explanation: 'Both conditions must hold, and "older than" excludes the number itself.',
}));

const jobs = table('jobs', 'id:i! title:t closed_on:t? owner:t?');
const jb = (rows: Rows) => ({ jobs: rows });
const f2 = write('filtering', ['nulls', 'logic'], exercise({
  id: 'dq-filter-null', role: 'diagnostic', area: 'filtering', unit: 'nulls', skills: ['F2'], difficulty: 'medium',
  title: 'Open jobs without an owner', prompt: 'A job is open while it has no closing date. List the titles of open jobs that also have no owner recorded.', rules: ['Missing values are stored as NULL.'],
  tables: [jobs], columns: 'title',
  cases: [
    { label: 'the sample data', tags: 'basic', data: jb([[1, 'Paint', null, null], [2, 'Sweep', null, 'Kai'], [3, 'Fix', '2025-01-02', null]]), expected: [['Paint']] },
    { label: 'an empty owner text', tags: 'nulls', data: jb([[1, 'Oil', null, ''], [2, 'Saw', null, null]]), expected: [['Saw']] },
    { label: 'nothing qualifies', tags: 'empty', data: jb([[1, 'Mow', '2025-03-03', 'Lee']]), expected: [] },
  ],
  reference: 'SELECT title FROM jobs WHERE closed_on IS NULL AND owner IS NULL',
  wrong: [['SELECT title FROM jobs WHERE closed_on = NULL AND owner = NULL', '= NULL'], ['SELECT title FROM jobs WHERE closed_on IS NULL OR owner IS NULL', 'OR instead of AND']],
  explanation: 'Missing values are tested with IS NULL.',
}));

const films = table('films', 'id:i! title:t genre:t year:i');
const fm = (rows: Rows) => ({ films: rows });
const f3 = write('filtering', ['precedence', 'logic', 'sorting'], exercise({
  id: 'dq-filter-order', role: 'diagnostic', area: 'filtering', unit: 'sorting', skills: ['F2', 'F1'], difficulty: 'hard',
  title: 'Recent comedies and dramas', prompt: 'List the titles of comedies and dramas released after 2010, newest first.', rules: ['Return the title only.', 'Films from the same year are listed alphabetically.'],
  tables: [films], columns: 'title', orderBy: [0],
  cases: [
    { label: 'the sample data', tags: 'basic', data: fm([[1, 'Ash', 'drama', 2012], [2, 'Bay', 'comedy', 2020], [3, 'Cod', 'horror', 2021]]), expected: [['Bay'], ['Ash']] },
    { label: 'old films of both genres', tags: 'logic', data: fm([[1, 'Dew', 'comedy', 1999], [2, 'Elk', 'drama', 2001], [3, 'Fig', 'drama', 2015]]), expected: [['Fig']] },
    { label: 'two films from one year', tags: 'ties', data: fm([[1, 'Hat', 'drama', 2019], [2, 'Gum', 'comedy', 2019], [3, 'Ivy', 'drama', 2022]]), expected: [['Ivy'], ['Gum'], ['Hat']] },
  ],
  reference: "SELECT title FROM films WHERE (genre = 'comedy' OR genre = 'drama') AND year > 2010 ORDER BY year DESC, title",
  wrong: [["SELECT title FROM films WHERE genre = 'comedy' OR genre = 'drama' AND year > 2010 ORDER BY year DESC, title", 'missing parentheses'], ["SELECT title FROM films WHERE genre IN ('comedy', 'drama') AND year > 2010 ORDER BY year, title", 'oldest first']],
  explanation: 'The year rule must apply to both genres; ORDER BY year DESC puts the newest first.',
}));

const marks = table('marks', 'id:i! pupil:t score:i?');
const markData = { marks: [[1, 'Ana', 5], [2, 'Ben', null], [3, 'Cy', 8]] };
const fNull: DiagnosticItem = {
  id: 'dp-null-compare', area: 'filtering', concepts: ['nulls'], format: 'predict',
  question: 'Ben has no score (NULL). What does this query return?', tables: [marks], data: markData,
  sql: 'SELECT pupil FROM marks WHERE score <> 5',
  options: [[['Ben'], ['Cy']], [['Cy']], [['Ana'], ['Cy']]], answer: 1,
};
const fOr: DiagnosticItem = {
  id: 'dp-and-or', area: 'filtering', concepts: ['precedence'], format: 'predict',
  question: 'What does this query return?', tables: [marks], data: markData,
  sql: "SELECT pupil FROM marks WHERE pupil = 'Ana' OR pupil = 'Cy' AND score > 6",
  options: [[['Cy']], [['Ana'], ['Cy']], [['Ana']]], answer: 1,
};

const calls = table('calls', 'id:i! agent:t seconds:i?');
const callData = { calls: [[1, 'Mo', 30], [2, 'Mo', null], [3, 'Nia', 50]] };
const a1: DiagnosticItem = {
  id: 'dp-count', area: 'aggregation', concepts: ['counting', 'aggnulls'], format: 'predict',
  question: 'One duration is missing. What does this query return? (columns: all calls, calls with a duration)', tables: [calls], data: callData,
  sql: 'SELECT COUNT(*), COUNT(seconds) FROM calls',
  options: [[[3, 3]], [[3, 2]], [[2, 2]]], answer: 1,
};

const sales = table('sales', 'id:i! shop:t amount:i');
const sl = (rows: Rows) => ({ sales: rows });
const a2 = write('aggregation', ['grouping', 'aggregates'], exercise({
  id: 'dq-agg-group', role: 'diagnostic', area: 'aggregation', unit: 'group-by', skills: ['A1'], difficulty: 'medium',
  title: 'Takings per shop', prompt: 'Report each shop with the total of its sale amounts.', rules: ['Return shop, then total.'],
  tables: [sales], columns: 'shop total',
  cases: [
    { label: 'the sample data', tags: 'basic', data: sl([[1, 'Pier', 10], [2, 'Pier', 15], [3, 'Hill', 7]]), expected: [['Pier', 25], ['Hill', 7]] },
    { label: 'equal amounts', tags: 'duplicates', data: sl([[1, 'Dock', 4], [2, 'Dock', 4]]), expected: [['Dock', 8]] },
    { label: 'one sale per shop', tags: 'boundary', data: sl([[1, 'A', 1], [2, 'B', 2]]), expected: [['A', 1], ['B', 2]] },
  ],
  reference: 'SELECT shop, SUM(amount) FROM sales GROUP BY shop',
  wrong: [['SELECT shop, SUM(amount) FROM sales', 'no GROUP BY'], ['SELECT shop, COUNT(amount) FROM sales GROUP BY shop', 'counts instead of adding']],
  explanation: 'GROUP BY gives one row per shop and SUM adds within it.',
}));

const enrol = table('enrolments', 'id:i! course:t paid:i');
const en = (rows: Rows) => ({ enrolments: rows });
const a3 = write('aggregation', ['having', 'grouping', 'counting'], exercise({
  id: 'dq-agg-having', role: 'diagnostic', area: 'aggregation', unit: 'having', skills: ['A2'], difficulty: 'hard',
  title: 'Courses with enough payers', prompt: 'List courses that have at least two paid enrolments (paid = 1), with that number.', rules: ['Return course, then number of paid enrolments.'],
  tables: [enrol], columns: 'course paid_count',
  cases: [
    { label: 'the sample data', tags: 'basic', data: en([[1, 'Art', 1], [2, 'Art', 1], [3, 'Art', 0], [4, 'Bio', 1]]), expected: [['Art', 2]] },
    { label: 'unpaid enrolments only', tags: 'filtering', data: en([[1, 'Geo', 0], [2, 'Geo', 0], [3, 'Law', 1], [4, 'Law', 1], [5, 'Law', 1]]), expected: [['Law', 3]] },
    { label: 'one paid and many unpaid', tags: 'boundary', data: en([[1, 'Mus', 1], [2, 'Mus', 0], [3, 'Mus', 0], [4, 'Pe', 1], [5, 'Pe', 1]]), expected: [['Pe', 2]] },
  ],
  reference: 'SELECT course, COUNT(*) FROM enrolments WHERE paid = 1 GROUP BY course HAVING COUNT(*) >= 2',
  wrong: [['SELECT course, COUNT(*) FROM enrolments GROUP BY course HAVING COUNT(*) >= 2', 'unpaid counted'], ['SELECT course, COUNT(*) FROM enrolments WHERE paid = 1 GROUP BY course', 'groups not filtered']],
  explanation: 'WHERE keeps paid rows; HAVING keeps courses with at least two of them.',
}));

const aHaving: DiagnosticItem = {
  id: 'dp-having-fix', area: 'aggregation', concepts: ['having'], format: 'fix',
  question: 'This query should list agents with more than one call, but SQLite rejects it. Which replacement works?', tables: [calls], data: callData,
  sql: 'SELECT agent FROM calls WHERE COUNT(*) > 1 GROUP BY agent',
  wanted: [['Mo']],
  options: ['SELECT agent FROM calls GROUP BY agent HAVING COUNT(*) > 1', 'SELECT agent FROM calls WHERE id > 1 GROUP BY agent', 'SELECT agent FROM calls GROUP BY agent'],
  answer: 0,
};

const cities = table('cities', 'id:i! city:t');
const people = table('people', 'id:i! name:t city_id:i?');
const cp = (c: Rows, p: Rows) => ({ cities: c, people: p });
const j1 = write('joins', ['inner', 'keys'], exercise({
  id: 'dq-join-inner', role: 'diagnostic', area: 'joins', unit: 'inner-join', skills: ['J1'], difficulty: 'easy',
  title: 'People and their cities', prompt: 'List each person who has a city, with the city name.', rules: ['Return name, then city.'],
  tables: [cities, people], columns: 'name city',
  cases: [
    { label: 'the sample data', tags: 'basic', data: cp([[1, 'Oslo'], [2, 'Lima']], [[1, 'Ada', 2], [2, 'Bo', 1]]), expected: [['Ada', 'Lima'], ['Bo', 'Oslo']] },
    { label: 'a person without a city', tags: 'unmatched_rows', data: cp([[7, 'Pune']], [[1, 'Cai', 7], [2, 'Dee', null]]), expected: [['Cai', 'Pune']] },
    { label: 'a city with several people', tags: 'one_to_many', data: cp([[3, 'Kyiv'], [1, 'Bern']], [[1, 'Eli', 3], [2, 'Fay', 3]]), expected: [['Eli', 'Kyiv'], ['Fay', 'Kyiv']] },
  ],
  reference: 'SELECT p.name, c.city FROM people p JOIN cities c ON c.id = p.city_id',
  wrong: [['SELECT p.name, c.city FROM people p JOIN cities c ON c.id = p.id', 'wrong key'], ['SELECT p.name, c.city FROM people p, cities c', 'no condition']],
  explanation: 'Match the foreign key people.city_id to cities.id.',
}));

const j2 = write('joins', ['outer'], exercise({
  id: 'dq-join-left', role: 'diagnostic', area: 'joins', unit: 'left-join', skills: ['J2'], difficulty: 'medium',
  title: 'Residents per city', prompt: 'Report every city with the number of people living in it, including cities with nobody.', rules: ['Return city, then number of people.'],
  tables: [cities, people], columns: 'city residents',
  cases: [
    { label: 'the sample data', tags: 'basic unmatched_rows', data: cp([[1, 'Oslo'], [2, 'Lima']], [[1, 'Ada', 1], [2, 'Bo', 1]]), expected: [['Oslo', 2], ['Lima', 0]] },
    { label: 'nobody anywhere', tags: 'empty', data: cp([[1, 'Pune']], []), expected: [['Pune', 0]] },
    { label: 'a person without a city', tags: 'nulls', data: cp([[1, 'Kyiv']], [[1, 'Eli', 1], [2, 'Fay', null]]), expected: [['Kyiv', 1]] },
  ],
  reference: 'SELECT c.city, COUNT(p.id) FROM cities c LEFT JOIN people p ON p.city_id = c.id GROUP BY c.id, c.city',
  wrong: [['SELECT c.city, COUNT(p.id) FROM cities c JOIN people p ON p.city_id = c.id GROUP BY c.id', 'drops empty cities'], ['SELECT c.city, COUNT(*) FROM cities c LEFT JOIN people p ON p.city_id = c.id GROUP BY c.id', 'counts the empty row']],
  explanation: 'LEFT JOIN keeps every city, and counting a people column gives 0 where nobody matched.',
}));

const shelves = table('shelves', 'id:i! shelf:t');
const items = table('items', 'id:i! shelf_id:i colour:t');
const si = (s: Rows, i: Rows) => ({ shelves: s, items: i });
const j3 = write('joins', ['onwhere', 'outer'], exercise({
  id: 'dq-join-on', role: 'diagnostic', area: 'joins', unit: 'on-where', skills: ['J2'], difficulty: 'hard',
  title: 'Red items per shelf', prompt: "Report every shelf with the number of 'red' items on it.", rules: ['Return shelf, then number of red items.', 'Shelves with none show 0.'],
  tables: [shelves, items], columns: 'shelf red_items',
  cases: [
    { label: 'the sample data', tags: 'basic', data: si([[1, 'top'], [2, 'low']], [[1, 1, 'red'], [2, 2, 'blue']]), expected: [['top', 1], ['low', 0]] },
    { label: 'an empty shelf', tags: 'unmatched_rows', data: si([[1, 'a'], [2, 'b']], [[1, 1, 'red'], [2, 1, 'red']]), expected: [['a', 2], ['b', 0]] },
    { label: 'no red items at all', tags: 'zero', data: si([[1, 'c']], [[1, 1, 'blue']]), expected: [['c', 0]] },
  ],
  reference: "SELECT s.shelf, COUNT(i.id) FROM shelves s LEFT JOIN items i ON i.shelf_id = s.id AND i.colour = 'red' GROUP BY s.id, s.shelf",
  wrong: [["SELECT s.shelf, COUNT(i.id) FROM shelves s LEFT JOIN items i ON i.shelf_id = s.id WHERE i.colour = 'red' GROUP BY s.id", 'WHERE drops shelves'], ['SELECT s.shelf, COUNT(i.id) FROM shelves s LEFT JOIN items i ON i.shelf_id = s.id GROUP BY s.id', 'colour ignored']],
  explanation: 'The colour test belongs in ON so that shelves without red items remain.',
}));

const teams = table('teams', 'id:i! team:t');
const members = table('members', 'id:i! team_id:i name:t');
const teamData = { teams: [[1, 'Red'], [2, 'Blue']], members: [[1, 1, 'Gus'], [2, 1, 'Hal']] };
const jRows: DiagnosticItem = {
  id: 'dp-left-rows', area: 'joins', concepts: ['outer', 'cardinality'], format: 'predict',
  question: 'The Blue team has no members. What does this query return?', tables: [teams, members], data: teamData,
  sql: 'SELECT t.team, m.name FROM teams t LEFT JOIN members m ON m.team_id = t.id',
  options: [[['Red', 'Gus'], ['Red', 'Hal']], [['Red', 'Gus'], ['Red', 'Hal'], ['Blue', null]], [['Red', 'Gus'], ['Blue', null]]], answer: 1,
};
const jFix: DiagnosticItem = {
  id: 'dp-on-fix', area: 'joins', concepts: ['onwhere'], format: 'fix',
  question: "Every team should appear, with its member called Gus if it has one. This query loses the Blue team. Which replacement works?", tables: [teams, members], data: teamData,
  sql: "SELECT t.team, m.name FROM teams t LEFT JOIN members m ON m.team_id = t.id WHERE m.name = 'Gus'",
  wanted: [['Red', 'Gus'], ['Blue', null]],
  options: [
    "SELECT t.team, m.name FROM teams t JOIN members m ON m.team_id = t.id AND m.name = 'Gus'",
    "SELECT t.team, m.name FROM teams t LEFT JOIN members m ON m.team_id = t.id AND m.name = 'Gus'",
    "SELECT t.team, m.name FROM members m LEFT JOIN teams t ON m.team_id = t.id AND m.name = 'Gus'",
  ],
  answer: 1,
};

export const DIAGNOSTIC: DiagnosticItem[] = [f1, f2, f3, fNull, fOr, a1, a2, a3, aHaving, j1, j2, j3, jRows, jFix];

export const LADDERS: Ladder[] = [
  { area: 'filtering', levels: [f1.id, f2.id, f3.id], probes: { [f2.id]: fNull.id, [f3.id]: fOr.id } },
  { area: 'aggregation', levels: [a1.id, a2.id, a3.id], probes: { [a3.id]: aHaving.id } },
  { area: 'joins', levels: [j1.id, j2.id, j3.id], probes: { [j2.id]: jRows.id, [j3.id]: jFix.id } },
];
