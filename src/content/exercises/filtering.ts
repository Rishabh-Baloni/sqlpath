import type { Exercise, Table } from '../types';

const employees: Table = {
  name: 'employees',
  columns: [
    { name: 'id', type: 'INTEGER', primaryKey: true },
    { name: 'name', type: 'TEXT', notNull: true },
    { name: 'department', type: 'TEXT', notNull: true },
    { name: 'salary', type: 'INTEGER', notNull: true },
  ],
};

export const filtering: Exercise = {
  id: 'filter-eng-sales-salary',
  version: 1,
  title: 'Well-paid in two teams',
  prompt: 'List the name and salary of everyone in Engineering or Sales who earns at least 70000.',
  skills: ['F2'],
  difficulty: 'easy',
  role: 'independent',
  concepts: [], // set from evidence-map.ts
  area: 'filtering',
  unit: 'where',
 
  hints: ["Two requirements apply, and one of them offers a choice of departments.", "Use IN or a parenthesised OR for the choice, and >= for \"at least\".", "SELECT ... WHERE department IN (...) AND salary >= ..."],
  explanationId: 'and-or-precedence',
  explanation:
    'AND binds more tightly than OR, so the department choice needs parentheses (or IN). "At least 70000" includes 70000 itself.',
  rules: ['Return name, then salary.', 'Row order does not matter.'],
  tables: [employees],
  columns: ['name', 'salary'],
  compare: { orderBy: null, requireColumnNames: false, tolerance: 1e-9 },
  datasets: [
    {
      id: 'sample',
      label: 'the sample data',
      tags: ['basic'],
      data: {
        employees: [
          [1, 'Asha', 'Engineering', 90000],
          [2, 'Ben', 'Sales', 65000],
          [3, 'Chen', 'HR', 80000],
          [4, 'Dina', 'Sales', 72000],
          [5, 'Eli', 'Engineering', 68000],
        ],
      },
      expected: [['Asha', 90000], ['Dina', 72000]],
    },
    {
      id: 'boundary',
      label: 'salaries exactly on the boundary',
      tags: ['boundary'],
      data: {
        employees: [
          [1, 'Farah', 'Engineering', 70000],
          [2, 'Gus', 'Sales', 70000],
          [3, 'Hana', 'Sales', 69999],
          [4, 'Ivan', 'Marketing', 70000],
        ],
      },
      expected: [['Farah', 70000], ['Gus', 70000]],
      hint: 'check whether a salary of exactly 70000 should be included.',
    },
    {
      id: 'precedence',
      label: 'low-paid people in the first department and high earners elsewhere',
      tags: ['logic'],
      data: {
        employees: [
          [1, 'Jo', 'Engineering', 40000],
          [2, 'Kim', 'Sales', 40000],
          [3, 'Lee', 'HR', 99000],
          [4, 'Mo', 'Engineering', 99000],
          [5, 'Ned', 'Sales', 71000],
        ],
      },
      expected: [['Mo', 99000], ['Ned', 71000]],
      hint: 'check how AND and OR are grouped; the salary condition must apply to both departments.',
      review: 'precedence',
    },
  ],
  reference: "SELECT name, salary FROM employees WHERE department IN ('Engineering', 'Sales') AND salary >= 70000",
  alternatives: [
    "SELECT name, salary FROM employees WHERE (department = 'Engineering' OR department = 'Sales') AND NOT salary < 70000",
    "SELECT name, salary FROM employees WHERE department = 'Engineering' AND salary >= 70000 UNION ALL SELECT name, salary FROM employees WHERE department = 'Sales' AND salary >= 70000",
  ],
  wrong: [
    { sql: "SELECT name, salary FROM employees WHERE department = 'Engineering' OR department = 'Sales' AND salary >= 70000", mistake: 'missing parentheses' },
    { sql: "SELECT name, salary FROM employees WHERE department IN ('Engineering', 'Sales') AND salary > 70000", mistake: 'boundary excluded' },
    { sql: 'SELECT name, salary FROM employees WHERE salary >= 70000', mistake: 'department filter missing' },
    { sql: 'SELECT name, salary FROM employees', mistake: 'returns every row' },
    { sql: "SELECT department, salary FROM employees WHERE department IN ('Engineering', 'Sales') AND salary >= 70000", mistake: 'wrong values in the right shape' },
  ],
};
