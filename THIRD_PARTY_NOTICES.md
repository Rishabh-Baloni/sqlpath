# Third-party notices

Runtime dependencies from `package-lock.json` (development tools and platform-specific optional packages are not listed). Licence texts ship inside each package under `node_modules/`. This list is a record, not a legal review.

SQLite itself is in the public domain; `@sqlite.org/sqlite-wasm` packaging is Apache-2.0. The shipped JavaScript and WASM include Emscripten code (MIT or NCSA).

The build output drops these notices, so `npm run build` first runs `scripts/licences.mjs`, which writes `public/third-party-licences.txt` (linked in the page footer): the SQLite WASM header, the Emscripten licence (version 5.0.5, copy in `licences/`), Apache-2.0, and the licence files of production dependencies and Tailwind. `client-only@0.0.1` declares MIT but ships no licence file.

| Package | Version | Licence |
|---|---|---|
| @codemirror/autocomplete | 6.20.4 | MIT |
| @codemirror/commands | 6.11.2 | MIT |
| @codemirror/lang-sql | 6.10.0 | MIT |
| @codemirror/language | 6.13.1 | MIT |
| @codemirror/lint | 6.9.8 | MIT |
| @codemirror/search | 6.7.3 | MIT |
| @codemirror/state | 6.7.6 | MIT |
| @codemirror/streamparser | 6.0.0 | MIT |
| @codemirror/theme-one-dark | 6.1.3 | MIT |
| @codemirror/view | 6.44.2 | MIT |
| @lezer/common | 1.5.7 | MIT |
| @lezer/highlight | 1.2.5 | MIT |
| @lezer/lr | 1.4.13 | MIT |
| @marijn/find-cluster-break | 1.0.4 | MIT |
| @next/env | 16.5.1 | MIT |
| @next/safe-image-optimization | 0.0.5 | MIT |
| @sqlite.org/sqlite-wasm | 3.54.1-build1 | Apache-2.0 |
| @swc/helpers | 0.5.24 | Apache-2.0 |
| baseline-browser-mapping | 2.11.43 | Apache-2.0 |
| caniuse-lite | 1.0.30001832 | CC-BY-4.0 |
| client-only | 0.0.1 | MIT |
| codemirror | 6.0.2 | MIT |
| crelt | 1.0.7 | MIT |
| nanoid | 3.3.20 | MIT |
| next | 16.5.1 | MIT |
| picocolors | 1.1.1 | ISC |
| postcss | 8.5.23 | MIT |
| react | 19.2.3 | MIT |
| react-dom | 19.2.3 | MIT |
| scheduler | 0.27.0 | MIT |
| source-map-js | 1.3.0 | BSD-3-Clause |
| style-mod | 4.1.5 | MIT |
| styled-jsx | 5.1.6 | MIT |
| w3c-keyname | 2.2.8 | MIT |

## Fonts
Self-hosted in `public/fonts/` (latin subsets of the variable fonts from the `@fontsource-variable` packages, version 5.3.1), under the SIL Open Font License 1.1. The licence texts are in `licences/OFL-*.txt` and in `/third-party-licences.txt`.

| Font | Licence |
|---|---|
| Plus Jakarta Sans | OFL-1.1 |
| DM Sans | OFL-1.1 |
| JetBrains Mono | OFL-1.1 |

Interface icons are original inline SVG drawings in `src/components/icons.tsx`; no icon library is used.
