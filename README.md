# SQLPath

Learn SQL and practise for interviews in your browser. No account, no server: queries run locally and progress stays on your device.

**[sqlpath-app.vercel.app](https://sqlpath-app.vercel.app)**

## Features
- 32 lessons, from basic filtering to window functions
- 174 graded exercises and 14 interview patterns
- Timed mock interviews, spaced revision and a mistake notebook
- SQL playground, progress backup, light and dark themes

## Built with
Next.js (static export), React, TypeScript, Tailwind CSS, CodeMirror 6, and SQLite compiled to WebAssembly running in a Web Worker. Progress is stored in IndexedDB.

Each submission is run against several datasets, so any query that returns the right result passes.

## Run locally
Needs Node.js 22.

```bash
npm ci
npm run dev          # http://localhost:3000
npm run build        # static site in ./out
npm test             # unit and integration tests
npm run test:e2e     # browser tests (first run: npx playwright install)
```

## Notes
- SQLite dialect only; MySQL and PostgreSQL differ.
- Clearing site data erases your progress, so export a backup from Settings.
- No licence has been chosen yet, so no reuse rights are granted.
