/**
 * Database theory and query reasoning: short notes and questions with one answer.
 * Questions with a query are verified by running it (tests/integration/theory.test.ts).
 */
import type { ConceptId } from './curriculum';
import type { AuthoredCell } from './types';

export interface TheoryTopic {
  id: string;
  title: string;
  /** General ideas, true of relational databases broadly. */
  notes: { title: string; text: string }[];
  /** How SQLite, which runs here, behaves. */
  sqlite?: string[];
  /** Read-only examples the student can run. */
  demos?: { title: string; setup: string; sql: string; note: string }[];
}

export interface Quiz {
  id: string;
  topic: string;
  format: 'choice' | 'predict' | 'debug';
  prompt: string;
  /** Shown above the options. */
  code?: string;
  options: string[];
  answer: number;
  explanation: string;
  concept?: ConceptId;
  /**
   * predict: running code after setup gives `result`.
   * debug: among the options (queries), only the answer gives `result`.
   * choice: `sql` demonstrates the claim and gives `result`.
   */
  check?: { setup: string; sql?: string; result: AuthoredCell[][] };
}

const ORDERS =
  "CREATE TABLE orders(id INTEGER PRIMARY KEY, customer INTEGER, day TEXT, amount INTEGER); CREATE INDEX orders_customer_day ON orders(customer, day); INSERT INTO orders VALUES (1,1,'2024-01-01',10),(2,2,'2024-01-02',20),(3,1,'2024-02-01',30);";

const note = (title: string, text: string) => ({ title, text });

export const THEORY_TOPICS: TheoryTopic[] = [
  {
    id: 'keys', title: 'Keys and constraints',
    notes: [
      note('Primary key', 'A primary key identifies each row: unique and not NULL. A table has one primary key, which may use several columns (composite).'),
      note('Candidate key', 'A candidate key is any minimal set of columns that could serve as the key. One is chosen as primary; the others are often declared UNIQUE.'),
      note('Foreign key', 'A foreign key must match a key value in the referenced table, or be NULL. It stops rows from pointing at things that do not exist.'),
      note('Other constraints', 'Other constraints: NOT NULL, UNIQUE, CHECK (a condition each row must meet) and DEFAULT (a value used when none is given).'),
    ],
    sqlite: [
      'Foreign keys are checked only when PRAGMA foreign_keys = ON.',
      'An INTEGER PRIMARY KEY column is filled automatically. Other primary key columns in ordinary tables may hold NULL unless declared NOT NULL, a known SQLite quirk.',
    ],
  },
  {
    id: 'normalisation', title: 'Normalisation (1NF to 3NF)',
    notes: [
      note('Why normalise', 'Normalisation removes repeated facts so that each is stored once and cannot disagree with itself.'),
      note('First normal form (1NF)', 'Each column holds one value, with no lists or repeating groups.'),
      note('Second normal form (2NF)', '1NF, and every non-key column depends on the whole key, not just part of a composite key.'),
      note('Third normal form (3NF)', '2NF, and non-key columns do not depend on other non-key columns.'),
      note('Denormalising on purpose', 'Reporting databases often denormalise on purpose to avoid joins, accepting the cost of keeping copies in step.'),
    ],
  },
  {
    id: 'transactions', title: 'Transactions and ACID',
    notes: [
      note('Transactions', 'A transaction is a group of changes that succeeds or fails as one. BEGIN starts it, COMMIT keeps it, ROLLBACK discards it.'),
      note('Atomicity', 'All or nothing.'),
      note('Consistency', 'Constraints hold before and after.'),
      note('Isolation', 'Concurrent transactions do not see each other’s unfinished work (to a chosen degree).'),
      note('Durability', 'Committed changes survive a crash.'),
      note('Deadlock', 'A deadlock is two transactions each waiting for a lock the other holds. The database cancels one; applications retry. Locking things in the same order reduces deadlocks.'),
    ],
    sqlite: [
      'Without BEGIN, each statement is its own transaction.',
      'SQLite allows one writer at a time. A second writer receives a "busy" error or waits, rather than the row-level locking of server databases.',
    ],
  },
  {
    id: 'isolation', title: 'Isolation levels',
    notes: [
      note('Dirty read', 'Seeing another transaction’s uncommitted change.'),
      note('Non-repeatable read', 'The same row reads differently the second time.'),
      note('Phantom read', 'The same search finds new rows the second time.'),
      note('Levels in the standard', 'In the SQL standard: READ UNCOMMITTED allows all three; READ COMMITTED prevents dirty reads; REPEATABLE READ also prevents non-repeatable reads; SERIALIZABLE prevents all three.'),
      note('Real databases differ', 'Real databases differ from the table in the standard. For example, PostgreSQL never shows dirty reads, and MySQL InnoDB’s default is REPEATABLE READ.'),
      note('The trade-off', 'Stronger isolation means more waiting or more retries.'),
    ],
    sqlite: ['Transactions are serializable by default; the isolation levels above cannot be selected in the same way.'],
  },
  {
    id: 'indexes', title: 'Indexes',
    notes: [
      note('What an index is', 'An index is a sorted structure that lets the database find rows without reading the whole table.'),
      note('What it costs and gains', 'It speeds up matching, ranges, joins and some sorting. It costs space and makes writes slower, because the index must be updated too.'),
      note('Composite indexes', 'A composite index on (customer, day) helps searches on customer, or on customer and day. It usually does not help a search on day alone, as a phone book sorted by surname does not help you find a first name.'),
      note('Functions on indexed columns', 'Wrapping an indexed column in a function usually prevents the index from being used for that condition.'),
    ],
    sqlite: ['EXPLAIN QUERY PLAN shows "SCAN" for reading every row and "SEARCH … USING INDEX" when an index narrows the search. The exact wording varies between versions.'],
    demos: [
      { title: 'Search using the index', setup: ORDERS, sql: 'EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer = 1', note: 'customer is the first column of the index.' },
      { title: 'Second column only', setup: ORDERS, sql: "EXPLAIN QUERY PLAN SELECT * FROM orders WHERE day = '2024-01-01'", note: 'The index is sorted by customer first, so it cannot narrow this search.' },
      { title: 'A function hides the column', setup: ORDERS, sql: 'EXPLAIN QUERY PLAN SELECT * FROM orders WHERE abs(customer) = 1', note: 'The database cannot look abs(customer) up in an index on customer.' },
    ],
  },
  {
    id: 'optimisation', title: 'Reading and improving queries',
    notes: [
      note('Fetch only what you need', 'Filter early and only fetch the columns and rows you need. Remove joins whose columns and effect you do not use, but check that the join was not also filtering.'),
      note('Compare the bare column', 'Prefer conditions that compare the bare column: a date range rather than a function applied to every date.'),
      note('EXISTS, IN and joins', 'EXISTS can stop at the first match. Whether it beats IN or a join depends on the database and the data; many optimisers treat them alike.'),
      note('Measure before judging', 'Compare approaches by reading their plans and testing with realistic data. One timing on a tiny table proves nothing.'),
      note('Readability first', 'Readable queries are easier to check and change. Optimise what measurement shows to be slow. Nothing in this application grades speed.'),
    ],
    demos: [
      { title: 'A range keeps the index usable', setup: ORDERS, sql: "EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer = 1 AND day >= '2024-01-01' AND day < '2024-02-01'", note: 'Both parts of the index are used.' },
      { title: 'The same question with a function', setup: ORDERS, sql: "EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer = 1 AND strftime('%Y-%m', day) = '2024-01'", note: 'Only the customer part of the index narrows the search.' },
    ],
  },
  {
    id: 'design', title: 'Views, design and removing data',
    notes: [
      note('Views', 'A view is a saved query that can be used like a table. It stores no rows of its own (unlike a materialised view, which some databases offer).'),
      note('Table design', 'Design: one table per kind of thing; a linking table for many-to-many; foreign keys on the "many" side of one-to-many.'),
      note('OLTP and OLAP', 'OLTP systems run many small reads and writes and are usually normalised. OLAP systems run large analytical queries over history and are often denormalised, for example into star schemas.'),
      note('DELETE, TRUNCATE and DROP', 'DELETE removes chosen rows (all, if there is no WHERE). TRUNCATE empties a table quickly, with fewer options. DROP removes the table itself, structure included. Whether TRUNCATE and DROP can be rolled back depends on the database.'),
    ],
    sqlite: ['SQLite has no TRUNCATE statement and no materialised views.'],
  },
  {
    id: 'dialects', title: 'Differences between databases',
    notes: [
      note('Row limits', 'Row limits: LIMIT (SQLite, PostgreSQL, MySQL), TOP or OFFSET … FETCH (SQL Server).'),
      note('Joining text', 'Joining text: || (standard, SQLite, PostgreSQL); CONCAT() (MySQL, where || usually means OR).'),
      note('Date functions', 'Date functions differ widely: strftime (SQLite), EXTRACT and date_trunc (PostgreSQL), DATE_FORMAT (MySQL).'),
      note('Where NULL sorts', 'NULL sort position differs: first by default ascending in SQLite and MySQL, last in PostgreSQL and Oracle.'),
      note('In an interview', 'State your database in an interview, and say when you are unsure of a function name.'),
    ],
    sqlite: ['SQLite lets a column hold values of other types than declared (type affinity), and allows columns in SELECT that are neither grouped nor aggregated. Many databases reject both.'],
  },
  { id: 'reasoning', title: 'Predict and debug', notes: [note('How to approach these', 'Read each query carefully: decide what it returns, or which replacement does what is asked. These check understanding; they do not replace writing queries.')] },
];

const T = 'CREATE TABLE t(id INTEGER, grp TEXT, v INTEGER); INSERT INTO t VALUES (1,\'a\',5),(2,\'a\',NULL),(3,\'b\',5);';
const q = (id: string, topic: string, prompt: string, options: string[], answer: number, explanation: string, more: Partial<Quiz> = {}): Quiz => ({
  id, topic, format: 'choice', prompt, options, answer, explanation, ...more,
});

export const QUIZ: Quiz[] = [
  q('keys-primary', 'keys', 'Which is true of a primary key?', ['It may repeat if other columns differ', 'It is unique for each row', 'A table may have several primary keys', 'It must be a single column'], 1, 'The primary key identifies a row, so no two rows share it. It may span several columns, but there is only one per table.'),
  q('keys-foreign', 'keys', 'orders.customer_id is a foreign key to customers.id. With checking enabled, what does it prevent?', ['Two orders for one customer', 'An order whose customer_id matches no customer', 'A customer with no orders', 'A NULL customer_id'], 1, 'A non-NULL foreign key value must exist in the referenced table. NULL is allowed unless the column is also NOT NULL.'),
  q('keys-unique', 'keys', 'How does a UNIQUE constraint on email differ from a primary key?', ['It allows only one NULL in every database', 'A table may have several UNIQUE constraints', 'It cannot be referenced by a foreign key', 'It is not enforced'], 1, 'A table has one primary key but any number of unique constraints. How NULLs are treated under UNIQUE varies between databases.'),
  q('keys-check', 'keys', 'Which constraint rejects a negative price?', ['UNIQUE', 'DEFAULT 0', 'CHECK (price >= 0)', 'FOREIGN KEY'], 2, 'CHECK states a condition every row must satisfy.'),
  q('nf-1', 'normalisation', 'A column "phones" holds "123, 456". Which normal form does this break first?', ['1NF', '2NF', '3NF', 'None'], 0, 'A list inside one value breaks 1NF.'),
  q('nf-2', 'normalisation', 'order_lines has key (order_id, product_id) and a column product_name. What is wrong?', ['product_name depends on only part of the key (2NF)', 'A composite key is never allowed', 'It breaks 1NF', 'Nothing'], 0, 'The name depends on product_id alone, so it belongs in a products table.'),
  q('nf-3', 'normalisation', 'employees(id, dept_id, dept_floor): the floor is decided by the department. Which rule is broken?', ['1NF', '2NF', '3NF', 'None'], 2, 'dept_floor depends on dept_id, a non-key column: a transitive dependency.'),
  q('nf-why', 'normalisation', 'What is the main risk of storing a customer’s address on every order row, if it is meant to be their current address?', ['Queries cannot filter on it', 'Copies can disagree after an update', 'The primary key stops being unique', 'Indexes cannot be used'], 1, 'Redundant copies allow update anomalies. (Recording the address used for that order would be a different, legitimate fact.)'),
  q('tx-atomic', 'transactions', 'A transfer subtracts from one account, then crashes before adding to the other. Which property means the subtraction must not remain?', ['Atomicity', 'Isolation', 'Durability', 'Normalisation'], 0, 'Atomicity: all of the transaction happens, or none of it.'),
  q('tx-rollback', 'transactions', 'After BEGIN, two rows are deleted and then ROLLBACK runs. How many of those rows are gone?', ['None', 'One', 'Two', 'It depends on the row order'], 0, 'ROLLBACK discards every change made in the transaction.'),
  q('tx-durable', 'transactions', 'What does durability promise?', ['A committed change survives a crash', 'Uncommitted changes survive a crash', 'Queries run quickly', 'No two users read the same row'], 0, 'Once COMMIT succeeds, the change is not lost by a later failure.'),
  q('tx-deadlock', 'transactions', 'T1 locks row A and wants B. T2 locks row B and wants A. What usually happens?', ['Both wait forever in every database', 'The database detects a deadlock and cancels one', 'Both commit', 'The rows are merged'], 1, 'Most server databases detect the cycle and abort one transaction, which can be retried.'),
  q('iso-dirty', 'isolation', 'You read a price that another transaction changed but then rolled back. What was this?', ['A phantom read', 'A dirty read', 'A non-repeatable read', 'A deadlock'], 1, 'Reading uncommitted data is a dirty read.'),
  q('iso-repeat', 'isolation', 'You read one row twice in a transaction and its value changed in between because someone committed. What was this?', ['Dirty read', 'Non-repeatable read', 'Phantom read', 'Atomicity failure'], 1, 'The same row read differently: non-repeatable.'),
  q('iso-phantom', 'isolation', 'A count of rows matching a condition goes from 3 to 4 within your transaction. What was this?', ['Phantom read', 'Dirty write', 'Durability', 'Rollback'], 0, 'New rows appearing for the same search are phantoms.'),
  q('iso-level', 'isolation', 'In the SQL standard, what is the weakest level that prevents dirty reads?', ['READ UNCOMMITTED', 'READ COMMITTED', 'REPEATABLE READ', 'SERIALIZABLE'], 1, 'READ COMMITTED only lets you see committed data.'),
  q('ix-composite', 'indexes', 'With an index on (country, city), which search is it least likely to help?', ['country = ?', 'country = ? AND city = ?', 'city = ?', 'country = ? ORDER BY city'], 2, 'The index is ordered by country first, so city alone cannot narrow it in the usual way.'),
  q('ix-cost', 'indexes', 'What is a cost of adding an index?', ['Reads become impossible without it', 'Writes must also maintain it and it takes space', 'Rows are stored twice in the result', 'It removes duplicate rows'], 1, 'Every insert, update or delete may have to update the index.'),
  q('ix-plan', 'indexes', 'A plan says "SCAN orders" for a query on a large table with a WHERE clause. What does it indicate?', ['Every row is examined', 'An index finds the rows directly', 'The query is wrong', 'The table is empty'], 0, 'SCAN means reading through the rows. That can be fine for small tables or conditions matching most rows.'),
  q('opt-function', 'optimisation', 'Which condition is most likely to use an index on created (text dates)?', ["strftime('%Y', created) = '2024'", "created >= '2024-01-01' AND created < '2025-01-01'", "substr(created, 1, 4) = '2024'", "created LIKE '%2024%'"], 1, 'A range on the bare column can be searched; the other forms compute something for each row.'),
  q('opt-measure', 'optimisation', 'One run of query A took 2 ms and query B 3 ms on a 10-row table. What can you conclude?', ['A is always faster', 'B should be removed', 'Very little: timing noise and data size dominate', 'Indexes are broken'], 2, 'Tiny tables and single runs say nothing reliable. Look at plans and test with realistic data.'),
  q('opt-join', 'optimisation', 'You join customers only to filter orders to those with an existing customer, and select no customer column. Before removing the join, what must you check?', ['That removing it cannot change which rows return', 'That the table has no index', 'That the query uses SELECT *', 'Nothing: unused joins never matter'], 0, 'An inner join also filters and can multiply rows.'),
  q('d-view', 'design', 'What does an ordinary view store?', ['A copy of the rows', 'The query definition', 'An index', 'A transaction log'], 1, 'A view is a saved query evaluated when used.'),
  q('d-olap', 'design', 'Which workload is typical of OLAP?', ['Recording one sale at a till', 'Updating a user’s password', 'Summing five years of sales by region', 'Booking one seat'], 2, 'Analytical processing reads large histories and aggregates them.'),
  q('d-drop', 'design', 'Which statement removes the table’s structure as well as its rows?', ['DELETE', 'TRUNCATE', 'DROP TABLE', 'ROLLBACK'], 2, 'DROP removes the table itself.'),
  q('d-many', 'design', 'Students take many courses and courses have many students. What is the usual design?', ['A list column in students', 'A linking table of (student, course)', 'A foreign key in courses to one student', 'One table holding everything'], 1, 'Many-to-many relationships use a linking table.'),
  q('dia-concat', 'dialects', 'In which database does || between strings usually mean logical OR rather than joining them?', ['SQLite', 'PostgreSQL', 'MySQL (default mode)', 'Oracle'], 2, 'MySQL treats || as OR unless the PIPES_AS_CONCAT mode is set.'),
  q('dia-group', 'dialects', 'SELECT dept, name, count(*) FROM staff GROUP BY dept. Why avoid this?', ['name is neither grouped nor aggregated, so its value is arbitrary or rejected', 'count(*) cannot be grouped', 'dept must come last', 'It is only slow'], 0, 'SQLite picks some row’s name; many databases raise an error.', { concept: 'grouping' }),

  q('p-count-null', 'reasoning', 'What does this return?', ['3, 3', '3, 2', '2, 2', '2, 3'], 1, 'count(*) counts rows; count(v) skips NULL.', { format: 'predict', concept: 'counting', code: 'SELECT count(*), count(v) FROM t', check: { setup: T, result: [[3, 2]] } }),
  q('p-ne-null', 'reasoning', 'How many rows does this return?', ['0', '1', '2', '3'], 0, 'NULL <> 5 is unknown, and the other rows equal 5.', { format: 'predict', concept: 'nulls', code: 'SELECT count(*) FROM t WHERE v <> 5', check: { setup: T, result: [[0]] } }),
  q('p-avg', 'reasoning', 'What is the result?', ['NULL', '5', '3.33', '10'], 1, 'avg ignores NULL: (5 + 5) / 2.', { format: 'predict', concept: 'aggnulls', code: 'SELECT avg(v) FROM t', check: { setup: T, result: [[5]] } }),
  q('p-int-div', 'reasoning', 'What is the result?', ['2.5', '2', '3', '0'], 1, 'Both operands are integers, so the result is truncated.', { format: 'predict', code: 'SELECT 5 / 2', check: { setup: T, result: [[2]] } }),
  q('p-window', 'reasoning', 'What values does the second column hold, in id order?', ['5, 5, 10', '10, 10, 10', '5, NULL, 5', '5, 10, 15'], 0, 'The running sum ignores the NULL on row 2.', { format: 'predict', concept: 'frames', code: 'SELECT id, sum(v) OVER (ORDER BY id) FROM t ORDER BY id', check: { setup: T, result: [[1, 5], [2, 5], [3, 10]] } }),
  q('b-null', 'reasoning', 'Which query returns the id of the row with no value?', ['SELECT id FROM t WHERE v = NULL', 'SELECT id FROM t WHERE v IS NULL', "SELECT id FROM t WHERE v = ''"], 1, 'Only IS NULL tests for a missing value.', { format: 'debug', concept: 'nulls', check: { setup: T, result: [[2]] } }),
  q('b-having', 'reasoning', 'Which query returns groups that have more than one row?', ['SELECT grp FROM t WHERE count(*) > 1 GROUP BY grp', 'SELECT grp FROM t GROUP BY grp HAVING count(*) > 1', 'SELECT grp FROM t GROUP BY grp HAVING count(v) > 1'], 1, 'Filter groups with HAVING; count(v) would skip the NULL row.', { format: 'debug', concept: 'having', check: { setup: T, result: [['a']] } }),
  q('b-distinct-count', 'reasoning', 'Which query counts the different groups?', ['SELECT count(grp) FROM t', 'SELECT count(DISTINCT grp) FROM t', 'SELECT DISTINCT count(grp) FROM t'], 1, 'DISTINCT must be inside count.', { format: 'debug', concept: 'distinct', check: { setup: T, result: [[2]] } }),
];
