/**
 * Optional placement questions for the topics beyond joins. They are not part of
 * the ladders, so adding them never reopens a diagnostic already finished.
 */
import { table } from './author';
import type { DiagnosticItem } from './diagnostic';

const t = table('t', 'id:i! grp:t score:i?');
const data = { t: [[1, 'a', 10], [2, 'a', 10], [3, 'a', 7], [4, 'b', 5], [5, 'b', null]] };
const staff = table('staff', 'id:i! name:t boss_id:i?');
const staffData = { staff: [[1, 'Ann', null], [2, 'Bo', 1], [3, 'Cy', 2]] };
const base = { tables: [t], data };

export const ADVANCED_DIAGNOSTIC: DiagnosticItem[] = [
  {
    ...base, id: 'da-case', area: 'expressions', concepts: ['casewhen'], format: 'predict',
    question: 'Row 5 has a NULL score. What does this query return?',
    sql: "SELECT id, CASE WHEN score >= 7 THEN 'high' ELSE 'low' END FROM t WHERE grp = 'b'",
    options: [[[4, 'low'], [5, null]], [[4, 'low'], [5, 'low']], [[4, 'low']]], answer: 1,
  },
  {
    id: 'da-self', area: 'relations', concepts: ['selfjoin'], format: 'fix', tables: [staff], data: staffData,
    question: "Each person should be listed with their boss's name. This query lists them the other way round. Which replacement works?",
    sql: 'SELECT p.name, b.name FROM staff p JOIN staff b ON b.boss_id = p.id',
    wanted: [['Bo', 'Ann'], ['Cy', 'Bo']],
    options: [
      'SELECT p.name, b.name FROM staff p JOIN staff b ON b.id = p.boss_id',
      'SELECT p.name, b.name FROM staff p JOIN staff b ON b.id = p.id',
      'SELECT p.name, b.name FROM staff p LEFT JOIN staff b ON b.boss_id = p.id',
    ],
    answer: 0,
  },
  {
    id: 'da-not-in', area: 'subqueries', concepts: ['insub', 'exists'], format: 'predict', tables: [staff], data: staffData,
    question: 'Ann has no boss (boss_id is NULL). What does this query return?',
    sql: 'SELECT name FROM staff WHERE id NOT IN (SELECT boss_id FROM staff)',
    options: [[['Cy']], [], [['Ann'], ['Cy']]], answer: 1,
  },
  {
    ...base, id: 'da-union', area: 'ctes', concepts: ['setops'], format: 'predict',
    question: 'What does this query return?',
    sql: "SELECT grp FROM t WHERE score = 10 UNION SELECT grp FROM t WHERE grp = 'b'",
    options: [[['a'], ['a'], ['b'], ['b']], [['a'], ['b']], [['b']]], answer: 1,
  },
  {
    ...base, id: 'da-rank', area: 'windows', concepts: ['ranking'], format: 'predict',
    question: 'Two rows tie on 10. What does this query return?',
    sql: "SELECT id, rank() OVER (ORDER BY score DESC) FROM t WHERE grp = 'a'",
    options: [[[1, 1], [2, 2], [3, 3]], [[1, 1], [2, 1], [3, 2]], [[1, 1], [2, 1], [3, 3]]], answer: 2,
  },
  {
    ...base, id: 'da-second', area: 'patterns', concepts: ['topn'], format: 'fix',
    question: 'The second highest distinct score is wanted. This query returns the highest again. Which replacement works?',
    sql: 'SELECT score FROM t ORDER BY score DESC LIMIT 1 OFFSET 1',
    wanted: [[7]],
    options: [
      'SELECT score FROM t ORDER BY score DESC LIMIT 2',
      'SELECT max(score) FROM t WHERE score < (SELECT max(score) FROM t)',
      'SELECT min(score) FROM t',
    ],
    answer: 1,
  },
];
