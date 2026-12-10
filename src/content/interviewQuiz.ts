/** Reasoning questions kept for mock interviews; verified like the theory questions. */
import type { Quiz } from './theory';

const STOCK = "CREATE TABLE stock(id INTEGER PRIMARY KEY, item TEXT, shop TEXT, qty INTEGER); INSERT INTO stock VALUES (1,'ink','a',5),(2,'ink','b',NULL),(3,'pen','a',0),(4,'pen','b',7),(5,'pad','a',NULL);";
const VISITS = "CREATE TABLE people(id INTEGER PRIMARY KEY, name TEXT); CREATE TABLE visits(id INTEGER PRIMARY KEY, person INTEGER, fee INTEGER); INSERT INTO people VALUES (1,'Ana'),(2,'Bo'),(3,'Cal'); INSERT INTO visits VALUES (1,1,10),(2,1,30),(3,2,20),(4,NULL,99);";

export const INTERVIEW_QUIZ: Quiz[] = [
  {
    id: 'iv-predict-null-aggregates', topic: 'reasoning', format: 'predict', concept: 'aggregates',
    prompt: 'What does this query return?', code: 'SELECT count(*), count(qty), sum(qty) FROM stock',
    options: ['5, 3, 12', '5, 5, 12', '3, 3, 12', '5, 3, NULL'], answer: 0,
    explanation: 'count(*) counts rows; count(qty) and sum(qty) skip NULL values.',
    check: { setup: STOCK, result: [[5, 3, 12]] },
  },
  {
    id: 'iv-predict-left-count', topic: 'reasoning', format: 'predict', concept: 'outer',
    prompt: 'How many rows does this query count?', code: 'SELECT count(*) FROM people p LEFT JOIN visits v ON v.person = p.id',
    options: ['4', '3', '5', '2'], answer: 0,
    explanation: 'Ana matches twice, Bo once, and Cal is kept once with NULLs. The visit with no person matches nobody.',
    check: { setup: VISITS, result: [[4]] },
  },
  {
    id: 'iv-predict-not-in', topic: 'reasoning', format: 'predict', concept: 'exists',
    prompt: 'What does this query count?', code: 'SELECT count(*) FROM people WHERE id NOT IN (SELECT person FROM visits)',
    options: ['0', '1', '2', '3'], answer: 0,
    explanation: 'The list contains NULL, so NOT IN is never true for any person.',
    check: { setup: VISITS, result: [[0]] },
  },
  {
    id: 'iv-debug-out-of-stock', topic: 'reasoning', format: 'debug', concept: 'nulls',
    prompt: 'Which query returns the ids whose quantity is zero or unknown, and no others?',
    options: [
      'SELECT id FROM stock WHERE qty = 0 OR qty IS NULL',
      'SELECT id FROM stock WHERE qty = 0 OR qty = NULL',
      'SELECT id FROM stock WHERE qty IN (0, NULL)',
      'SELECT id FROM stock WHERE NOT qty > 0',
    ], answer: 0,
    explanation: 'Only IS NULL finds unknown values; comparisons with NULL are never true.',
    check: { setup: STOCK, result: [[2], [3], [5]] },
  },
  {
    id: 'iv-debug-fees', topic: 'reasoning', format: 'debug', concept: 'outer',
    prompt: 'Which query lists every person with their total fee, using 0 for people with no visits?',
    options: [
      'SELECT name, COALESCE(sum(fee), 0) FROM people p LEFT JOIN visits v ON v.person = p.id GROUP BY p.id ORDER BY p.id',
      'SELECT name, sum(fee) FROM people p LEFT JOIN visits v ON v.person = p.id GROUP BY p.id ORDER BY p.id',
      'SELECT name, COALESCE(sum(fee), 0) FROM people p JOIN visits v ON v.person = p.id GROUP BY p.id ORDER BY p.id',
      'SELECT name, COALESCE(sum(fee), 0) FROM people p LEFT JOIN visits v ON v.person = p.id WHERE v.fee > 0 GROUP BY p.id ORDER BY p.id',
    ], answer: 0,
    explanation: 'Keep everyone with LEFT JOIN, do not filter the optional side in WHERE, and replace the empty sum.',
    check: { setup: VISITS, result: [['Ana', 40], ['Bo', 20], ['Cal', 0]] },
  },
  {
    id: 'iv-theory-composite-index', topic: 'indexes', format: 'choice',
    prompt: 'A table has one index on (customer, day). Which condition is least likely to be helped by it?',
    options: ['day = ?', 'customer = ?', 'customer = ? AND day = ?', 'customer = ? AND day > ?'], answer: 0,
    explanation: 'A composite index is searched from its first column; a condition on the second column alone usually cannot use it to search.',
  },
  {
    id: 'iv-theory-atomicity', topic: 'transactions', format: 'choice',
    prompt: 'Money is debited from one account and the program fails before crediting the other. Which property of a transaction means the debit is undone?',
    options: ['Atomicity', 'Isolation', 'Durability', 'Normalisation'], answer: 0,
    explanation: 'Atomicity: all of a transaction’s changes happen, or none do.',
  },
  {
    id: 'iv-theory-repeated-address', topic: 'normalisation', format: 'choice',
    prompt: 'Every order row repeats the customer’s address. What is the main risk?',
    options: [
      'Copies of the address can disagree after an update',
      'Orders can no longer have a primary key',
      'Joins become impossible',
      'The address cannot be indexed',
    ], answer: 0,
    explanation: 'The address depends on the customer, not the order; storing it once avoids update anomalies.',
  },
];
