/** A third mastery and retention problem per area, so one bad day does not exhaust the pool. */
import { exercise, table } from '../author';
import type { AuthoredCell, Exercise } from '../types';

type Rows = AuthoredCell[][];

const dishes = table('dishes', 'id:i! name:t course:t price:i allergen:t?');
const dd = (rows: Rows) => ({ dishes: rows });
const masteryMenu = exercise({
  id: 'm-filter-menu', role: 'mastery', area: 'filtering', unit: 'nulls', skills: ['F2', 'F1'], difficulty: 'hard',
  title: 'Cheapest dishes without nuts',
  prompt: "Show the three cheapest dishes that are a 'starter' or a 'main' and are not recorded as containing nuts. A dish with no recorded allergen is acceptable.",
  rules: ['Return name, then price.', 'Cheapest first; dishes with the same price alphabetically.', 'Return at most three rows.', "The allergen column holds 'nuts', another allergen, or NULL."],
  tables: [dishes], columns: 'name price', orderBy: [1, 0],
  cases: [
    { label: 'the sample data', tags: 'basic', data: dd([[1, 'Soup', 'starter', 5, null], [2, 'Satay', 'starter', 4, 'nuts'], [3, 'Curry', 'main', 12, 'dairy'], [4, 'Cake', 'dessert', 3, null], [5, 'Pasta', 'main', 9, null], [6, 'Steak', 'main', 20, null]]), expected: [['Soup', 5], ['Pasta', 9], ['Curry', 12]] },
    { label: 'cheap dishes of the wrong course', tags: 'logic', data: dd([[1, 'Pie', 'dessert', 1, null], [2, 'Roll', 'main', 2, 'nuts'], [3, 'Tart', 'starter', 6, 'eggs'], [4, 'Mousse', 'dessert', 1, 'eggs']]), expected: [['Tart', 6]], hint: 'check that the course condition applies in every case.', review: 'precedence' },
    { label: 'four dishes at one price', tags: 'ties', data: dd([[1, 'B', 'main', 7, null], [2, 'A', 'main', 7, null], [3, 'D', 'main', 7, null], [4, 'C', 'main', 7, null]]), expected: [['A', 7], ['B', 7], ['C', 7]], hint: 'a second sort column decides equal prices.' },
  ],
  reference: "SELECT name, price FROM dishes WHERE course IN ('starter', 'main') AND (allergen IS NULL OR allergen <> 'nuts') ORDER BY price, name LIMIT 3",
  alternatives: ["SELECT name, price FROM dishes WHERE (course = 'starter' OR course = 'main') AND COALESCE(allergen, '') <> 'nuts' ORDER BY price, name LIMIT 3"],
  wrong: [
    ["SELECT name, price FROM dishes WHERE course IN ('starter', 'main') AND allergen <> 'nuts' ORDER BY price, name LIMIT 3", 'drops dishes with no recorded allergen'],
    ["SELECT name, price FROM dishes WHERE course IN ('starter', 'main') AND allergen IS NULL OR allergen <> 'nuts' ORDER BY price, name LIMIT 3", 'missing parentheses'],
    ["SELECT name, price FROM dishes WHERE course IN ('starter', 'main') AND (allergen IS NULL OR allergen <> 'nuts') ORDER BY price, name", 'no LIMIT'],
  ],
  hints: ['One rule is about the course, another about the allergen, and the allergen rule has two acceptable cases.', 'Group the two allergen cases, then sort before keeping three rows.', 'WHERE ... IN (...) AND (... IS NULL OR ... <> ...) ORDER BY ..., ... LIMIT ...'],
  explanation: 'A comparison with NULL is not true, so unrecorded allergens need their own IS NULL case, grouped so the course rule still applies.',
});

const cars = table('cars', 'id:i! plate:t zone:t left_at:i? permit:t?');
const cr = (rows: Rows) => ({ cars: rows });
const reviewParking = exercise({
  id: 'r-filter-parking', role: 'review', area: 'filtering', unit: 'nulls', skills: ['F2', 'F1'], difficulty: 'medium',
  title: 'Zones to patrol',
  prompt: "A car is still parked if it has no leaving time. List the zones that contain at least one still-parked car which either has no permit on record or has the permit 'expired'.",
  rules: ['Return each zone once.', 'Zones in alphabetical order.', 'An empty piece of text counts as a recorded permit.'],
  tables: [cars], columns: 'zone', orderBy: [0],
  cases: [
    { label: 'the sample data', tags: 'basic', data: cr([[1, 'AA', 'north', null, null], [2, 'BB', 'south', null, 'valid'], [3, 'CC', 'east', null, 'expired'], [4, 'DD', 'west', 900, null], [5, 'EE', 'north', null, 'expired']]), expected: [['east'], ['north']] },
    { label: 'an expired permit on a car that has left', tags: 'logic', data: cr([[1, 'FF', 'dock', 100, 'expired'], [2, 'GG', 'yard', null, null]]), expected: [['yard']], hint: 'check that "still parked" applies to both permit cases.', review: 'precedence' },
    { label: 'repeated zones and an empty permit', tags: 'duplicates nulls', data: cr([[1, 'HH', 'b', null, null], [2, 'II', 'a', null, null], [3, 'JJ', 'b', null, 'expired'], [4, 'KK', 'c', null, '']]), expected: [['a'], ['b']], hint: 'check repeats, and that empty text is not treated as missing.', review: 'null-not-zero' },
  ],
  reference: "SELECT DISTINCT zone FROM cars WHERE left_at IS NULL AND (permit IS NULL OR permit = 'expired') ORDER BY zone",
  alternatives: ["SELECT zone FROM cars WHERE left_at IS NULL AND (permit IS NULL OR permit = 'expired') GROUP BY zone ORDER BY zone"],
  wrong: [
    ["SELECT DISTINCT zone FROM cars WHERE left_at IS NULL AND permit IS NULL OR permit = 'expired' ORDER BY zone", 'missing parentheses'],
    ["SELECT DISTINCT zone FROM cars WHERE left_at IS NULL AND (permit = NULL OR permit = 'expired') ORDER BY zone", '= NULL'],
    ["SELECT zone FROM cars WHERE left_at IS NULL AND (permit IS NULL OR permit = 'expired') ORDER BY zone", 'zones repeated'],
    ["SELECT DISTINCT zone FROM cars WHERE left_at IS NULL AND COALESCE(permit, '') IN ('', 'expired') ORDER BY zone", 'empty text treated as missing'],
  ],
  hints: ['One condition must always hold; another can be met in two ways.', 'Test missing values with IS NULL, group the alternatives, and remove repeats.', 'SELECT DISTINCT ... WHERE ... IS NULL AND (... IS NULL OR ... = ...) ORDER BY ...'],
  explanation: 'The two permit cases are grouped so that "still parked" applies to both, and DISTINCT lists each zone once.',
});

const tickets = table('tickets', 'id:i! venue:t seat_type:t price:i?');
const tk = (rows: Rows) => ({ tickets: rows });
const masteryVenues = exercise({
  id: 'm-agg-venues', role: 'mastery', area: 'aggregation', unit: 'having', skills: ['A2', 'A1'], difficulty: 'hard',
  title: 'Venue sales summary',
  prompt: 'For venues that issued at least two tickets, report how many tickets they issued, how many different seat types those tickets cover, and the money taken. A free ticket has no price recorded.',
  rules: ['Return venue, tickets, seat types, takings.', 'Takings are 0 when every ticket was free.'],
  tables: [tickets], columns: 'venue tickets seat_types takings',
  cases: [
    { label: 'the sample data', tags: 'basic', data: tk([[1, 'Odeon', 'stall', 10], [2, 'Odeon', 'stall', 10], [3, 'Odeon', 'box', null], [4, 'Rex', 'box', 30]]), expected: [['Odeon', 3, 2, 20]] },
    { label: 'a venue where every ticket was free', tags: 'nulls', data: tk([[1, 'Lyric', 'stall', null], [2, 'Lyric', 'circle', null]]), expected: [['Lyric', 2, 2, 0]], hint: 'check what a total shows when there is nothing to add.', review: 'empty-sum' },
    { label: 'exactly two tickets and exactly one', tags: 'boundary', data: tk([[1, 'A', 'x', 5], [2, 'A', 'x', 5], [3, 'B', 'x', 9], [4, 'C', 'y', 1], [5, 'C', 'z', 1], [6, 'C', 'z', 1]]), expected: [['A', 2, 1, 10], ['C', 3, 2, 3]], hint: 'check the minimum number of tickets and how equal values are counted.' },
  ],
  reference: 'SELECT venue, COUNT(*), COUNT(DISTINCT seat_type), COALESCE(SUM(price), 0) FROM tickets GROUP BY venue HAVING COUNT(*) >= 2',
  alternatives: ['SELECT venue, COUNT(id), COUNT(DISTINCT seat_type), CAST(TOTAL(price) AS INTEGER) FROM tickets GROUP BY venue HAVING COUNT(id) > 1'],
  wrong: [
    ['SELECT venue, COUNT(*), COUNT(DISTINCT seat_type), SUM(price) FROM tickets GROUP BY venue HAVING COUNT(*) >= 2', 'NULL takings'],
    ['SELECT venue, COUNT(price), COUNT(DISTINCT seat_type), COALESCE(SUM(price), 0) FROM tickets GROUP BY venue HAVING COUNT(price) >= 2', 'free tickets not counted'],
    ['SELECT venue, COUNT(*), COUNT(seat_type), COALESCE(SUM(price), 0) FROM tickets GROUP BY venue HAVING COUNT(*) >= 2', 'repeated seat types counted'],
    ['SELECT venue, COUNT(*), COUNT(DISTINCT seat_type), COALESCE(SUM(DISTINCT price), 0) FROM tickets GROUP BY venue HAVING COUNT(*) >= 2', 'equal prices added once'],
    ['SELECT venue, COUNT(*), COUNT(DISTINCT seat_type), COALESCE(SUM(price), 0) FROM tickets GROUP BY venue HAVING COUNT(*) > 2', 'wrong boundary'],
  ],
  hints: ['Each venue needs one row with three different summaries, and tiny venues are dropped.', 'Count rows, count distinct values, and protect the total against NULL.', 'SELECT venue, COUNT(*), COUNT(DISTINCT ...), COALESCE(SUM(...), 0) FROM ... GROUP BY venue HAVING ...'],
  explanation: 'COUNT(*) counts every ticket including free ones, COUNT(DISTINCT) counts seat types once, COALESCE gives 0 takings, and HAVING drops small venues.',
});

const trips = table('trips', 'id:i! driver:t km:i tip:i?');
const tr = (rows: Rows) => ({ trips: rows });
const reviewTrips = exercise({
  id: 'r-agg-trips', role: 'review', area: 'aggregation', unit: 'conditional', skills: ['A2', 'A1'], difficulty: 'medium',
  title: 'Longer trips by driver',
  prompt: 'Consider only trips of 5 km or more. For drivers with at least two such trips, report how many there were, how many of them earned a tip above 0, and the longest distance among them.',
  rules: ['Return driver, trips, tipped trips, longest.', 'A driver with no tips shows 0 tipped trips.'],
  tables: [trips], columns: 'driver trips tipped longest',
  cases: [
    { label: 'the sample data', tags: 'basic', data: tr([[1, 'Ola', 6, 2], [2, 'Ola', 8, 0], [3, 'Ola', 2, 5], [4, 'Pim', 20, 1]]), expected: [['Ola', 2, 1, 8]], review: 'row-filter-missing' },
    { label: 'no tip ever recorded', tags: 'nulls', data: tr([[1, 'Qi', 5, null], [2, 'Qi', 9, null]]), expected: [['Qi', 2, 0, 9]], hint: 'check the tipped count when no tips are recorded.' },
    { label: 'short trips that must not count', tags: 'filtering', data: tr([[1, 'Ru', 4, 3], [2, 'Ru', 30, 3], [3, 'Sy', 5, 1], [4, 'Sy', 5, 1], [5, 'Sy', 4, 1]]), expected: [['Sy', 2, 2, 5]], hint: 'short trips should be removed before drivers are summarised.', review: 'row-filter-missing' },
  ],
  reference: 'SELECT driver, COUNT(*), SUM(CASE WHEN tip > 0 THEN 1 ELSE 0 END), MAX(km) FROM trips WHERE km >= 5 GROUP BY driver HAVING COUNT(*) >= 2',
  alternatives: ['SELECT driver, COUNT(*), COUNT(CASE WHEN tip > 0 THEN 1 END), MAX(km) FROM trips WHERE km > 4 GROUP BY driver HAVING COUNT(*) > 1'],
  wrong: [
    ['SELECT driver, COUNT(*), SUM(CASE WHEN tip > 0 THEN 1 ELSE 0 END), MAX(km) FROM trips GROUP BY driver HAVING COUNT(*) >= 2', 'short trips included'],
    ['SELECT driver, COUNT(*), COUNT(tip), MAX(km) FROM trips WHERE km >= 5 GROUP BY driver HAVING COUNT(*) >= 2', 'counts zero tips'],
    ['SELECT driver, COUNT(*), SUM(tip > 0), MAX(km) FROM trips WHERE km >= 5 GROUP BY driver HAVING COUNT(*) >= 2', 'NULL count when no tips'],
    ['SELECT driver, COUNT(*), SUM(CASE WHEN tip > 0 THEN 1 ELSE 0 END), MAX(km) FROM trips WHERE km > 5 GROUP BY driver HAVING COUNT(*) >= 2', 'excludes exactly 5'],
  ],
  hints: ['Decide which condition is about a trip and which about a driver.', 'Filter trips first, group, count tipped ones conditionally, then filter drivers.', 'SELECT driver, COUNT(*), SUM(CASE ... END), MAX(...) FROM ... WHERE ... GROUP BY driver HAVING ...'],
  explanation: 'WHERE chooses the trips, the CASE counts tipped ones without removing the others, and HAVING chooses the drivers.',
});

const owners = table('owners', 'id:i! name:t');
const pets = table('pets', 'id:i! owner_id:i species:t');
const jabs = table('jabs', 'id:i! pet_id:i year:i');
const opj = (o: Rows, p: Rows, j: Rows) => ({ owners: o, pets: p, jabs: j });
const masteryClinic = exercise({
  id: 'm-join-clinic', role: 'mastery', area: 'joins', unit: 'on-where', skills: ['J3', 'J2'], difficulty: 'hard',
  title: 'Dog vaccination follow-up',
  prompt: 'For every owner, report how many dogs they have and how many of those dogs have no vaccination (jab) recorded in 2025.',
  rules: ['Return owner name, dogs, dogs without a 2025 jab.', 'Show 0 where there is nothing.', 'Two owners may share a name.', 'A dog may have several jabs in one year.'],
  tables: [owners, pets, jabs], columns: 'name dogs overdue',
  cases: [
    { label: 'the sample data', tags: 'basic', data: opj([[1, 'Ann'], [2, 'Bob']], [[1, 1, 'dog'], [2, 1, 'dog'], [3, 1, 'cat'], [4, 2, 'cat']], [[1, 1, 2025], [2, 1, 2025], [3, 2, 2024]]), expected: [['Ann', 2, 1], ['Bob', 0, 0]] },
    { label: 'one dog with several jabs', tags: 'one_to_many', data: opj([[1, 'Cy']], [[5, 1, 'dog']], [[1, 5, 2025], [2, 5, 2025], [3, 5, 2025]]), expected: [['Cy', 1, 0]], hint: 'several jabs do not make several dogs.', review: 'fan-out-count' },
    { label: 'namesakes, no jabs and an owner without pets', tags: 'duplicates unmatched_rows', data: opj([[1, 'Di'], [2, 'Di'], [3, 'Ed']], [[1, 1, 'dog'], [2, 2, 'dog'], [3, 2, 'dog']], []), expected: [['Di', 1, 1], ['Di', 2, 2], ['Ed', 0, 0]], hint: 'check people who share a name and people with nothing to count.' },
  ],
  reference: "SELECT o.name, COUNT(DISTINCT p.id), COUNT(DISTINCT CASE WHEN j.id IS NULL THEN p.id END) FROM owners o LEFT JOIN pets p ON p.owner_id = o.id AND p.species = 'dog' LEFT JOIN jabs j ON j.pet_id = p.id AND j.year = 2025 GROUP BY o.id, o.name",
  alternatives: ["SELECT name, (SELECT COUNT(*) FROM pets p WHERE p.owner_id = o.id AND p.species = 'dog'), (SELECT COUNT(*) FROM pets p WHERE p.owner_id = o.id AND p.species = 'dog' AND NOT EXISTS (SELECT 1 FROM jabs j WHERE j.pet_id = p.id AND j.year = 2025)) FROM owners o"],
  wrong: [
    ["SELECT o.name, COUNT(p.id), COUNT(CASE WHEN j.id IS NULL THEN p.id END) FROM owners o LEFT JOIN pets p ON p.owner_id = o.id AND p.species = 'dog' LEFT JOIN jabs j ON j.pet_id = p.id AND j.year = 2025 GROUP BY o.id", 'jabs inflate the dog count'],
    ["SELECT o.name, COUNT(DISTINCT p.id), COUNT(DISTINCT CASE WHEN j.id IS NULL THEN p.id END) FROM owners o LEFT JOIN pets p ON p.owner_id = o.id LEFT JOIN jabs j ON j.pet_id = p.id AND j.year = 2025 WHERE p.species = 'dog' GROUP BY o.id", 'WHERE drops owners without dogs'],
    ["SELECT o.name, COUNT(DISTINCT p.id), COUNT(DISTINCT CASE WHEN j.id IS NULL THEN p.id END) FROM owners o LEFT JOIN pets p ON p.owner_id = o.id AND p.species = 'dog' LEFT JOIN jabs j ON j.pet_id = p.id GROUP BY o.id", 'any year accepted'],
    ["SELECT o.name, COUNT(DISTINCT p.id), COUNT(DISTINCT CASE WHEN j.id IS NULL THEN p.id END) FROM owners o LEFT JOIN pets p ON p.owner_id = o.id AND p.species = 'dog' LEFT JOIN jabs j ON j.pet_id = p.id AND j.year = 2025 GROUP BY o.name", 'merges namesakes'],
  ],
  hints: ['Every owner appears; only dogs count; a jab from another year does not help.', 'Limit matches in the join conditions, then count dogs once each, separately for those with no match.', 'FROM owners o LEFT JOIN pets p ON ... AND ... LEFT JOIN jabs j ON ... AND ... GROUP BY o.id'],
  explanation: 'Both filters sit in ON so owners survive; a NULL jab id marks a dog with no 2025 jab, and DISTINCT stops repeated jabs inflating counts.',
});

const suppliers = table('suppliers', 'id:i! name:t');
const parts = table('parts', 'id:i! supplier_id:i label:t');
const stock = table('stock', 'id:i! part_id:i quantity:i');
const sps = (s: Rows, p: Rows, k: Rows) => ({ suppliers: s, parts: p, stock: k });
const reviewParts = exercise({
  id: 'r-join-parts', role: 'review', area: 'joins', unit: 'left-join', skills: ['J3', 'J2'], difficulty: 'medium',
  title: 'Parts with no stock record',
  prompt: 'For every supplier, report how many of their parts have no stock record at all.',
  rules: ['Return supplier name, then the number of such parts.', 'Show 0 where there are none.', 'A stock record with quantity 0 is still a record.', 'Two suppliers may share a name.'],
  tables: [suppliers, parts, stock], columns: 'name unrecorded',
  cases: [
    { label: 'the sample data', tags: 'basic', data: sps([[1, 'Ace'], [2, 'Bay']], [[1, 1, 'bolt'], [2, 1, 'nut'], [3, 2, 'pin']], [[1, 1, 5], [2, 3, 0]]), expected: [['Ace', 1], ['Bay', 0]] },
    { label: 'a supplier with no parts', tags: 'unmatched_rows', data: sps([[1, 'Cor'], [2, 'Dex']], [[1, 1, 'cog']], []), expected: [['Cor', 1], ['Dex', 0]], hint: 'a supplier without parts has nothing unrecorded.', review: 'count-star-outer' },
    { label: 'repeated stock records and namesakes', tags: 'duplicates one_to_many', data: sps([[1, 'Elm'], [2, 'Elm']], [[1, 1, 'a'], [2, 2, 'b'], [3, 2, 'c']], [[1, 1, 2], [2, 1, 3]]), expected: [['Elm', 0], ['Elm', 2]], hint: 'check suppliers who share a name.' },
  ],
  reference: 'SELECT s.name, COUNT(DISTINCT CASE WHEN k.id IS NULL THEN p.id END) FROM suppliers s LEFT JOIN parts p ON p.supplier_id = s.id LEFT JOIN stock k ON k.part_id = p.id GROUP BY s.id, s.name',
  alternatives: ['SELECT name, (SELECT COUNT(*) FROM parts p WHERE p.supplier_id = s.id AND NOT EXISTS (SELECT 1 FROM stock k WHERE k.part_id = p.id)) FROM suppliers s'],
  wrong: [
    ['SELECT s.name, COUNT(p.id) FROM suppliers s LEFT JOIN parts p ON p.supplier_id = s.id LEFT JOIN stock k ON k.part_id = p.id WHERE k.id IS NULL AND p.id IS NOT NULL GROUP BY s.id', 'suppliers with none disappear'],
    ['SELECT s.name, COUNT(CASE WHEN k.id IS NULL THEN 1 END) FROM suppliers s LEFT JOIN parts p ON p.supplier_id = s.id LEFT JOIN stock k ON k.part_id = p.id GROUP BY s.id', 'counts a supplier with no parts as one'],
    ['SELECT s.name, COUNT(DISTINCT CASE WHEN k.id IS NULL THEN p.id END) FROM suppliers s LEFT JOIN parts p ON p.supplier_id = s.id LEFT JOIN stock k ON k.part_id = p.id GROUP BY s.name', 'merges namesakes'],
    ['SELECT s.name, COUNT(DISTINCT CASE WHEN k.quantity = 0 THEN p.id END) FROM suppliers s LEFT JOIN parts p ON p.supplier_id = s.id LEFT JOIN stock k ON k.part_id = p.id GROUP BY s.id', 'zero quantity treated as no record'],
  ],
  hints: ['Every supplier appears, and you are counting parts for which no match exists.', 'Keep all suppliers and parts, then count parts only where the stock side is empty.', 'FROM suppliers s LEFT JOIN parts p ... LEFT JOIN stock k ... GROUP BY s.id'],
  explanation: 'After two outer joins, a NULL stock id marks an unrecorded part; counting the part id only then gives 0 for suppliers with none.',
});

export const ASSESSMENTS: Exercise[] = [masteryMenu, reviewParking, masteryVenues, reviewTrips, masteryClinic, reviewParts];
