# SQLMentor (working name)

A browser-based SQL course and interview practice tool. It teaches SQL from filtering to window functions and common interview patterns, runs and grades queries entirely in your browser, and keeps your progress there. There is no account and no server.

**Status:** release candidate for local testing. Not publicly deployed.

## The problem
Reading about SQL, or copying a solution, feels like progress but does not show that you can solve an unfamiliar question yourself. SQLMentor separates guided practice from independent work, checks later whether it stayed with you, and says when the evidence is not enough to know.

## Features
- 32 lessons with step-by-step demonstrations, runnable examples and common mistakes
- 174 coding exercises: 38 guided, 48 independent, 35 mastery challenges, 33 retention checks, 18 interview-only and 2 open practice
- 44 theory and reasoning questions (36 on the Theory page, 8 kept for interviews), 20 diagnostic questions, 14 interview patterns
- Optional onboarding, adaptive diagnostic, a recommended next activity and a daily plan, each saying why
- Progressive hints and solutions on request, recorded as assisted
- Mistake notebook, spaced practice reviews and pre-interview revision
- Mock interviews (15, 30 or 60 minutes) with a report and history
- SQL playground, progress backup and restore, light and dark themes

## Learning method
Lesson, guided problem, independent problem, mastery challenge, then a retention check on a later day. Evidence is tracked for 18 skills and 48 concepts in 9 areas. These rules are a study aid. **They have not been tested with students**, and nothing here can tell you that you are ready for an interview.

## Technology
Next.js (static export) · React · TypeScript · Tailwind CSS · CodeMirror 6 · SQLite 3.54.1 compiled to WebAssembly · IndexedDB · Vitest · Playwright

## How it works
- **SQL execution.** SQLite runs as WebAssembly in a Web Worker. Each exercise builds its own in-memory database. The page can interrupt or replace the worker, and queries are limited in time and result size.
- **Grading.** A submission runs against at least three datasets and its results are compared with verified expected results (column count, values, order where it matters, numeric tolerance). Any query with the right results passes; the method used is not graded.
- **Evidence and mastery.** Only unaided accepted answers count, once per kind of problem. A concept that names a construct (for example ranking functions) is credited only if the accepted query uses it. Mastery needs a fresh problem and a later one.
- **Recommendations.** A fixed, ordered set of rules over your history; no model or AI service.
- **Revision.** Reviews are spaced at 1, 3, 7, 14, 30 and 60 days and move closer after difficulty.
- **Persistence.** An append-only list of events in IndexedDB; all standing is recalculated from it. Recording is idempotent, and tabs tell each other about changes.

More detail: [ARCHITECTURE.md](ARCHITECTURE.md).

## Run it
Needs Node.js 22.12 or newer.

```bash
npm ci
npm run build    # static site in ./out
npm start        # serve ./out at http://127.0.0.1:3000 with the production headers
npm run dev      # development server, http://localhost:3000
```

## Test it
```bash
npm run lint
npm run typecheck
npm test                 # unit and integration, real SQLite WASM
npm run test:content     # validate exercises and lessons
npm run content:generate # refresh expected results after editing src/content/expansion
npx playwright install   # once
npm run test:e2e         # builds, then runs browser tests
PERF=1 npx playwright test performance --project=chromium
```

## Privacy and storage
Queries and progress are not sent anywhere; the production security policy allows connections only to the site's own address. Progress lives in one browser: clearing site data erases it. Export a backup from Settings. A backup contains your SQL and history and is not encrypted.

## Limitations
- SQLite dialect only. MySQL and PostgreSQL differ.
- Content has been checked by machine and by its author only; no independent teacher or student has reviewed it.
- Many wrong answers are reported as "cause not identified" rather than guessed.
- Mock interviews are unsupervised, timed by your device's clock, and not a model of any company's process.
- Mastery and retention pools are small (3–6 and 3–5 per area); a used assessment cannot be taken again.
- Datasets and solutions are visible to anyone who inspects the site. This is self-study, not an exam system.
- Tested in Chromium and Firefox. Safari/WebKit, physical phones and screen readers are not tested.

## Deployment
**Do not publish until the licensing question below is settled.**

The site is static files; `wrangler.jsonc` deploys them as [Cloudflare Workers static assets](https://developers.cloudflare.com/workers/static-assets/) with no Worker script, database or paid service. Cloudflare documents static asset requests as free and unlimited, with limits of 20,000 files and 25 MiB per file on the free plan (check current terms). `public/_headers` sets the security and caching headers.

```bash
npm ci && npm test && npm run build
npx wrangler login     # your Cloudflare account
npx wrangler deploy    # publishes ./out
```

The configuration was run locally with `wrangler dev` (Wrangler 4.172, Chromium and Firefox suites passing against it): nested routes, redirects, the `.wasm` type, the headers, SQL execution, mock interviews and progress persistence all worked. It has **not been deployed to Cloudflare**. After a first deploy, check that a nested page reloads, a query runs, the `.wasm` file is served as `application/wasm`, and the browser console shows no policy errors. Any other static host works if it serves `index.html` for folders and the same headers.

## Licensing
No licence has been chosen, so no reuse rights are granted. Before publishing, the owner of the original repository must confirm ownership and decide on a licence. Third-party licence texts are built into the site at `/third-party-licences.txt`; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Documents
[Architecture](ARCHITECTURE.md) · [Curriculum](CURRICULUM.md) · [Content guide](CONTENT_GUIDE.md)
