import { table } from '../author';
import type { AuthoredCell, Unit } from '../types';

const sales = table('sales', 'id:i! rep:t region:t amount:i? status:t');
const rows: AuthoredCell[][] = [
  [1, 'Mia', 'North', 100, 'paid'],
  [2, 'Mia', 'North', null, 'paid'],
  [3, 'Raj', 'South', 50, 'paid'],
  [4, 'Raj', 'South', 50, 'open'],
  [5, 'Tess', 'North', 200, 'paid'],
  [6, 'Raj', 'North', 30, 'paid'],
];
const base = { version: 1, area: 'aggregation' as const, tables: [sales], data: { sales: rows } };
const ALL = ['id', 'rep', 'region', 'amount', 'status'];

const aggregates: Unit = {
  ...base, id: 'aggregates', title: 'Counting and totals', after: ['where'], concepts: ['aggregates', 'counting', 'aggnulls'],
  objective: 'Turn many rows into one summary, and know what happens to NULL.',
  problem: 'A manager asks how many sales there were and what they add up to. Some amounts have not been recorded yet.',
  idea: [
    'An aggregate function reads many rows and returns one value.',
    'COUNT(*) counts rows. COUNT(column) counts only rows where that column is not NULL. COUNT(DISTINCT column) counts different values.',
    'SUM, AVG, MIN and MAX skip NULLs. If there is nothing to add up, SUM returns NULL, not 0.',
  ],
  steps: [
    { title: 'Start with six rows', text: 'Row 2 has no recorded amount.', highlight: [{ table: 'sales', where: 'amount IS NULL', rows: [1] }], sql: 'SELECT * FROM sales', result: { columns: ALL, rows } },
    { title: 'Count rows and values', text: 'COUNT(*) sees six rows. COUNT(amount) skips the one with NULL.', sql: 'SELECT COUNT(*) AS all_rows, COUNT(amount) AS with_amount FROM sales', result: { columns: ['all_rows', 'with_amount'], rows: [[6, 5]] } },
    { title: 'Summarise the amounts', text: 'The average is 430 divided by 5 known amounts, not by 6 rows.', sql: 'SELECT SUM(amount) AS total, AVG(amount) AS average, MIN(amount) AS lowest, MAX(amount) AS highest FROM sales', result: { columns: ['total', 'average', 'lowest', 'highest'], rows: [[430, 86, 30, 200]] } },
    { title: 'Count different values', text: 'DISTINCT inside COUNT counts each name or region once.', sql: 'SELECT COUNT(DISTINCT rep) AS reps, COUNT(DISTINCT region) AS regions FROM sales', result: { columns: ['reps', 'regions'], rows: [[3, 2]] } },
  ],
  syntax: {
    sql: 'SELECT COUNT(*), COUNT(column), SUM(column), AVG(column)\nFROM table_name\nWHERE condition;',
    clauses: [
      { part: 'COUNT(*)', meaning: 'number of rows' },
      { part: 'COUNT(column)', meaning: 'number of rows with a value in that column' },
      { part: 'COALESCE(SUM(column), 0)', meaning: 'a total that shows 0 instead of NULL when there is nothing to add' },
    ],
  },
  example: { sql: "SELECT COUNT(*) AS paid_rows, SUM(amount) AS total FROM sales WHERE status = 'paid'", result: { columns: ['paid_rows', 'total'], rows: [[5, 380]] } },
  mistakes: [
    {
      id: 'count-nullable', title: 'Counting a column that can be NULL',
      explanation: 'To count sales, count rows. COUNT(amount) leaves out the sale whose amount is unknown.',
      wrongSql: 'SELECT COUNT(amount) AS sales_count FROM sales', wrong: { columns: ['sales_count'], rows: [[5]] },
      rightSql: 'SELECT COUNT(*) AS sales_count FROM sales', right: { columns: ['sales_count'], rows: [[6]] },
    },
    {
      id: 'empty-sum', title: 'Expecting 0 from an empty SUM',
      explanation: 'No rows match, so there is nothing to add and SUM returns NULL. COALESCE supplies the 0.',
      wrongSql: "SELECT SUM(amount) AS total FROM sales WHERE rep = 'Zoe'", wrong: { columns: ['total'], rows: [[null]] },
      rightSql: "SELECT COALESCE(SUM(amount), 0) AS total FROM sales WHERE rep = 'Zoe'", right: { columns: ['total'], rows: [[0]] },
    },
  ],
};

const groupBy: Unit = {
  ...base, id: 'group-by', title: 'One summary per group', after: ['aggregates'], concepts: ['grouping'],
  objective: 'Produce a summary row for each region, person or combination.',
  problem: 'The manager now wants the number of sales and the total for each region.',
  idea: [
    'GROUP BY sorts rows into piles that share the same value, then each aggregate is worked out inside each pile.',
    'The result has one row per pile.',
    'Grouping by two columns makes a pile for each combination that actually occurs.', 'Any column in SELECT that you did not group by should be inside an aggregate. SQLite does not complain if you leave one out: it takes the value from one row of the pile, which is rarely what you meant.',
  ],
  steps: [
    { title: 'The North pile', text: 'Four rows share region North.', highlight: [{ table: 'sales', where: "region = 'North'", rows: [0, 1, 4, 5] }] },
    { title: 'The South pile', text: 'Two rows share region South.', highlight: [{ table: 'sales', where: "region = 'South'", rows: [2, 3] }] },
    { title: 'One row per pile', text: 'COUNT and SUM run separately for each region.', sql: 'SELECT region, COUNT(*) AS sales_count, SUM(amount) AS total FROM sales GROUP BY region ORDER BY region', result: { columns: ['region', 'sales_count', 'total'], rows: [['North', 4, 330], ['South', 2, 100]] } },
    { title: 'Group by two columns', text: 'Raj sells in both regions, so Raj appears in two groups.', sql: 'SELECT region, rep, COUNT(*) AS sales_count FROM sales GROUP BY region, rep ORDER BY region, rep', result: { columns: ['region', 'rep', 'sales_count'], rows: [['North', 'Mia', 2], ['North', 'Raj', 1], ['North', 'Tess', 1], ['South', 'Raj', 2]] } },
  ],
  syntax: {
    sql: 'SELECT group_column, COUNT(*)\nFROM table_name\nGROUP BY group_column;',
    clauses: [
      { part: 'GROUP BY', meaning: 'the columns whose values define a group' },
      { part: 'SELECT', meaning: 'usually the grouped columns plus aggregates' },
    ],
  },
  example: { sql: 'SELECT rep, MAX(amount) AS biggest FROM sales GROUP BY rep ORDER BY rep', result: { columns: ['rep', 'biggest'], rows: [['Mia', 100], ['Raj', 50], ['Tess', 200]] } },
  mistakes: [
    {
      id: 'too-fine', title: 'Grouping by more columns than the question asks',
      explanation: 'Adding rep to GROUP BY splits each region into one row per person, although the question was about regions.',
      wrongSql: 'SELECT region, COUNT(*) AS sales_count FROM sales GROUP BY region, rep ORDER BY region, rep', wrong: { columns: ['region', 'sales_count'], rows: [['North', 2], ['North', 1], ['North', 1], ['South', 2]] },
      rightSql: 'SELECT region, COUNT(*) AS sales_count FROM sales GROUP BY region ORDER BY region', right: { columns: ['region', 'sales_count'], rows: [['North', 4], ['South', 2]] },
    },
  ],
};

const having: Unit = {
  ...base, id: 'having', title: 'Filtering groups with HAVING', after: ['group-by'], concepts: ['having'],
  objective: 'Know when to filter rows (WHERE) and when to filter groups (HAVING).',
  problem: 'Which people have paid sales adding up to more than 90? List the largest first.',
  idea: [
    'WHERE tests single rows before they are grouped. HAVING tests whole groups after they are formed.',
    'You can think of the clauses in this order: FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY, LIMIT.',
    'That is the order that explains the result. The database may physically do the work differently, as long as the answer is the same.',
  ],
  steps: [
    { title: '1. FROM: read the rows', text: 'All six sales are candidates.', sql: 'SELECT * FROM sales', result: { columns: ALL, rows } },
    { title: '2. WHERE: drop rows', text: 'The open sale is removed before any grouping happens.', highlight: [{ table: 'sales', where: "status = 'paid'", rows: [0, 1, 2, 4, 5] }], sql: "SELECT id, rep, amount FROM sales WHERE status = 'paid'", result: { columns: ['id', 'rep', 'amount'], rows: [[1, 'Mia', 100], [2, 'Mia', null], [3, 'Raj', 50], [5, 'Tess', 200], [6, 'Raj', 30]] } },
    { title: '3. GROUP BY: one pile per person', text: 'Each person now has a count and a total of paid sales.', sql: "SELECT rep, COUNT(*) AS sales_count, SUM(amount) AS total FROM sales WHERE status = 'paid' GROUP BY rep ORDER BY rep", result: { columns: ['rep', 'sales_count', 'total'], rows: [['Mia', 2, 100], ['Raj', 2, 80], ['Tess', 1, 200]] } },
    { title: '4. HAVING: drop groups', text: 'Raj’s total of 80 is not more than 90, so the whole group goes.', sql: "SELECT rep, COUNT(*) AS sales_count, SUM(amount) AS total FROM sales WHERE status = 'paid' GROUP BY rep HAVING SUM(amount) > 90 ORDER BY rep", result: { columns: ['rep', 'sales_count', 'total'], rows: [['Mia', 2, 100], ['Tess', 1, 200]] } },
    { title: '5. SELECT and ORDER BY', text: 'Finally choose the columns to show and sort them.', sql: "SELECT rep, SUM(amount) AS total FROM sales WHERE status = 'paid' GROUP BY rep HAVING SUM(amount) > 90 ORDER BY total DESC", result: { columns: ['rep', 'total'], rows: [['Tess', 200], ['Mia', 100]] } },
  ],
  syntax: {
    sql: 'SELECT group_column, SUM(value)\nFROM table_name\nWHERE row_condition\nGROUP BY group_column\nHAVING group_condition\nORDER BY 2 DESC;',
    clauses: [
      { part: 'WHERE', meaning: 'which rows take part' },
      { part: 'HAVING', meaning: 'which groups are kept; may use COUNT, SUM and so on' },
    ],
  },
  example: { sql: 'SELECT region, COUNT(*) AS sales_count FROM sales GROUP BY region HAVING COUNT(*) >= 3', result: { columns: ['region', 'sales_count'], rows: [['North', 4]] } },
  mistakes: [
    {
      id: 'where-aggregate', title: 'Using an aggregate in WHERE',
      explanation: 'WHERE runs before groups exist, so there is no total to test yet. SQLite reports an error.',
      wrongSql: 'SELECT rep FROM sales WHERE SUM(amount) > 120 GROUP BY rep',
      rightSql: 'SELECT rep FROM sales GROUP BY rep HAVING SUM(amount) > 120 ORDER BY rep', right: { columns: ['rep'], rows: [['Raj'], ['Tess']] },
    },
    {
      id: 'row-filter-missing', title: 'Forgetting the row filter',
      explanation: 'Without WHERE, the open sale is added to Raj’s total and Raj wrongly passes.',
      wrongSql: 'SELECT rep FROM sales GROUP BY rep HAVING SUM(amount) > 90 ORDER BY rep', wrong: { columns: ['rep'], rows: [['Mia'], ['Raj'], ['Tess']] },
      rightSql: "SELECT rep FROM sales WHERE status = 'paid' GROUP BY rep HAVING SUM(amount) > 90 ORDER BY rep", right: { columns: ['rep'], rows: [['Mia'], ['Tess']] },
    },
  ],
};

const conditional: Unit = {
  ...base, id: 'conditional', title: 'Conditional totals', after: ['group-by'], concepts: ['conditional'],
  objective: 'Count or total only some rows without losing the others.',
  problem: 'For each person, show all their sales and, beside it, how many were paid.',
  idea: [
    'CASE WHEN … THEN … ELSE … END chooses a value for each row.',
    'Putting CASE inside SUM adds 1 for rows that match and 0 for rows that do not.',
    'Unlike WHERE, this keeps every row in its group, so one query can report several different counts.',
  ],
  steps: [
    { title: 'Mark each row', text: 'CASE gives 1 to paid sales and 0 to the rest.', highlight: [{ table: 'sales', where: "status = 'paid'", rows: [0, 1, 2, 4, 5] }], sql: "SELECT id, rep, status, CASE WHEN status = 'paid' THEN 1 ELSE 0 END AS is_paid FROM sales ORDER BY id", result: { columns: ['id', 'rep', 'status', 'is_paid'], rows: [[1, 'Mia', 'paid', 1], [2, 'Mia', 'paid', 1], [3, 'Raj', 'paid', 1], [4, 'Raj', 'open', 0], [5, 'Tess', 'paid', 1], [6, 'Raj', 'paid', 1]] } },
    { title: 'Add the marks per person', text: 'COUNT(*) counts every sale; the SUM counts only the marked ones.', sql: "SELECT rep, COUNT(*) AS all_sales, SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) AS paid_sales FROM sales GROUP BY rep ORDER BY rep", result: { columns: ['rep', 'all_sales', 'paid_sales'], rows: [['Mia', 2, 2], ['Raj', 3, 2], ['Tess', 1, 1]] } },
    { title: 'Totals side by side', text: 'The same idea splits amounts into one column per region.', sql: "SELECT rep, SUM(CASE WHEN region = 'North' THEN amount ELSE 0 END) AS north, SUM(CASE WHEN region = 'South' THEN amount ELSE 0 END) AS south FROM sales GROUP BY rep ORDER BY rep", result: { columns: ['rep', 'north', 'south'], rows: [['Mia', 100, 0], ['Raj', 30, 100], ['Tess', 200, 0]] } },
  ],
  syntax: {
    sql: 'SELECT group_column,\n       SUM(CASE WHEN condition THEN 1 ELSE 0 END)\nFROM table_name\nGROUP BY group_column;',
    clauses: [
      { part: 'CASE WHEN', meaning: 'the condition tested for each row' },
      { part: 'THEN / ELSE', meaning: 'the value to use when it is true / otherwise' },
    ],
  },
  example: { sql: "SELECT region, SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open_sales FROM sales GROUP BY region ORDER BY region", result: { columns: ['region', 'open_sales'], rows: [['North', 0], ['South', 1]] } },
  mistakes: [
    {
      id: 'count-of-case', title: 'COUNT with ELSE 0',
      explanation: 'COUNT counts every value that is not NULL, and 0 is a value. Use SUM, or leave out ELSE.',
      wrongSql: "SELECT COUNT(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open_sales FROM sales", wrong: { columns: ['open_sales'], rows: [[6]] },
      rightSql: "SELECT SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open_sales FROM sales", right: { columns: ['open_sales'], rows: [[1]] },
    },
    {
      id: 'where-removes-groups', title: 'Using WHERE when zero should still appear',
      explanation: 'WHERE removes every North row before grouping, so North vanishes instead of showing 0.',
      wrongSql: "SELECT region, COUNT(*) AS open_sales FROM sales WHERE status = 'open' GROUP BY region ORDER BY region", wrong: { columns: ['region', 'open_sales'], rows: [['South', 1]] },
      rightSql: "SELECT region, SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open_sales FROM sales GROUP BY region ORDER BY region", right: { columns: ['region', 'open_sales'], rows: [['North', 0], ['South', 1]] },
    },
  ],
};

export const AGGREGATION_UNITS: Unit[] = [aggregates, groupBy, having, conditional];
