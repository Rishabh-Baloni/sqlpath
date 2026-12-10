import { exercise, table, type Draft } from '../author';
import type { AuthoredCell, Exercise } from '../types';

type Shared = Pick<Draft, 'area' | 'skills'>;
const f1: Shared = { area: 'filtering', skills: ['F1'] };
const f2: Shared = { area: 'filtering', skills: ['F2'] };

const books = table('books', 'id:i! title:t author:t year:i price:i');
const b = (rows: AuthoredCell[][]) => ({ books: rows });

const selectGuided = exercise({
  ...f1, id: 'g-select-price-list', role: 'guided', unit: 'select-basics', difficulty: 'easy',
  title: 'A short price list',
  prompt: 'The shop wants a list showing only each book title and its price. The price column must be headed cost.',
  rules: ['Columns must be named title and cost, in that order.'],
  tables: [books], columns: 'title cost', names: true,
  cases: [
    { label: 'the sample data', tags: 'basic', data: b([[1, 'Tides', 'Ruiz', 2001, 12], [2, 'Orbit', 'Shah', 2015, 20]]), expected: [['Tides', 12], ['Orbit', 20]] },
    { label: 'two books with the same price', tags: 'duplicates', data: b([[1, 'Reed', 'Kale', 1999, 9], [2, 'Moss', 'Kale', 1999, 9]]), expected: [['Reed', 9], ['Moss', 9]] },
    { label: 'a single book', tags: 'boundary', data: b([[7, 'Alone', 'Iyer', 2020, 31]]), expected: [['Alone', 31]] },
  ],
  reference: 'SELECT title, price AS cost FROM books',
  alternatives: ['SELECT b.title, b.price cost FROM books AS b'],
  wrong: [
    ['SELECT title, price FROM books', 'alias missing'],
    ['SELECT * FROM books', 'returns every column'],
    ['SELECT title, year AS cost FROM books', 'wrong column'],
  ],
  hints: ['You need two of the five columns, and one of them under a different heading.', 'List column names after SELECT; AS renames a column in the result.', 'SELECT first_column, second_column AS new_name FROM the_table'],
  explanation: 'SELECT chooses columns in the order written, and AS changes only the heading in the result, not the stored table.',
});

const tickets = table('tickets', 'id:i! priority:i status:t channel:t');
const t = (rows: AuthoredCell[][]) => ({ tickets: rows });

const whereGuided = exercise({
  ...f2, id: 'g-where-urgent-tickets', role: 'guided', unit: 'where', difficulty: 'easy',
  title: 'Urgent open tickets',
  prompt: "Find the ids of tickets whose priority is 1 or 2 and whose status is not 'closed'.",
  rules: ['Return the id only.'],
  tables: [tickets], columns: 'id',
  cases: [
    { label: 'the sample data', tags: 'basic', data: t([[1, 1, 'open', 'mail'], [2, 3, 'open', 'phone'], [3, 2, 'closed', 'mail'], [4, 2, 'waiting', 'chat']]), expected: [[1], [4]] },
    { label: 'closed tickets of both priorities', tags: 'logic', data: t([[1, 1, 'closed', 'mail'], [2, 2, 'closed', 'mail'], [3, 1, 'open', 'chat'], [4, 2, 'open', 'chat']]), expected: [[3], [4]], hint: 'check that the status condition applies to both priorities.', review: 'precedence' },
    { label: 'priorities just outside the range', tags: 'boundary', data: t([[1, 0, 'open', 'mail'], [2, 3, 'open', 'mail'], [3, 2, 'open', 'mail']]), expected: [[3]], hint: 'check both ends of the priority range.' },
  ],
  reference: "SELECT id FROM tickets WHERE priority IN (1, 2) AND status <> 'closed'",
  alternatives: ["SELECT id FROM tickets WHERE (priority = 1 OR priority = 2) AND status != 'closed'", "SELECT id FROM tickets WHERE priority BETWEEN 1 AND 2 AND NOT status = 'closed'"],
  wrong: [
    ["SELECT id FROM tickets WHERE priority = 1 OR priority = 2 AND status <> 'closed'", 'missing parentheses'],
    ["SELECT id FROM tickets WHERE priority <= 2 AND status <> 'closed'", 'includes priority 0'],
    ["SELECT id FROM tickets WHERE priority IN (1, 2) AND status = 'open'", 'excludes waiting tickets'],
  ],
  hints: ['There are two requirements and both must hold. One of them offers a choice.', 'IN checks a value against a list; combine the two requirements with AND.', 'SELECT id FROM ... WHERE priority IN (...) AND status <> ...'],
  explanation: 'IN expresses the choice of priorities in one condition, so AND applies the status rule to both.',
});

const players = table('players', 'id:i! name:t score:i joined:i');
const p = (rows: AuthoredCell[][]) => ({ players: rows });

const sortingGuided = exercise({
  ...f1, id: 'g-sorting-leaderboard', role: 'guided', unit: 'sorting', difficulty: 'easy',
  title: 'Top three scores',
  prompt: 'Show the names and scores of the three highest scorers.',
  rules: ['Return name, then score.', 'Highest score first. Players with equal scores are listed alphabetically.', 'Return at most three rows.'],
  tables: [players], columns: 'name score', orderBy: [1, 0],
  cases: [
    { label: 'the sample data', tags: 'basic', data: p([[1, 'Ana', 40, 2020], [2, 'Bo', 90, 2021], [3, 'Cy', 70, 2019], [4, 'Di', 80, 2022]]), expected: [['Bo', 90], ['Di', 80], ['Cy', 70]] },
    { label: 'a tie at the cut-off', tags: 'ties', data: p([[1, 'Zed', 50, 2020], [2, 'Amy', 50, 2020], [3, 'Kim', 90, 2020], [4, 'Lou', 60, 2020]]), expected: [['Kim', 90], ['Lou', 60], ['Amy', 50]], hint: 'a second sort column decides who comes first among equal scores.' },
    { label: 'fewer than three players', tags: 'boundary', data: p([[1, 'Solo', 5, 2020], [2, 'Duo', 8, 2020]]), expected: [['Duo', 8], ['Solo', 5]] },
  ],
  reference: 'SELECT name, score FROM players ORDER BY score DESC, name LIMIT 3',
  wrong: [
    ['SELECT name, score FROM players ORDER BY score LIMIT 3', 'ascending order'],
    ['SELECT name, score FROM players ORDER BY score DESC, name DESC LIMIT 3', 'wrong tie order'],
    ['SELECT name, score FROM players ORDER BY score DESC, name', 'no LIMIT'],
  ],
  hints: ['First decide the order of all players, then keep the start of that list.', 'ORDER BY sorts, DESC reverses, LIMIT keeps the first rows.', 'SELECT ... FROM ... ORDER BY main_column DESC, tie_column LIMIT n'],
  explanation: 'Sorting happens before LIMIT, so LIMIT 3 keeps the top of the sorted list. The second sort column makes ties predictable.',
});

const parcels = table('parcels', 'id:i! recipient:t delivered_on:t? fee:i?');
const pc = (rows: AuthoredCell[][]) => ({ parcels: rows });

const nullsGuided = exercise({
  ...f2, id: 'g-nulls-undelivered', role: 'guided', unit: 'nulls', difficulty: 'easy',
  title: 'Parcels still on the way',
  prompt: 'A parcel has no delivery date until it arrives. List the id and recipient of every parcel not yet delivered.',
  rules: ['A missing delivery date is stored as NULL.', 'Return id, then recipient.'],
  tables: [parcels], columns: 'id recipient',
  cases: [
    { label: 'the sample data', tags: 'basic', data: pc([[1, 'Ravi', '2026-03-01', 5], [2, 'Mei', null, 7], [3, 'Omar', null, null]]), expected: [[2, 'Mei'], [3, 'Omar']], hint: 'comparing with NULL using = is never true.', review: 'equals-null' },
    { label: 'everything delivered', tags: 'empty', data: pc([[1, 'Lin', '2026-01-02', 0]]), expected: [] },
    { label: 'undelivered parcels with a zero fee', tags: 'nulls', data: pc([[4, 'Ada', null, 0], [5, 'Ben', '2026-02-02', null]]), expected: [[4, 'Ada']], hint: 'look at which column records delivery; zero and NULL are different.', review: 'null-not-zero' },
  ],
  reference: 'SELECT id, recipient FROM parcels WHERE delivered_on IS NULL',
  wrong: [
    ['SELECT id, recipient FROM parcels WHERE delivered_on = NULL', '= NULL'],
    ["SELECT id, recipient FROM parcels WHERE delivered_on = ''", 'empty string is not NULL'],
    ['SELECT id, recipient FROM parcels WHERE fee IS NULL', 'wrong column'],
  ],
  hints: ['You are looking for rows where a value is absent.', 'NULL has its own test: IS NULL.', 'SELECT ... FROM parcels WHERE the_date_column IS ...'],
  explanation: 'NULL means unknown, so it needs IS NULL. "= NULL" gives unknown for every row, which WHERE treats as not matching.',
});

const sensors = table('readings', 'id:i! sensor:t value:i?');
const rd = (rows: AuthoredCell[][]) => ({ readings: rows });

const nullsGuidedTwo = exercise({
  ...f2, id: 'g-nulls-or-zero', role: 'guided', unit: 'nulls', difficulty: 'easy',
  title: 'Readings that need a visit',
  prompt: 'A technician must check readings that are missing or that are exactly zero. Return their ids.',
  rules: ['A missing reading is NULL.', 'Return the id only.'],
  tables: [sensors], columns: 'id',
  cases: [
    { label: 'the sample data', tags: 'basic', data: rd([[1, 'a', 12], [2, 'b', 0], [3, 'c', null], [4, 'd', -3]]), expected: [[2], [3]], hint: 'NULL and zero need separate tests.', review: 'null-not-zero' },
    { label: 'only missing readings', tags: 'nulls', data: rd([[1, 'a', null], [2, 'b', null]]), expected: [[1], [2]], hint: 'a comparison such as value = 0 never matches NULL.', review: 'equals-null' },
    { label: 'negative readings', tags: 'boundary', data: rd([[1, 'a', -1], [2, 'b', 1], [3, 'c', 0]]), expected: [[3]], hint: 'only exact zero or missing values qualify.' },
  ],
  reference: 'SELECT id FROM readings WHERE value IS NULL OR value = 0',
  alternatives: ['SELECT id FROM readings WHERE COALESCE(value, 0) = 0'],
  wrong: [
    ['SELECT id FROM readings WHERE value = 0', 'misses NULL'],
    ['SELECT id FROM readings WHERE value IS NULL', 'misses zero'],
    ['SELECT id FROM readings WHERE value = 0 OR value = NULL', '= NULL'],
    ['SELECT id FROM readings WHERE COALESCE(value, 0) <= 0', 'includes negatives'],
  ],
  hints: ['Two different situations qualify.', 'Combine an IS NULL test and an ordinary comparison.', 'WHERE value IS ... OR value = ...'],
  explanation: 'Zero is a known value; NULL is an unknown one. Matching both needs two tests joined by OR.',
});

const products = table('products', 'id:i! name:t category:t price:i stock:i');
const pr = (rows: AuthoredCell[][]) => ({ products: rows });

const topProducts = exercise({
  ...f1, id: 'ind-priciest-in-stock', role: 'independent', unit: 'sorting', difficulty: 'medium',
  title: 'Priciest items on the shelf',
  prompt: 'Among products that are in stock (stock above 0) and priced from 20 to 80 inclusive, show the two most expensive.',
  rules: ['Return name, then price.', 'Most expensive first; equal prices alphabetically.', 'Return at most two rows.'],
  tables: [products], columns: 'name price', orderBy: [1, 0],
  cases: [
    { label: 'the sample data', tags: 'basic', data: pr([[1, 'Lamp', 'home', 45, 3], [2, 'Desk', 'home', 120, 2], [3, 'Mug', 'kitchen', 20, 9], [4, 'Fan', 'home', 60, 0], [5, 'Pan', 'kitchen', 30, 1]]), expected: [['Lamp', 45], ['Pan', 30]] },
    { label: 'prices exactly on both limits', tags: 'boundary', data: pr([[1, 'Edge', 'x', 80, 1], [2, 'Floor', 'x', 20, 1], [3, 'Over', 'x', 81, 1], [4, 'Under', 'x', 19, 1]]), expected: [['Edge', 80], ['Floor', 20]], hint: 'check whether both price limits are included.' },
    { label: 'equal prices and an empty shelf', tags: 'ties', data: pr([[1, 'Zip', 'x', 50, 1], [2, 'Axe', 'x', 50, 1], [3, 'Top', 'x', 70, 0], [4, 'Bay', 'x', 50, 4]]), expected: [['Axe', 50], ['Bay', 50]], hint: 'decide the order among equal prices, and leave out items with no stock.' },
  ],
  reference: 'SELECT name, price FROM products WHERE stock > 0 AND price BETWEEN 20 AND 80 ORDER BY price DESC, name LIMIT 2',
  wrong: [
    ['SELECT name, price FROM products WHERE price BETWEEN 20 AND 80 ORDER BY price DESC, name LIMIT 2', 'ignores stock'],
    ['SELECT name, price FROM products WHERE stock > 0 AND price > 20 AND price < 80 ORDER BY price DESC, name LIMIT 2', 'excludes the limits'],
    ['SELECT name, price FROM products WHERE stock > 0 AND price BETWEEN 20 AND 80 ORDER BY price DESC LIMIT 2', 'ties not ordered'],
    ['SELECT name, price FROM products WHERE stock > 0 AND price BETWEEN 20 AND 80 ORDER BY price, name LIMIT 2', 'cheapest first'],
  ],
  hints: ['Work in this order: which rows qualify, how to sort them, how many to keep.', 'BETWEEN includes both ends. ORDER BY can take two columns.', 'SELECT ... WHERE ... AND ... BETWEEN ... ORDER BY ... DESC, ... LIMIT ...'],
  explanation: 'WHERE removes rows first, ORDER BY sorts what is left, and LIMIT then keeps the first two.',
});

const members = table('members', 'id:i! name:t city:t? active:i');
const mb = (rows: AuthoredCell[][]) => ({ members: rows });

const cities = exercise({
  ...f2, id: 'ind-active-cities', role: 'independent', unit: 'nulls', difficulty: 'medium',
  title: 'Where active members live',
  prompt: 'List each city that has at least one active member (active = 1). Some members have not told us their city.',
  rules: ['Each city appears once.', 'Leave out unknown (NULL) cities.', 'Return the city, sorted A to Z.'],
  tables: [members], columns: 'city', orderBy: [0],
  cases: [
    { label: 'the sample data', tags: 'basic', data: mb([[1, 'A', 'Pune', 1], [2, 'B', 'Agra', 1], [3, 'C', 'Pune', 1], [4, 'D', null, 1], [5, 'E', 'Goa', 0]]), expected: [['Agra'], ['Pune']] },
    { label: 'only unknown cities are active', tags: 'nulls', data: mb([[1, 'A', null, 1], [2, 'B', null, 1], [3, 'C', 'Surat', 0]]), expected: [], hint: 'unknown cities should be removed with a NULL test.', review: 'equals-null' },
    { label: 'a city shared by active and inactive members', tags: 'duplicates', data: mb([[1, 'A', 'Kochi', 0], [2, 'B', 'Kochi', 1], [3, 'C', 'Delhi', 1]]), expected: [['Delhi'], ['Kochi']], hint: 'check how repeated cities are removed.' },
  ],
  reference: 'SELECT DISTINCT city FROM members WHERE active = 1 AND city IS NOT NULL ORDER BY city',
  alternatives: ['SELECT city FROM members WHERE active = 1 AND city IS NOT NULL GROUP BY city ORDER BY city'],
  wrong: [
    ['SELECT city FROM members WHERE active = 1 AND city IS NOT NULL ORDER BY city', 'repeated cities'],
    ['SELECT DISTINCT city FROM members WHERE active = 1 ORDER BY city', 'keeps NULL'],
    ['SELECT DISTINCT city FROM members WHERE active = 1 AND city <> NULL ORDER BY city', '<> NULL'],
    ['SELECT DISTINCT city FROM members WHERE city IS NOT NULL ORDER BY city', 'ignores active'],
  ],
  hints: ['Think about repeats, unknown values and order separately.', 'DISTINCT removes repeats; IS NOT NULL removes unknowns.', 'SELECT DISTINCT ... WHERE ... AND ... IS NOT NULL ORDER BY ...'],
  explanation: 'DISTINCT collapses repeated cities, and IS NOT NULL removes unknown ones before sorting.',
});

const loans = table('loans', 'id:i! borrower:t due_day:i returned_day:i? fine:i?');
const ln = (rows: AuthoredCell[][]) => ({ loans: rows });

const masteryLibrary = exercise({
  ...f2, id: 'm-filter-library', role: 'mastery', unit: 'nulls', difficulty: 'hard',
  title: 'Library follow-ups',
  prompt: 'Today is day 100. A loan needs follow-up if it has not been returned and was due before today, or if it was returned but still has a fine greater than 0.',
  rules: ['returned_day is NULL until the book comes back; fine may be NULL.', 'Return id, then borrower, sorted by borrower A to Z and then id.'],
  tables: [loans], columns: 'id borrower', orderBy: [1, 0],
  cases: [
    { label: 'the sample data', tags: 'basic', data: ln([[1, 'Noa', 90, null, null], [2, 'Eli', 120, null, null], [3, 'Ivy', 80, 85, 3], [4, 'Max', 80, 79, 0]]), expected: [[3, 'Ivy'], [1, 'Noa']] },
    { label: 'loans due today and fines of zero or NULL', tags: 'boundary nulls', data: ln([[1, 'A', 100, null, null], [2, 'B', 99, null, null], [3, 'C', 50, 60, null], [4, 'D', 50, 60, 0]]), expected: [[2, 'B']], hint: 'check "before today" and what a NULL or zero fine means.' },
    { label: 'the same borrower twice, and unreturned loans with fines', tags: 'logic', data: ln([[9, 'Kit', 10, 20, 5], [4, 'Kit', 10, null, 8], [2, 'Ada', 200, null, 8]]), expected: [[4, 'Kit'], [9, 'Kit']], hint: 'each of the two situations has its own pair of conditions.', review: 'precedence' },
  ],
  reference: 'SELECT id, borrower FROM loans WHERE (returned_day IS NULL AND due_day < 100) OR (returned_day IS NOT NULL AND fine > 0) ORDER BY borrower, id',
  wrong: [
    ['SELECT id, borrower FROM loans WHERE returned_day IS NULL AND due_day < 100 ORDER BY borrower, id', 'ignores fines'],
    ['SELECT id, borrower FROM loans WHERE (returned_day IS NULL AND due_day <= 100) OR (returned_day IS NOT NULL AND fine > 0) ORDER BY borrower, id', 'includes due today'],
    ['SELECT id, borrower FROM loans WHERE (returned_day IS NULL AND due_day < 100) OR fine > 0 ORDER BY borrower, id', 'fines on unreturned loans'],
    ['SELECT id, borrower FROM loans WHERE (returned_day = NULL AND due_day < 100) OR (returned_day <> NULL AND fine > 0) ORDER BY borrower, id', '= NULL'],
    ['SELECT id, borrower FROM loans WHERE (returned_day IS NULL AND due_day < 100) OR (returned_day IS NOT NULL AND fine > 0) ORDER BY id', 'sorted by id only'],
  ],
  hints: ['Write down the two separate situations before writing SQL.', 'Each situation is an AND; the two are joined by OR. Parentheses keep them apart.', 'WHERE (... IS NULL AND ...) OR (... IS NOT NULL AND ...) ORDER BY ..., ...'],
  explanation: 'Each situation is a parenthesised AND group, joined with OR, and NULL tests tell returned loans from open ones.',
});

const flights = table('flights', 'id:i! code:t gate:t? delay:i? status:t');
const fl = (rows: AuthoredCell[][]) => ({ flights: rows });

const masteryFlights = exercise({
  ...f2, id: 'm-filter-flights', role: 'mastery', unit: 'where', difficulty: 'hard',
  title: 'Departure board warnings',
  prompt: "Warn about flights whose code starts with 'AX' and that either have no gate yet or are delayed by 15 to 60 minutes inclusive. Cancelled flights (status 'cancelled') never appear.",
  rules: ['An unassigned gate is NULL; an unknown delay is NULL.', 'Return code, sorted A to Z.'],
  tables: [flights], columns: 'code', orderBy: [0],
  cases: [
    { label: 'the sample data', tags: 'basic', data: fl([[1, 'AX10', null, 0, 'planned'], [2, 'AX20', 'B2', 30, 'planned'], [3, 'AX30', 'B3', 5, 'planned'], [4, 'QR40', null, 30, 'planned']]), expected: [['AX10'], ['AX20']] },
    { label: 'cancelled flights and boundary delays', tags: 'boundary logic', data: fl([[1, 'AX1', null, 0, 'cancelled'], [2, 'AX2', 'C', 15, 'planned'], [3, 'AX3', 'C', 60, 'planned'], [4, 'AX4', 'C', 61, 'planned'], [5, 'AX5', 'C', 14, 'planned']]), expected: [['AX2'], ['AX3']], hint: 'cancelled flights are excluded in both situations.', review: 'precedence' },
    { label: 'unknown delays and codes containing AX in the middle', tags: 'nulls', data: fl([[1, 'MAX9', null, 20, 'planned'], [2, 'AX7', 'D1', null, 'planned'], [3, 'AX6', null, null, 'planned']]), expected: [['AX6']], hint: "'starts with' is stricter than 'contains'." },
  ],
  reference: "SELECT code FROM flights WHERE code LIKE 'AX%' AND status <> 'cancelled' AND (gate IS NULL OR delay BETWEEN 15 AND 60) ORDER BY code",
  wrong: [
    ["SELECT code FROM flights WHERE code LIKE '%AX%' AND status <> 'cancelled' AND (gate IS NULL OR delay BETWEEN 15 AND 60) ORDER BY code", 'contains instead of starts with'],
    ["SELECT code FROM flights WHERE code LIKE 'AX%' AND status <> 'cancelled' AND gate IS NULL OR delay BETWEEN 15 AND 60 ORDER BY code", 'missing parentheses'],
    ["SELECT code FROM flights WHERE code LIKE 'AX%' AND (gate IS NULL OR delay BETWEEN 15 AND 60) ORDER BY code", 'keeps cancelled'],
    ["SELECT code FROM flights WHERE code LIKE 'AX%' AND status <> 'cancelled' AND (gate IS NULL OR delay > 15 AND delay < 60) ORDER BY code", 'excludes limits'],
  ],
  hints: ['Some conditions apply to every flight, others are alternatives.', "LIKE 'text%' matches a beginning; group the alternatives in parentheses.", 'WHERE code LIKE ... AND status <> ... AND (... IS NULL OR ... BETWEEN ... AND ...) ORDER BY ...'],
  explanation: 'The shared conditions are joined by AND, while the two alternative reasons sit together inside parentheses.',
});

const courses = table('enrolments', 'id:i! student:t grade:i? withdrawn:i');
const en = (rows: AuthoredCell[][]) => ({ enrolments: rows });

const reviewGrades = exercise({
  ...f2, id: 'r-filter-grades', role: 'review', unit: 'nulls', difficulty: 'medium',
  title: 'Students to contact',
  prompt: 'Contact every student who has not withdrawn (withdrawn = 0) and either has no grade yet or has a grade below 40.',
  rules: ['A grade not yet given is NULL.', 'Each student appears once, sorted A to Z.', 'Return the student name.'],
  tables: [courses], columns: 'student', orderBy: [0],
  cases: [
    { label: 'the sample data', tags: 'basic', data: en([[1, 'Uma', null, 0], [2, 'Raj', 75, 0], [3, 'Ola', 20, 0], [4, 'Pim', 10, 1]]), expected: [['Ola'], ['Uma']] },
    { label: 'one student with two qualifying rows', tags: 'duplicates', data: en([[1, 'Sam', null, 0], [2, 'Sam', 12, 0], [3, 'Lee', 40, 0]]), expected: [['Sam']], hint: 'check for repeated names and whether 40 is below 40.', review: 'null-not-zero' },
    { label: 'withdrawn students without grades', tags: 'logic', data: en([[1, 'Tao', null, 1], [2, 'Wes', 0, 0]]), expected: [['Wes']], hint: 'the withdrawal rule applies to both situations.', review: 'precedence' },
  ],
  reference: 'SELECT DISTINCT student FROM enrolments WHERE withdrawn = 0 AND (grade IS NULL OR grade < 40) ORDER BY student',
  wrong: [
    ['SELECT DISTINCT student FROM enrolments WHERE withdrawn = 0 AND grade < 40 ORDER BY student', 'misses NULL'],
    ['SELECT DISTINCT student FROM enrolments WHERE withdrawn = 0 AND grade IS NULL OR grade < 40 ORDER BY student', 'missing parentheses'],
    ['SELECT student FROM enrolments WHERE withdrawn = 0 AND (grade IS NULL OR grade < 40) ORDER BY student', 'repeated names'],
    ['SELECT DISTINCT student FROM enrolments WHERE withdrawn = 0 AND (grade IS NULL OR grade <= 40) ORDER BY student', 'includes 40'],
  ],
  hints: ['One condition always applies; another has two alternatives.', 'Use parentheses around the alternatives and think about repeats.', 'SELECT DISTINCT ... WHERE ... AND (... IS NULL OR ...) ORDER BY ...'],
  explanation: 'NULL grades need IS NULL, the alternatives are grouped, and DISTINCT lists each student once.',
});

const servers = table('servers', 'id:i! host:t region:t last_seen:i? note:t?');
const sv = (rows: AuthoredCell[][]) => ({ servers: rows });

const reviewServers = exercise({
  ...f2, id: 'r-filter-servers', role: 'review', unit: 'nulls', difficulty: 'medium',
  title: 'Silent servers',
  prompt: "In regions 'eu' and 'us', find servers that have never been seen or were last seen before hour 50.",
  rules: ['last_seen is NULL for a server never seen.', 'Return host. Never-seen servers come first, then the oldest; equal values by host A to Z.'],
  tables: [servers], columns: 'host', orderBy: [0],
  cases: [
    { label: 'the sample data', tags: 'basic', data: sv([[1, 'k1', 'eu', 10, null], [2, 'k2', 'us', null, ''], [3, 'k3', 'ap', null, null], [4, 'k4', 'eu', 90, null]]), expected: [['k2'], ['k1']] },
    { label: 'the boundary hour', tags: 'boundary', data: sv([[1, 'a', 'eu', 50, null], [2, 'b', 'us', 49, null], [3, 'c', 'us', 0, null]]), expected: [['c'], ['b']], hint: 'check "before hour 50" and the sort direction.' },
    { label: 'several never-seen servers', tags: 'nulls ties', data: sv([[1, 'z', 'eu', null, null], [2, 'm', 'us', null, 'x'], [3, 'a', 'eu', 5, null]]), expected: [['m'], ['z'], ['a']], hint: 'never-seen servers have NULL, which needs its own test.', review: 'equals-null' },
  ],
  reference: "SELECT host FROM servers WHERE region IN ('eu', 'us') AND (last_seen IS NULL OR last_seen < 50) ORDER BY last_seen, host",
  wrong: [
    ["SELECT host FROM servers WHERE region IN ('eu', 'us') AND last_seen < 50 ORDER BY last_seen, host", 'misses never seen'],
    ["SELECT host FROM servers WHERE region IN ('eu', 'us') AND (last_seen IS NULL OR last_seen <= 50) ORDER BY last_seen, host", 'includes hour 50'],
    ["SELECT host FROM servers WHERE last_seen IS NULL OR last_seen < 50 ORDER BY last_seen, host", 'ignores region'],
    ["SELECT host FROM servers WHERE region IN ('eu', 'us') AND (last_seen IS NULL OR last_seen < 50) ORDER BY host", 'sorted by name'],
  ],
  hints: ['Two filters apply: where the server is, and how long it has been silent.', 'IN lists the regions; SQLite sorts NULL before numbers in ascending order.', 'WHERE region IN (...) AND (... IS NULL OR ... < ...) ORDER BY ..., ...'],
  explanation: 'IS NULL catches servers never seen. In SQLite, ascending order puts NULL first; other databases may differ.',
});

export const FILTERING: Exercise[] = [
  selectGuided, whereGuided, sortingGuided, nullsGuided, nullsGuidedTwo,
  topProducts, cities, masteryLibrary, masteryFlights, reviewGrades, reviewServers,
];
