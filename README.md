# SQLPath

A SQL course and interview practice app that runs entirely in your browser. It takes you from basic filtering to window functions and common interview patterns, grades your queries, and keeps your progress on your own device. No account, no server.

**Live: https://sqlpath-app.vercel.app**

## Features
- 32 interactive lessons with step-by-step demonstrations, runnable examples and common mistakes
- 174 coding exercises: 88 open for practice, the rest held back as mastery challenges, retention checks and interview questions
- Pattern library (14 interview patterns), theory questions and an adaptive diagnostic
- Hints and solutions on request, a mistake notebook and spaced revision
- Timed mock interviews with a report and history
- SQL playground, daily plan, progress backup and restore, light and dark themes

## How it works
- **Execution:** SQLite 3.54.1 compiled to WebAssembly, in a Web Worker with time and result-size limits.
- **Grading:** each submission runs against at least three datasets and is compared with verified results. Any query that returns the right result passes.
- **Progress:** an append-only event log in IndexedDB. Only unaided solves count towards mastery.
- **Recommendations:** fixed rules over your own history. No AI service.

Built with Next.js (static export), React, TypeScript, Tailwind CSS and CodeMirror 6. More in [Architecture](ARCHITECTURE.md), [Curriculum](CURRICULUM.md) and the [Content guide](CONTENT_GUIDE.md).

## Run locally
Needs Node.js 22.

```bash
npm ci
npm run build   # static site in ./out
npm start       # http://127.0.0.1:3000, with the headers from vercel.json
npm run dev     # development server, http://localhost:3000
```

## Test
```bash
npm run lint
npm run typecheck
npm test              # unit and integration tests, real SQLite
npx playwright install
npm run test:e2e      # browser tests
```

## Privacy
Your queries and progress are never sent anywhere. Clearing the browser's site data erases them, so export a backup from Settings. A backup contains your SQL and history and is not encrypted.

## Limitations
- SQLite dialect only; MySQL and PostgreSQL differ.
- Content has been checked by tests and its author, not independently reviewed. The mastery rules have not been tested with students.
- Datasets and solutions can be seen by anyone who inspects the site. This is self-study, not an exam system.
- The current interface has been checked in Chromium only. Safari, physical phones and screen readers are untested.

## Licensing
No licence has been chosen, so no reuse rights are granted. Third-party licence texts ship with the site at `/third-party-licences.txt`; see [Third-party notices](THIRD_PARTY_NOTICES.md).
