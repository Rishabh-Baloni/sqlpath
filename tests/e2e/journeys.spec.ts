import { expect, test, type Page } from '@playwright/test';
import { button, exercise, EXPENSIVE, fail, noSidewaysScroll, output, pane, recommendation, solve, submit, write } from './helpers';

const HOUR = 3_600_000;
const INDEPENDENT = ['filter-eng-sales-salary', 'null-email-only', 'ind-priciest-in-stock'];
const next = (page: Page) => page.getByTestId('next-steps');
const state = (page: Page, area = 'filtering') => page.getByTestId(`skill-${area}`).getByTestId('skill-state');
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const cont = (page: Page) => page.getByRole('button', { name: /^Continue:/ });

async function dashboard(page: Page) {
  await page.goto('/');
  await expect(recommendation(page)).toBeVisible();
}

async function readDemo(page: Page) {
  const step = page.getByRole('button', { name: 'Next step' });
  while (await step.isEnabled()) await step.click();
}

async function takeChallenge(page: Page, id: string) {
  await page.goto(`/exercise/${id}/`);
  await button(page, 'Start challenge').click();
  await expect(heading(page, exercise(id).title)).toBeVisible();
}

async function reachProvisional(page: Page) {
  for (const id of INDEPENDENT) await solve(page, id);
  await takeChallenge(page, 'm-filter-library');
  await submit(page, exercise('m-filter-library').reference, 'Accepted');
  await expect(next(page)).toContainText('provisional mastery reached');
}

test('A: a beginner learns, practises, proves mastery and is sent onwards', async ({ page }) => {
  test.slow();
  await dashboard(page);
  await expect(recommendation(page)).toContainText('Lesson: Tables and SELECT');
  await page.goto('/progress/');
  await expect(state(page)).toHaveText('Not assessed');
  await dashboard(page);
  await recommendation(page).getByRole('link', { name: /^(Start|Continue)$/ }).click();

  await expect(page.getByRole('heading', { name: 'The problem' })).toBeVisible();
  await cont(page).click();
  await expect(cont(page)).toBeDisabled();
  await readDemo(page);
  await cont(page).click();
  await button(page, 'Run').click();
  await expect(page.getByRole('region', { name: 'Query result' })).toContainText('Asha');
  await write(page, 'SELECT name FROM staff WHERE id = 4');
  await button(page, 'Run').click();
  await expect(page.getByRole('region', { name: 'Query result' }).getByRole('cell')).toHaveText(['Deng']);
  await cont(page).click();
  await expect(page.getByRole('heading', { name: 'A missing comma silently renames a column' })).toBeVisible();
  await cont(page).click();

  await expect(heading(page, exercise('g-select-price-list').title)).toBeVisible();
  await submit(page, exercise('g-select-price-list').reference, 'Accepted');
  await expect(next(page)).toContainText('solved on your own');
  await expect(page.getByTestId('lesson-next')).toContainText('Lesson: Filtering rows with WHERE');

  await reachProvisional(page);
  await dashboard(page);
  await expect(recommendation(page)).toContainText(/Counting and totals/);
  await page.goto('/progress/');
  await expect(state(page)).toHaveText('Provisionally mastered');
});

test('B: repeated NULL mistakes lead to review, different practice and back', async ({ page }) => {
  await solve(page, 'filter-eng-sales-salary');
  await page.goto('/exercise/null-email-only/');
  await fail(page, 'null-email-only', 1);
  await expect(next(page)).toContainText('Compare the differences');
  await submit(page, `${exercise('null-email-only').wrong[1].sql} -- second`, 'Wrong answer');
  await expect(next(page)).toContainText('A hint may help');
  await submit(page, `${exercise('null-email-only').wrong[0].sql} -- third`, 'Wrong answer');
  await expect(next(page)).toContainText('reviewing the lesson');
  await expect(next(page).getByRole('link', { name: /Review the explanation/ })).toBeVisible();

  await page.goto('/progress/');
  await expect(state(page)).toHaveText('Needs reinforcement');
  await dashboard(page);
  // Two of the three answers contain "= NULL", so that mistake is named.
  await expect(recommendation(page)).toContainText('Review one mistake: Writing = NULL instead of IS NULL');
  await recommendation(page).getByRole('link', { name: /^(Start|Continue)$/ }).click();
  await expect(page.getByRole('heading', { name: 'Writing = NULL instead of IS NULL' })).toBeVisible();
  await cont(page).click();

  await dashboard(page);
  await expect(recommendation(page)).toContainText(`Guided practice: ${exercise('g-nulls-undelivered').title}`);
  await solve(page, 'g-nulls-undelivered');
  await dashboard(page);
  await expect(recommendation(page)).toContainText('Independent practice');
  await recommendation(page).getByRole('link', { name: /^(Start|Continue)$/ }).click();
  await submit(page, exercise('ind-active-cities').reference, 'Accepted');
  // The struggle is settled, and the earlier evidence now adds up to three covering solves.
  await page.goto('/progress/');
  await expect(state(page)).toHaveText('Mastery challenge available');
});

test('C: a hint-assisted solve is learning, not independent evidence', async ({ page }) => {
  const id = 'filter-eng-sales-salary';
  await page.goto(`/exercise/${id}/`);
  await button(page, 'Show hint 1 (direction)').click();
  await button(page, 'Show hint 2 (technique)').click();
  await expect(page.getByRole('region', { name: 'Help' })).toContainText(exercise(id).hints[1]);
  await expect(page.getByTestId('solution')).toHaveCount(0);
  await submit(page, exercise(id).reference, 'Accepted');
  await expect(next(page)).toContainText('solved with help');
  await dashboard(page);
  await expect(recommendation(page)).not.toContainText(exercise(id).title);
  await page.goto('/progress/');
  await expect(page.getByTestId('skill-filtering')).toContainText('Solved without help: 0');
  await expect(page.getByTestId('skill-filtering')).toContainText('With help: 1');
});

test('D: viewing the solution stays recorded and cannot be undone by resubmitting', async ({ page }) => {
  const id = 'filter-eng-sales-salary';
  await page.goto(`/exercise/${id}/`);
  await button(page, 'View solution…').click();
  await button(page, 'Keep trying').click();
  // Escape means no, and the keyboard returns to where it was.
  await button(page, 'View solution…').press('Enter');
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(button(page, 'View solution…')).toBeFocused();
  await expect(page.getByTestId('solution')).toHaveCount(0);
  await button(page, 'View solution…').click();
  await button(page, 'Show solution').click();
  await expect(page.getByTestId('solution')).toContainText(exercise(id).reference);
  await submit(page, exercise(id).reference, 'Accepted');

  await page.reload();
  await expect(page.getByTestId('exercise-status')).toHaveText('Solved with help (assisted)');
  // The history is permanent; the solution itself starts closed on each visit.
  await expect(page.getByTestId('solution')).toHaveCount(0);
  await button(page, 'View solution again…').click();
  await button(page, 'Show solution').click();
  await expect(page.getByTestId('solution')).toContainText(exercise(id).reference);
  await button(page, 'Hide solution').click();
  await expect(page.getByTestId('solution')).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'SQL query' })).toHaveText(exercise(id).reference);
  await button(page, 'Submit').click();
  await expect(next(page)).toContainText('not counted again');
  await submit(page, `${exercise(id).reference} -- again`, 'Accepted');
  await page.goto('/progress/');
  await expect(page.getByTestId('skill-filtering')).toContainText('Solved without help: 0');
});

test('E: an experienced student reaches a mastery check without reading lessons', async ({ page }) => {
  test.slow();
  await solve(page, INDEPENDENT[0]);
  await dashboard(page);
  await expect(recommendation(page)).toContainText('Independent practice');
  await solve(page, INDEPENDENT[1]);
  await solve(page, INDEPENDENT[2]);
  await dashboard(page);
  await expect(recommendation(page)).toContainText('Mastery challenge');
  await page.goto('/progress/');
  await expect(state(page)).toHaveText('Mastery challenge available');
  // Reserved challenges are never offered in open practice.
  await page.goto('/practice/');
  await expect(page.getByRole('main')).toContainText('matching');
  await expect(page.getByRole('main')).not.toContainText(exercise('m-filter-library').title);
});

test('a challenge opened too early warns, and does not count', async ({ page }) => {
  await page.goto('/exercise/m-filter-library/');
  await expect(page.getByRole('note')).toContainText('will not count');
  await expect(page.getByText(exercise('m-filter-library').prompt)).toHaveCount(0);
  await button(page, 'Open it anyway').click();
  await submit(page, exercise('m-filter-library').reference, 'Accepted');
  await expect(next(page)).toContainText('does not count');
});

/** The draft texts that have reached disk. */
const savedDrafts = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const open = indexedDB.open('sqlmentor');
        open.onsuccess = () => {
          const all = open.result.transaction('drafts').objectStore('drafts').getAll();
          all.onsuccess = () => {
            open.result.close();
            resolve(all.result.map((d: { sql: string }) => d.sql));
          };
        };
      }),
  );

test('F: a returning student finds the lesson step and draft where they were', async ({ page, context }) => {
  await page.goto('/learn/select-basics/');
  await cont(page).click();
  await button(page, 'Next step').click();
  await expect(page.getByText('Step 2 of 3')).toBeVisible();
  await page.goto('/exercise/filter-eng-sales-salary/');
  await write(page, 'SELECT name -- unfinished');
  // Closing the tab in the same instant could cut off the save.
  await expect.poll(() => savedDrafts(page)).toContain('SELECT name -- unfinished');
  await page.close();

  const again = await context.newPage();
  await dashboard(again);
  await expect(recommendation(again)).toContainText('Continue: Tables and SELECT');
  await recommendation(again).getByRole('link', { name: 'Continue', exact: true }).click();
  await expect(again.getByText('Step 2 of 3')).toBeVisible();
  await again.goto('/exercise/filter-eng-sales-salary/');
  await expect(again.getByRole('textbox', { name: 'SQL query' })).toHaveText('SELECT name -- unfinished');
});

test('G: a failed retention check brings targeted reinforcement', async ({ page }) => {
  test.slow();
  await reachProvisional(page);
  await page.clock.setFixedTime(Date.now() + 25 * HOUR);
  await page.goto('/progress/');
  await expect(state(page)).toHaveText('Revision due');
  await dashboard(page);
  await expect(recommendation(page)).toContainText('Retention check');
  await recommendation(page).getByRole('link', { name: /^(Start|Continue)$/ }).click();
  await button(page, 'Start challenge').click();
  await fail(page, 'r-filter-grades');
  await expect(next(page)).toContainText('can no longer count');
  await dashboard(page);
  await expect(recommendation(page)).toContainText(/Review( one mistake)?:/);
  await page.goto('/progress/');
  await expect(state(page)).toHaveText('Needs reinforcement');
});

test('H: passing the later retention check gives mastery', async ({ page }) => {
  test.slow();
  await reachProvisional(page);
  await page.goto('/progress/');
  await expect(page.getByTestId('skill-filtering')).toContainText('Retention check opens');
  await page.clock.setFixedTime(Date.now() + 25 * HOUR);
  await takeChallenge(page, 'r-filter-grades');
  await submit(page, exercise('r-filter-grades').reference, 'Accepted');
  await expect(next(page)).toContainText('Retention check passed');
  await page.goto('/progress/');
  await expect(state(page)).toHaveText('Mastered');
});

test('I: an engine failure is reported, costs nothing, and can be recovered from', async ({ page, context }) => {
  const id = 'filter-eng-sales-salary';
  await page.goto(`/exercise/${id}/`);
  await expect(page.getByTestId('engine-status')).toHaveText(/SQLite 3\./, { timeout: 20_000 });
  await context.route('**/*.wasm', (route) => route.abort());
  await write(page, EXPENSIVE);
  await button(page, 'Run').click();
  await button(page, 'Cancel').click();
  await expect(output(page)).toContainText('cancelled');

  await submit(page, exercise(id).reference, 'Internal application error');
  await expect(next(page)).toContainText('Nothing was recorded');
  await page.goto('/progress/');
  await expect(page.getByText('No submissions yet.')).toBeVisible();

  await context.unroute('**/*.wasm');
  await page.goto(`/exercise/${id}/`);
  await submit(page, exercise(id).reference, 'Accepted');
  await expect(next(page)).toContainText('solved on your own');
});

test('J: a lesson can be completed on a narrow screen @mobile', async ({ page }) => {
  await dashboard(page);
  await noSidewaysScroll(page);
  await recommendation(page).getByRole('link', { name: /^(Start|Continue)$/ }).click();
  await noSidewaysScroll(page);
  await cont(page).click();
  await expect(page.getByRole('region', { name: 'Data in staff' })).toBeVisible();
  await noSidewaysScroll(page);
  await readDemo(page);
  await cont(page).click();
  await button(page, 'Run').click();
  await expect(page.getByRole('region', { name: 'Query result' })).toContainText('Asha');
  await noSidewaysScroll(page);
  await cont(page).click();
  await noSidewaysScroll(page);
  await cont(page).click();
  await pane(page, 'Results');
  await button(page, 'Show hint 1 (direction)').click();
  await submit(page, exercise('g-select-price-list').reference, 'Accepted');
  await noSidewaysScroll(page);
  await next(page).getByRole('link', { name: /^Next:/ }).click();
  await expect(heading(page, 'Filtering rows with WHERE')).toBeVisible();
});

test('other pages fit a narrow screen @mobile', async ({ page }) => {
  for (const path of ['/learn/', '/progress/', '/playground/', '/practice/', '/learn/cardinality/#demo', '/learn/having/#mistakes']) {
    await page.goto(path);
    await expect(page.getByRole('contentinfo')).toBeVisible();
    await expect(page.getByText('Loading your progress…')).toHaveCount(0);
    await noSidewaysScroll(page);
  }
});

test('progress is shared between tabs, and reset needs confirmation', async ({ page, context }) => {
  await page.goto('/progress/');
  const other = await context.newPage();
  await solve(other, 'filter-eng-sales-salary');
  await expect(page.getByTestId('skill-filtering')).toContainText(exercise('filter-eng-sales-salary').title);

  await page.goto('/settings/');
  await button(page, 'Reset progress…').click();
  await button(page, 'Keep my progress').click();
  await page.goto('/progress/');
  await expect(page.getByTestId('state-filtering')).toHaveText('Practising');
  await page.goto('/settings/');
  await button(page, 'Reset progress…').click();
  await button(page, 'Erase everything').click();
  await expect(page.getByRole('status')).toHaveText('Everything was erased.');
  await page.goto('/progress/');
  await expect(page.getByTestId('state-filtering')).toHaveText('Not assessed');
  await page.reload();
  await expect(page.getByTestId('state-filtering')).toHaveText('Not assessed');
});

test('navigation reaches every section and the licence texts are served', async ({ page, request }) => {
  const failures: string[] = [];
  page.on('pageerror', (e) => failures.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') failures.push(m.text()); });
  await dashboard(page);
  const nav = page.getByRole('navigation', { name: 'Main' });
  // One navigation rail holds every section.
  const sections = [
    ['Learn', 'Learning Path'], ['Overview', 'Progress'], ['Revision', 'Revision'], ['Mistakes', 'Mistake Notebook'], ['Settings', 'Settings'],
    ['Exercises', 'Exercise Library'], ['Playground', 'SQL Playground'], ['Patterns', 'Pattern Library'], ['Theory', 'Theory'],
    ['Interview', 'Mock Interview'],
  ];
  for (const [name, title] of sections) {
    await nav.getByRole('link', { name, exact: true }).click();
    await expect(heading(page, title)).toBeVisible();
  }
  await expect(nav.getByRole('link')).toHaveText(['Home', 'Learn', 'Exercises', 'Patterns', 'Theory', 'Playground', 'Interview', 'Overview', 'Revision', 'Mistakes', 'Settings']);
  const licences = await request.get('/third-party-licences.txt');
  expect(licences.ok()).toBe(true);
  expect(await licences.text()).toContain('Apache License');
  expect(failures).toEqual([]);
});

test('says so when progress cannot be saved, and still works', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { value: undefined });
  });
  await solve(page, 'filter-eng-sales-salary');
  await expect(page.getByRole('alert').filter({ hasText: 'Saved progress cannot be opened' })).toBeVisible();
  await expect(next(page)).toContainText('solved on your own');
});

test('Back and Forward move between lesson sections', async ({ page }) => {
  const current = page.getByRole('navigation', { name: 'Lesson sections' }).locator('[aria-current="step"]');
  await page.goto('/learn/select-basics/');
  await cont(page).click();
  await expect(current).toContainText('Step by step');
  await page.goBack();
  await expect(current).toContainText('The idea');
  await page.goForward();
  await expect(current).toContainText('Step by step');

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Learn', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Learning Path' })).toBeVisible();
  await page.goBack();
  await expect(current).toContainText('Step by step');
});
