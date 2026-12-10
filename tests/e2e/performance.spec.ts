/** Browser timings on large histories. Measurement only: run with `PERF=1`. */
import { expect, test } from '@playwright/test';
import { history, HISTORY_END } from '../history';
import { button, exercise, EXPENSIVE, write } from './helpers';

test.skip(!process.env.PERF, 'set PERF=1 to measure');
test.describe.configure({ mode: 'serial' });

const RUNS = 3;

for (const size of [100, 1000, 5000, 10_000]) {
  test(`timings with ${size} records`, async ({ page, browserName }) => {
    test.setTimeout(240_000);
    await page.clock.setFixedTime(HISTORY_END);
    await page.goto('/third-party-licences.txt');
    await page.evaluate(async (data) => {
      const db = await new Promise<IDBDatabase>((resolve) => {
        const request = indexedDB.open('sqlmentor', 1);
        request.onupgradeneeded = () => {
          request.result.createObjectStore('events', { keyPath: 'id' });
          request.result.createObjectStore('drafts', { keyPath: 'exerciseId' });
          request.result.createObjectStore('positions', { keyPath: 'unitId' });
        };
        request.onsuccess = () => resolve(request.result);
      });
      const transaction = db.transaction(['events', 'drafts', 'positions'], 'readwrite');
      for (const name of ['events', 'drafts', 'positions'] as const) for (const record of data[name]) transaction.objectStore(name).put(record);
      await new Promise((resolve) => (transaction.oncomplete = resolve));
      db.close();
    }, history(size));

    const times: Record<string, number[]> = {};
    const time = async (name: string, work: () => Promise<unknown>) => {
      const start = Date.now();
      await work();
      (times[name] ??= []).push(Date.now() - start);
    };
    let file = '';
    for (let run = 0; run < RUNS; run++) {
      await time('open dashboard', async () => {
        await page.goto('/');
        await expect(page.getByTestId('recommendation')).toBeVisible({ timeout: 60_000 });
      });
      await time('open revision', async () => {
        await page.goto('/revision/');
        await expect(page.getByTestId('due-now')).toBeVisible({ timeout: 60_000 });
      });
      await time('open notebook', async () => {
        await page.goto('/notebook/');
        await expect(page.getByTestId('mistake').first()).toBeVisible({ timeout: 60_000 });
      });
      await time('filter notebook', async () => {
        await page.getByLabel('Last seen').selectOption('7');
        await page.getByLabel('Last seen').selectOption('');
      });
      await page.goto('/exercise/null-email-only/');
      const editor = page.getByRole('textbox', { name: 'SQL query' });
      await editor.focus();
      await time('type 20 characters', () => editor.pressSequentially('SELECT name FROM t -'));
      await page.goto('/settings/');
      await expect(page.getByTestId('storage-info')).toBeVisible({ timeout: 60_000 });
      await time('export', async () => {
        const waiting = page.waitForEvent('download');
        await button(page, 'Download backup').click();
        const { readFileSync } = await import('node:fs');
        file = readFileSync(await (await waiting).path(), 'utf8');
      });
      await time('check file', async () => {
        await page.getByLabel('Backup file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(file) });
        await expect(button(page, 'Replace my progress')).toBeVisible({ timeout: 60_000 });
      });
      await time('restore', async () => {
        await button(page, 'Replace my progress').click();
        await expect(page.getByRole('status').filter({ hasText: 'Restored' })).toBeVisible({ timeout: 60_000 });
      });
    }
    const median = Object.fromEntries(Object.entries(times).map(([k, v]) => [k, v.sort((a, b) => a - b)[v.length >> 1]]));
    process.stdout.write(`PERF ${browserName} ${size} file=${(file.length / 1048576).toFixed(2)}MB ${JSON.stringify(median)}\n`);
  });
}

test('grading time over 60 consecutive submissions', async ({ page, browserName }) => {
  test.setTimeout(240_000);
  await page.goto('/exercise/leftjoin-department-headcount/');
  const times: number[] = [];
  for (let i = 0; i < 60; i++) {
    await write(page, `${exercise('leftjoin-department-headcount').reference} -- ${i}`);
    const start = Date.now();
    await button(page, 'Submit').click();
    // The panel shows the query it graded, so this waits for this submission's result.
    await expect(button(page, 'Submit')).toBeEnabled();
    await expect(page.getByTestId('verdict')).toHaveText('Accepted');
    times.push(Date.now() - start);
  }
  const median = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1];
  process.stdout.write(`PERF ${browserName} grading median ms: first 15 = ${median(times.slice(0, 15))}, last 15 = ${median(times.slice(-15))}, max = ${Math.max(...times)}\n`);
});

test('first load, cancelling a query and finishing a full interview', async ({ page, browserName }) => {
  test.setTimeout(240_000);
  let start = Date.now();
  await page.goto('/playground/');
  await expect(button(page, 'Run query')).toBeEnabled({ timeout: 60_000 });
  const load = Date.now() - start;

  await write(page, EXPENSIVE);
  await button(page, 'Run query').click();
  await expect(button(page, 'Cancel')).toBeEnabled();
  start = Date.now();
  await button(page, 'Cancel').click();
  await write(page, 'SELECT 1');
  await expect(button(page, 'Run query')).toBeEnabled({ timeout: 60_000 });
  await button(page, 'Run query').click();
  await expect(page.getByTestId('output').getByRole('table')).toBeVisible();
  const recover = Date.now() - start;

  await page.goto('/interview/');
  await page.getByRole('radio', { name: /^Full/ }).check();
  await button(page, 'Start interview').click();
  await expect(page.getByRole('navigation', { name: 'Questions' }).getByRole('button')).toHaveCount(8);
  for (let i = 1; i <= 8; i++) {
    await page.getByRole('button', { name: new RegExp(`^Question ${i},`) }).click();
    const editor = page.getByRole('textbox', { name: 'SQL query' });
    if (await editor.count()) await write(page, 'SELECT 1');
    else await page.getByRole('radio').first().check();
  }
  await button(page, 'Finish interview').click();
  start = Date.now();
  await button(page, 'Finish and see results').click();
  await expect(page.getByTestId('total')).toBeVisible({ timeout: 60_000 });
  process.stdout.write(`PERF ${browserName} ms: first load to ready = ${load}, cancel to next result = ${recover}, finish 8-question interview = ${Date.now() - start}\n`);
});
