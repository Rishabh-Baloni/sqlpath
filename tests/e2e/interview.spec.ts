/** Mock interview journeys, against the exported application with a controlled clock. */
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { CONTENT } from '../../src/content';
import { ids, type LearningEvent } from '../../src/learning/events';
import { quizById, select, type Config } from '../../src/learning/interview';
import { createBackup } from '../../src/storage/backup';
import { button, exercise, noSidewaysScroll, write, stillColours } from './helpers';

const T0 = new Date(2026, 0, 5, 10, 0).getTime();
const clock = (page: Page, minutes = 0) => page.clock.setFixedTime(T0 + minutes * 60_000);
const standard: Config = { mode: 'standard', difficulty: 'mixed', goal: 'general' };
/** What the application will choose for a fresh student starting at T0. */
const chosen = (config: Config) => select(CONTENT, [], config, String(T0)).questions;
const question = (page: Page, n: number) => page.getByRole('button', { name: new RegExp(`^Question ${n},`) });

async function start(page: Page, length = 'standard') {
  await clock(page);
  await page.goto('/interview/');
  await page.getByRole('radio', { name: new RegExp(`^${length}`, 'i') }).check();
  await button(page, 'Start interview').click();
  await expect(page.getByTestId('timer')).toBeVisible();
}

async function answer(page: Page, sql: string) {
  await write(page, sql);
  await expect(page.getByTestId('save-state')).toHaveText('Answer saved, not yet graded');
}

async function finish(page: Page) {
  await button(page, 'Finish interview').click();
  await button(page, 'Finish and see results').click();
  await expect(page.getByTestId('total')).toBeVisible({ timeout: 30_000 });
}

async function chooseOption(page: Page, ref: string, right: boolean) {
  const quiz = quizById(ref)!;
  await page.getByRole('radio', { name: quiz.options[right ? quiz.answer : (quiz.answer + 1) % quiz.options.length], exact: true }).check();
}

test('1-4, 6-9: configure, answer, resume, finish early and review', async ({ page }) => {
  const [first, second, , fourth] = chosen(standard);
  await start(page);
  await expect(page.getByTestId('timer')).toHaveText('30:00');
  // No help, titles or verdicts while it runs.
  await expect(page.getByText(exercise(first.ref).title)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /hint|solution|submit/i })).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Requirements' })).toContainText(exercise(first.ref).rules[0]);
  await answer(page, exercise(first.ref).reference);
  await button(page, 'Run on sample data').click();
  await expect(page.getByTestId('output').getByRole('table')).toBeVisible();
  await expect(page.getByTestId('verdict')).toHaveCount(0);

  await question(page, 2).click();
  await answer(page, 'SELECT 1');
  await question(page, 4).click();
  await chooseOption(page, fourth.ref, false);
  await question(page, 1).click();
  await expect(page.getByRole('textbox', { name: 'SQL query' })).toContainText(exercise(first.ref).reference.slice(0, 30));

  await clock(page, 5);
  await page.reload();
  await expect(page.getByTestId('timer')).toHaveText('25:00');
  await question(page, 2).click();
  await expect(page.getByRole('textbox', { name: 'SQL query' })).toHaveText('SELECT 1');
  await expect(question(page, 4)).toHaveAccessibleName('Question 4, answered');

  await finish(page);
  await expect(page.getByTestId('total')).toHaveText('10 of 40 points');
  await expect(page.getByTestId('counts')).toContainText('1 correct, 2 incorrect, 2 unanswered. Time used: 5 of 30 minutes.');
  await expect(page.getByTestId('report-1')).toContainText('Correct');
  await expect(page.getByTestId('report-2')).toContainText('Incorrect');
  await expect(page.getByTestId('report-2')).toContainText('Failed:');
  await expect(page.getByTestId('report-2')).toContainText(exercise(second.ref).explanation);
  await expect(page.getByTestId('report-3')).toContainText('Unanswered');
  await expect(page.getByRole('region', { name: 'Mentor feedback' })).toContainText('Unanswered questions are not treated as gaps');

  // Mentor links work, including the theory topic.
  const steps = page.getByTestId('next-steps');
  const topic = quizById(fourth.ref)!.topic;
  await expect(steps.getByRole('link', { name: /^Lesson:/ }).first()).toBeVisible();
  await steps.locator(`a[href="/theory/#${topic}"]`).click();
  await expect(page.getByRole('button', { name: 'I have re-read these notes' })).toBeVisible();

  await page.goto('/notebook/');
  await expect(page.getByRole('main')).toContainText('Different output columns from those asked for');

  // Opening the report again grades and records nothing more.
  for (let i = 0; i < 2; i++) {
    await page.goto('/interview/');
    await expect(page.getByTestId('history-row')).toHaveCount(1);
    await button(page, 'View results').click();
    await expect(page.getByTestId('total')).toHaveText('10 of 40 points');
  }
  await page.goto('/settings/');
  const waiting = page.waitForEvent('download');
  await button(page, 'Download backup').click();
  const events = JSON.parse(readFileSync(await (await waiting).path(), 'utf8')).data.events as LearningEvent[];
  const count = (type: string) => events.filter((e) => e.type === type).length;
  expect([count('interview'), count('interview-end'), count('interview-result'), count('attempt'), count('quiz')]).toEqual([1, 1, 1, 2, 1]);
});

test('5: time that ran out while away ends the interview with the saved answers', async ({ page, context }) => {
  const [first] = chosen({ mode: 'quick', difficulty: 'mixed', goal: 'general' });
  await start(page, 'quick');
  await answer(page, exercise(first.ref).reference);
  await page.close();
  const later = await context.newPage();
  await clock(later, 60);
  await later.goto('/interview/');
  await expect(later.getByTestId('total')).toHaveText('10 of 25 points', { timeout: 30_000 });
  await expect(later.getByRole('main')).toContainText('time ran out');
  await expect(later.getByTestId('counts')).toContainText('Time used: 15 of 15 minutes.');
});

test('5b: the deadline passing on screen ends it too', async ({ page }) => {
  await start(page, 'quick');
  await clock(page, 16);
  await expect(page.getByTestId('total')).toHaveText('0 of 25 points', { timeout: 30_000 });
});

test('10: an active and a finished interview are restored from a backup', async ({ page }) => {
  await clock(page);
  const questions = chosen({ mode: 'quick', difficulty: 'mixed', goal: 'general' });
  const past = T0 - 86_400_000;
  const events: LearningEvent[] = [
    { id: ids.interview('done'), type: 'interview', sessionId: 'done', at: past, deadline: past + 900_000, mode: 'quick', difficulty: 'mixed', goal: 'general', questions },
    { id: ids.interviewEnd('done'), type: 'interview-end', sessionId: 'done', at: past + 60_000, reason: 'finished', answers: [] },
    { id: ids.interviewResult('done'), type: 'interview-result', sessionId: 'done', at: past + 61_000, results: questions.map((q) => ({ ref: q.ref, outcome: 'unanswered' as const })) },
    { id: ids.interview('live'), type: 'interview', sessionId: 'live', at: T0 - 60_000, deadline: T0 + 840_000, mode: 'quick', difficulty: 'mixed', goal: 'general', questions },
  ];
  const drafts = [{ exerciseId: `interview:live:${questions[0].ref}`, sql: 'SELECT 42', updatedAt: T0 }];
  await page.goto('/settings/');
  await page.getByLabel('Backup file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(createBackup({ events, drafts, positions: [] }, CONTENT, T0)) });
  await button(page, 'Replace my progress').click();
  await expect(page.getByRole('status').filter({ hasText: 'Restored' })).toBeVisible();

  await page.goto('/interview/');
  await expect(page.getByTestId('timer')).toHaveText('14:00');
  await expect(page.getByRole('textbox', { name: 'SQL query' })).toHaveText('SELECT 42');
  await finish(page);
  await button(page, 'Back to mock interviews').click();
  await expect(page.getByTestId('history-row')).toHaveCount(2);
  await expect(page.getByTestId('trend')).toContainText('Quick, Mixed');
});

test('11: a repeat interview is announced when fresh questions run out', async ({ page }) => {
  await clock(page);
  const events: LearningEvent[] = CONTENT.exercises.map((e) => ({ id: ids.open(e.id), type: 'open', at: T0 - 1000, exerciseId: e.id }));
  await page.goto('/settings/');
  await page.getByLabel('Backup file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(createBackup({ events, drafts: [], positions: [] }, CONTENT, T0)) });
  await button(page, 'Replace my progress').click();
  await expect(page.getByRole('status').filter({ hasText: 'Restored' })).toBeVisible();
  await page.goto('/interview/');
  await expect(page.getByTestId('repeat-notice')).toContainText('repeated practice: 2 of 3');
  await button(page, 'Start interview').click();
  await expect(page.getByText('You have seen this one before.')).toBeVisible();
});

test('12: @mobile an interview fits a narrow screen from start to report', async ({ page }) => {
  await start(page, 'quick');
  await noSidewaysScroll(page);
  const [first, , third] = chosen({ mode: 'quick', difficulty: 'mixed', goal: 'general' });
  await answer(page, exercise(first.ref).reference);
  await question(page, 3).click();
  await chooseOption(page, third.ref, true);
  await noSidewaysScroll(page);
  await finish(page);
  await expect(page.getByTestId('total')).toHaveText('15 of 25 points');
  await noSidewaysScroll(page);
});

test('time running out is noticed on any page, and the answers are graded there', async ({ page }) => {
  const [first] = chosen({ mode: 'quick', difficulty: 'mixed', goal: 'general' });
  await start(page, 'quick');
  await answer(page, exercise(first.ref).reference);
  await page.goto('/practice/');
  await expect(page.getByRole('status').filter({ hasText: 'A mock interview is running' })).toBeVisible();
  await clock(page, 20);
  await page.goto('/');
  await expect(page.getByRole('status').filter({ hasText: 'A mock interview is running' })).toHaveCount(0);
  // Leave by the menu: a full reload could cut off the record while it is still being saved.
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Interview', exact: true }).click();
  await expect(page.getByTestId('history-row')).toContainText('10 of 25 points', { timeout: 30_000 });
  await expect(page.getByTestId('history-row')).toContainText('time ran out');
});

test('two tabs: one edits at a time, a takeover keeps the newest answer, and it ends once', async ({ page, context }) => {
  const [first] = chosen({ mode: 'quick', difficulty: 'mixed', goal: 'general' });
  await start(page, 'quick');
  await answer(page, 'SELECT 1');
  const other = await context.newPage();
  await clock(other);
  await other.goto('/interview/');
  await expect(other.getByRole('alert').filter({ hasText: 'open in another tab' })).toBeVisible();
  await expect(other.getByRole('textbox', { name: 'SQL query' })).toHaveCount(0);

  // Written in the first tab after the second one loaded.
  await answer(page, exercise(first.ref).reference);
  await button(other, 'Continue in this tab').click();
  await expect(other.getByRole('textbox', { name: 'SQL query' })).toContainText(exercise(first.ref).reference.slice(0, 25));
  await expect(page.getByRole('alert').filter({ hasText: 'open in another tab' })).toBeVisible();

  await finish(other);
  await expect(other.getByTestId('total')).toHaveText('10 of 25 points');
  await expect(page.getByTestId('history-row')).toHaveCount(1);
  await expect(page.getByTestId('history-row')).toContainText('10 of 25 points');
  await other.goto('/settings/');
  const waiting = other.waitForEvent('download');
  await button(other, 'Download backup').click();
  const events = JSON.parse(readFileSync(await (await waiting).path(), 'utf8')).data.events as LearningEvent[];
  const count = (type: string) => events.filter((e) => e.type === type).length;
  expect([count('interview'), count('interview-end'), count('interview-result'), count('attempt')]).toEqual([1, 1, 1, 1]);
});

test('a theory question that was shown is not called unseen later', async ({ page }) => {
  await clock(page);
  await page.goto('/theory/');
  await expect(page.getByRole('heading', { name: /^Question 1 of/ })).toBeVisible();
  // Leave by the menu: a full reload could cut off the record while it is still being saved.
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Settings' }).click();
  const waiting = page.waitForEvent('download');
  await button(page, 'Download backup').click();
  const events = JSON.parse(readFileSync(await (await waiting).path(), 'utf8')).data.events as LearningEvent[];
  expect(events.filter((e) => e.type === 'seen').length).toBeGreaterThan(0);
  expect(events.filter((e) => e.type === 'quiz')).toHaveLength(0);
});

for (const scheme of ['light', 'dark'] as const) {
  test(`a running interview and its report have no detectable WCAG A/AA violations (${scheme})`, async ({ page }) => {
    const scan = async (where: string) => {
      await stillColours(page);
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(violations.map((v) => `${where}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target}`)).toEqual([]);
    };
    await page.emulateMedia({ colorScheme: scheme });
    await start(page, 'quick');
    await answer(page, 'SELECT 1');
    await button(page, 'Run on sample data').click();
    await expect(page.getByTestId('output').getByRole('table')).toBeVisible();
    await button(page, 'Finish interview').click();
    await scan('confirmation');
    await button(page, 'Keep working').click();
    await scan('running');
    await question(page, 3).click();
    await expect(page.getByRole('radio').first()).toBeVisible();
    await scan('reasoning');
    await finish(page);
    await scan('report');
    for (const summary of await page.locator('[data-testid^="report-"] summary').all()) await summary.click();
    await scan('report with every answer open');
  });
}
