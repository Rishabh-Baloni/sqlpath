import { table } from '../author';
import type { AuthoredCell, Unit } from '../types';

const authors = table('authors', 'id:i! name:t');
const books = table('books', 'id:i! author_id:i? title:t');
const sales = table('sales', 'id:i! book_id:i qty:i');
const authorRows: AuthoredCell[][] = [[1, 'Ito'], [2, 'Mora'], [3, 'Nel']];
const bookRows: AuthoredCell[][] = [[1, 1, 'Dunes'], [2, 1, 'Kites'], [3, 2, 'Salt'], [4, null, 'Anon']];
const saleRows: AuthoredCell[][] = [[1, 1, 3], [2, 1, 2], [3, 3, 5]];

const base = {
  version: 1,
  area: 'joins' as const,
  tables: [authors, books, sales],
  data: { authors: authorRows, books: bookRows, sales: saleRows },
};
const pair = (rows: AuthoredCell[][]) => ({ columns: ['name', 'title'], rows });

const innerJoin: Unit = {
  ...base, id: 'inner-join', title: 'Matching rows with JOIN', after: ['where'], concepts: ['keys', 'inner', 'multitable'],
  objective: 'Combine rows from related tables.',
  problem: 'A bookshop keeps authors and books in separate tables and wants each title next to its author’s name.',
  idea: [
    'A primary key is the column that identifies each row, such as authors.id. A foreign key stores that value in another table to point at it: books.author_id.',
    'JOIN pairs rows from two tables. ON says which pairs belong together.',
    'A plain JOIN (also called INNER JOIN) keeps only pairs that match. Rows without a partner are left out.',
    'Short table aliases, such as a for authors, keep the query readable and say which table each column comes from.',
  ],
  steps: [
    { title: 'Two related tables', text: 'Each book points at an author through author_id. Ito and Mora have books; Nel has none.', highlight: [{ table: 'authors', where: 'id IN (SELECT author_id FROM books)', rows: [0, 1] }], sql: 'SELECT * FROM books ORDER BY id', result: { columns: ['id', 'author_id', 'title'], rows: bookRows } },
    { title: 'Match the keys', text: 'Each result row is one matching pair. Ito matches two books, so Ito appears twice. Nel (no book) and Anon (no author) have no partner.', highlight: [{ table: 'authors', where: 'id IN (SELECT author_id FROM books)', rows: [0, 1] }, { table: 'books', where: 'author_id IN (SELECT id FROM authors)', rows: [0, 1, 2] }], sql: 'SELECT a.name, b.title FROM authors AS a JOIN books AS b ON b.author_id = a.id ORDER BY a.name, b.title', result: pair([['Ito', 'Dunes'], ['Ito', 'Kites'], ['Mora', 'Salt']]) },
    { title: 'Add a third table', text: 'Another JOIN adds sales. Dunes was sold twice, so its row appears twice. Kites has no sales and drops out.', highlight: [{ table: 'books', where: 'id IN (SELECT book_id FROM sales)', rows: [0, 2] }], sql: 'SELECT a.name, b.title, s.qty FROM authors a JOIN books b ON b.author_id = a.id JOIN sales s ON s.book_id = b.id ORDER BY a.name, b.title, s.qty', result: { columns: ['name', 'title', 'qty'], rows: [['Ito', 'Dunes', 2], ['Ito', 'Dunes', 3], ['Mora', 'Salt', 5]] } },
  ],
  syntax: {
    sql: 'SELECT a.column, b.column\nFROM table_a AS a\nJOIN table_b AS b ON b.a_id = a.id;',
    clauses: [
      { part: 'JOIN', meaning: 'the table to pair with' },
      { part: 'ON', meaning: 'the rule that makes two rows a pair' },
      { part: 'a.column', meaning: 'the column from the table with alias a' },
    ],
  },
  example: { sql: "SELECT b.title, a.name FROM books b JOIN authors a ON a.id = b.author_id WHERE a.name = 'Ito' ORDER BY b.title", result: { columns: ['title', 'name'], rows: [['Dunes', 'Ito'], ['Kites', 'Ito']] } },
  mistakes: [
    {
      id: 'no-condition', title: 'Joining with no condition',
      explanation: 'Listing two tables without a matching rule pairs every row with every row: three authors and two books give six rows.',
      wrongSql: 'SELECT a.name, b.title FROM authors a, books b WHERE b.id <= 2 ORDER BY a.name, b.title', wrong: pair([['Ito', 'Dunes'], ['Ito', 'Kites'], ['Mora', 'Dunes'], ['Mora', 'Kites'], ['Nel', 'Dunes'], ['Nel', 'Kites']]),
      rightSql: 'SELECT a.name, b.title FROM authors a JOIN books b ON b.author_id = a.id WHERE b.id <= 2 ORDER BY a.name, b.title', right: pair([['Ito', 'Dunes'], ['Ito', 'Kites']]),
    },
    {
      id: 'wrong-key', title: 'Matching the wrong columns',
      explanation: 'books.id and authors.id are unrelated numbers. The query runs without error but pairs the wrong rows.',
      wrongSql: 'SELECT a.name, b.title FROM authors a JOIN books b ON b.id = a.id ORDER BY a.name', wrong: pair([['Ito', 'Dunes'], ['Mora', 'Kites'], ['Nel', 'Salt']]),
      rightSql: 'SELECT a.name, b.title FROM authors a JOIN books b ON b.author_id = a.id ORDER BY a.name, b.title', right: pair([['Ito', 'Dunes'], ['Ito', 'Kites'], ['Mora', 'Salt']]),
    },
  ],
};

const leftJoin: Unit = {
  ...base, id: 'left-join', title: 'Keeping unmatched rows with LEFT JOIN', after: ['inner-join'], concepts: ['outer', 'antijoin'],
  objective: 'Keep rows that have no partner, and find them.',
  problem: 'The shop wants every author listed, including those who have no book yet.',
  idea: [
    'LEFT JOIN keeps every row of the table on the left. Where there is no match, the right-hand columns are filled with NULL.',
    'To find rows with no partner, keep only those where the right table’s key IS NULL.',
    'When counting matches, count a column from the right table. COUNT(*) would count the NULL-filled row as one.',
  ],
  steps: [
    { title: 'Everyone on the left stays', text: 'Nel has no book but still appears, with NULL for the title.', highlight: [{ table: 'authors', where: 'id NOT IN (SELECT author_id FROM books WHERE author_id IS NOT NULL)', rows: [2] }], sql: 'SELECT a.name, b.title FROM authors a LEFT JOIN books b ON b.author_id = a.id ORDER BY a.name, b.title', result: pair([['Ito', 'Dunes'], ['Ito', 'Kites'], ['Mora', 'Salt'], ['Nel', null]]) },
    { title: 'Find who has no partner', text: 'Keeping only NULL book ids leaves the authors without books.', sql: 'SELECT a.name FROM authors a LEFT JOIN books b ON b.author_id = a.id WHERE b.id IS NULL', result: { columns: ['name'], rows: [['Nel']] } },
    { title: 'Count matches, including none', text: 'COUNT(b.id) ignores the NULL, so Nel gets 0.', sql: 'SELECT a.name, COUNT(b.id) AS book_count FROM authors a LEFT JOIN books b ON b.author_id = a.id GROUP BY a.id ORDER BY a.name', result: { columns: ['name', 'book_count'], rows: [['Ito', 2], ['Mora', 1], ['Nel', 0]] } },
  ],
  syntax: {
    sql: 'SELECT a.column, b.column\nFROM table_a AS a\nLEFT JOIN table_b AS b ON b.a_id = a.id;',
    clauses: [
      { part: 'LEFT JOIN', meaning: 'keep every row of the table before it' },
      { part: 'WHERE b.id IS NULL', meaning: 'only rows that found no partner' },
    ],
  },
  example: { sql: 'SELECT b.title, a.name FROM books b LEFT JOIN authors a ON a.id = b.author_id ORDER BY b.title', result: { columns: ['title', 'name'], rows: [['Anon', null], ['Dunes', 'Ito'], ['Kites', 'Ito'], ['Salt', 'Mora']] } },
  mistakes: [
    {
      id: 'inner-drops-unmatched', title: 'Using JOIN when unmatched rows are needed',
      explanation: 'A plain JOIN has no pair for Nel, so Nel silently disappears instead of showing 0.',
      wrongSql: 'SELECT a.name, COUNT(b.id) AS book_count FROM authors a JOIN books b ON b.author_id = a.id GROUP BY a.id ORDER BY a.name', wrong: { columns: ['name', 'book_count'], rows: [['Ito', 2], ['Mora', 1]] },
      rightSql: 'SELECT a.name, COUNT(b.id) AS book_count FROM authors a LEFT JOIN books b ON b.author_id = a.id GROUP BY a.id ORDER BY a.name', right: { columns: ['name', 'book_count'], rows: [['Ito', 2], ['Mora', 1], ['Nel', 0]] },
    },
    {
      id: 'count-star-outer', title: 'COUNT(*) after a LEFT JOIN',
      explanation: 'Nel has one result row (filled with NULL), so COUNT(*) says 1 although Nel has no book.',
      wrongSql: 'SELECT a.name, COUNT(*) AS book_count FROM authors a LEFT JOIN books b ON b.author_id = a.id GROUP BY a.id ORDER BY a.name', wrong: { columns: ['name', 'book_count'], rows: [['Ito', 2], ['Mora', 1], ['Nel', 1]] },
      rightSql: 'SELECT a.name, COUNT(b.id) AS book_count FROM authors a LEFT JOIN books b ON b.author_id = a.id GROUP BY a.id ORDER BY a.name', right: { columns: ['name', 'book_count'], rows: [['Ito', 2], ['Mora', 1], ['Nel', 0]] },
    },
  ],
};

const cardinality: Unit = {
  ...base, id: 'cardinality', title: 'How joins change the number of rows', after: ['left-join', 'group-by'], concepts: ['cardinality', 'dupcount'],
  objective: 'Predict when a join repeats rows, and count the right thing.',
  problem: 'The shop wants, for each author with books, how many books they have and how many copies were sold.',
  idea: [
    'In a one-to-many relationship, one row on one side matches several on the other: one book, many sales.',
    'A join returns one row per matching pair, so the "one" side is repeated. A join does not preserve the number of rows.',
    'After joining, count the thing you mean: COUNT(DISTINCT b.id) counts books, while COUNT(*) counts pairs.',
  ],
  steps: [
    { title: 'Four books become five rows', text: 'Dunes has two sales, so it appears twice. Kites and Anon have none and appear once with NULL.', highlight: [{ table: 'books', where: 'id = 1', rows: [0] }], sql: 'SELECT b.title, s.qty FROM books b LEFT JOIN sales s ON s.book_id = b.id ORDER BY b.title, s.qty', result: { columns: ['title', 'qty'], rows: [['Anon', null], ['Dunes', 2], ['Dunes', 3], ['Kites', null], ['Salt', 5]] } },
    { title: 'Counting pairs and counting books', text: 'Ito has two books but three joined rows.', sql: 'SELECT a.name, COUNT(*) AS joined_rows, COUNT(DISTINCT b.id) AS book_count FROM authors a JOIN books b ON b.author_id = a.id LEFT JOIN sales s ON s.book_id = b.id GROUP BY a.id ORDER BY a.name', result: { columns: ['name', 'joined_rows', 'book_count'], rows: [['Ito', 3, 2], ['Mora', 1, 1]] } },
    { title: 'Answer the question', text: 'Count distinct books; add the quantities, which appear once per sale.', sql: 'SELECT a.name, COUNT(DISTINCT b.id) AS book_count, COALESCE(SUM(s.qty), 0) AS sold FROM authors a JOIN books b ON b.author_id = a.id LEFT JOIN sales s ON s.book_id = b.id GROUP BY a.id ORDER BY a.name', result: { columns: ['name', 'book_count', 'sold'], rows: [['Ito', 2, 5], ['Mora', 1, 5]] } },
  ],
  syntax: {
    sql: 'SELECT a.name, COUNT(DISTINCT b.id), SUM(c.value)\nFROM a\nJOIN b ON b.a_id = a.id\nLEFT JOIN c ON c.b_id = b.id\nGROUP BY a.id;',
    clauses: [
      { part: 'COUNT(DISTINCT b.id)', meaning: 'count each b once, however often it repeats' },
      { part: 'GROUP BY a.id', meaning: 'group by the key, so people with the same name stay separate' },
    ],
  },
  example: { sql: 'SELECT b.title, SUM(s.qty) AS sold FROM books b JOIN sales s ON s.book_id = b.id GROUP BY b.id ORDER BY b.title', result: { columns: ['title', 'sold'], rows: [['Dunes', 5], ['Salt', 5]] } },
  mistakes: [
    {
      id: 'fan-out-count', title: 'Counting repeated rows',
      explanation: 'Dunes is repeated once per sale, so COUNT(b.id) counts it twice.',
      wrongSql: 'SELECT a.name, COUNT(b.id) AS book_count FROM authors a JOIN books b ON b.author_id = a.id LEFT JOIN sales s ON s.book_id = b.id GROUP BY a.id ORDER BY a.name', wrong: { columns: ['name', 'book_count'], rows: [['Ito', 3], ['Mora', 1]] },
      rightSql: 'SELECT a.name, COUNT(DISTINCT b.id) AS book_count FROM authors a JOIN books b ON b.author_id = a.id LEFT JOIN sales s ON s.book_id = b.id GROUP BY a.id ORDER BY a.name', right: { columns: ['name', 'book_count'], rows: [['Ito', 2], ['Mora', 1]] },
    },
    {
      id: 'join-keeps-row-count', title: 'Assuming a join keeps the row count',
      explanation: 'There are four books, but the joined result has five rows.',
      wrongSql: 'SELECT COUNT(*) AS book_count FROM books b LEFT JOIN sales s ON s.book_id = b.id', wrong: { columns: ['book_count'], rows: [[5]] },
      rightSql: 'SELECT COUNT(DISTINCT b.id) AS book_count FROM books b LEFT JOIN sales s ON s.book_id = b.id', right: { columns: ['book_count'], rows: [[4]] },
    },
  ],
};

const onWhere: Unit = {
  ...base, id: 'on-where', title: 'Conditions in ON or WHERE', after: ['left-join'], concepts: ['onwhere'],
  objective: 'Filter the joined table without losing unmatched rows.',
  problem: 'List every author with those of their books whose title starts with D. Authors without such a book must still appear.',
  idea: [
    'ON decides which rows count as a match. A LEFT JOIN then restores left rows that found none.',
    'WHERE runs after the join, on the finished rows, including the NULL-filled ones.',
    'A WHERE test on a right-table column is not true for NULL, so it removes the unmatched rows and the LEFT JOIN behaves like a plain JOIN.',
  ],
  steps: [
    { title: 'The plain LEFT JOIN', text: 'Every author, with all their books.', sql: 'SELECT a.name, b.title FROM authors a LEFT JOIN books b ON b.author_id = a.id ORDER BY a.name, b.title', result: pair([['Ito', 'Dunes'], ['Ito', 'Kites'], ['Mora', 'Salt'], ['Nel', null]]) },
    { title: 'Condition in ON', text: 'Only D titles count as matches. Mora has books, but none match, so Mora is kept with NULL.', highlight: [{ table: 'books', where: "title LIKE 'D%'", rows: [0] }], sql: "SELECT a.name, b.title FROM authors a LEFT JOIN books b ON b.author_id = a.id AND b.title LIKE 'D%' ORDER BY a.name", result: pair([['Ito', 'Dunes'], ['Mora', null], ['Nel', null]]) },
    { title: 'Condition in WHERE', text: 'The test is applied after the join. NULL does not match the pattern, so Mora and Nel vanish.', sql: "SELECT a.name, b.title FROM authors a LEFT JOIN books b ON b.author_id = a.id WHERE b.title LIKE 'D%'", result: pair([['Ito', 'Dunes']]) },
  ],
  syntax: {
    sql: 'SELECT a.column, b.column\nFROM a\nLEFT JOIN b ON b.a_id = a.id AND b.condition\nWHERE a.condition;',
    clauses: [
      { part: 'ON … AND …', meaning: 'limits which right rows can match; all left rows stay' },
      { part: 'WHERE', meaning: 'removes finished rows; use it for conditions on the left table' },
    ],
  },
  example: { sql: 'SELECT a.name, COUNT(b.id) AS long_titles FROM authors a LEFT JOIN books b ON b.author_id = a.id AND length(b.title) > 4 GROUP BY a.id ORDER BY a.name', result: { columns: ['name', 'long_titles'], rows: [['Ito', 2], ['Mora', 0], ['Nel', 0]] } },
  mistakes: [
    {
      id: 'where-undoes-left', title: 'WHERE turns a LEFT JOIN into a plain JOIN',
      explanation: "NULL <> 'Dunes' is unknown, so Nel's row is removed. Moving the test into ON keeps Nel.",
      wrongSql: "SELECT a.name, b.title FROM authors a LEFT JOIN books b ON b.author_id = a.id WHERE b.title <> 'Dunes' ORDER BY a.name", wrong: pair([['Ito', 'Kites'], ['Mora', 'Salt']]),
      rightSql: "SELECT a.name, b.title FROM authors a LEFT JOIN books b ON b.author_id = a.id AND b.title <> 'Dunes' ORDER BY a.name", right: pair([['Ito', 'Kites'], ['Mora', 'Salt'], ['Nel', null]]),
    },
  ],
};

export const JOIN_UNITS: Unit[] = [innerJoin, leftJoin, cardinality, onWhere];
