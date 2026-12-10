/** The exported site under its production headers (vercel.json, applied by scripts/serve.mjs). */
import { expect, test } from '@playwright/test';
import { solve } from './helpers';

test('runs under the security headers without violations or outside requests', async ({ page, baseURL }) => {
  const problems: string[] = [];
  // WebKit reports one of our own scripts, cut off by the next navigation, as an access control error.
  // Real policy violations and outside requests are still caught below.
  const cutOff = new RegExp(`${new URL(baseURL!).host}/_next/static/\\S+ due to access control checks\\.$`);
  page.on('pageerror', (e) => cutOff.test(e.message) || problems.push(e.message));
  // Firefox reports a request cut off by the next navigation this way; it is not a fault (a font cut off mid-download reports the same status code).
  page.on('console', (m) => m.type() === 'error' && !/NS_BINDING_ABORTED|status=2152398850/.test(m.text()) && problems.push(m.text()));
  page.on('request', (r) => {
    if (!/^(blob|data):/.test(r.url()) && !r.url().startsWith(`${baseURL}/`)) problems.push(`outside request: ${r.url()}`);
  });
  await page.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => console.error(`CSP ${e.violatedDirective} ${e.blockedURI}`)));

  const response = (await page.goto('/', { waitUntil: 'networkidle' }))!;
  expect(response.headers()['content-security-policy']).toContain("connect-src 'self'");
  expect(response.headers()['x-content-type-options']).toBe('nosniff');
  const wasm = page.waitForResponse((r) => r.url().endsWith('.wasm'));
  await solve(page, 'null-email-only');
  expect((await wasm).headers()['content-type']).toBe('application/wasm');

  // A nested address loads and reloads directly, with its own title.
  // Let each page finish loading before leaving it: WebKit logs an error for a download cut off by navigation.
  await page.goto('/learn/where/', { waitUntil: 'networkidle' });
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page).toHaveTitle('Filtering rows with WHERE · SQLPath');
  await expect(page.getByRole('heading', { name: 'Filtering rows with WHERE' })).toBeVisible();
  await page.goto('/playground/', { waitUntil: 'networkidle' });
  await expect(page.getByRole('textbox', { name: 'SQL query' })).toBeVisible();
  for (const path of ['/icon.svg', '/third-party-licences.txt']) expect((await page.request.get(path)).status(), path).toBe(200);
  // Static routing as configured for hosting: missing slashes redirect, unknown addresses get the 404 page.
  expect((await page.request.get('/learn', { maxRedirects: 0 })).headers()['location']).toBe('/learn/');
  expect((await page.request.get('/no-such-page/')).status()).toBe(404);
  expect((await page.request.get('/_next/static/media/')).status()).toBe(404);
  expect(problems).toEqual([]);
});
