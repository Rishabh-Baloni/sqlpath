import { table } from '../author';
import type { Unit } from '../types';

const staff = table('staff', 'id:i! name:t team:t pay:i');
const staffData = {
  staff: [
    [1, 'Asha', 'Design', 62000],
    [2, 'Bruno', 'Support', 48000],
    [3, 'Carla', 'Design', 55000],
    [4, 'Deng', 'Engineering', 71000],
    [5, 'Esme', 'Support', 60000],
  ],
};

const selectBasics: Unit = {
  id: 'select-basics', version: 1, area: 'filtering', title: 'Tables and SELECT', after: [], concepts: ['select'],
  objective: 'Read a table and choose exactly the columns you need.',
  problem: 'A manager wants a list of everyone and their team, but must not see anyone’s pay.',
  idea: [
    'A database table is like a grid. Each row is one thing (here, one person). Each column is one fact about it (name, team, pay).',
    'A query asks a question and returns a new grid. It does not change the stored table.',
    'SELECT says which columns you want. FROM says which table to read. AS gives a column a new heading in the answer.',
  ],
  tables: [staff], data: staffData,
  steps: [
    { title: 'Start with the table', text: 'FROM staff reads the table. There are five rows and four columns.', sql: 'SELECT * FROM staff', result: { columns: ['id', 'name', 'team', 'pay'], rows: staffData.staff } },
    { title: 'Keep two columns', text: 'Naming columns after SELECT keeps only those, in the order you write them. All five rows remain.', sql: 'SELECT name, team FROM staff', result: { columns: ['name', 'team'], rows: [['Asha', 'Design'], ['Bruno', 'Support'], ['Carla', 'Design'], ['Deng', 'Engineering'], ['Esme', 'Support']] } },
    { title: 'Rename a heading', text: 'AS changes the heading in the result only.', sql: 'SELECT name AS person, team FROM staff', result: { columns: ['person', 'team'], rows: [['Asha', 'Design'], ['Bruno', 'Support'], ['Carla', 'Design'], ['Deng', 'Engineering'], ['Esme', 'Support']] } },
  ],
  syntax: {
    sql: 'SELECT column1, column2 AS new_name\nFROM table_name;',
    clauses: [
      { part: 'SELECT', meaning: 'the columns to show, separated by commas' },
      { part: 'AS', meaning: 'an optional new heading' },
      { part: 'FROM', meaning: 'the table to read' },
    ],
  },
  example: { sql: 'SELECT team, name AS person FROM staff', result: { columns: ['team', 'person'], rows: [['Design', 'Asha'], ['Support', 'Bruno'], ['Design', 'Carla'], ['Engineering', 'Deng'], ['Support', 'Esme']] } },
  mistakes: [
    {
      id: 'missing-comma', title: 'A missing comma silently renames a column',
      explanation: 'Without the comma, SQL reads the second word as a new heading for the first column. No error appears.',
      wrongSql: 'SELECT name team FROM staff WHERE id <= 2', wrong: { columns: ['team'], rows: [['Asha'], ['Bruno']] },
      rightSql: 'SELECT name, team FROM staff WHERE id <= 2', right: { columns: ['name', 'team'], rows: [['Asha', 'Design'], ['Bruno', 'Support']] },
    },
  ],
};

const where: Unit = {
  id: 'where', version: 1, area: 'filtering', title: 'Filtering rows with WHERE', after: ['select-basics'], concepts: ['comparison', 'logic', 'precedence', 'ranges'],
  objective: 'Keep only the rows that meet your conditions.',
  problem: 'HR wants the Design team members who earn at least 60000.',
  idea: [
    'WHERE is a test applied to every row. A row is kept only if the test is true for it.',
    'AND needs both sides to be true. OR needs at least one. AND is applied before OR, so use parentheses to say what you mean.',
    'Shortcuts: IN (…) matches any value in a list. BETWEEN a AND b includes both ends. LIKE matches text patterns, where % stands for any characters.',
  ],
  tables: [staff], data: staffData,
  steps: [
    { title: 'Test the first condition', text: "team = 'Design' is true for two rows. The others are set aside.", highlight: [{ table: 'staff', where: "team = 'Design'", rows: [0, 2] }], sql: "SELECT name, team, pay FROM staff WHERE team = 'Design'", result: { columns: ['name', 'team', 'pay'], rows: [['Asha', 'Design', 62000], ['Carla', 'Design', 55000]] } },
    { title: 'Add a second condition', text: 'With AND, a row must also have pay of at least 60000. Carla is excluded because 55000 is too low.', highlight: [{ table: 'staff', where: "team = 'Design' AND pay >= 60000", rows: [0] }], sql: "SELECT name, team, pay FROM staff WHERE team = 'Design' AND pay >= 60000", result: { columns: ['name', 'team', 'pay'], rows: [['Asha', 'Design', 62000]] } },
    { title: 'Offer a choice', text: 'IN accepts either team. The pay rule still applies to both. Deng earns enough but is in neither team.', highlight: [{ table: 'staff', where: "team IN ('Design', 'Support') AND pay >= 60000", rows: [0, 4] }], sql: "SELECT name FROM staff WHERE team IN ('Design', 'Support') AND pay >= 60000", result: { columns: ['name'], rows: [['Asha'], ['Esme']] } },
    { title: 'Match a range and a pattern', text: "BETWEEN includes 55000 and 62000. LIKE '%a' keeps names ending in a (LIKE ignores case for English letters in SQLite).", highlight: [{ table: 'staff', where: "pay BETWEEN 55000 AND 62000 AND name LIKE '%a'", rows: [0, 2] }], sql: "SELECT name FROM staff WHERE pay BETWEEN 55000 AND 62000 AND name LIKE '%a'", result: { columns: ['name'], rows: [['Asha'], ['Carla']] } },
  ],
  syntax: {
    sql: "SELECT columns\nFROM table_name\nWHERE condition AND (condition OR condition);",
    clauses: [
      { part: 'WHERE', meaning: 'the test each row must pass' },
      { part: '=  <>  <  <=  >  >=', meaning: 'compare two values' },
      { part: '( … )', meaning: 'evaluate this group first' },
    ],
  },
  example: { sql: "SELECT name FROM staff WHERE team = 'Support' OR pay > 70000", result: { columns: ['name'], rows: [['Bruno'], ['Deng'], ['Esme']] } },
  mistakes: [
    {
      id: 'precedence', title: 'Forgetting parentheses around OR',
      explanation: 'AND is applied first, so the pay rule attaches only to Support and every Design member slips through.',
      wrongSql: "SELECT name FROM staff WHERE team = 'Design' OR team = 'Support' AND pay >= 60000", wrong: { columns: ['name'], rows: [['Asha'], ['Carla'], ['Esme']] },
      rightSql: "SELECT name FROM staff WHERE (team = 'Design' OR team = 'Support') AND pay >= 60000", right: { columns: ['name'], rows: [['Asha'], ['Esme']] },
    },
    {
      id: 'boundary', title: '"At least" includes the number itself',
      explanation: '> leaves out someone who earns exactly 60000. >= includes them.',
      wrongSql: 'SELECT name FROM staff WHERE pay > 60000', wrong: { columns: ['name'], rows: [['Asha'], ['Deng']] },
      rightSql: 'SELECT name FROM staff WHERE pay >= 60000', right: { columns: ['name'], rows: [['Asha'], ['Deng'], ['Esme']] },
    },
  ],
};

const sorting: Unit = {
  id: 'sorting', version: 1, area: 'filtering', title: 'Sorting and unique values', after: ['where'], concepts: ['sorting', 'distinct'],
  objective: 'Put results in order, keep the first few, and remove repeats.',
  problem: 'Finance wants the two highest earners, and separately a list of the teams that exist.',
  idea: [
    'Without ORDER BY, a database may return rows in any order. If order matters, ask for it.',
    'ORDER BY sorts ascending by default; DESC reverses it. A second column decides ties.',
    'LIMIT keeps the first rows after sorting. DISTINCT removes repeated result rows.', 'In SQLite a missing value (NULL) sorts before every other value in ascending order, and after them with DESC.',
  ],
  tables: [staff], data: staffData,
  steps: [
    { title: 'Sort everyone by pay', text: 'ORDER BY pay DESC puts the highest first.', sql: 'SELECT name, pay FROM staff ORDER BY pay DESC', result: { columns: ['name', 'pay'], rows: [['Deng', 71000], ['Asha', 62000], ['Esme', 60000], ['Carla', 55000], ['Bruno', 48000]] } },
    { title: 'Keep the first two', text: 'LIMIT 2 cuts the sorted list after two rows.', highlight: [{ table: 'staff', where: 'pay >= 62000', rows: [0, 3] }], sql: 'SELECT name, pay FROM staff ORDER BY pay DESC LIMIT 2', result: { columns: ['name', 'pay'], rows: [['Deng', 71000], ['Asha', 62000]] } },
    { title: 'List each team once', text: 'The table mentions Design and Support twice. DISTINCT keeps one of each.', sql: 'SELECT DISTINCT team FROM staff ORDER BY team', result: { columns: ['team'], rows: [['Design'], ['Engineering'], ['Support']] } },
  ],
  syntax: {
    sql: 'SELECT DISTINCT columns\nFROM table_name\nORDER BY column1 DESC, column2\nLIMIT 3;',
    clauses: [
      { part: 'DISTINCT', meaning: 'remove identical result rows' },
      { part: 'ORDER BY', meaning: 'sort by one or more columns' },
      { part: 'LIMIT', meaning: 'keep only the first rows' },
    ],
  },
  example: { sql: 'SELECT name, team FROM staff ORDER BY team, name LIMIT 3', result: { columns: ['name', 'team'], rows: [['Asha', 'Design'], ['Carla', 'Design'], ['Deng', 'Engineering']] } },
  mistakes: [
    {
      id: 'limit-without-order', title: 'LIMIT without ORDER BY',
      explanation: 'LIMIT 2 alone returns whichever two rows come first, not the highest paid.',
      wrongSql: 'SELECT name FROM staff LIMIT 2', wrong: { columns: ['name'], rows: [['Asha'], ['Bruno']] },
      rightSql: 'SELECT name FROM staff ORDER BY pay DESC LIMIT 2', right: { columns: ['name'], rows: [['Deng'], ['Asha']] },
    },
  ],
};

const contacts = table('contacts', 'id:i! name:t phone:t? credit:i?');
const contactData = {
  contacts: [
    [1, 'Fia', '555-01', 30],
    [2, 'Gil', null, 0],
    [3, 'Hoa', '', null],
    [4, 'Ian', null, null],
  ],
};

const nulls: Unit = {
  id: 'nulls', version: 1, area: 'filtering', title: 'Missing values: NULL', after: ['where'], concepts: ['nulls'],
  objective: 'Find, exclude and replace missing values correctly.',
  problem: 'Sales needs the contacts who have no phone number on record.',
  idea: [
    'NULL means "no value recorded". It is not zero, and it is not an empty piece of text.',
    'Because NULL is unknown, comparing with it using = or <> gives unknown, never true. WHERE keeps only rows that are true.',
    'Use IS NULL or IS NOT NULL. COALESCE(value, fallback) shows a fallback when the value is NULL.',
  ],
  tables: [contacts], data: contactData,
  steps: [
    { title: 'Look at the gaps', text: 'Gil and Ian have no phone (NULL). Hoa has an empty text, which is a recorded value.', sql: 'SELECT * FROM contacts', result: { columns: ['id', 'name', 'phone', 'credit'], rows: contactData.contacts } },
    { title: 'Try = NULL', text: 'phone = NULL is unknown for every row, so nothing is returned. There is no error to warn you.', highlight: [{ table: 'contacts', where: 'phone = NULL', rows: [] }], sql: 'SELECT name FROM contacts WHERE phone = NULL', result: { columns: ['name'], rows: [] } },
    { title: 'Use IS NULL', text: 'IS NULL is true exactly where the value is missing.', highlight: [{ table: 'contacts', where: 'phone IS NULL', rows: [1, 3] }], sql: 'SELECT name FROM contacts WHERE phone IS NULL', result: { columns: ['name'], rows: [['Gil'], ['Ian']] } },
    { title: 'Zero is not NULL', text: "Gil's credit is a known 0. Hoa's and Ian's credit is unknown.", highlight: [{ table: 'contacts', where: 'credit = 0', rows: [1] }], sql: 'SELECT name, COALESCE(credit, -1) AS credit_or_missing FROM contacts', result: { columns: ['name', 'credit_or_missing'], rows: [['Fia', 30], ['Gil', 0], ['Hoa', -1], ['Ian', -1]] } },
  ],
  syntax: {
    sql: 'SELECT columns\nFROM table_name\nWHERE column IS NULL;   -- or IS NOT NULL',
    clauses: [
      { part: 'IS NULL', meaning: 'true when no value is recorded' },
      { part: 'IS NOT NULL', meaning: 'true when a value is recorded' },
      { part: 'COALESCE(a, b)', meaning: 'a, or b when a is NULL' },
    ],
  },
  example: { sql: 'SELECT name, phone FROM contacts WHERE phone IS NOT NULL', result: { columns: ['name', 'phone'], rows: [['Fia', '555-01'], ['Hoa', '']] } },
  mistakes: [
    {
      id: 'equals-null', title: 'Writing = NULL instead of IS NULL',
      explanation: 'A comparison with NULL is never true, so = NULL returns nothing.',
      wrongSql: 'SELECT name FROM contacts WHERE credit = NULL', wrong: { columns: ['name'], rows: [] },
      rightSql: 'SELECT name FROM contacts WHERE credit IS NULL', right: { columns: ['name'], rows: [['Hoa'], ['Ian']] },
    },
    {
      id: 'null-not-zero', title: 'Treating NULL, zero and empty text as the same',
      explanation: 'Replacing NULL before testing mixes unknown values with real zeros or empty text.',
      wrongSql: "SELECT name FROM contacts WHERE COALESCE(phone, '') = ''", wrong: { columns: ['name'], rows: [['Gil'], ['Hoa'], ['Ian']] },
      rightSql: 'SELECT name FROM contacts WHERE phone IS NULL', right: { columns: ['name'], rows: [['Gil'], ['Ian']] },
    },
    {
      id: 'not-equal-drops-null', title: '<> silently drops NULL rows',
      explanation: 'credit <> 0 is unknown when credit is NULL, so those rows disappear too.',
      wrongSql: 'SELECT name FROM contacts WHERE credit <> 0', wrong: { columns: ['name'], rows: [['Fia']] },
      rightSql: 'SELECT name FROM contacts WHERE credit <> 0 OR credit IS NULL', right: { columns: ['name'], rows: [['Fia'], ['Hoa'], ['Ian']] },
    },
  ],
};

export const FILTERING_UNITS: Unit[] = [selectBasics, where, sorting, nulls];
