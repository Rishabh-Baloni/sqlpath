# Content guide

Exercises live in `src/content/exercises/`, lessons in `src/content/units/`; both are listed in `src/content/index.ts`. Types are in `src/content/types.ts`; `author.ts` has compact helpers; areas and concepts are in `curriculum.ts`.

## Writing an exercise
- Write it yourself; never copy from other question sites.
- State required columns, ordering, ties and NULL behaviour in `rules`.
- Provide the visible sample first and at least two more datasets, each testing something different. Give a `label`, `tags` and, where useful, a `hint` phrased as a possibility.
- Write `expected` rows by hand. Do not paste the reference query's output.
- Provide `reference`, `alternatives` (different valid approaches) and plausible `wrong` solutions with the mistake named.
- Set `compare`: `orderBy` (null or column positions), `requireColumnNames`, `tolerance`.
- Integers beyond 2^53 must be `bigint` literals (`9007199254740993n`).
- Use fixed dates, never the current date.
- Raise `version` when meaning changes, so stored evidence stays interpretable.
- Do not name the technique in mastery, review or interview prompts.
- Set `role`, `area`, `unit` and three `hints` (direction, technique, structure) that never contain the solution.
- Add the exercise to `content/evidence-map.ts`: its family, the concepts it requires and may optionally use, and what each dataset is built to catch. Only list a concept as required if an answer without it must fail a dataset.
- Give a variant a new family only if it needs different reasoning, not different table names.
- Diagnostic questions live in `content/diagnostic.ts`; never reuse a practice or reserved problem there.
- A dataset may name a lesson mistake in `review`.
- Reserved challenges must be meaningfully different from practice: new situation, combined ideas.

## What the validator enforces (`npm run test:content`)
- Metadata schema; unique exercise and dataset ids; known skills.
- Every table has data in every dataset, no unknown tables, correct row widths, at most 200 rows.
- At least three datasets; not all expected results empty.
- The reference matches `expected` on every dataset, also with rows inserted in reverse.
- The reference and every alternative are accepted.
- Every wrong solution gets `wrong_answer` (a query that fails to run does not count).
- Generated automatically: the hardcoded sample answer and an empty result must be rejected.

If a wrong solution is accepted, improve the datasets or rules. Never delete the wrong solution to pass.

## Lessons and curriculum
Also enforced by `npm run test:content`:
- Unique lesson ids; prerequisites exist and have no cycles.
- Exercises point to a lesson in their area, with concepts of that area.
- Per area: at least 4 independent, 3 mastery and 3 review exercises; guided practice for every lesson; every required concept in an independent problem.
- Three different hints; no lesson displays an exercise's reference solution; `review` ids exist.
- Every query in a lesson is run: displayed results (including order and column names) and highlighted rows must match; "mistakes" must differ from the correct result.

- Every area exercise has a family, per-dataset checks, and each required concept is checked somewhere; diagnostic answers and choices are run against SQLite.

## What it cannot check
Whether a concept attribution is sound, whether the prompt is clear, the explanation correct, or the datasets cover every misconception. Read each exercise as a student would.

## Review status
Content is checked by the automated validation above and by simulated-student tests. It has not been reviewed or validated by an independent teacher or student, and contributors should treat wording, difficulty labels and concept tags as open to correction.

## When changing an exercise
Raise its `version` if what counts as correct changes: older attempts then remain as history and stop counting. A new dataset `review` id or reference changes classification, so re-read the snapshot diff.

## Lesson structure
Real problem, short plain-English idea, step-by-step demonstration (at least two steps), syntax with each clause explained, runnable example, common mistakes on small data, guided practice. Logical processing order is not the physical execution plan.
