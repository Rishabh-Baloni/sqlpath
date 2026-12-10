import { expect, type Page } from '@playwright/test';
import { EXERCISES } from '../../src/content';

// Bounded (about half a billion steps) so that a failed test cannot run forever.
export const EXPENSIVE =
  'WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM c LIMIT 500000000) SELECT count(*) FROM c';

export const output = (page: Page) => page.getByTestId('output');
export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

// Select-all goes through CodeMirror's own keymap. locator.fill() raced with it on the
// emulated Android viewport and sometimes appended instead of replacing.
export async function pane(page: Page, name: 'Problem' | 'Editor' | 'Results') {
  // Below the large breakpoint the workspace shows one pane at a time.
  const tab = page.getByRole('tab', { name: new RegExp(`^${name}`) });
  // Wait for the workspace to render: either the tabs (narrow) or the editor itself (wide).
  await tab.or(page.getByRole('textbox', { name: 'SQL query' })).first().waitFor();
  if (await tab.isVisible()) await tab.click();
}

export async function write(page: Page, sql: string) {
  await pane(page, 'Editor');
  const editor = page.getByRole('textbox', { name: 'SQL query' });
  await editor.focus();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Delete');
  await page.keyboard.insertText(sql);
  await expect(editor).toHaveText(sql.replaceAll('\n', ''), { useInnerText: false });
}

export const exercise = (id: string) => EXERCISES.find((e) => e.id === id)!;

export async function submit(page: Page, sql: string, verdict: string) {
  await write(page, sql);
  await button(page, 'Submit').click();
  await expect(page.getByTestId('verdict')).toHaveText(verdict, { timeout: 15_000 });
}

export async function solve(page: Page, id: string) {
  await page.goto(`/exercise/${id}/`);
  await submit(page, exercise(id).reference, 'Accepted');
}

/** Distinct incorrect submissions; identical text would only be counted once. */
export async function fail(page: Page, id: string, times = 3) {
  const { wrong } = exercise(id);
  for (let i = 0; i < times; i++) await submit(page, `${wrong[i % wrong.length].sql} -- try ${i + 1}`, 'Wrong answer');
}

/** Today's plan is on the home page; wait until it is there. */
export async function openPlan(page: Page) {
  await page.getByTestId('plan').waitFor();
}

export const recommendation = (page: Page) => page.getByTestId('recommendation');

export async function noSidewaysScroll(page: Page) {
  const { scroll, view } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, view: window.innerWidth }));
  expect(scroll).toBeLessThanOrEqual(view);
}

/** Colour checks need finished colours, not a button part-way through fading from disabled to enabled. */
export async function stillColours(page: Page) {
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
}
