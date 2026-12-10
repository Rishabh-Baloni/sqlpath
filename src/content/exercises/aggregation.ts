import type { Exercise, Table } from '../types';

const orders: Table = {
  name: 'orders',
  columns: [
    { name: 'id', type: 'INTEGER', primaryKey: true },
    { name: 'customer', type: 'TEXT', notNull: true },
    { name: 'status', type: 'TEXT', notNull: true },
    { name: 'amount', type: 'INTEGER' },
  ],
};

export const aggregation: Exercise = {
  id: 'agg-orders-per-customer',
  version: 1,
  title: 'Orders per customer',
  prompt:
    'For each customer, report how many orders they placed and the total of the known amounts. Some amounts have not been recorded yet.',
  skills: ['A1'],
  difficulty: 'easy',
  role: 'independent',
  concepts: [], // set from evidence-map.ts
  area: 'aggregation',
  unit: 'group-by',
 
  hints: ["You need one row for each customer, with two summaries.", "Group by customer. Think about which COUNT counts every order, and what SUM gives when all values are missing.", "SELECT customer, COUNT(...), COALESCE(SUM(...), ...) FROM orders GROUP BY ..."],
  explanationId: 'count-star-vs-column',
  explanation:
    'COUNT(*) counts rows; COUNT(amount) skips NULLs. SUM of only NULLs is NULL, so COALESCE turns it into 0.',
  rules: [
    'Columns must be named customer, order_count, total_amount.',
    'Every order counts, including those with no amount.',
    'A customer with no known amount has total_amount 0.',
    'Row order does not matter.',
  ],
  tables: [orders],
  columns: ['customer', 'order_count', 'total_amount'],
  compare: { orderBy: null, requireColumnNames: true, tolerance: 1e-9 },
  datasets: [
    {
      id: 'sample',
      label: 'the sample data',
      tags: ['basic'],
      data: {
        orders: [
          [1, 'ana', 'paid', 50],
          [2, 'ana', 'paid', 30],
          [3, 'bo', 'open', null],
          [4, 'bo', 'paid', 20],
          [5, 'cy', 'paid', 10],
        ],
      },
      expected: [['ana', 2, 80], ['bo', 2, 20], ['cy', 1, 10]],
    },
    {
      id: 'all-null',
      label: 'a customer whose amounts are all unknown',
      tags: ['nulls'],
      data: {
        orders: [
          [1, 'di', 'open', null],
          [2, 'di', 'open', null],
          [3, 'ed', 'paid', 5],
        ],
      },
      expected: [['di', 2, 0], ['ed', 1, 5]],
      hint: 'check how you count rows with a NULL amount and what SUM returns when every amount is NULL.',
    },
    {
      id: 'repeated-amounts',
      label: 'identical amounts on different orders',
      tags: ['duplicates'],
      data: {
        orders: [
          [1, 'fi', 'paid', 7],
          [2, 'fi', 'paid', 7],
          [3, 'fi', 'paid', 7],
          [4, 'gil', 'paid', 7],
        ],
      },
      expected: [['fi', 3, 21], ['gil', 1, 7]],
      hint: 'every order should count, even when its values match another order.',
    },
  ],
  reference:
    'SELECT customer, COUNT(*) AS order_count, COALESCE(SUM(amount), 0) AS total_amount FROM orders GROUP BY customer',
  alternatives: [
    'SELECT customer, COUNT(id) AS order_count, SUM(IFNULL(amount, 0)) AS total_amount FROM orders GROUP BY customer',
    'SELECT customer, COUNT(*) AS order_count, CAST(TOTAL(amount) AS INTEGER) AS total_amount FROM orders GROUP BY 1',
  ],
  wrong: [
    { sql: 'SELECT customer, COUNT(amount) AS order_count, COALESCE(SUM(amount), 0) AS total_amount FROM orders GROUP BY customer', mistake: 'COUNT(column) instead of COUNT(*)' },
    { sql: 'SELECT customer, COUNT(*) AS order_count, SUM(amount) AS total_amount FROM orders GROUP BY customer', mistake: 'NULL total' },
    { sql: 'SELECT customer, COUNT(DISTINCT amount) AS order_count, COALESCE(SUM(DISTINCT amount), 0) AS total_amount FROM orders GROUP BY customer', mistake: 'drops duplicate values' },
    { sql: 'SELECT customer, COUNT(*) AS order_count, COALESCE(SUM(amount), 0) AS total_amount FROM orders', mistake: 'missing GROUP BY' },
    { sql: 'SELECT customer, COUNT(*) AS order_count, COALESCE(SUM(amount), 0) AS total_amount FROM orders WHERE amount IS NOT NULL GROUP BY customer', mistake: 'filters out unknown amounts' },
  ],
};

export const having: Exercise = {
  id: 'having-repeat-payers',
  version: 1,
  title: 'Repeat paying customers',
  prompt:
    "Find customers with at least two orders whose status is 'paid' and whose paid orders add up to more than 100. Report that paid total.",
  skills: ['A2', 'A1'],
  difficulty: 'medium',
  role: 'independent',
  concepts: [], // set from evidence-map.ts
  area: 'aggregation',
  unit: 'having',
 
  hints: ["Decide which condition is about single orders and which about a customer as a whole.", "Filter orders with WHERE, group, then filter groups with HAVING.", "SELECT ... WHERE status = ... GROUP BY ... HAVING COUNT(*) ... AND SUM(...) ..."],
  explanationId: 'where-vs-having',
  explanation:
    'WHERE removes rows before grouping (here: unpaid orders). HAVING removes whole groups afterwards (count and total).',
  rules: [
    'Return customer, then the paid total.',
    'Only paid orders count towards both conditions.',
    '"More than 100" excludes exactly 100.',
    'Row order does not matter.',
  ],
  tables: [orders],
  columns: ['customer', 'paid_total'],
  compare: { orderBy: null, requireColumnNames: false, tolerance: 1e-9 },
  datasets: [
    {
      id: 'sample',
      label: 'the sample data',
      tags: ['basic'],
      data: {
        orders: [
          [1, 'ana', 'paid', 80],
          [2, 'ana', 'paid', 70],
          [3, 'bo', 'paid', 500],
          [4, 'cy', 'paid', 20],
          [5, 'cy', 'paid', 30],
          [6, 'cy', 'open', 900],
        ],
      },
      expected: [['ana', 150]],
    },
    {
      id: 'boundary',
      label: 'totals exactly 100 and exactly two orders',
      tags: ['boundary'],
      data: {
        orders: [
          [1, 'di', 'paid', 60],
          [2, 'di', 'paid', 40],
          [3, 'ed', 'paid', 60],
          [4, 'ed', 'paid', 41],
        ],
      },
      expected: [['ed', 101]],
      hint: 'check the comparison used for the total and for the number of orders.',
    },
    {
      id: 'unpaid',
      label: 'unpaid orders that would change the result if counted',
      tags: ['filtering'],
      data: {
        orders: [
          [1, 'fi', 'paid', 200],
          [2, 'fi', 'open', 5],
          [3, 'gil', 'paid', 90],
          [4, 'gil', 'paid', 90],
          [5, 'gil', 'cancelled', 1000],
          [6, 'hal', 'open', 300],
          [7, 'hal', 'open', 300],
        ],
      },
      expected: [['gil', 180]],
      hint: 'unpaid orders should be removed before the rows are grouped.',
    },
  ],
  reference:
    "SELECT customer, SUM(amount) AS paid_total FROM orders WHERE status = 'paid' GROUP BY customer HAVING COUNT(*) >= 2 AND SUM(amount) > 100",
  alternatives: [
    "WITH paid AS (SELECT customer, COUNT(*) AS n, SUM(amount) AS total FROM orders WHERE status = 'paid' GROUP BY customer) SELECT customer, total FROM paid WHERE n > 1 AND total > 100",
  ],
  wrong: [
    { sql: 'SELECT customer, SUM(amount) FROM orders GROUP BY customer HAVING COUNT(*) >= 2 AND SUM(amount) > 100', mistake: 'status not filtered' },
    { sql: "SELECT customer, SUM(amount) FROM orders WHERE status = 'paid' AND amount > 100 GROUP BY customer", mistake: 'row filter instead of group filter' },
    { sql: "SELECT customer, SUM(amount) FROM orders WHERE status = 'paid' GROUP BY customer HAVING COUNT(*) >= 2 AND SUM(amount) >= 100", mistake: 'boundary included' },
    { sql: "SELECT customer, SUM(amount) FROM orders WHERE status = 'paid' GROUP BY customer HAVING SUM(amount) > 100", mistake: 'order count ignored' },
    { sql: "SELECT customer, SUM(amount) FROM orders WHERE status = 'paid' GROUP BY customer HAVING COUNT(*) > 2 AND SUM(amount) > 100", mistake: 'wrong count boundary' },
  ],
};
