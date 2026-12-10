// Writes public/third-party-licences.txt so licence texts ship with the built site.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const read = (path) => readFileSync(path, 'utf8').trim();
const lock = JSON.parse(read('package-lock.json'));
const sections = [];
const missing = [];
const add = (title, text) => sections.push(`${'='.repeat(78)}\n${title}\n${'='.repeat(78)}\n\n${text}`);

// SQLite WASM has several licences and its package ships no licence file.
const bundle = read('node_modules/@sqlite.org/sqlite-wasm/dist/index.mjs');
const header = bundle.slice(bundle.indexOf('/* @preserve'), bundle.indexOf('*/', bundle.indexOf('/* @preserve')) + 2);
if (!header.includes('disclaims copyright')) throw new Error('SQLite WASM licence header not found; review licences.mjs');
add('SQLite WebAssembly: notice from the bundled code (SQLite is public domain)', header);
add('Emscripten glue code inside SQLite WASM (Emscripten 5.0.5)', read('licences/emscripten-5.0.5-LICENSE.txt'));
add('@sqlite.org/sqlite-wasm packaging: Apache License 2.0', read('licences/Apache-2.0.txt'));

// Fonts shipped in public/fonts (SIL Open Font License 1.1; the package licence includes each copyright line).
for (const [name, file] of [['Plus Jakarta Sans', 'plus-jakarta-sans'], ['DM Sans', 'dm-sans'], ['JetBrains Mono', 'jetbrains-mono']]) {
  add(`${name} font (SIL Open Font License 1.1)`, read(`licences/OFL-${file}.txt`));
}

const wanted = Object.entries(lock.packages)
  .filter(([path, meta]) => path && !meta.dev && !meta.devOptional && !meta.optional)
  .map(([path]) => path)
  // Its stylesheet reset is part of the built CSS although it is a build dependency.
  .concat('node_modules/tailwindcss')
  .sort();

for (const path of wanted) {
  if (!existsSync(`${path}/package.json`) || path.endsWith('@sqlite.org/sqlite-wasm')) continue;
  const { name, version, license } = JSON.parse(read(`${path}/package.json`));
  const files = readdirSync(path).filter((f) => /^(licen[cs]e|notice|copying)/i.test(f));
  if (!files.length) missing.push(`${name}@${version} (${license})`);
  else add(`${name}@${version} (${license})`, files.map((f) => read(`${path}/${f}`)).join('\n\n'));
}
if (missing.length) add('Packages that ship no licence file (licence as declared by each)', missing.join('\n'));

mkdirSync('public', { recursive: true });
writeFileSync('public/third-party-licences.txt', `Third-party software in this site\n\n${sections.join('\n\n')}\n`);
console.log(`licences: ${sections.length} sections; without a licence file: ${missing.join(', ') || 'none'}`);
