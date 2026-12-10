// Minimal local server for the exported site in ./out (npm start). Not for production hosting.
import { createReadStream, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../out', import.meta.url)));
const port = Number(process.env.PORT ?? 3000);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
};

// The same header rules the hosting service reads, so local tests run under them.
const rules = [];
try {
  for (const line of readFileSync(join(root, '_headers'), 'utf8').split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    if (!/^\s/.test(line)) rules.push({ prefix: line.trim().replace(/\*$/, ''), headers: [] });
    else rules.at(-1).headers.push([line.slice(0, line.indexOf(':')).trim(), line.slice(line.indexOf(':') + 1).trim()]);
  }
} catch {
  console.warn('No out/_headers; serving without security headers.');
}

createServer((request, response) => {
  let file;
  let path;
  try {
    path = decodeURIComponent(new URL(request.url, 'http://local').pathname);
    file = resolve(join(root, path.endsWith('/') ? `${path}index.html` : path));
    if (path === '/_headers' || !file.startsWith(root + sep) || !statSync(file).isFile()) throw new Error('not found');
  } catch {
    response.writeHead(404).end('Not found');
    return;
  }
  const extra = Object.fromEntries(rules.filter((r) => path.startsWith(r.prefix)).flatMap((r) => r.headers));
  response.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', ...extra });
  createReadStream(file).pipe(response);
}).listen(port, '127.0.0.1', () => console.log(`Serving ./out at http://127.0.0.1:${port}`));
