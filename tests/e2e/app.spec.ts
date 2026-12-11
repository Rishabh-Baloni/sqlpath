import { expect, test, type Page } from '@playwright/test';
import { EXERCISES } from '../../src/content';
import { button, EXPENSIVE, output, pane, write } from './helpers';

const choose = (page: Page, title: string) =>
  page.goto(title === 'Playground' ? '/playground/' : `/exercise/${EXERCISES.find((e) => e.title === title)!.id}/`);

async function open(page: Page) {
  await choose(page, EXERCISES[0].title);
  await expect(page.getByTestId('engine-status')).toHaveText(/SQLite 3\./, { timeout: 20_000 });
}

test('loads an exercise with schema and sample data, without third-party requests @mobile', async ({ page, baseURL }) => {
  const outside: string[] = [];
  const failures: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith(baseURL!)) outside.push(r.url()); });
  page.on('pageerror', (e) => failures.push(e.message));
  await open(page);
  await expect(page.getByRole('heading', { name: EXERCISES[0].title })).toBeVisible();
  await page.getByText('Schema', { exact: true }).click();
  await expect(page.getByText('CREATE TABLE "employees"')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Data in employees' })).toContainText('Asha');
  expect(outside).toEqual([]);
  expect(failures).toEqual([]);
});

test('runs a query, then accepts a correct solution @mobile', async ({ page }) => {
  await open(page);
  await write(page, '-- look first\nWITH x AS (SELECT * FROM employees) SELECT name FROM x');
  await button(page, 'Run').click();
  await expect(output(page)).toContainText('5 rows');
  await write(page, EXERCISES[0].reference);
  await button(page, 'Submit').click();
  await expect(page.getByTestId('verdict')).toHaveText('Accepted');
  await expect(output(page)).toContainText('All 3 datasets passed.');
});

test('rejects a wrong solution with evidence-based feedback', async ({ page }) => {
  await open(page);
  await choose(page, 'Headcount for every department');
  await write(page, 'SELECT d.name, COUNT(e.id) FROM departments d JOIN employees e ON e.department_id = d.id GROUP BY d.id');
  await button(page, 'Submit').click();
  await expect(page.getByTestId('verdict')).toHaveText('Wrong answer');
  await expect(output(page)).toContainText('Passed 1 of 3 datasets.');
  await expect(output(page)).toContainText("Missing, for example: ('Legal', 0)");
  await expect(output(page)).toContainText('Possible cause:');
});

test('keyboard shortcuts run and submit, and syntax errors are readable', async ({ page }) => {
  await open(page);
  await write(page, 'SELEC 1');
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(output(page)).toContainText('syntax error');
  await page.keyboard.press('ControlOrMeta+Shift+Enter');
  await expect(page.getByTestId('verdict')).toHaveText('Syntax error');
});

test('shows duplicate columns, large integers, NULL and empty results faithfully', async ({ page }) => {
  await open(page);
  await write(page, "SELECT 9223372036854775807 AS x, -9007199254740993 AS x, NULL AS x, '' AS x, 3.0 AS x, '<img src=y onerror=alert(1)>' AS x");
  await button(page, 'Run').click();
  const result = page.getByRole('region', { name: 'Query result' });
  await expect(result.getByRole('columnheader')).toHaveText(['x', 'x', 'x', 'x', 'x', 'x']);
  await expect(result.getByRole('cell')).toHaveText(['9223372036854775807', '-9007199254740993', 'NULL', '', '3.0', '<img src=y onerror=alert(1)>']);
  await expect(result.locator('img')).toHaveCount(0);
  await write(page, 'SELECT name, salary FROM employees WHERE 0');
  await button(page, 'Run').click();
  await expect(output(page)).toContainText('0 rows');
  await expect(result.getByRole('columnheader')).toHaveText(['name', 'salary']);
});

test('stays responsive during an expensive query, cancels it and recovers @mobile', async ({ page }) => {
  await open(page);
  await write(page, EXPENSIVE);
  await button(page, 'Run').click();
  await expect(output(page)).toHaveText('Running…');
  // The main thread stays free while the worker is busy. Timers, not frames:
  // a slow machine paints rarely even when nothing is blocking the page.
  const turns = await page.evaluate(
    () => new Promise<number>((resolve) => {
      let n = 0;
      const end = performance.now() + 500;
      const tick = () => { n++; if (performance.now() < end) setTimeout(tick, 0); else resolve(n); };
      setTimeout(tick, 0);
    }),
  );
  expect(turns).toBeGreaterThan(10);
  await button(page, 'Cancel').click();
  await expect(output(page)).toContainText('cancelled');
  await write(page, 'SELECT 41 + 1 AS answer');
  await button(page, 'Run').click();
  await expect(page.getByRole('region', { name: 'Query result' }).getByRole('cell')).toHaveText(['42']);
});

test('stops an expensive query at the time limit, for both Run and Submit', async ({ page }) => {
  await open(page);
  await write(page, EXPENSIVE);
  await button(page, 'Run').click();
  await expect(output(page)).toContainText('time limit', { timeout: 10_000 });
  await button(page, 'Submit').click();
  await expect(page.getByTestId('verdict')).toHaveText('Time limit exceeded', { timeout: 10_000 });
});

test('cancels an evaluation without grading it', async ({ page }) => {
  await open(page);
  await write(page, EXPENSIVE);
  await button(page, 'Submit').click();
  await button(page, 'Cancel').click();
  await expect(page.getByTestId('verdict')).toHaveText('Cancelled');
});

test('switching exercises discards the running query and keeps separate drafts', async ({ page }) => {
  await open(page);
  await write(page, EXPENSIVE);
  await button(page, 'Run').click();
  await choose(page, EXERCISES[1].title);
  await expect(output(page)).toHaveText('Run or submit to see results.');
  await write(page, 'SELECT count(*) FROM customers');
  await button(page, 'Run').click();
  await expect(page.getByRole('region', { name: 'Query result' }).getByRole('cell')).toHaveText(['4']);
  // Past the old query's time limit: nothing from it may appear.
  await page.waitForTimeout(4_500);
  await expect(page.getByRole('region', { name: 'Query result' }).getByRole('cell')).toHaveText(['4']);
  await choose(page, EXERCISES[0].title);
  await expect(page.getByRole('textbox', { name: 'SQL query' })).toHaveText(EXPENSIVE);
});

test('exercise data cannot be changed', async ({ page }) => {
  await open(page);
  await write(page, 'DELETE FROM employees');
  await button(page, 'Run').click();
  await expect(output(page)).toContainText('not allowed');
  await write(page, 'SELECT count(*) FROM employees');
  await button(page, 'Run').click();
  await expect(page.getByRole('region', { name: 'Query result' }).getByRole('cell')).toHaveText(['5']);
});

test('playground keeps changes until reset, and other exercises are unaffected', async ({ page }) => {
  await open(page);
  await choose(page, 'Playground');
  const cells = page.getByRole('region', { name: 'Query result' }).getByRole('cell');
  const run = async (sql: string, name = 'Run query') => { await write(page, sql); await button(page, name).click(); };
  await run('DELETE FROM employee WHERE emp_id > 2');
  await expect(output(page)).toContainText('6 row(s) changed');
  await run('SELECT count(*) FROM employee');
  await expect(cells).toHaveText(['2']);
  await button(page, 'Reset database').click();
  await button(page, 'Yes, reset').click();
  await run('SELECT count(*) FROM employee');
  await expect(cells).toHaveText(['8']);
  await expect(output(page)).toContainText('fresh copy');
  await choose(page, EXERCISES[0].title);
  await run('SELECT count(*) FROM employees', 'Run');
  await expect(cells).toHaveText(['5']);
});

test('explains an engine that fails to load, and can retry', async ({ page, context }) => {
  await context.route('**/*.wasm', (route) => route.abort());
  await choose(page, EXERCISES[0].title);
  await expect(page.getByRole('main')).toBeVisible();
  await expect(page.getByRole('alert').filter({ hasText: 'Could not load the SQL engine' })).toBeVisible({ timeout: 30_000 });
  await expect(button(page, 'Run')).toBeDisabled();
  await context.unroute('**/*.wasm');
  await button(page, 'Try again').click();
  await expect(page.getByTestId('engine-status')).toHaveText(/SQLite 3\./, { timeout: 20_000 });
  await expect(button(page, 'Run')).toBeEnabled();
});

test('layout has no horizontal page overflow and the editor fits @mobile', async ({ page }) => {
  await open(page);
  const { scroll, view } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, view: window.innerWidth }));
  expect(scroll).toBeLessThanOrEqual(view);
  await pane(page, 'Editor');
  const box = await page.locator('.cm-editor').boundingBox();
  expect(box!.width).toBeGreaterThan(250);
  expect(box!.width).toBeLessThanOrEqual(view);
});

test('autocomplete suggests columns after a table name and does not stay open after leaving the editor', async ({ page }) => {
  await open(page);
  const editor = page.getByRole('textbox', { name: 'SQL query' });
  await editor.focus();
  await page.keyboard.type('SELECT employees.sal', { delay: 20 });
  await expect(page.getByRole('listbox')).toContainText('salary');
  await page.keyboard.press('Escape');
  await write(page, 'SELECT * FROM c');
  await button(page, 'Run').click();
  await page.waitForTimeout(700);
  await expect(page.getByRole('listbox')).toHaveCount(0);
});

test('autocomplete never covers Run or Submit on a short narrow screen @mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/exercise/g-nulls-undelivered/');
  const submitButton = page.getByRole('button', { name: 'Submit', exact: true });
  await expect(submitButton).toBeEnabled();
  await pane(page, 'Editor');
  const editor = page.getByRole('textbox', { name: 'SQL query' });
  await editor.focus();
  await page.keyboard.type('SELECT id FROM parcels WHERE delivered_on = nu');
  // Put the cursor line at the bottom edge, where suggestions have no room below.
  await editor.evaluate((node) => window.scrollBy(0, node.getBoundingClientRect().top + 30 - window.innerHeight));
  await page.keyboard.type('l');
  const list = page.getByRole('listbox');
  await expect(list).toBeVisible();
  const buttons = (await submitButton.boundingBox())!;
  const suggestions = (await list.boundingBox())!;
  const overlap = suggestions.y < buttons.y + buttons.height && suggestions.y + suggestions.height > buttons.y;
  expect(overlap).toBe(false);
});
