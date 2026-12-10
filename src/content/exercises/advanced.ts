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

export const aboveAverage: Exercise = {
  id: 'cte-above-department-average',
  version: 1,
  title: 'Above their department average',
  prompt: 'List employees who earn strictly more than the average salary of their own department.',
  skills: ['S1', 'C1'],
  difficulty: 'medium',
  role: 'extra',
  concepts: [], // set from evidence-map.ts
 
  hints: [],
  explanationId: 'two-stage-aggregation',
  explanation:
    'First compute one average per department (CTE, subquery or window), then compare each employee with the average for their department.',
  rules: ['Return name, department, salary.', 'Earning exactly the average does not qualify.', 'Row order does not matter.'],
  tables: [employees],
  columns: ['name', 'department', 'salary'],
  compare: { orderBy: null, requireColumnNames: false, tolerance: 1e-9 },
  datasets: [
    {
      id: 'sample',
      label: 'the sample data',
      tags: ['basic'],
      data: {
        employees: [
          [1, 'Hui', 'Core', 100],
          [2, 'Ines', 'Core', 80],
          [3, 'Jae', 'Web', 60],
          [4, 'Kofi', 'Web', 40],
          [5, 'Lara', 'Web', 50],
        ],
      },
      expected: [['Hui', 'Core', 100], ['Jae', 'Web', 60]],
    },
    {
      id: 'uneven',
      label: 'departments with very different pay levels',
      tags: ['grouping'],
      data: {
        employees: [
          [1, 'Mia', 'High', 900],
          [2, 'Nia', 'High', 700],
          [3, 'Oto', 'Low', 30],
          [4, 'Pam', 'Low', 10],
        ],
      },
      expected: [['Mia', 'High', 900], ['Oto', 'Low', 30]],
      hint: 'each person should be compared with their own department, not the whole company.',
    },
    {
      id: 'equal',
      label: 'salaries equal to the average and a one-person department',
      tags: ['boundary', 'ties'],
      data: {
        employees: [
          [1, 'Quy', 'Same', 50],
          [2, 'Ria', 'Same', 50],
          [3, 'Sid', 'Solo', 70],
          [4, 'Taj', 'Mix', 1],
          [5, 'Uli', 'Mix', 2],
          [6, 'Val', 'Mix', 3],
        ],
      },
      expected: [['Val', 'Mix', 3]],
      hint: 'check whether someone earning exactly the average is being included.',
    },
  ],
  reference:
    'WITH averages AS (SELECT department, AVG(salary) AS average FROM employees GROUP BY department) SELECT e.name, e.department, e.salary FROM employees e JOIN averages a ON a.department = e.department WHERE e.salary > a.average',
  alternatives: [
    '-- correlated subquery\nSELECT name, department, salary FROM employees e WHERE salary > (SELECT AVG(salary) FROM employees x WHERE x.department = e.department)',
    'SELECT name, department, salary FROM (SELECT *, AVG(salary) OVER (PARTITION BY department) AS average FROM employees) WHERE salary > average',
  ],
  wrong: [
    { sql: 'SELECT name, department, salary FROM employees WHERE salary > (SELECT AVG(salary) FROM employees)', mistake: 'company-wide average' },
    { sql: 'SELECT name, department, salary FROM employees e WHERE salary >= (SELECT AVG(salary) FROM employees x WHERE x.department = e.department)', mistake: 'includes the average' },
    { sql: 'SELECT name, department, salary FROM employees GROUP BY department HAVING salary > AVG(salary)', mistake: 'collapses rows before comparing' },
    { sql: 'SELECT name, department, salary FROM employees e WHERE salary = (SELECT MAX(salary) FROM employees x WHERE x.department = e.department)', mistake: 'top earner only' },
  ],
};

export const ranking: Exercise = {
  id: 'rank-top-two-salaries',
  version: 1,
  title: 'Top two salary levels per department',
  prompt:
    'In each department, find everyone whose salary is one of the two highest distinct salaries there.',
  skills: ['P1', 'W1'],
  difficulty: 'hard',
  role: 'extra',
  concepts: [], // set from evidence-map.ts
 
  hints: [],
  explanationId: 'dense-rank-top-n',
  explanation:
    'DENSE_RANK numbers distinct values without gaps, so everyone on the first or second salary level gets 1 or 2. ROW_NUMBER splits ties; RANK skips numbers after them.',
  rules: [
    'Return department, name, salary.',
    'People tied on a salary are all included.',
    'Sort by department (A to Z), then salary (highest first). Tied people may appear in any order.',
  ],
  tables: [employees],
  columns: ['department', 'name', 'salary'],
  compare: { orderBy: [0, 2], requireColumnNames: false, tolerance: 1e-9 },
  datasets: [
    {
      id: 'sample',
      label: 'the sample data',
      tags: ['basic'],
      data: {
        employees: [
          [1, 'Wim', 'Ops', 55],
          [2, 'Xia', 'Lab', 90],
          [3, 'Yui', 'Lab', 70],
          [4, 'Zed', 'Lab', 80],
          [5, 'Abe', 'Ops', 85],
          [6, 'Bly', 'Ops', 45],
        ],
      },
      expected: [['Lab', 'Xia', 90], ['Lab', 'Zed', 80], ['Ops', 'Abe', 85], ['Ops', 'Wim', 55]],
    },
    {
      id: 'ties-first',
      label: 'a tie for the highest salary',
      tags: ['ties'],
      data: {
        employees: [
          [1, 'Cat', 'Art', 90],
          [2, 'Dov', 'Art', 90],
          [3, 'Eda', 'Art', 80],
          [4, 'Fen', 'Art', 70],
        ],
      },
      expected: [['Art', 'Cat', 90], ['Art', 'Dov', 90], ['Art', 'Eda', 80]],
      hint: 'with ties, rank distinct salary values rather than individual rows.',
    },
    {
      id: 'ties-second',
      label: 'a tie for the second salary and a one-person department',
      tags: ['ties', 'boundary'],
      data: {
        employees: [
          [1, 'Gia', 'Zoo', 40],
          [2, 'Hal', 'Bar', 60],
          [3, 'Ivy', 'Bar', 50],
          [4, 'Jon', 'Bar', 50],
          [5, 'Kai', 'Bar', 30],
        ],
      },
      expected: [['Bar', 'Hal', 60], ['Bar', 'Ivy', 50], ['Bar', 'Jon', 50], ['Zoo', 'Gia', 40]],
      hint: 'everyone sharing a qualifying salary must be included.',
    },
  ],
  reference:
    'SELECT department, name, salary FROM (SELECT *, DENSE_RANK() OVER (PARTITION BY department ORDER BY salary DESC) AS level FROM employees) WHERE level <= 2 ORDER BY department, salary DESC',
  alternatives: [
    'SELECT department, name, salary FROM employees e WHERE (SELECT COUNT(DISTINCT salary) FROM employees x WHERE x.department = e.department AND x.salary > e.salary) < 2 ORDER BY 1, 3 DESC, 2 DESC',
  ],
  wrong: [
    { sql: 'SELECT department, name, salary FROM (SELECT *, ROW_NUMBER() OVER (PARTITION BY department ORDER BY salary DESC) AS n FROM employees) WHERE n <= 2 ORDER BY department, salary DESC', mistake: 'ROW_NUMBER splits ties' },
    { sql: 'SELECT department, name, salary FROM (SELECT *, RANK() OVER (PARTITION BY department ORDER BY salary DESC) AS n FROM employees) WHERE n <= 2 ORDER BY department, salary DESC', mistake: 'RANK instead of DENSE_RANK' },
    { sql: 'SELECT department, name, salary FROM (SELECT *, DENSE_RANK() OVER (ORDER BY salary DESC) AS n FROM employees) WHERE n <= 2 ORDER BY department, salary DESC', mistake: 'missing PARTITION BY' },
    { sql: 'SELECT department, name, salary FROM (SELECT *, DENSE_RANK() OVER (PARTITION BY department ORDER BY salary DESC) AS n FROM employees) WHERE n <= 2 ORDER BY department, salary', mistake: 'wrong sort direction' },
    { sql: 'SELECT department, name, salary FROM (SELECT *, DENSE_RANK() OVER (PARTITION BY department ORDER BY salary DESC) AS n FROM employees) WHERE n <= 2 ORDER BY salary DESC', mistake: 'not sorted by department' },
  ],
};
