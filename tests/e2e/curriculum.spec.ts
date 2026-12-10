/** Representative journeys through the later topics; every query is checked in the unit suite. */
import { expect, test } from '@playwright/test';
import { button, exercise, noSidewaysScroll, solve, submit } from './helpers';

const T0 = new Date('2026-06-01T09:00:00Z').getTime();
const DAY = 86_400_000;

test('window functions: lesson, guided, independent, mastery, then a later retention check', async ({ page }) => {
  test.slow();
  await page.clock.setFixedTime(T0);
  await page.goto('/learn/window-ranking/');
  await expect(page.getByRole('heading', { name: 'Window functions and ranking' })).toBeVisible();
  await solve(page, 'g-win-rank');
  for (const id of ['ind-win-best-per-region', 'ind-win-change', 'ind-win-moving']) await solve(page, id);
  await page.goto('/exercise/m-win-top-two/');
  await button(page, 'Start challenge').click();
  await submit(page, exercise('m-win-top-two').reference, 'Accepted');
  await page.goto('/progress/');
  await expect(page.getByTestId('state-windows')).toHaveText('Provisionally mastered');
  // Work in one topic says nothing about another.
  await expect(page.getByTestId('state-subqueries')).not.toHaveText('Provisionally mastered');

  await page.clock.setFixedTime(T0 + 2 * DAY);
  await page.goto('/revision/');
  const check = page.getByTestId('due-now').getByRole('link', { name: 'Retention check: Window functions' });
  const id = (await check.getAttribute('href'))!.split('/')[2];
  await check.click();
  await button(page, 'Start challenge').click();
  await submit(page, exercise(id).reference, 'Accepted');
  await page.goto('/progress/');
  await expect(page.getByTestId('state-windows')).toHaveText('Mastered');
});

test('one exercise from each other new topic is graded', async ({ page }) => {
  test.slow();
  for (const id of ['ind-expr-contact', 'ind-self-earns-more', 'g-sub-never-ordered', 'ind-rec-descendants', 'ind-pat-longest-run']) {
    await solve(page, id);
  }
  await page.goto('/exercise/g-sub-never-ordered/');
  await submit(page, 'SELECT item FROM items WHERE id NOT IN (SELECT item_id FROM lines)', 'Wrong answer');
});

test('theory answers are recorded once, and query plans can be shown', async ({ page }) => {
  await page.goto('/theory/');
  const question = page.getByTestId('quiz-keys-primary');
  await question.getByLabel('A table may have several primary keys').check();
  await question.getByRole('button', { name: 'Check answer' }).click();
  await expect(question.getByRole('status')).toContainText('Not correct');
  await question.getByLabel('It is unique for each row').check();
  await question.getByRole('button', { name: 'Check answer' }).click();
  await expect(question.getByRole('status')).toContainText('Correct.');
  await page.reload();
  await expect(question).toContainText('First answer: not right');
  await expect(page.getByTestId('theory-tally')).toContainText('0 of 1 right first time');

  await button(page, 'Indexes').click();
  await button(page, 'Show the result').first().click();
  await expect(page.getByRole('region', { name: 'Indexes' })).toContainText('USING INDEX', { timeout: 15_000 });
  await noSidewaysScroll(page);
});

test('patterns link to practice, and practice can be searched and filtered @mobile', async ({ page }) => {
  await page.goto('/patterns/#gaps-and-islands');
  const pattern = page.getByRole('region', { name: 'Gaps and islands' });
  await pattern.getByRole('link', { name: exercise('ind-pat-longest-run').title }).click();
  await expect(page.getByRole('heading', { name: exercise('ind-pat-longest-run').title })).toBeVisible();
  await noSidewaysScroll(page);

  await page.goto('/practice/');
  const topic = page.getByRole('combobox', { name: 'Topic' });
  if (await topic.isVisible()) await topic.selectOption({ label: 'Window functions' });
  else await button(page, 'Window functions').click();
  await button(page, 'Beginner').click();
  await expect(page.getByRole('status').filter({ hasText: 'matching' })).toHaveText('3 matching');
  await page.getByLabel('Search').fill('no such words');
  await expect(page.getByRole('status').filter({ hasText: 'matching' })).toHaveText('0 matching');
  await noSidewaysScroll(page);
});

test('the optional topic checks do not reopen the diagnostic', async ({ page }) => {
  await page.goto('/diagnostic/');
  await button(page, 'I don’t know yet').click();
  await expect(page.getByTestId('diagnostic-summary')).toBeVisible();
  await button(page, 'Check advanced topics').click();
  await expect(page.getByTestId('diagnostic-progress')).toContainText('Optional topic check');
  await button(page, 'I don’t know yet').click();
  await button(page, 'Stop the topic checks').click();
  await expect(page.getByTestId('diagnostic-summary')).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('link', { name: /Continue the diagnostic/ })).toHaveCount(0);
});
