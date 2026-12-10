import { exercise, table, type Draft } from '../author';
import type { AuthoredCell, Exercise } from '../types';

type Shared = Pick<Draft, 'area' | 'skills'>;
const j1: Shared = { area: 'joins', skills: ['J1'] };
const j2: Shared = { area: 'joins', skills: ['J2'] };
const j3: Shared = { area: 'joins', skills: ['J3', 'J2'] };

type Rows = AuthoredCell[][];

const courses = table('courses', 'id:i! title:t');
const places = table('places', 'id:i! course_id:i? student:t');
const cp = (c: Rows, p: Rows) => ({ courses: c, places: p });
const innerGuided = exercise({
  ...j1, id: 'g-join-inner', role: 'guided', unit: 'inner-join', difficulty: 'easy',
  title: 'Who is on which course',
  prompt: 'The places table has one row for each booking: a student and the course they are booked on. List each booked student with the course title.',
  rules: ['Return student, then course title.', 'Places without a course and courses without students are left out.'],
  tables: [courses, places], columns: 'student title',
  cases: [
    { label: 'the sample data', tags: 'basic', data: cp([[1, 'Pottery'], [2, 'Welding']], [[1, 2, 'Ama'], [2, 1, 'Ben']]), expected: [['Ama', 'Welding'], ['Ben', 'Pottery']], review: 'wrong-key' },
    { label: 'unmatched rows on both sides', tags: 'unmatched_rows nulls', data: cp([[5, 'Choir'], [6, 'Chess']], [[1, 5, 'Cat'], [2, null, 'Dev']]), expected: [['Cat', 'Choir']], hint: 'only rows with a partner belong in this answer.' },
    { label: 'many students on one course', tags: 'one_to_many', data: cp([[9, 'Yoga'], [1, 'Maps']], [[1, 9, 'Eve'], [2, 9, 'Fay'], [3, 9, 'Gus']]), expected: [['Eve', 'Yoga'], ['Fay', 'Yoga'], ['Gus', 'Yoga']], review: 'no-condition' },
  ],
  reference: 'SELECT p.student, c.title FROM places p JOIN courses c ON c.id = p.course_id',
  alternatives: ['SELECT student, title FROM courses INNER JOIN places ON places.course_id = courses.id'],
  wrong: [
    ['SELECT p.student, c.title FROM places p JOIN courses c ON c.id = p.id', 'matches the wrong column'],
    ['SELECT p.student, c.title FROM places p, courses c', 'no join condition'],
    ['SELECT p.student, c.title FROM places p LEFT JOIN courses c ON c.id = p.course_id', 'keeps places without a course'],
  ],
  hints: ['The two pieces of information live in different tables that share a number.', 'JOIN the tables, matching the foreign key in places to the key of courses.', 'SELECT p..., c... FROM places p JOIN courses c ON c.... = p....'],
  explanation: 'places.course_id is a foreign key pointing at courses.id; a plain JOIN returns each matching pair.',
});

const pupils = table('pupils', 'id:i! name:t');
const clubs = table('clubs', 'id:i! club:t');
const members = table('members', 'id:i! pupil_id:i club_id:i');
const three = (p: Rows, c: Rows, m: Rows) => ({ pupils: p, clubs: c, members: m });
const threeGuided = exercise({
  ...j1, id: 'g-join-three', role: 'guided', unit: 'inner-join', difficulty: 'medium',
  title: 'Club membership list',
  prompt: 'A membership row links a pupil to a club. List the pupil name and club name for every membership.',
  rules: ['Return name, then club.'],
  tables: [pupils, clubs, members], columns: 'name club',
  cases: [
    { label: 'the sample data', tags: 'basic', data: three([[1, 'Hal'], [2, 'Ivy']], [[1, 'Drama'], [2, 'Robotics']], [[1, 1, 2], [2, 2, 1]]), expected: [['Hal', 'Robotics'], ['Ivy', 'Drama']], review: 'wrong-key' },
    { label: 'one pupil in two clubs', tags: 'one_to_many', data: three([[7, 'Jo']], [[3, 'Art'], [4, 'Run']], [[1, 7, 3], [2, 7, 4]]), expected: [['Jo', 'Art'], ['Jo', 'Run']] },
    { label: 'a pupil and a club with no membership', tags: 'unmatched_rows', data: three([[1, 'Kai'], [2, 'Lia']], [[1, 'Film'], [2, 'Code']], [[1, 2, 1]]), expected: [['Lia', 'Film']], review: 'no-condition' },
  ],
  reference: 'SELECT p.name, c.club FROM members m JOIN pupils p ON p.id = m.pupil_id JOIN clubs c ON c.id = m.club_id',
  alternatives: ['SELECT p.name, c.club FROM pupils p JOIN members m ON m.pupil_id = p.id JOIN clubs c ON m.club_id = c.id'],
  wrong: [
    ['SELECT p.name, c.club FROM members m JOIN pupils p ON p.id = m.id JOIN clubs c ON c.id = m.club_id', 'wrong key for pupils'],
    ['SELECT p.name, c.club FROM pupils p JOIN clubs c ON c.id = p.id', 'skips the linking table'],
    ['SELECT p.name, c.club FROM pupils p, clubs c', 'every combination'],
  ],
  hints: ['No single pair of tables holds the answer; one table links the other two.', 'Join the linking table to each of the others.', 'FROM members m JOIN pupils p ON ... JOIN clubs c ON ...'],
  explanation: 'The members table is a link: joining it to both sides turns pairs of ids into names.',
});

const rooms = table('rooms', 'id:i! room:t');
const bookings = table('bookings', 'id:i! room_id:i guest:t');
const rb = (r: Rows, b: Rows) => ({ rooms: r, bookings: b });
const leftGuided = exercise({
  ...j2, id: 'g-join-left', role: 'guided', unit: 'left-join', difficulty: 'easy',
  title: 'Every room and its guests',
  prompt: 'List every room with the guests booked into it. A room with no booking appears once, with no guest.',
  rules: ['Return room, then guest.', 'Use NULL where a room has no guest.'],
  tables: [rooms, bookings], columns: 'room guest',
  cases: [
    { label: 'the sample data', tags: 'basic unmatched_rows', data: rb([[1, 'Blue'], [2, 'Red']], [[1, 1, 'Max']]), expected: [['Blue', 'Max'], ['Red', null]], review: 'inner-drops-unmatched' },
    { label: 'no bookings at all', tags: 'empty', data: rb([[1, 'Oak'], [2, 'Elm']], []), expected: [['Oak', null], ['Elm', null]], review: 'inner-drops-unmatched' },
    { label: 'a room with two guests', tags: 'one_to_many', data: rb([[3, 'Sky']], [[1, 3, 'Ned'], [2, 3, 'Ora']]), expected: [['Sky', 'Ned'], ['Sky', 'Ora']] },
  ],
  reference: 'SELECT r.room, b.guest FROM rooms r LEFT JOIN bookings b ON b.room_id = r.id',
  alternatives: ['SELECT room, guest FROM bookings b RIGHT JOIN rooms r ON b.room_id = r.id'],
  wrong: [
    ['SELECT r.room, b.guest FROM rooms r JOIN bookings b ON b.room_id = r.id', 'drops empty rooms'],
    ['SELECT r.room, b.guest FROM bookings b LEFT JOIN rooms r ON b.room_id = r.id', 'keeps the wrong side'],
    ["SELECT r.room, COALESCE(b.guest, '') FROM rooms r LEFT JOIN bookings b ON b.room_id = r.id", 'shows text instead of NULL'],
  ],
  hints: ['Which table’s rows must never disappear?', 'Put that table first and use LEFT JOIN.', 'FROM rooms r LEFT JOIN bookings b ON ...'],
  explanation: 'LEFT JOIN keeps every room; where no booking matches, the guest column is NULL.',
});

const invoices = table('invoices', 'id:i! client:t');
const lines = table('lines', 'id:i! invoice_id:i quantity:i');
const il = (i: Rows, l: Rows) => ({ invoices: i, lines: l });
const countGuided = exercise({
  ...j3, id: 'g-join-count', role: 'guided', unit: 'cardinality', difficulty: 'medium',
  title: 'Invoices and items per client',
  prompt: 'Each invoice has one or more lines. For each client, report the number of invoices and the total quantity across their lines.',
  rules: ['Return client, number of invoices, total quantity.', 'Every invoice has at least one line.'],
  tables: [invoices, lines], columns: 'client invoices quantity',
  cases: [
    { label: 'the sample data', tags: 'basic one_to_many', data: il([[1, 'Acme'], [2, 'Bolt']], [[1, 1, 2], [2, 1, 3], [3, 2, 4]]), expected: [['Acme', 1, 5], ['Bolt', 1, 4]], hint: 'an invoice with several lines is still one invoice.', review: 'fan-out-count' },
    { label: 'a client with several invoices', tags: 'grouping', data: il([[1, 'Cove'], [2, 'Cove']], [[1, 1, 1], [2, 2, 1], [3, 2, 1]]), expected: [['Cove', 2, 3]], review: 'fan-out-count' },
    { label: 'identical lines', tags: 'duplicates', data: il([[1, 'Dune']], [[1, 1, 6], [2, 1, 6]]), expected: [['Dune', 1, 12]], hint: 'two lines with the same quantity both count.' },
  ],
  reference: 'SELECT i.client, COUNT(DISTINCT i.id), SUM(l.quantity) FROM invoices i JOIN lines l ON l.invoice_id = i.id GROUP BY i.client',
  alternatives: ['SELECT client, COUNT(*), SUM(q) FROM (SELECT i.id, i.client, SUM(l.quantity) AS q FROM invoices i JOIN lines l ON l.invoice_id = i.id GROUP BY i.id, i.client) GROUP BY client'],
  wrong: [
    ['SELECT i.client, COUNT(i.id), SUM(l.quantity) FROM invoices i JOIN lines l ON l.invoice_id = i.id GROUP BY i.client', 'counts lines as invoices'],
    ['SELECT i.client, COUNT(DISTINCT i.id), SUM(DISTINCT l.quantity) FROM invoices i JOIN lines l ON l.invoice_id = i.id GROUP BY i.client', 'drops equal quantities'],
    ['SELECT i.client, COUNT(DISTINCT i.id), COUNT(l.id) FROM invoices i JOIN lines l ON l.invoice_id = i.id GROUP BY i.client', 'counts lines instead of quantity'],
  ],
  hints: ['After joining, what does one row stand for?', 'An invoice repeats once per line, so count it with DISTINCT.', 'SELECT i.client, COUNT(DISTINCT ...), SUM(...) FROM ... JOIN ... GROUP BY i.client'],
  explanation: 'The join repeats each invoice once per line, so COUNT(DISTINCT i.id) counts invoices while SUM adds every line.',
});

const items = table('items', 'id:i! item:t');
const ratings = table('ratings', 'id:i! item_id:i approved:i');
const ir = (i: Rows, r: Rows) => ({ items: i, ratings: r });
const onGuided = exercise({
  ...j2, id: 'g-join-on', role: 'guided', unit: 'on-where', difficulty: 'medium',
  title: 'Approved ratings per item',
  prompt: 'For every item, report how many approved ratings it has (approved = 1).',
  rules: ['Return item, then the number of approved ratings.', 'Items with none show 0.'],
  tables: [items, ratings], columns: 'item approved_ratings',
  cases: [
    { label: 'the sample data', tags: 'basic', data: ir([[1, 'Kettle'], [2, 'Toaster']], [[1, 1, 1], [2, 1, 0], [3, 2, 0]]), expected: [['Kettle', 1], ['Toaster', 0]], review: 'where-undoes-left' },
    { label: 'an item with no ratings', tags: 'unmatched_rows', data: ir([[1, 'Fan'], [2, 'Iron']], [[1, 1, 1], [2, 1, 1]]), expected: [['Fan', 2], ['Iron', 0]], review: 'count-star-outer' },
    { label: 'nothing approved anywhere', tags: 'zero', data: ir([[4, 'Mixer']], [[1, 4, 0]]), expected: [['Mixer', 0]], review: 'where-undoes-left' },
  ],
  reference: 'SELECT i.item, COUNT(r.id) FROM items i LEFT JOIN ratings r ON r.item_id = i.id AND r.approved = 1 GROUP BY i.id, i.item',
  alternatives: ['SELECT item, (SELECT COUNT(*) FROM ratings r WHERE r.item_id = i.id AND r.approved = 1) FROM items i', 'SELECT i.item, COALESCE(SUM(r.approved), 0) FROM items i LEFT JOIN ratings r ON r.item_id = i.id GROUP BY i.id'],
  wrong: [
    ['SELECT i.item, COUNT(r.id) FROM items i LEFT JOIN ratings r ON r.item_id = i.id WHERE r.approved = 1 GROUP BY i.id', 'WHERE drops items with none'],
    ['SELECT i.item, COUNT(*) FROM items i LEFT JOIN ratings r ON r.item_id = i.id AND r.approved = 1 GROUP BY i.id', 'COUNT(*) counts the empty row'],
    ['SELECT i.item, COUNT(r.id) FROM items i LEFT JOIN ratings r ON r.item_id = i.id GROUP BY i.id', 'counts unapproved too'],
  ],
  hints: ['Every item must appear, but only some ratings should match.', 'LEFT JOIN, and put the approval test where it limits matches rather than removing rows.', 'FROM items i LEFT JOIN ratings r ON r.item_id = i.id AND ... GROUP BY i.id'],
  explanation: 'The approval test in ON limits which ratings match without removing items that have none.',
});

const products = table('products', 'id:i! product:t');
const orderLines = table('order_lines', 'id:i! product_id:i? quantity:i');
const po = (p: Rows, o: Rows) => ({ products: p, order_lines: o });
const never = exercise({
  ...j2, id: 'ind-join-never-ordered', role: 'independent', unit: 'left-join', difficulty: 'medium',
  title: 'Products nobody ordered',
  prompt: 'List the names of products that appear on no order line.',
  rules: ['Return the product name only.', 'Some order lines are for services and have no product.'],
  tables: [products, orderLines], columns: 'product',
  cases: [
    { label: 'the sample data', tags: 'basic', data: po([[1, 'Glue'], [2, 'Tape'], [3, 'Pins']], [[1, 1, 2], [2, 1, 1], [3, 3, 5]]), expected: [['Tape']] },
    { label: 'lines without a product', tags: 'nulls', data: po([[1, 'Ink'], [2, 'Nib']], [[1, 2, 1], [2, null, 1]]), expected: [['Ink']], hint: 'check how a missing product id affects your test.' },
    { label: 'nothing ordered', tags: 'empty', data: po([[1, 'Wax'], [2, 'Wick']], []), expected: [['Wax'], ['Wick']], review: 'inner-drops-unmatched' },
  ],
  reference: 'SELECT p.product FROM products p LEFT JOIN order_lines o ON o.product_id = p.id WHERE o.id IS NULL',
  alternatives: ['SELECT product FROM products p WHERE NOT EXISTS (SELECT 1 FROM order_lines o WHERE o.product_id = p.id)'],
  wrong: [
    ['SELECT product FROM products WHERE id NOT IN (SELECT product_id FROM order_lines)', 'NOT IN with a NULL returns nothing'],
    ['SELECT p.product FROM products p JOIN order_lines o ON o.product_id <> p.id', 'pairs with other products'],
    ['SELECT p.product FROM products p LEFT JOIN order_lines o ON o.product_id = p.id', 'no test for missing matches'],
  ],
  hints: ['You are looking for rows that have no partner.', 'Keep all products and then look for the ones where nothing matched.', 'FROM products p LEFT JOIN order_lines o ON ... WHERE o.... IS NULL'],
  explanation: 'After a LEFT JOIN, a NULL key on the right means no match. NOT IN is risky here because one NULL product id makes it return nothing.',
});

const doctors = table('doctors', 'id:i! doctor:t');
const appointments = table('appointments', 'id:i! doctor_id:i year:i');
const da = (d: Rows, a: Rows) => ({ doctors: d, appointments: a });
const yearly = exercise({
  ...j2, id: 'ind-join-year-count', role: 'independent', unit: 'on-where', difficulty: 'medium',
  title: 'Appointments in 2025',
  prompt: 'Report every doctor with the number of appointments they had in 2025.',
  rules: ['Return doctor, then the number of appointments.', 'A doctor with none in 2025 shows 0.', 'Two doctors may share a name.'],
  tables: [doctors, appointments], columns: 'doctor appointments_2025',
  cases: [
    { label: 'the sample data', tags: 'basic', data: da([[1, 'Rao'], [2, 'Sol']], [[1, 1, 2025], [2, 1, 2025], [3, 2, 2024]]), expected: [['Rao', 2], ['Sol', 0]], review: 'where-undoes-left' },
    { label: 'a doctor with no appointments at all', tags: 'unmatched_rows', data: da([[1, 'Tan'], [2, 'Ude']], [[1, 1, 2025], [2, 1, 2023]]), expected: [['Tan', 1], ['Ude', 0]], review: 'count-star-outer' },
    { label: 'two doctors with one name', tags: 'duplicates', data: da([[1, 'Lin'], [2, 'Lin']], [[1, 1, 2025], [2, 2, 2025], [3, 2, 2025]]), expected: [['Lin', 1], ['Lin', 2]], hint: 'two different people should not be merged.' },
  ],
  reference: 'SELECT d.doctor, COUNT(a.id) FROM doctors d LEFT JOIN appointments a ON a.doctor_id = d.id AND a.year = 2025 GROUP BY d.id, d.doctor',
  alternatives: ['SELECT doctor, (SELECT COUNT(*) FROM appointments a WHERE a.doctor_id = d.id AND a.year = 2025) FROM doctors d'],
  wrong: [
    ['SELECT d.doctor, COUNT(a.id) FROM doctors d LEFT JOIN appointments a ON a.doctor_id = d.id WHERE a.year = 2025 GROUP BY d.id', 'WHERE drops doctors with none'],
    ['SELECT d.doctor, COUNT(a.id) FROM doctors d LEFT JOIN appointments a ON a.doctor_id = d.id AND a.year = 2025 GROUP BY d.doctor', 'merges namesakes'],
    ['SELECT d.doctor, COUNT(*) FROM doctors d LEFT JOIN appointments a ON a.doctor_id = d.id AND a.year = 2025 GROUP BY d.id', 'counts the empty row'],
  ],
  hints: ['Every doctor must appear, while only one year’s appointments count.', 'Think about where the year test goes in an outer join, and what to group by.', 'FROM doctors d LEFT JOIN appointments a ON ... AND ... GROUP BY d.id'],
  explanation: 'The year test belongs in ON, the count must use an appointment column, and grouping by id keeps namesakes apart.',
});

const readers = table('readers', 'id:i! reader:t');
const checkouts = table('checkouts', 'id:i! reader_id:i returned:i');
const fines = table('fines', 'id:i! checkout_id:i amount:i');
const rcf = (r: Rows, c: Rows, f: Rows) => ({ readers: r, checkouts: c, fines: f });
const masteryLibrary = exercise({
  ...j3, id: 'm-join-library', role: 'mastery', unit: 'cardinality', difficulty: 'hard',
  title: 'Reader account summary',
  prompt: 'For every reader, report how many checkouts they have made and the total of all fines on those checkouts. One checkout can receive several fines.',
  rules: ['Return reader, checkouts, total fines.', 'Show 0 where there is nothing.', 'Two readers may share a name.'],
  tables: [readers, checkouts, fines], columns: 'reader checkouts total_fines',
  cases: [
    { label: 'the sample data', tags: 'basic', data: rcf([[1, 'Pat'], [2, 'Quinn']], [[1, 1, 1], [2, 1, 0]], [[1, 1, 5], [2, 1, 3]]), expected: [['Pat', 2, 8], ['Quinn', 0, 0]], review: 'fan-out-count' },
    { label: 'checkouts without fines', tags: 'unmatched_rows', data: rcf([[1, 'Ros']], [[1, 1, 1], [2, 1, 1], [3, 1, 0]], []), expected: [['Ros', 3, 0]], review: 'inner-drops-unmatched' },
    { label: 'namesakes and equal fines', tags: 'duplicates one_to_many', data: rcf([[1, 'Sky'], [2, 'Sky']], [[1, 1, 1], [2, 2, 1]], [[1, 1, 4], [2, 1, 4], [3, 2, 4]]), expected: [['Sky', 1, 8], ['Sky', 1, 4]], hint: 'check repeated checkouts, equal fine amounts and readers who share a name.' },
  ],
  reference: 'SELECT r.reader, COUNT(DISTINCT c.id), COALESCE(SUM(f.amount), 0) FROM readers r LEFT JOIN checkouts c ON c.reader_id = r.id LEFT JOIN fines f ON f.checkout_id = c.id GROUP BY r.id, r.reader',
  alternatives: ['SELECT reader, (SELECT COUNT(*) FROM checkouts c WHERE c.reader_id = r.id), (SELECT COALESCE(SUM(f.amount), 0) FROM fines f JOIN checkouts c ON c.id = f.checkout_id WHERE c.reader_id = r.id) FROM readers r'],
  wrong: [
    ['SELECT r.reader, COUNT(c.id), COALESCE(SUM(f.amount), 0) FROM readers r LEFT JOIN checkouts c ON c.reader_id = r.id LEFT JOIN fines f ON f.checkout_id = c.id GROUP BY r.id', 'counts repeated checkouts'],
    ['SELECT r.reader, COUNT(DISTINCT c.id), COALESCE(SUM(f.amount), 0) FROM readers r JOIN checkouts c ON c.reader_id = r.id JOIN fines f ON f.checkout_id = c.id GROUP BY r.id', 'drops rows without partners'],
    ['SELECT r.reader, COUNT(DISTINCT c.id), COALESCE(SUM(DISTINCT f.amount), 0) FROM readers r LEFT JOIN checkouts c ON c.reader_id = r.id LEFT JOIN fines f ON f.checkout_id = c.id GROUP BY r.id', 'merges equal fines'],
    ['SELECT r.reader, COUNT(DISTINCT c.id), COALESCE(SUM(f.amount), 0) FROM readers r LEFT JOIN checkouts c ON c.reader_id = r.id LEFT JOIN fines f ON f.checkout_id = c.id GROUP BY r.reader', 'merges namesakes'],
  ],
  hints: ['Every reader appears, and one of the joins can repeat a checkout.', 'Use outer joins down both levels and count checkouts so that repeats do not matter.', 'FROM readers r LEFT JOIN checkouts c ... LEFT JOIN fines f ... GROUP BY r.id'],
  explanation: 'Two outer joins keep readers and checkouts without partners; COUNT(DISTINCT) undoes the repetition caused by multiple fines.',
});

const shops = table('shops', 'id:i! shop:t');
const visitsT = table('visits', 'id:i! shop_id:i month:i');
const purchases = table('purchases', 'id:i! visit_id:i amount:i');
const svp = (s: Rows, v: Rows, p: Rows) => ({ shops: s, visits: v, purchases: p });
const masteryShops = exercise({
  ...j3, id: 'm-join-shops', role: 'mastery', unit: 'cardinality', difficulty: 'hard',
  title: 'Shop performance in month 6',
  prompt: 'For every shop, report the number of visits in month 6 and the money taken from purchases made during those visits. A visit may have several purchases or none.',
  rules: ['Return shop, visits, takings.', 'Show 0 where there is nothing.'],
  tables: [shops, visitsT, purchases], columns: 'shop visits takings',
  cases: [
    { label: 'the sample data', tags: 'basic', data: svp([[1, 'Quay'], [2, 'Park']], [[1, 1, 6], [2, 1, 6], [3, 2, 5]], [[1, 1, 10], [2, 1, 15], [3, 3, 99]]), expected: [['Quay', 2, 25], ['Park', 0, 0]] },
    { label: 'visits without purchases', tags: 'unmatched_rows', data: svp([[1, 'Mill']], [[1, 1, 6], [2, 1, 6]], []), expected: [['Mill', 2, 0]], review: 'inner-drops-unmatched' },
    { label: 'a shop never visited and repeated purchases', tags: 'duplicates one_to_many', data: svp([[1, 'Lane'], [2, 'Gate']], [[1, 1, 6]], [[1, 1, 7], [2, 1, 7], [3, 1, 7]]), expected: [['Lane', 1, 21], ['Gate', 0, 0]], hint: 'one visit with several purchases is still one visit.', review: 'fan-out-count' },
  ],
  reference: 'SELECT s.shop, COUNT(DISTINCT v.id), COALESCE(SUM(p.amount), 0) FROM shops s LEFT JOIN visits v ON v.shop_id = s.id AND v.month = 6 LEFT JOIN purchases p ON p.visit_id = v.id GROUP BY s.id, s.shop',
  alternatives: ['WITH june AS (SELECT v.id, v.shop_id, COALESCE(SUM(p.amount), 0) AS total FROM visits v LEFT JOIN purchases p ON p.visit_id = v.id WHERE v.month = 6 GROUP BY v.id, v.shop_id) SELECT s.shop, COUNT(j.id), COALESCE(SUM(j.total), 0) FROM shops s LEFT JOIN june j ON j.shop_id = s.id GROUP BY s.id, s.shop'],
  wrong: [
    ['SELECT s.shop, COUNT(DISTINCT v.id), COALESCE(SUM(p.amount), 0) FROM shops s LEFT JOIN visits v ON v.shop_id = s.id LEFT JOIN purchases p ON p.visit_id = v.id WHERE v.month = 6 GROUP BY s.id', 'WHERE drops quiet shops'],
    ['SELECT s.shop, COUNT(v.id), COALESCE(SUM(p.amount), 0) FROM shops s LEFT JOIN visits v ON v.shop_id = s.id AND v.month = 6 LEFT JOIN purchases p ON p.visit_id = v.id GROUP BY s.id', 'counts repeated visits'],
    ['SELECT s.shop, COUNT(DISTINCT v.id), COALESCE(SUM(p.amount), 0) FROM shops s LEFT JOIN visits v ON v.shop_id = s.id LEFT JOIN purchases p ON p.visit_id = v.id GROUP BY s.id', 'month ignored'],
    ['SELECT s.shop, COUNT(DISTINCT v.id), SUM(p.amount) FROM shops s LEFT JOIN visits v ON v.shop_id = s.id AND v.month = 6 LEFT JOIN purchases p ON p.visit_id = v.id GROUP BY s.id', 'NULL takings'],
  ],
  hints: ['Every shop must appear, only one month counts, and one visit can repeat.', 'Place the month test where it keeps all shops, and count visits once each.', 'FROM shops s LEFT JOIN visits v ON ... AND ... LEFT JOIN purchases p ON ... GROUP BY s.id'],
  explanation: 'The month test sits in ON, both joins are outer, and COUNT(DISTINCT) stops purchases inflating the visit count.',
});

const teams = table('teams', 'id:i! team:t');
const players = table('players', 'id:i! team_id:i');
const goals = table('goals', 'id:i! player_id:i points:i');
const tpg = (t: Rows, p: Rows, g: Rows) => ({ teams: t, players: p, goals: g });
const reviewTeams = exercise({
  ...j3, id: 'r-join-teams', role: 'review', unit: 'cardinality', difficulty: 'medium',
  title: 'Squad size and points',
  prompt: 'For every team, report how many players it has and the total points scored by those players. A player may have scored several times or not at all.',
  rules: ['Return team, players, points.', 'Show 0 where there is nothing.'],
  tables: [teams, players, goals], columns: 'team players points',
  cases: [
    { label: 'the sample data', tags: 'basic', data: tpg([[1, 'Owls'], [2, 'Yaks']], [[1, 1], [2, 1]], [[1, 1, 2], [2, 1, 3]]), expected: [['Owls', 2, 5], ['Yaks', 0, 0]], review: 'fan-out-count' },
    { label: 'players who never scored', tags: 'unmatched_rows', data: tpg([[1, 'Elks']], [[1, 1], [2, 1], [3, 1]], []), expected: [['Elks', 3, 0]], review: 'inner-drops-unmatched' },
    { label: 'equal scores', tags: 'duplicates', data: tpg([[1, 'Bats'], [2, 'Rams']], [[1, 1], [2, 2]], [[1, 1, 1], [2, 1, 1], [3, 2, 1]]), expected: [['Bats', 1, 2], ['Rams', 1, 1]], review: 'fan-out-count' },
  ],
  reference: 'SELECT t.team, COUNT(DISTINCT p.id), COALESCE(SUM(g.points), 0) FROM teams t LEFT JOIN players p ON p.team_id = t.id LEFT JOIN goals g ON g.player_id = p.id GROUP BY t.id, t.team',
  alternatives: ['SELECT team, (SELECT COUNT(*) FROM players p WHERE p.team_id = t.id), (SELECT COALESCE(SUM(points), 0) FROM goals g JOIN players p ON p.id = g.player_id WHERE p.team_id = t.id) FROM teams t'],
  wrong: [
    ['SELECT t.team, COUNT(p.id), COALESCE(SUM(g.points), 0) FROM teams t LEFT JOIN players p ON p.team_id = t.id LEFT JOIN goals g ON g.player_id = p.id GROUP BY t.id', 'counts a player once per goal'],
    ['SELECT t.team, COUNT(DISTINCT p.id), COALESCE(SUM(g.points), 0) FROM teams t JOIN players p ON p.team_id = t.id JOIN goals g ON g.player_id = p.id GROUP BY t.id', 'drops unmatched'],
    ['SELECT t.team, COUNT(DISTINCT p.id), COALESCE(SUM(DISTINCT g.points), 0) FROM teams t LEFT JOIN players p ON p.team_id = t.id LEFT JOIN goals g ON g.player_id = p.id GROUP BY t.id', 'merges equal scores'],
  ],
  hints: ['All teams appear, and one join can repeat a player.', 'Join outwards from teams and count each player once.', 'FROM teams t LEFT JOIN players p ... LEFT JOIN goals g ... GROUP BY t.id'],
  explanation: 'Outer joins keep empty teams and scoreless players; COUNT(DISTINCT p.id) ignores the repetition from several goals.',
});

const staffT = table('staff', 'id:i! person:t');
const trainings = table('trainings', 'id:i! staff_id:i? course:t');
const st = (s: Rows, t: Rows) => ({ staff: s, trainings: t });
const reviewSafety = exercise({
  ...j2, id: 'r-join-safety', role: 'review', unit: 'on-where', difficulty: 'medium',
  title: 'Safety training outstanding',
  prompt: "List the people who have no record of the course 'safety'. They may have taken other courses.",
  rules: ['Return the person’s name only.', 'Some training records are not linked to anyone.'],
  tables: [staffT, trainings], columns: 'person',
  cases: [
    { label: 'the sample data', tags: 'basic', data: st([[1, 'Abe'], [2, 'Bri'], [3, 'Cyd']], [[1, 1, 'safety'], [2, 2, 'first aid']]), expected: [['Bri'], ['Cyd']], review: 'where-undoes-left' },
    { label: 'several courses per person', tags: 'one_to_many', data: st([[1, 'Dax'], [2, 'Eli']], [[1, 1, 'first aid'], [2, 1, 'safety'], [3, 2, 'fire'], [4, 2, 'first aid']]), expected: [['Eli']], hint: 'having another course does not mean this one is missing.' },
    { label: 'unlinked records', tags: 'nulls', data: st([[1, 'Fox'], [2, 'Gia']], [[1, null, 'safety'], [2, 2, 'safety']]), expected: [['Fox']], hint: 'check how a record with no person affects your answer.' },
  ],
  reference: "SELECT s.person FROM staff s LEFT JOIN trainings t ON t.staff_id = s.id AND t.course = 'safety' WHERE t.id IS NULL",
  alternatives: ["SELECT person FROM staff s WHERE NOT EXISTS (SELECT 1 FROM trainings t WHERE t.staff_id = s.id AND t.course = 'safety')"],
  wrong: [
    ["SELECT s.person FROM staff s LEFT JOIN trainings t ON t.staff_id = s.id WHERE t.course <> 'safety'", 'keeps people with other courses and drops people with none'],
    ["SELECT s.person FROM staff s LEFT JOIN trainings t ON t.staff_id = s.id WHERE t.id IS NULL", 'only people with no training at all'],
    ["SELECT person FROM staff WHERE id NOT IN (SELECT staff_id FROM trainings WHERE course = 'safety')", 'NOT IN with a NULL returns nothing'],
  ],
  hints: ['You want people for whom a particular match does not exist.', 'Limit what counts as a match, then look for those with none.', 'FROM staff s LEFT JOIN trainings t ON ... AND ... WHERE t.... IS NULL'],
  explanation: 'The course test in ON limits matches to safety records; people left with NULL have none.',
});

export const JOINS: Exercise[] = [
  innerGuided, threeGuided, leftGuided, countGuided, onGuided,
  never, yearly, masteryLibrary, masteryShops, reviewTeams, reviewSafety,
];
