# Architecture

Sections up to "Planned" describe what is implemented.

## Shape
A static site (Next.js 16.5.1, `output: 'export'`) with no backend.

```
app/ routes ─ components/ (React) ─ ExecutionClient ─ Web Worker ─ SessionHost ─ SQLite WASM
                   │                     watchdog
                   ├─ content/    lessons and exercises (typed data) and their validator
                   ├─ grading/    evaluate, compare, feedback        (no React, no browser APIs)
                   ├─ learning/   events → mastery and recommendation (pure; time is passed in)
                   └─ storage/    IndexedDB repository                (no React)
```

| Path | Responsibility |
|---|---|
| `src/engine/types.ts`, `limits.ts` | Result representation, limits |
| `src/engine/session.ts` | One database: authorisation, stepping, limits, errors |
| `src/engine/protocol.ts`, `sqlite.worker.ts` | Typed, validated worker messages |
| `src/engine/client.ts` | Worker lifecycle, watchdog, cancel, restart |
| `src/engine/serialize.ts` | JSON for bigint and bytes (for later export) |
| `src/grading/` | Comparison, evaluation, feedback, related lesson mistakes |
| `src/content/` | Areas, lessons (`units/`), exercises, setup SQL, validator |
| `src/learning/` | Events, rules (`config.ts`), evidence, recommendation |
| `src/storage/` | Database versions, record validation, repository |
| `src/components/` | Pages' views; `providers.tsx` shares one engine and one repository |
| `src/app/` | Static routes: `/`, `/learn/`, `/learn/[unit]/`, `/exercise/[id]/`, `/practice/`, `/progress/`, `/playground/` |

Exercise values include `bigint`, so route files pass only ids to client components.

## SQLite integration and build
`@sqlite.org/sqlite-wasm` 3.54.1-build1 (pinned), in-memory databases, used through its C API so statement boundaries, column types and sizes are SQLite's own.

`npm run dev` and `npm run build` pass `--webpack`: Turbopack failed to bundle this package when first evaluated. Recheck on upgrades. `next.config.ts` also turns off Next's generation of `AGENTS.md`.

## Worker protocol
- Page to worker: `{type:'execute', id, sql, setupSql, mode, sessionKey}`
- Worker to page: `ready {sqliteVersion}`, `init_error {message}`, `result {id, reply}`

Malformed messages are ignored. Replies must match both the pending request id and the current worker instance, so a replaced worker cannot deliver stale results. One query at a time; a second gets `busy`.

## Cancellation and timeouts
1. Inside the worker a progress handler interrupts at 3 s (keeps the worker alive).
2. A main-thread watchdog at 3.75 s terminates the worker if it did not.
3. Cancel terminates immediately.

A replacement worker is started at once. The 20 s load timeout is separate; the query clock starts only when the engine is ready. A killed worker loses the playground database, and the page says the next run used a fresh copy.

## Limits (`limits.ts`)
| Limit | Value | Enforced |
|---|---|---|
| Time | 3 s (+0.75 s watchdog) | progress handler, watchdog |
| SQL length | 20,000 bytes | before preparing, and `sqlite3_limit` |
| Rows returned | 1,000 | while stepping |
| One text/blob cell | 100 KB | before copying out of WASM |
| Result payload | 1 MB | while stepping (approximate: value bytes) |
| Any value SQLite builds | 1 MB | `sqlite3_limit` |
| SQLite heap | 64 MB | `PRAGMA hard_heap_limit` (shared per worker) |
| Dataset | 200 rows (content), 500 KB script | validator, engine |
| Concurrency | 1 | client |

SQL is never rewritten. A truncated result is labelled and is never graded as correct.

## Results
`{columns: string[], rows: Cell[][]}`. Rows are positional, so duplicate names survive. The JavaScript type carries the storage class: INTEGER → `bigint`, REAL → `number`, TEXT → `string`, BLOB → `Uint8Array`, NULL → `null`. The UI shows integer-valued REALs as `3.0`, blobs as hex.

## Isolation and permissions
- **Exercise mode** (Run and Submit): a new database per execution, closed afterwards. Allowed: one statement that is read-only, returns columns, and passes an authorizer permitting only select, read, function and recursion. PRAGMA (including `pragma_*` table functions), ATTACH, DETACH, writes, DDL, VACUUM, transactions and scripts are refused. No keyword matching.
- **Sandbox mode** (playground): scripts, writes and transactions on a kept database. ATTACH, DETACH and all but five schema PRAGMAs are refused. Reset starts again.
- If a full sandbox would starve an exercise of the shared heap, the sandbox is dropped and the exercise retried.

Exercise databases cannot be changed, so they need no reset button; Reset exists in the playground.

## Evaluation
For each dataset: build a clean database from content, run the student's SQL, compare with the **authored** expected rows. Nothing from the student influences the expected result.

Comparison:
1. Column count; names (case-insensitive) only where the exercise requires them.
2. Rows as a multiset (maximum bipartite matching, so tolerances cannot mis-pair).
3. If ordered: compare tie group by tie group on the sort columns.

Values: NULL equals only NULL. INTEGER and REAL compare as numbers (2 = 2.0), integers exactly, reals within the exercise tolerance (1e-9). Numbers never equal text; text never equals blob.

Verdicts: accepted, wrong_answer, syntax_error, execution_error, time_limit, result_limit, cancelled, internal_error. Wrong rows continue to the next dataset; other failures stop. There is no partial credit.

`EvaluationReport` holds exercise id and version, skills, explanation id, SQL, verdict, per-dataset outcomes (tags, mismatch with missing/extra rows, timing) and feedback text. The page turns it into a stored attempt event (verdict, counts, failed tags, SQL); result rows and database contents are not stored.

Feedback states what was observed. A "possible cause" is the failing dataset's authored hint, shown only if some other data passed and the column shape was right. A link to a lesson mistake appears only if some data passed; if the sample fails, only the sample's own mapping is used.

## Content validation
See CONTENT_GUIDE.md. Runs in `npm test`.

## Security limitations
- Datasets, expected rows and solutions ship to the browser.
- No Content-Security-Policy or other security headers yet; set them at hosting time (WASM needs `'wasm-unsafe-eval'`).
- The limits guard against accidents and ordinary hostile queries, in the user's own tab. They are not a proven sandbox against SQLite engine bugs.
- A single long internal operation can only be stopped by the watchdog.
- `scripts/serve.mjs` is for local use only.
- Progress is plain data in the user's browser and can be edited by them. Changing the device clock moves due dates.
- A union of every dataset's answers, or logic that detects a dataset, would pass. Expected for self-study.

## Browser support
Needs module Web Workers and WebAssembly; otherwise the page says so. Progress also needs IndexedDB; without it the app works but says nothing will be kept. Chromium and Firefox tested; WebKit and real devices not.

## Lessons
A `Unit` is data: problem, idea, tables, demonstration steps (text, highlighted rows, query, expected result), syntax, runnable example and common mistakes. One component renders it in five stages: idea, step by step, try it, common mistakes, practice. The address hash selects the stage; stage and step are saved. A stage counts as worked through when the student presses Continue. Demonstrations are curated, checked queries; they show logical order, not SQLite's execution plan.

## Hints
Three authored hints (direction, technique, structure), opened in order, then the full solution after a confirmation, with the explanation and one alternative. Each opening is an event. Any hint or the solution before the first accepted submission makes that exercise assisted for good. What was opened is permanent history; whether the solution is on screen is not saved, so it starts closed on every visit. During revision, hints opened earlier are also hidden, and showing them records a new look.

## Exercise roles
guided and independent are practice; mastery and review are reserved (not listed in Practice, one use each); extra is open practice outside the areas; diagnostic questions are a separate pool.

## Events
`attempt` (with the ids of failed datasets and, for wrong results, a bounded summary of the differences), `hint`, `reveal`, `start`, `open`, `lesson`, `skip`, `diagnostic`, `diagnostic-end`, `preferences`, `defer`, `focus`, `plan`, `session`, `archive`, `backup`. Ids are deterministic. `lesson`, `preferences`, `defer`, `focus`, `plan`, `diagnostic-end`, `session`, `archive` and `backup` keep only their latest value; the rest are never overwritten. Cancelled runs and application errors are never recorded. Events at the same millisecond order help before answers.

## Mastery (rules in `learning/config.ts`)
Only an exercise's first accepted submission counts.

| State | When (first match) |
|---|---|
| Not assessed | Nothing opened, read, answered or submitted in the area |
| Needs reinforcement | An unresolved struggle (below) |
| Mastered | Passed a retention check |
| Revision due | Provisionally mastered and 24 hours have passed |
| Provisionally mastered | Passed a mastery challenge |
| Mastery challenge available | At least 3 counted solves covering the area's required concepts |
| Practising | Something submitted |
| Learning | Otherwise |

- Counted solves are unaided. At most one guided problem counts while unattempted independent ones remain.
- A mastery challenge counts only if it was available when opened; a retention check only if due when opened. Any help, or 3 incorrect answers, fails it.
- An attempt on a different version of an exercise is history only: no evidence, mistake or review comes from it.
- Required concepts: filtering: AND/OR, sorting, NULL. Aggregation: counting, grouping, HAVING. Joins: matching, unmatched rows, multiplication.

## Concept evidence and attribution (`content/evidence-map.ts`, `learning/concepts.ts`)
Area → tracked skill → concept. For each exercise one table records what it **requires** (no answer passes every dataset without it), what is **optional**, what each **dataset is built to catch**, and its **family** (same reasoning). Attribution is a reviewed judgement by the author; the validator checks consistency, not that no other solution exists.

| Status | Meaning |
|---|---|
| Not assessed | No evidence. Never treated as weak |
| Limited | Assisted solve, unsolved attempts, diagnostic choice question, a missed diagnostic question, or an optional technique seen in the SQL |
| Demonstrated | Required by problems of one family solved unaided |
| Strong | Two or more families |
| Needs reinforcement | Named by an open, certain reinforcement |

Each family counts once. `SELECT` is credited by any area problem. Concepts that name a construct (HAVING, CASE, self and cross joins, subquery kinds, CTEs, set operations, window functions) are credited only when the accepted query visibly uses it (`learning/demonstrates.ts`); otherwise they are "limited". This is a text check, not a parser, and never affects grading. An area's mastery check also requires each of its concepts to have been used by a query accepted before any hint or solution was opened, so a correct alternative answer is accepted but does not establish a technique the student has not shown. When no unused problem remains for such a concept, the plan offers a repeat of one already solved unaided, asking for that technique.

## Reinforcement and remediation
Starts after 3 incorrect answers on one practice problem (syntax and execution errors do not count), a failed reserved challenge that could have counted, or 3 wrong answers across at least two problems pointing at the same concept.

Suspect concepts come from which datasets failed. If none or all failed, or the failures implicate everything, the diagnosis is **uncertain**: the mentor says so and suggests the broader lesson. A specific lesson mistake is named only when the classifier below identifies it in at least half of the wrong answers; its link shows that mistake first with a query to fix.

Steps: that lesson part, a different guided problem on those concepts, then a new independent one. Stages with no problem left are skipped. Solving the struggled practice problem unaided also settles it. After a failed retention check, a new one is due 24 hours after recovery.

## Student model
Nothing about ability is stored. `situation()` derives from events: area states, per-exercise records, concept evidence, preferences, days left, focus, postponed and skipped items.

## Diagnostic (`learning/diagnostic.ts`)
A ladder of three levels per area with smaller probe questions. Start at level 1 (level 2 if intermediate or revising). Correct goes up; wrong asks the probe, then the easier level if it was passed over, then leaves the area. The next area is asked only if the basics held (a self-described beginner needs two levels). "I don't know yet" counts as not correct. Queries that fail to run are not recorded. The next question is derived from the answers, so resuming needs no saved cursor. It uses its own questions, so reserved problems are never consumed.

**Influence:** a correct written answer is one family of concept evidence and lets practice precede lessons; a miss marks a gap that brings its lesson forward. It never adds to counted solves, coverage or mastery.

## Recommendation (`learning/recommend.ts`)
One ranked queue; its head is the recommendation and the plan is filled from it.
0. The diagnostic, if in progress, or not yet taken by someone who says they know some SQL.
1. Reinforcement (only in the chosen topic, if one is chosen). 2. A challenge already open. 2b. Recurring mistakes not already covered by reinforcement. 3. Diagnostic gaps in a prerequisite of the current area. 4. Due formal checks not yet passed over. 5. Current area (chosen, else last worked, else first unfinished): unfinished lesson, then mastery challenge, lessons, guided and independent practice. 6. Due practice reviews, then passed-over checks and other trouble. 7. Other areas. 8. Mixed practice, revision, unsolved problems.

A practice review never displaces current learning as the recommendation. A problem appears once in the queue even if it serves two purposes.

"Not today" hides an item until the next local midnight. Each item carries a reason, and where evidence exists, what was observed and what it may indicate.

## Difficulty
Rank = authored level (easy, medium, hard: a judgement about reasoning and edge cases), then number of concepts, then tables. Two recent clean unaided solves bring harder problems first; two or more wrong answers on the latest bring easier ones. Syntax errors, running queries and time taken are ignored. Students can ask for easier or harder at any time.

## Daily plan (`learning/plan.ts`)
Fills the daily minutes from the queue using fixed estimates (`MINUTES`), always at least one item. One due practice review is placed second when there are 15 minutes or more. Older revision is added to long sessions or after 7 days away; one unsolved problem to sessions of 30 minutes or more. Saved once per local date with a signature of preferences, focus, postponements, skips, diagnostic completion, area states, reinforcement stages, due reviews and recurring mistakes; rebuilt only when that changes, keeping completed items. A new day starts fresh with no backlog. Plans older than 14 days are deleted; no other recommendation history is kept.

## Deadlines
7 days or nearer: lessons without required concepts move to the end (except `conditional` for analysts and `on-where` for software and data engineering). The outlook compares estimated remaining minutes with days × daily minutes, area by area, and lists what is not covered. A passed date is treated as none and the student is asked to update it. It never states readiness.

## Exposure and exhaustion
Opening, starting, hinting, revealing or submitting makes an exercise **seen**; only unseen problems are offered as unfamiliar, and unmet families come first. Changing data does not make a problem new. When an area has no unseen mastery or retention problem it is marked exhausted: progress is kept, the screen says so, repeats are offered as revision (no new evidence), and other work is recommended. Practice problems are never substituted for reserved ones. The only cure is more content.

## Prerequisites
`REQUIRES` in `content/curriculum.ts` links concepts, not areas (basic joins need no aggregation). The area order remains the recommended beginner path. Nothing is locked: unmet ideas are mentioned, and problems needing them are offered later.

## Retention: two separate things
| | Formal area check | Practice review |
|---|---|---|
| Unit | Area (3) | Tracked skill (7) |
| Problems | Reserved, unseen, one use | Guided, independent and used assessments |
| Effect | Provisional → Mastered | Next date only; never area mastery |
| Dates | 24 h after provisional mastery or recovery; then 7, 30 and 60 days after each pass while fresh problems remain | Below |

## Practice schedule (`learning/schedule.ts`)
Derived from history on every view, so there is one date per skill and no background job. Intervals `1, 3, 7, 14, 30, 60` days are heuristics, measured in elapsed time from the review that set them (time zones and daylight saving do not move them). Work on one problem within 12 hours is one sitting with one outcome.

| Outcome | When | Effect when due |
|---|---|---|
| verified | Unseen problem, accepted, no help | One step longer |
| recalled | Seen problem, accepted, no help | One step longer |
| assisted | Hint or solution, now or the solution before | Same step; next gap one step shorter |
| failed, cause clear | 3 wrong results | Two steps down, check next day, concepts marked weak |
| failed, cause unclear | 3 wrong results | Check next day; nothing lowered or labelled |

A schedule starts at the first unaided success. Success before the date changes nothing; failure counts at any time. Syntax, execution, time-limit, result-limit, cancelled and application errors change nothing. A revealed solution records `assisted` at once. Skipped or postponed reviews stay due; there is never a backlog. A deadline pulls later dates to the day before it, and a recurring mistake to the following day, never sooner than a day after the last review; neither is stored, so removing the deadline restores the date. Daily availability changes plan size only. If the device clock moves backwards, events are ordered by their stamps.

**Choosing the problem** (`learning/revision.ts`): weak concepts first; then unseen, attempted, solved alone, solved with help, solution seen; then one covering other due skills. Anything touched in the last 24 hours is skipped. If nothing remains, the lesson's worked example is offered. Unseen reviews are titled by skill, not by technique. History is never reset when problems run out.

## Revision sessions (`learning/sessions.ts`)
About 10, 15, 30 or 60 minutes, using the fixed estimates. Revision order: overdue reviews, recurring mistakes, reinforcement, weak concepts, formal checks, due reviews, unseen mixed problems, older revision. Pre-interview order: recurring mistakes, reinforcement, weak concepts, formal checks, reviews, mixed problems, common mistakes from central lessons. The list is saved; progress is derived (solved, solution opened, or 3 wrong answers since it started). The latest 20 are kept.

## Mistakes (`learning/taxonomy.ts`, `learning/mistakes.ts`)
Only wrong results from Submit create entries. A pattern is **identified** when the SQL or result shows it (`= NULL`, only the order wrong, wrong columns), **likely** when exactly one rule matches the SQL, the reference solution and the failing data, otherwise **uncertain** and filed under that problem. The patterns are listed in `RULES`. Of the authored wrong solutions, 121 classify as uncertain and 51 as identified or likely, recorded in a reviewed snapshot (`tests/integration/__snapshots__`).

Entries group by pattern across problems; identical SQL adds no distinct evidence.

| Status | Meaning |
|---|---|
| New / Recurring | One problem / more than one |
| Being reinforced | Lesson visited or guided problem solved since |
| Improvement shown | A different, non-guided problem solved unaided since |
| Resolved | A second one at least 24 hours after that |
| Came back | Made again after independent success |

The mentor acts on non-uncertain entries seen on two problems or returned: the mistake in the lesson (or, if the lesson came earlier, the demonstration), then a different guided problem, an unseen independent one, a prerequisite demonstration, then nothing further. Archiving hides an entry until the mistake recurs; it changes no evidence.

## Storage
IndexedDB database `sqlmentor`, version 1:

| Store | Key | Holds |
|---|---|---|
| events | id | the history above |
| drafts | exerciseId | editor text (up to 20,000 characters), also the playground |
| positions | unitId | lesson stage and step |

Later releases added event types and an optional `failed` field to the same stores; the database stays at version 1 and no record is rewritten. Older attempts lack `failed`, so their diagnoses are "uncertain". A tab still running older code would report the new records as unreadable and leave them. Tested with storage captured from an earlier build (`tests/fixtures/phase2-storage.json`).

- **Migrations:** `storage/db.ts` has an ordered list; add a step, never edit a released one.
- **Validation:** unreadable records are ignored, left in place and reported. They are therefore not in a backup.
- **Failures:** if the database cannot open or a write fails, the tab keeps working from memory and shows a warning that stays, with a link to export. Success is not reported for unsaved preferences. A database from a newer version is not touched. A failed migration leaves the old data.
- **Tabs:** writes are announced on a `BroadcastChannel`; other tabs reload. Drafts are not announced; the last write wins.
- **Reset** (Settings) clears all stores after confirmation.
- Event types and an optional `diff` on attempts were added later; the database is still version 1.

## Backup format (`storage/backup.ts`)
```
{ format: "sqlmentor-backup", schema: 1, app, exportedAt,
  content: { exercises: { id: version } }, counts, checksum,
  data: { events, drafts, positions } }
```
The checksum (FNV-1a) detects accidental damage, not editing. No browser or device details are included. Export parses its own output and says if it could not be restored.

**Import** treats the file as untrusted: at most 50 MB (checked before reading); JSON, format, schema, checksum and counts; every record rebuilt from known fields only; types, lengths, enums, timestamps (not more than 2 days after export), id shape, duplicate ids, impossible results, and reference shape; links only to the application's own pages. Any failure rejects the whole file. Imported SQL is never executed and is rendered as text. Unknown or changed exercises are kept and reported, and give no evidence.

**Conflict policy: replace, never merge.** After a summary and confirmation, all three stores are cleared and written in one transaction, so a failure leaves the old data. Restore is refused when storage is unavailable. Only schema 1 exists.

## Planned (not built)
Nothing further is planned for the first release.

## Remaining technical risks
| Risk | Mitigation |
|---|---|
| Content effort and errors at 150+ exercises | Validator, small batches, human review |
| Three datasets per exercise can miss a wrong idea | Add a dataset and a wrong solution whenever one is found |
| Webpack dependency | Revisit on upgrades; Vite is the fallback |
| Mastery, recommendation and planning rules are untested on real students | Treat as a study guide; adjust with evidence |
| Reserved challenges run out (3 + 3 per area) | Add more with curriculum expansion |
| Concept attribution is hand-written and can be wrong | One table to review; uncertain cases say so |
| Everything is re-derived from history on each view | Measured to 10,000 events; shared state is cached per history snapshot. Larger is unmeasured |
| Mistake classification uses text patterns, not a SQL parser | Requires SQL, reference and data to agree; says uncertain otherwise; snapshot test |
| Safari unknown | Run WebKit in CI; device check before release |

## Hosting (undecided, nothing deployed)
Any static host. Cloudflare static assets looked most suitable at the start; recheck limits before deploying. The WASM file is 879 KB uncompressed.

## Content expansion
- `content/expansion/`: later topics in a compact form. `npm run content:generate` freezes query results into `expected.json`; tests check it is current.
- Event `quiz` (first answer to a theory question), included in backups. Backups containing it cannot be restored by an earlier build.
- Optional diagnostic questions are those outside the ladders.
- Pages `/theory/` and `/patterns/`; tables may declare indexes for query-plan examples.

## Mock interviews
`learning/interview.ts` holds selection (seeded by the start time), scoring and feedback; `learning/interviewGrading.ts` grades with the ordinary evaluator. Three events describe a session: `interview` (settings, question ids and versions, deadline; recorded once), `interview-end` (frozen answers; recorded once) and `interview-result` (outcomes; replaced only while some are awaiting a retry). Drafts use keys `interview:<session>:<question>`. Time left is always `deadline - now`. Grading records ordinary `attempt` and `quiz` events with deterministic ids, so mastery, notebook and schedules need no separate path. Backup schema stays 1 with three added record types.
