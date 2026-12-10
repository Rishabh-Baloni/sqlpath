import type { Exercise, Table } from '../types';

const customers: Table = {
  name: 'customers',
  columns: [
    { name: 'id', type: 'INTEGER', primaryKey: true },
    { name: 'name', type: 'TEXT', notNull: true },
  ],
};
const orders: Table = {
  name: 'orders',
  columns: [
    { name: 'id', type: 'INTEGER', primaryKey: true },
    { name: 'customer_id', type: 'INTEGER' },
    { name: 'amount', type: 'INTEGER', notNull: true },
  ],
};

export const innerJoin: Exercise = {
  id: 'join-spend-per-customer',
  version: 1,
  title: 'Spend per customer',
  prompt:
    'For every customer who has placed at least one order, show their name and total spend. Two different customers may share a name.',
  skills: ['J1', 'A1'],
  difficulty: 'medium',
  role: 'independent',
  concepts: [], // set from evidence-map.ts
  area: 'joins',
  unit: 'cardinality',
 
  hints: ["Each customer can have many orders, and two customers can share a name.", "Join on the id, then group by something unique to a customer.", "SELECT c.name, SUM(...) FROM customers c JOIN orders o ON ... GROUP BY ..."],
  explanationId: 'group-by-key',
  explanation:
    'Join orders to customers on the id, then group by the customer id (not only the name) so that namesakes stay separate.',
  rules: [
    'Return name, then total spend.',
    'One row per customer who has ordered; customers without orders are left out.',
    'Row order does not matter.',
  ],
  tables: [customers, orders],
  columns: ['name', 'total'],
  compare: { orderBy: null, requireColumnNames: false, tolerance: 1e-9 },
  datasets: [
    {
      id: 'sample',
      label: 'the sample data',
      tags: ['basic'],
      data: {
        customers: [[1, 'Noor'], [2, 'Omar'], [3, 'Priya']],
        orders: [[10, 1, 25], [11, 1, 40], [12, 2, 15]],
      },
      expected: [['Noor', 65], ['Omar', 15]],
    },
    {
      id: 'namesakes',
      label: 'two customers with the same name',
      tags: ['duplicates'],
      data: {
        customers: [[1, 'Sam'], [2, 'Sam'], [3, 'Tom']],
        orders: [[10, 1, 5], [11, 2, 8], [12, 3, 1]],
      },
      expected: [['Sam', 5], ['Sam', 8], ['Tom', 1]],
      hint: 'grouping by name alone merges different people who share it.',
    },
    {
      id: 'unmatched',
      label: 'a customer without orders and an order without a customer',
      tags: ['unmatched_rows', 'nulls'],
      data: {
        customers: [[1, 'Uri'], [2, 'Vera']],
        orders: [[10, 1, 9], [11, null, 100], [12, 1, 9]],
      },
      expected: [['Uri', 18]],
      hint: 'check which unmatched rows your join keeps.',
    },
  ],
  reference:
    'SELECT c.name, SUM(o.amount) AS total FROM customers c JOIN orders o ON o.customer_id = c.id GROUP BY c.id, c.name',
  alternatives: [
    'SELECT c.name, t.total FROM (SELECT customer_id, SUM(amount) AS total FROM orders GROUP BY customer_id) t JOIN customers c ON c.id = t.customer_id',
    'SELECT name, (SELECT SUM(amount) FROM orders WHERE customer_id = c.id) FROM customers c WHERE EXISTS (SELECT 1 FROM orders WHERE customer_id = c.id)',
  ],
  wrong: [
    { sql: 'SELECT c.name, SUM(o.amount) FROM customers c JOIN orders o ON o.customer_id = c.id GROUP BY c.name', mistake: 'groups by name' },
    { sql: 'SELECT c.name, SUM(o.amount) FROM customers c LEFT JOIN orders o ON o.customer_id = c.id GROUP BY c.id', mistake: 'keeps customers without orders' },
    { sql: 'SELECT c.name, o.amount FROM customers c JOIN orders o ON o.customer_id = c.id', mistake: 'no aggregation' },
    { sql: 'SELECT c.name, SUM(DISTINCT o.amount) FROM customers c JOIN orders o ON o.customer_id = c.id GROUP BY c.id', mistake: 'drops repeated amounts' },
    { sql: 'SELECT c.name, SUM(o.amount) FROM customers c, orders o GROUP BY c.id', mistake: 'missing join condition' },
  ],
};

const departments: Table = {
  name: 'departments',
  columns: [
    { name: 'id', type: 'INTEGER', primaryKey: true },
    { name: 'name', type: 'TEXT', notNull: true },
  ],
};
const staff: Table = {
  name: 'employees',
  columns: [
    { name: 'id', type: 'INTEGER', primaryKey: true },
    { name: 'name', type: 'TEXT', notNull: true },
    { name: 'department_id', type: 'INTEGER' },
  ],
};

export const leftJoin: Exercise = {
  id: 'leftjoin-department-headcount',
  version: 1,
  title: 'Headcount for every department',
  prompt: 'Show every department with the number of employees in it, including departments that have none.',
  skills: ['J2', 'A1'],
  difficulty: 'medium',
  role: 'independent',
  concepts: [], // set from evidence-map.ts
  area: 'joins',
  unit: 'left-join',
 
  hints: ["Every department must appear, even with nobody in it.", "Keep all departments with LEFT JOIN and count something that is NULL when there is no match.", "SELECT d.name, COUNT(e....) FROM departments d LEFT JOIN employees e ON ... GROUP BY ..."],
  explanationId: 'left-join-count',
  explanation:
    'Start from departments and LEFT JOIN employees so empty departments survive. Count an employee column: COUNT(*) would count the NULL-filled row as 1.',
  rules: [
    'Return the department name, then the headcount.',
    'Empty departments show 0.',
    'Employees without a department are not counted anywhere.',
    'Row order does not matter.',
  ],
  tables: [departments, staff],
  columns: ['name', 'headcount'],
  compare: { orderBy: null, requireColumnNames: false, tolerance: 1e-9 },
  datasets: [
    {
      id: 'sample',
      label: 'the sample data',
      tags: ['basic', 'unmatched_rows'],
      data: {
        departments: [[1, 'Design'], [2, 'Legal'], [3, 'Ops']],
        employees: [[1, 'Ari', 1], [2, 'Bea', 1], [3, 'Cal', 3]],
      },
      expected: [['Design', 2], ['Legal', 0], ['Ops', 1]],
      hint: 'a department with no employees must still appear, with 0.',
    },
    {
      id: 'all-staffed',
      label: 'every department staffed, plus an employee with no department',
      tags: ['nulls'],
      data: {
        departments: [[1, 'Data'], [2, 'QA']],
        employees: [[1, 'Dee', 1], [2, 'Eve', 2], [3, 'Fay', null], [4, 'Gem', 2]],
      },
      expected: [['Data', 1], ['QA', 2]],
      hint: 'employees without a department should not create or inflate a row.',
    },
    {
      id: 'no-employees',
      label: 'departments with no employees at all',
      tags: ['empty', 'unmatched_rows'],
      data: { departments: [[1, 'New A'], [2, 'New B']], employees: [] },
      expected: [['New A', 0], ['New B', 0]],
      hint: 'does your join preserve departments that have no match, and count them as 0 rather than 1?',
    },
  ],
  reference:
    'SELECT d.name, COUNT(e.id) AS headcount FROM departments d LEFT JOIN employees e ON e.department_id = d.id GROUP BY d.id, d.name',
  alternatives: [
    'SELECT d.name, (SELECT COUNT(*) FROM employees e WHERE e.department_id = d.id) FROM departments d',
    'SELECT d.name, COUNT(e.id) FROM employees e RIGHT JOIN departments d ON e.department_id = d.id GROUP BY d.id',
  ],
  wrong: [
    { sql: 'SELECT d.name, COUNT(e.id) FROM departments d JOIN employees e ON e.department_id = d.id GROUP BY d.id', mistake: 'INNER JOIN drops empty departments' },
    { sql: 'SELECT d.name, COUNT(*) FROM departments d LEFT JOIN employees e ON e.department_id = d.id GROUP BY d.id', mistake: 'COUNT(*) counts the empty row' },
    { sql: 'SELECT d.name, COUNT(e.id) FROM employees e LEFT JOIN departments d ON e.department_id = d.id GROUP BY d.id', mistake: 'wrong side preserved' },
    { sql: 'SELECT d.name, COUNT(e.id) FROM departments d LEFT JOIN employees e ON e.department_id = d.id', mistake: 'missing GROUP BY' },
  ],
};
