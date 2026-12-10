# Curriculum

## Mastery units
**Design:** the topic list has well over 80 items. Mastery needs at least 3 practice problems, 1 mastery problem and several unseen reviews, about 9 per tracked skill. So mastery is tracked on about 18 units, and individual topics are lessons and tags inside them.

| ID | Unit | Needs |
|---|---|---|
| F1 | Tables, SELECT, ORDER BY, LIMIT, DISTINCT | none |
| F2 | Filtering and NULL | F1 |
| F3 | CASE, string and date functions | F2 |
| A1 | Aggregates and GROUP BY | F2 |
| A2 | HAVING and conditional aggregation | A1, F3 |
| J1 | Inner joins and relationships | F2 |
| J2 | Outer joins and anti-joins | J1 |
| J3 | Self, multi-table joins and join duplication | J2, A1 |
| S1 | Scalar and multi-row subqueries | A1 |
| S2 | Correlated subqueries and EXISTS | S1, J2 |
| C1 | CTEs and set operations | S1 |
| C2 | Recursive CTEs | C1 |
| W1 | Ranking windows | A1, C1 |
| W2 | LEAD, LAG and frames | W1 |
| P1 | Top-N, Nth value, deduplication | W1 |
| P2 | Time comparisons, running and rolling metrics, retention | W2, A2 |
| P3 | Gaps and islands, sessions, relational division | W2, S2 |
| T1 | Database theory (non-executable) | F1 |

## Current content
The files in `src/content/` are the list; later topics are in `content/expansion/`.

| Area (tracked skills) | Lessons | Guided / independent / mastery / review |
|---|---|---|
| Fundamentals and filtering (F1, F2) | select-basics, where, sorting, nulls | 5 / 4 / 4 / 4 |
| Aggregation (A1, A2) | aggregates, group-by, having, conditional | 5 / 4 / 4 / 4 |
| Joins (J1–J3) | inner-join, left-join, cardinality, on-where | 5 / 4 / 4 / 4 |
| Expressions, text and dates (F3) | case-expressions, text-and-dates, logical-order | 3 / 4 / 3 / 3 |
| Advanced joins (J4) | self-join, cross-and-range, many-to-many | 4 / 5 / 4 / 3 |
| Subqueries (S1, S2) | scalar-subquery, in-and-exists, correlated | 3 / 5 / 3 / 3 |
| CTEs and set operations (C1, C2) | cte, set-operations, recursive-cte | 3 / 6 / 4 / 4 |
| Window functions (W1, W2) | window-ranking, window-offsets, window-frames | 4 / 6 / 3 / 3 |
| Interview patterns (P1–P3) | pattern-top-n, -duplicates, -sequences, -growth, -structures | 6 / 10 / 6 / 5 |

32 lessons; 156 coding exercises including 2 open-practice ones. 20 diagnostic questions (14 placement, 6 optional topic checks). 36 theory and reasoning questions (`content/theory.ts`). 14 Pattern Library entries (`content/patterns.ts`). 18 tracked skills, 48 concepts (`content/curriculum.ts`, which also holds prerequisites). Theory (T1) is not a tracked skill: its answers never count towards mastery.

Mock interviews add 18 SQL problems (`content/expansion/interview.ts`, 174 coding exercises in all) and 8 reasoning questions (`content/interviewQuiz.ts`). They are used only by interviews.

Not covered: stored procedures and triggers, writing data beyond theory, features of other databases, RIGHT/FULL joins as a lesson.

## Expected results for later content
`npm run content:generate` runs the reference queries and freezes their output in `content/expansion/expected.json`. They are not hand-derived: each is cross-checked by a differently written query, must separate it from at least two wrong queries. A test fails if the file and the queries disagree.

## Datasets
Employees and departments, e-commerce, university, banking, streaming. Add others only when a problem needs them. Use fixed dates, never "today".

## Patterns
Patterns sit across units (for example "ranking" spans P1 problems about salaries, products and marks). Each needs variations in logic, not only renamed tables. Pattern tags stay hidden in challenge and interview modes.
