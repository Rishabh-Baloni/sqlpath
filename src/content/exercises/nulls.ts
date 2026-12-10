import type { Exercise } from '../types';

export const nulls: Exercise = {
  id: 'null-email-only',
  version: 1,
  title: 'Reachable by email only',
  prompt: 'Find customers who have an email address but no phone number. A missing value is stored as NULL.',
  skills: ['F2'],
  difficulty: 'easy',
  role: 'independent',
  concepts: [], // set from evidence-map.ts
  area: 'filtering',
  unit: 'nulls',
 
  hints: ["One value must be present and another absent.", "NULL is tested with IS NULL and IS NOT NULL.", "SELECT ... WHERE ... IS NULL AND ... IS NOT NULL"],
  explanationId: 'is-null',
  explanation:
    'NULL means unknown, so "= NULL" is never true. Use IS NULL and IS NOT NULL. An empty string is a value, not NULL.',
  rules: ['Return id, then name.', 'An empty string counts as a recorded value, not as missing.', 'Row order does not matter.'],
  tables: [
    {
      name: 'customers',
      columns: [
        { name: 'id', type: 'INTEGER', primaryKey: true },
        { name: 'name', type: 'TEXT', notNull: true },
        { name: 'phone', type: 'TEXT' },
        { name: 'email', type: 'TEXT' },
      ],
    },
  ],
  columns: ['id', 'name'],
  compare: { orderBy: null, requireColumnNames: false, tolerance: 1e-9 },
  datasets: [
    {
      id: 'sample',
      label: 'the sample data',
      tags: ['basic'],
      data: {
        customers: [
          [1, 'Ola', '555-0101', 'ola@example.com'],
          [2, 'Pia', null, 'pia@example.com'],
          [3, 'Quin', null, null],
          [4, 'Raj', '555-0104', null],
        ],
      },
      expected: [[2, 'Pia']],
    },
    {
      id: 'empty-string',
      label: 'empty strings next to real NULLs',
      tags: ['nulls'],
      data: {
        customers: [
          [10, 'Sol', '', 'sol@example.com'],
          [11, 'Tia', null, 'tia@example.com'],
          [12, 'Uma', null, ''],
        ],
      },
      expected: [[11, 'Tia'], [12, 'Uma']],
      hint: 'an empty string and NULL are different things; test for NULL only.',
      review: 'null-not-zero',
    },
    {
      id: 'nobody',
      label: 'data where nobody qualifies',
      tags: ['empty'],
      data: {
        customers: [
          [20, 'Vik', '555-0120', 'vik@example.com'],
          [21, 'Wen', null, null],
        ],
      },
      expected: [],
      hint: 'both conditions must hold: an email exists and the phone is missing.',
    },
  ],
  reference: 'SELECT id, name FROM customers WHERE phone IS NULL AND email IS NOT NULL',
  alternatives: ['SELECT id, name FROM customers WHERE email IS NOT NULL EXCEPT SELECT id, name FROM customers WHERE phone IS NOT NULL'],
  wrong: [
    { sql: 'SELECT id, name FROM customers WHERE phone = NULL AND email IS NOT NULL', mistake: '= NULL' },
    { sql: "SELECT id, name FROM customers WHERE COALESCE(phone, '') = '' AND email IS NOT NULL", mistake: 'treats empty string as NULL' },
    { sql: 'SELECT id, name FROM customers WHERE phone IS NULL', mistake: 'email condition missing' },
    { sql: "SELECT id, name FROM customers WHERE phone IS NULL AND email <> ''", mistake: 'compares with empty string' },
  ],
};
