/** Retention and revision journeys, against the real exported application with a controlled clock. */
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { button, exercise, fail, noSidewaysScroll, recommendation, solve, submit } from './helpers';

const T0 = new Date('2026-06-01T09:00:00Z').getTime();
const DAY = 86_400_000;

/** Sets the browser clock. Steps are minutes apart so that "after" is unambiguous. */
const clock = (page: Page, days: number, minutes = 0) => page.clock.setFixedTime(T0 + days * DAY + minutes * 60_000);

const due = (page: Page) => page.getByTestId('due-F2');
const mistake = (page: Page, key = 'equals-null') => page.locator(`[data-testid="mistake"][data-key="${key}"]`);
/** Opens the detail panel of a mistake and returns it. */
const details = async (page: Page, key?: string) => {
  await mistake(page, key).getByRole('button', { name: /^Review / }).click();
  return page.getByRole('dialog');
};
const EQUALS_NULL = {
  'null-email-only': 'SELECT id, name FROM customers WHERE phone = NULL AND email IS NOT NULL',
  'g-nulls-undelivered': 'SELECT id, recipient FROM parcels WHERE delivered_on = NULL',
};

/** Opens the due filtering review and returns which problem it offered. */
async function openReview(page: Page) {
  await page.goto('/revision/');
  const link = due(page).getByRole('link');
  const id = (await link.getAttribute('href'))!.split('/')[2];
  await link.click();
  await expect(page.getByRole('heading', { name: exercise(id).title, exact: true })).toBeVisible();
  return id;
}

async function twoNullMistakes(page: Page) {
  let minute = 0;
  for (const [id, sql] of Object.entries(EQUALS_NULL)) {
    await clock(page, 0, minute++);
    await page.goto(`/exercise/${id}/`);
    await submit(page, sql, 'Wrong answer');
  }
}

async function exportBackup(page: Page) {
  await page.goto('/settings/');
  const waiting = page.waitForEvent('download');
  await button(page, 'Download backup').click();
  const file = await waiting;
  expect(file.suggestedFilename()).toMatch(/^sqlpath-backup-\d{4}-\d{2}-\d{2}\.json$/);
  return readFileSync(await file.path(), 'utf8');
}

async function chooseFile(page: Page, text: string) {
  await page.goto('/settings/');
  await page.getByLabel('Backup file').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) });
}

test('1-2: mastery schedules a formal check, and passing it later gives mastery', async ({ page }) => {
  test.slow();
  await clock(page, 0);
  for (const id of ['filter-eng-sales-salary', 'null-email-only', 'ind-priciest-in-stock']) await solve(page, id);
  await page.goto('/exercise/m-filter-library/');
  await button(page, 'Start challenge').click();
  await submit(page, exercise('m-filter-library').reference, 'Accepted');
  await page.goto('/revision/');
  await expect(page.getByTestId('upcoming')).toContainText('Fundamentals and filtering: formal check opens');

  await clock(page, 2);
  await page.goto('/revision/');
  const check = page.getByTestId('due-now').getByRole('link', { name: 'Retention check: Fundamentals and filtering' });
  await expect(page.getByTestId('due-now')).toContainText('Formal check: it counts towards mastery');
  const id = (await check.getAttribute('href'))!.split('/')[2];
  await check.click();
  await button(page, 'Start challenge').click();
  await submit(page, exercise(id).reference, 'Accepted');
  await page.goto('/progress/');
  await expect(page.getByTestId('state-filtering')).toHaveText('Mastered');
  await page.goto('/revision/');
  await expect(page.getByTestId('reviewed')).toContainText('(formal check)');
});

test('3-5: a recalled review comes back later, and a failed one brings reinforcement', async ({ page }) => {
  test.slow();
  await clock(page, 0);
  await solve(page, 'null-email-only');

  await clock(page, 2);
  const first = await openReview(page);
  await submit(page, exercise(first).reference, 'Accepted');
  await page.goto('/revision/');
  await expect(page.getByTestId('reviewed')).toContainText('Recalled on a problem you had not seen');

  // The gap is now three days: two days later nothing is due.
  await clock(page, 4);
  await page.goto('/revision/');
  await expect(page.getByTestId('upcoming-F2')).toBeVisible();
  await expect(due(page)).toHaveCount(0);

  await clock(page, 6);
  const second = await openReview(page);
  expect(second).not.toBe(first);
  await fail(page, second);
  await page.goto('/revision/');
  await expect(page.getByTestId('reviewed')).toContainText('Not recalled this time');
  await page.goto('/');
  await expect(recommendation(page)).toContainText('Observed');
  await expect(recommendation(page)).toContainText(/Review|practice/);
});

test('6: a review completed with a hint is recorded as assisted', async ({ page }) => {
  await clock(page, 0);
  await solve(page, 'null-email-only');
  await clock(page, 2);
  const id = await openReview(page);
  await page.getByRole('button', { name: /^Show hint 1/ }).click();
  await submit(page, exercise(id).reference, 'Accepted');
  await page.goto('/revision/');
  await expect(page.getByTestId('reviewed')).toContainText('Completed with help');
});

test('7: revisiting a revealed problem keeps the solution closed and gives no credit', async ({ page }) => {
  const id = 'null-email-only';
  await clock(page, 0);
  await page.goto(`/exercise/${id}/`);
  await button(page, 'View solution…').click();
  await button(page, 'Show solution').click();
  await expect(page.getByTestId('solution')).toBeVisible();

  await clock(page, 2);
  for (const path of [`/exercise/${id}/`, `/exercise/${id}/#revise`]) {
    await page.goto(path);
    await page.reload();
    await expect(button(page, 'View solution again…')).toBeVisible();
    await expect(page.getByTestId('solution')).toHaveCount(0);
  }
  await page.goto(`/exercise/${id}/`);
  await submit(page, exercise(id).reference, 'Accepted');
  await page.goto('/progress/');
  await expect(page.getByTestId('skill-filtering')).toContainText('Solved without help: 0');
  await page.goto('/revision/');
  await expect(page.getByTestId('upcoming')).toContainText('Nothing is scheduled yet');
});

test('8-11: mistakes are grouped, old SQL opens, and independent work shows improvement', async ({ page }) => {
  await twoNullMistakes(page);
  await page.goto('/notebook/');
  await expect(mistake(page)).toHaveCount(1);
  await expect(mistake(page)).toContainText('Recurring');
  await expect(mistake(page)).toContainText('on 2 problems');

  const panel = await details(page);
  await expect(panel.getByTestId('mistake-status')).toHaveText('Recurring');
  await expect(panel).toContainText('Seen in your SQL');
  await expect(panel.getByTestId('submission')).toHaveCount(2);
  await expect(panel).toContainText(EQUALS_NULL['null-email-only']);
  await expect(panel).toContainText('expected');

  await clock(page, 0, 10);
  const practice = panel.getByRole('link', { name: 'Independent practice' });
  const id = (await practice.getAttribute('href'))!.split('/')[2];
  expect(Object.keys(EQUALS_NULL)).not.toContain(id);
  await practice.click();
  await submit(page, exercise(id).reference, 'Accepted');
  await page.goto('/notebook/');
  await expect(mistake(page)).toContainText('Improving');
});

test('the notebook filters and archives, and ignores Run and syntax errors', async ({ page }) => {
  await clock(page, 0);
  await page.goto('/exercise/null-email-only/');
  await submit(page, 'SELEC 1', 'Syntax error');
  await page.goto('/notebook/');
  await expect(page.getByTestId('notebook-empty')).toHaveText('No mistakes recorded yet.');
  await page.goto('/exercise/g-agg-totals/');
  await page.getByRole('textbox', { name: 'SQL query' }).fill('SELECT 1');
  await button(page, 'Run').click();
  await expect(page.getByTestId('output')).toContainText('1');
  await page.goto('/notebook/');
  await expect(page.getByTestId('mistake')).toHaveCount(0);

  await twoNullMistakes(page);
  await page.goto('/notebook/');
  await page.getByLabel('Status').selectOption('resolved');
  await expect(page.getByTestId('notebook-empty')).toHaveText('Nothing matches these filters.');
  await page.getByLabel('Status').selectOption('');
  await (await details(page)).getByRole('button', { name: 'Archive' }).click();
  await expect(mistake(page)).toHaveCount(0);
  await page.getByLabel('Show archived').check();
  await expect(mistake(page)).toHaveCount(1);
  await (await details(page)).getByRole('button', { name: 'Restore to notebook' }).click();
  await page.getByLabel('Show archived').uncheck();
  await expect(mistake(page)).toHaveCount(1);
});

test('12: a revision session records partial progress and can be resumed', async ({ page, context }) => {
  await clock(page, 0);
  for (const id of ['null-email-only', 'g-agg-group', 'g-join-inner']) await solve(page, id);
  await clock(page, 4);
  await page.goto('/');
  await expect(page.getByTestId('suggested-session')).toHaveText('Suggested: about 30 minutes of revision.');
  await page.goto('/revision/');
  await button(page, 'Start revision session').click();
  const items = page.getByTestId('session-item');
  await expect(items.first()).toBeVisible();
  const total = await items.count();
  await expect(page.getByTestId('session-progress')).toContainText(`0 of ${total} done`);

  const link = page.getByTestId('session').getByRole('link', { name: 'Begin' });
  const id = (await link.getAttribute('href'))!.split('/')[2];
  await clock(page, 4, 5);
  await link.click();
  await expect(page.getByText('Part of your revision session.')).toBeVisible();
  await submit(page, exercise(id).reference, 'Accepted');

  const later = await context.newPage();
  await clock(later, 4, 60);
  await later.goto('/revision/');
  await expect(later.getByTestId('session-progress')).toContainText(`1 of ${total} done`);
  await later.getByRole('button', { name: /^(End session|Finish)$/ }).click();
  await expect(button(later, 'Start revision session')).toBeVisible();
});

test('13: a pre-interview session puts recurring mistakes first and states its limits', async ({ page }) => {
  await twoNullMistakes(page);
  await clock(page, 3);
  await page.goto('/revision/');
  await page.getByRole('radio', { name: /^Interview preparation/ }).check();
  await expect(page.getByTestId('session')).toContainText('cannot tell you whether you are ready');
  await button(page, 'Start revision session').click();
  await expect(page.getByRole('heading', { name: 'Pre-interview session' })).toBeVisible();
  await expect(page.getByTestId('session-item').first()).toContainText('Writing = NULL');
});

test('14-15: a backup restores into a fresh browser context', async ({ page, browser }) => {
  await clock(page, 0);
  await solve(page, 'filter-eng-sales-salary');
  await twoNullMistakes(page);
  await page.goto('/learn/where/#demo');
  await page.goto('/');
  const before = await recommendation(page).innerText();
  const file = await exportBackup(page);
  expect(JSON.parse(file)).toMatchObject({ format: 'sqlmentor-backup', schema: 1 });

  const context = await browser.newContext();
  const fresh = await context.newPage();
  await clock(fresh, 0, 5);
  await clock(page, 0, 5);
  await chooseFile(fresh, file);
  await expect(fresh.getByRole('alertdialog', { name: 'Confirm restore' })).toContainText('3 submissions');
  await button(fresh, 'Replace my progress').click();
  await expect(fresh.getByRole('status').filter({ hasText: 'Restored' })).toBeVisible();
  await fresh.goto('/notebook/');
  await expect(mistake(fresh)).toContainText('on 2 problems');
  await fresh.goto('/');
  await expect(recommendation(fresh)).toHaveText(before, { useInnerText: true });
  await context.close();
});

test('16-18: a bad file is refused, cancelling changes nothing, and confirming replaces', async ({ page, browser }) => {
  await clock(page, 0);
  await solve(page, 'filter-eng-sales-salary');
  const file = await exportBackup(page);

  const context = await browser.newContext();
  const target = await context.newPage();
  await clock(target, 0, 5);
  await solve(target, 'null-email-only');
  const attempts = async () => {
    await target.goto('/progress/');
    return target.getByRole('region', { name: 'Recent activity' });
  };

  for (const bad of ['not json at all', '{"format":"other"}', file.replace('SELECT', 'SELEKT')]) {
    await chooseFile(target, bad);
    await expect(target.getByRole('alert').filter({ hasText: 'Not restored' })).toContainText('Your progress has not been changed');
    await expect(button(target, 'Replace my progress')).toHaveCount(0);
  }

  await chooseFile(target, file);
  await button(target, 'Cancel').click();
  await expect(target.getByRole('alertdialog')).toHaveCount(0);
  await expect(await attempts()).toContainText(exercise('null-email-only').title);

  await chooseFile(target, file);
  await button(target, 'Replace my progress').click();
  await expect(target.getByRole('status').filter({ hasText: 'Restored' })).toBeVisible();
  const list = await attempts();
  await expect(list).toContainText(exercise('filter-eng-sales-salary').title);
  await expect(list).not.toContainText(exercise('null-email-only').title);
  await context.close();
});

test('19: records in the earlier storage format work with the new features', async ({ page }) => {
  // Hand-written to the earlier record format: no result summaries, no sessions.
  const at = T0 - 3 * DAY;
  const attempt = (id: string, verdict: string, sql: string, n: number) => ({
    id: `attempt:${id}:1:${verdict}:${n}`, type: 'attempt', at: at + n, exerciseId: id, version: 1, sql, verdict,
    passed: verdict === 'accepted' ? 3 : 1, total: 3, failedTags: [], failed: verdict === 'accepted' ? [] : ['sample'],
  });
  const events = [
    attempt('filter-eng-sales-salary', 'accepted', 'SELECT 1', 1),
    attempt('null-email-only', 'wrong_answer', EQUALS_NULL['null-email-only'], 2),
    attempt('g-nulls-undelivered', 'wrong_answer', EQUALS_NULL['g-nulls-undelivered'], 3),
    { id: 'preferences', type: 'preferences', at, preferences: { experience: 'basic', goal: 'general', deadline: null, minutes: 30 } },
  ];
  await clock(page, 0);
  await page.goto('/third-party-licences.txt');
  await page.evaluate(async (records) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('sqlmentor', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('events', { keyPath: 'id' });
        request.result.createObjectStore('drafts', { keyPath: 'exerciseId' });
        request.result.createObjectStore('positions', { keyPath: 'unitId' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const transaction = db.transaction('events', 'readwrite');
    for (const record of records) transaction.objectStore('events').put(record);
    await new Promise((resolve) => (transaction.oncomplete = resolve));
    db.close();
  }, events);

  await page.goto('/notebook/');
  await expect(page.getByRole('alert').filter({ hasText: /record|saved|progress/i })).toHaveCount(0);
  await expect(await details(page)).toContainText('The rows were not recorded for this submission');
  await page.goto('/revision/');
  await expect(due(page)).toBeVisible();
});

test('20: revision, notebook and settings fit a narrow screen @mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await twoNullMistakes(page);
  await clock(page, 3);
  await page.goto('/notebook/');
  await details(page);
  await noSidewaysScroll(page);
  await page.goto('/revision/');
  await button(page, 'Start revision session').click();
  await noSidewaysScroll(page);
  for (const path of ['/settings/', '/']) {
    await page.goto(path);
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    await page.keyboard.press('Escape');
    await noSidewaysScroll(page);
  }
});

test('says when a preference could not be saved to disk', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { value: undefined });
  });
  await page.goto('/settings/');
  await button(page, 'Save preferences').click();
  await expect(page.getByRole('alert').filter({ hasText: 'may not have been written to disk' })).toBeVisible();
  await expect(page.getByRole('status')).toHaveCount(0);
  await expect(page.getByTestId('storage-info')).toContainText('Storage is unavailable');
});
