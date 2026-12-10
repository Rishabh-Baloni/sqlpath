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
  '.woff2': 'font/woff2',
};

// The header rules and trailing slashes that Vercel applies from vercel.json, so local tests run under them.
const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
const rules = config.headers.map(({ source, headers }) => ({
  pattern: new RegExp(`^${source}$`),
  headers: headers.map(({ key, value }) => [key, value]),
}));

const isFile = (file) => {
  try {
    return statSync(file).isFile();
  } catch {
    return false;
  }
};

createServer((request, response) => {
  let path;
  let query;
  try {
    const url = new URL(request.url, 'http://local');
    path = decodeURIComponent(url.pathname);
    query = url.search;
  } catch {
    response.writeHead(400).end('Bad request');
    return;
  }
  const extra = Object.fromEntries(rules.filter((r) => r.pattern.test(path)).flatMap((r) => r.headers));
  const file = resolve(join(root, path.endsWith('/') ? `${path}index.html` : path));
  const inside = file.startsWith(root + sep);
  if (inside && isFile(file)) {
    response.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', ...extra });
    createReadStream(file).pipe(response);
  } else if (inside && !path.endsWith('/') && isFile(join(file, 'index.html'))) {
    response.writeHead(308, { Location: `${encodeURI(path)}/${query}`, ...extra }).end();
  } else {
    response.writeHead(404, { 'Content-Type': types['.html'], ...extra });
    createReadStream(join(root, '404.html')).pipe(response);
  }
}).listen(port, '127.0.0.1', () => console.log(`Serving ./out at http://127.0.0.1:${port}`));
