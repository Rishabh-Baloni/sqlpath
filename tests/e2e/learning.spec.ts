/** Learning-mentor journeys, against the real exported application. */
import { expect, test, type Page } from '@playwright/test';
import { DIAGNOSTIC } from '../../src/content/diagnostic';
import fixture from '../fixtures/legacy-storage.json';
import { button, exercise, fail, noSidewaysScroll, recommendation, solve, submit, write, openPlan } from './helpers';

const DAY = 86_400_000;
const planItems = (page: Page) => page.getByTestId('plan-item');
const skill = (page: Page, area: string) => page.getByTestId(`skill-${area}`);

async function onboard(page: Page, choices: { experience?: string; goal?: string; deadline?: string; minutes?: string } = {}) {
  await page.goto('/');
  const form = page.getByRole('form', { name: 'Preferences' });
  if (choices.experience) await form.getByLabel('SQL experience').selectOption(choices.experience);
  if (choices.goal) await form.getByLabel('Preparing for').selectOption(choices.goal);
  if (choices.deadline) await form.getByLabel('Deadline').selectOption(choices.deadline);
  if (choices.minutes) await form.getByLabel('Time per day').selectOption(choices.minutes);
  await button(page, 'Save and continue').click();
  await expect(page.getByRole('heading', { name: /^Welcome/ })).toHaveCount(0);
}

async function changePreference(page: Page, label: string, value: string) {
  await page.goto('/preferences/');
  await page.getByLabel(label).selectOption(value);
  await button(page, 'Save preferences').click();
  await expect(page.getByRole('status')).toContainText('Saved');
}

/** Answers whichever diagnostic question is showing, and waits for the next screen. */
async function answer(page: Page, correct: boolean) {
  const question = page.getByTestId('question');
  const id = (await question.getAttribute('data-question'))!;
  const item = DIAGNOSTIC.find((d) => d.id === id)!;
  if (!correct) {
    await button(page, 'I don’t know yet').click();
  } else if (item.format === 'write') {
    await write(page, item.exercise.reference);
    await button(page, 'Submit answer').click();
  } else {
    await page.getByRole('radio').nth(item.answer).check();
    await button(page, 'Submit answer').click();
  }
  await expect(page.locator(`[data-question="${id}"]`)).toHaveCount(0, { timeout: 15_000 });
  return item;
}

async function finishDiagnostic(page: Page, correct: (area: string) => boolean) {
  await page.goto('/diagnostic/');
  const summary = page.getByTestId('diagnostic-summary');
  for (let i = 0; i < 14; i++) {
    await expect(summary.or(page.getByTestId('question'))).toBeVisible();
    if (await summary.isVisible()) return;
    const id = (await page.getByTestId('question').getAttribute('data-question'))!;
    await answer(page, correct(DIAGNOSTIC.find((d) => d.id === id)!.area));
  }
  await expect(summary).toBeVisible();
}

test('1: onboarding shapes the starting point', async ({ page }) => {
  await onboard(page, { experience: 'basic', goal: 'analyst', deadline: '30', minutes: '60' });
  await expect(recommendation(page)).toContainText('Short diagnostic');
  await page.goto('/settings/');
  await expect(page.getByLabel('Preparing for')).toHaveValue('analyst');
  await expect(page.getByLabel('Daily learning time')).toHaveValue('60');
  await expect(page.getByTestId('outlook')).toContainText('30 days until');
  await page.goto('/progress/');
  await expect(page.getByTestId('skill-filtering')).toContainText('Not assessed');
  await page.goto('/settings/');
  await expect(page.getByLabel('Preparing for')).toHaveValue('analyst');
});

test('2: onboarding can be skipped', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Skip for now').click();
  await expect(page.getByRole('heading', { name: /^Welcome/ })).toHaveCount(0);
  await expect(recommendation(page)).toContainText('Lesson: Tables and SELECT');
  await page.reload();
  await expect(recommendation(page)).toBeVisible();
  await page.goto('/settings/');
  await expect(page.getByLabel('Preparing for')).toHaveValue('');
  await expect(page.getByLabel('Daily learning time')).toHaveValue('30');
  await expect(page.getByLabel('Interview deadline')).toHaveValue('none');
  await page.goto('/');
  await expect(recommendation(page)).toBeVisible();
  await expect(page.getByRole('heading', { name: /^Welcome/ })).toHaveCount(0);
});

test('3: the diagnostic can be left and resumed', async ({ page, context }) => {
  await onboard(page, { experience: 'basic' });
  await page.goto('/diagnostic/');
  await expect(page.getByTestId('diagnostic-progress')).toHaveText('Question 1');
  await answer(page, true);
  await expect(page.getByTestId('diagnostic-progress')).toHaveText('Question 2');
  await page.close();

  const again = await context.newPage();
  await again.goto('/');
  await expect(recommendation(again)).toContainText('Continue the diagnostic');
  await recommendation(again).getByRole('link', { name: /^(Start|Continue)$/ }).click();
  await expect(again.getByTestId('diagnostic-progress')).toHaveText('Question 2');
  await button(again, 'Finish with these answers').click();
  await expect(again.getByTestId('diagnostic-summary')).toBeVisible();
  await expect(again.getByTestId('diagnostic-unassessed')).toContainText('grouping');
});

test('4: a beginner is started on lessons, with no test first', async ({ page }) => {
  await onboard(page, { experience: 'new', minutes: '30' });
  await expect(recommendation(page)).toContainText('Lesson: Tables and SELECT');
  await expect(planItems(page).first()).toContainText('Tables and SELECT');
  await expect(recommendation(page)).not.toContainText('diagnostic');
});

test('5: an intermediate student can pass over explanations, but gets no mastery', async ({ page }) => {
  test.slow();
  await onboard(page, { experience: 'intermediate' });
  await finishDiagnostic(page, (area) => area === 'filtering');
  await expect(page.getByTestId('diagnostic-strengths')).toContainText('NULL');
  await expect(page.getByTestId('diagnostic-gaps')).not.toHaveText(/none$/);
  await page.goto('/');
  await expect(recommendation(page)).toContainText(/Independent practice|Harder practice/);
  await page.goto('/progress/');
  await expect(skill(page, 'filtering')).toContainText('Learning');
  await expect(skill(page, 'filtering')).toContainText('Solved without help: 0');
});

test('6: a specific mistake gets targeted reinforcement', async ({ page }) => {
  const id = 'null-email-only';
  await page.goto(`/exercise/${id}/`);
  const wrong = exercise(id).wrong[1].sql;
  for (let i = 0; i < 3; i++) await submit(page, `${wrong} -- ${i}`, 'Wrong answer');
  await expect(page.getByTestId('next-steps')).toContainText('May indicate');
  await page.goto('/');
  await expect(recommendation(page)).toContainText('Review one mistake: Treating NULL, zero and empty text as the same');
  await expect(recommendation(page)).toContainText('Observed:');
  await recommendation(page).getByRole('link', { name: /^(Start|Continue)$/ }).click();
  await expect(page).toHaveURL(/#mistakes:null-not-zero$/);
  await expect(page.getByText('Look at this one first')).toBeVisible();
  const experiment = page.getByTestId('experiment');
  await experiment.getByRole('button', { name: 'Run', exact: true }).click();
  await expect(experiment.getByRole('region', { name: 'Query result' })).toBeVisible();
});

test('7: different histories give different recommendations', async ({ page, browser }) => {
  await page.goto('/exercise/leftjoin-department-headcount/');
  await fail(page, 'leftjoin-department-headcount');
  await page.goto('/');
  await expect(recommendation(page)).toBeVisible();
  const struggling = (await recommendation(page).textContent())!;

  const other = await (await browser.newContext()).newPage();
  await solve(other, 'filter-eng-sales-salary');
  await solve(other, 'null-email-only');
  await other.goto('/');
  await expect(recommendation(other)).toContainText('practice');
  expect(await recommendation(other).textContent()).not.toBe(struggling);
  expect(struggling).toContain('Observed');
  await other.context().close();
});

test('8: changing the deadline changes the outlook', async ({ page }) => {
  await onboard(page, { experience: 'new', minutes: '15' });
  await expect(page.getByTestId('outlook')).toHaveCount(0);
  await changePreference(page, 'Deadline', '7');
  await page.goto('/settings/');
  await expect(page.getByTestId('outlook')).toContainText('7 days until');
  await expect(page.getByTestId('outlook')).toContainText('will probably not be reached');
  await expect(page.getByRole('region', { name: 'About' })).toContainText('cannot tell you that you are ready');
});

test('9: changing daily time resizes the plan', async ({ page }) => {
  await onboard(page, { experience: 'new', minutes: '120' });
  await openPlan(page);
  await expect(planItems(page).first()).toBeVisible();
  const long = await planItems(page).count();
  await changePreference(page, 'Daily learning time', '15');
  await page.goto('/');
  await expect(page.getByTestId('plan')).toContainText('your 15-minute day');
  await expect.poll(() => planItems(page).count()).toBeLessThan(long);
});

test('10: the plan records completed work', async ({ page }) => {
  await onboard(page, { experience: 'new', minutes: '60' });
  const guided = planItems(page).filter({ hasText: 'Guided practice' }).first();
  await expect(guided).toHaveAttribute('data-done', 'false');
  await solve(page, 'g-select-price-list');
  await page.goto('/');
  await expect(planItems(page).filter({ hasText: exercise('g-select-price-list').title })).toHaveAttribute('data-done', 'true');
});

test('11: after missed days there is a fresh plan and no backlog', async ({ page }) => {
  await onboard(page, { experience: 'new', minutes: '30' });
  await solve(page, 'g-select-price-list');
  await page.goto('/');
  await openPlan(page);
  await expect(planItems(page).first()).toBeVisible();
  await page.clock.setFixedTime(Date.now() + 9 * DAY);
  await page.reload();
  await expect(page.getByTestId('plan')).toContainText('nothing is owed');
  expect(await planItems(page).count()).toBeLessThanOrEqual(5);
});

test('12: help on every solve earns no mastery challenge', async ({ page }) => {
  for (const id of ['filter-eng-sales-salary', 'null-email-only', 'ind-priciest-in-stock']) {
    await page.goto(`/exercise/${id}/`);
    await button(page, 'Show hint 1 (direction)').click();
    await submit(page, exercise(id).reference, 'Accepted');
  }
  await page.goto('/');
  await expect(recommendation(page)).toContainText('without');
  await page.goto('/progress/');
  await expect(skill(page, 'filtering')).toContainText('Solved without help: 0');
  await expect(skill(page, 'filtering')).not.toContainText('Mastery challenge available');
});

test('13: running out of fresh challenges keeps progress and needs no reset', async ({ page }) => {
  test.slow();
  for (const id of ['filter-eng-sales-salary', 'null-email-only', 'ind-priciest-in-stock']) await solve(page, id);
  for (const id of ['m-filter-library', 'm-filter-flights', 'm-filter-menu', 'm-filter-shelving']) {
    await page.goto(`/exercise/${id}/`);
    // Giving up on one challenge starts reinforcement, so later ones warn that they cannot count.
    await button(page, 'Start challenge').or(button(page, 'Open it anyway')).click();
    await button(page, 'View solution…').click();
    await button(page, 'Show solution').click();
    await expect(page.getByTestId('solution')).toBeVisible();
  }
  await page.goto('/');
  await expect(recommendation(page)).not.toContainText('Mastery challenge:');
  await page.goto('/progress/');
  await expect(skill(page, 'filtering')).toContainText('Every mastery challenge here has been used');
  await expect(skill(page, 'filtering')).toContainText('Solved without help: 3');
  await expect(skill(page, 'filtering')).toContainText('Your evidence is kept');
});

test('14: progress saved by an earlier version is carried over', async ({ page }) => {
  await page.clock.setFixedTime(Math.max(...fixture.events.map((e) => e.at)));
  // A page of the same origin that does not start the application.
  await page.goto('/third-party-licences.txt');
  await page.evaluate(async (data) => {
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
    for (const name of ['events', 'drafts', 'positions'] as const) {
      const transaction = db.transaction(name, 'readwrite');
      for (const record of data[name]) transaction.objectStore(name).put(record);
      await new Promise((resolve) => (transaction.oncomplete = resolve));
    }
    db.close();
  }, fixture as unknown as Record<'events' | 'drafts' | 'positions', object[]>);

  await page.goto('/');
  // Saved progress skips the first-visit questions.
  await expect(page.getByTestId('plan')).toBeVisible();
  await expect(page.getByRole('heading', { name: /^Where are you starting/ })).toHaveCount(0);
  await page.goto('/progress/');
  await expect(skill(page, 'filtering')).toContainText('Provisionally mastered');
  await expect(skill(page, 'aggregation')).toContainText('Practising');
  await expect(skill(page, 'joins')).toContainText('Needs reinforcement');
  await expect(page.getByRole('alert').filter({ hasText: /saved|progress|record|engine/i })).toHaveCount(0);
  await page.goto('/exercise/join-spend-per-customer/');
  // The earlier version recorded that the solution was viewed; it is no longer opened for the student.
  await expect(page.getByTestId('exercise-status')).toContainText('Solution viewed before');
  await expect(page.getByTestId('solution')).toHaveCount(0);
  const draft = fixture.drafts.find((d) => d.exerciseId === 'join-spend-per-customer')!;
  await expect(page.getByRole('textbox', { name: 'SQL query' })).toContainText(draft.sql.split('\n')[0]);
});

test('15: plan and preferences survive a refresh', async ({ page }) => {
  await onboard(page, { experience: 'new', goal: 'software', minutes: '60' });
  await openPlan(page);
  await expect(planItems(page).first()).toBeVisible();
  const before = await planItems(page).allInnerTexts();
  await page.reload();
  await openPlan(page);
  await expect(planItems(page).first()).toBeVisible();
  expect(await planItems(page).allInnerTexts()).toEqual(before);
  await page.goto('/settings/');
  await expect(page.getByLabel('Preparing for')).toHaveValue('software');
});

/** The kinds of learning event that have reached disk. */
const savedTypes = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const open = indexedDB.open('sqlmentor');
        open.onsuccess = () => {
          const all = open.result.transaction('events').objectStore('events').getAll();
          all.onsuccess = () => {
            open.result.close();
            resolve(all.result.map((e: { type: string }) => e.type));
          };
        };
      }),
  );

test('16: choosing a topic keeps progress and can be undone', async ({ page }) => {
  await solve(page, 'filter-eng-sales-salary');
  await page.goto('/learn/');
  await page.getByRole('button', { name: /^03\s*Joins/ }).click();
  const joins = page.getByRole('region', { name: 'Joins', exact: true });
  await expect(joins.getByRole('note')).toContainText('You can still start here');
  await joins.getByRole('button', { name: 'Focus on this topic' }).click();
  // Leaving in the same instant could cut off the save.
  await expect.poll(() => savedTypes(page)).toContain('focus');
  await page.goto('/');
  await expect(page.getByTestId('focus')).toContainText('You chose: Joins');
  await expect(recommendation(page)).toContainText(/Combining tables|join/i);
  await button(page, 'Resume the recommended path').click();
  await expect(page.getByTestId('focus')).toHaveCount(0);
  await page.goto('/progress/');
  await expect(skill(page, 'filtering')).toContainText('Solved without help: 1');
});

test('17: an engine fault during the diagnostic records nothing', async ({ page, context }) => {
  await onboard(page, { experience: 'basic' });
  await context.route('**/*.wasm', (route) => route.abort());
  await page.goto('/diagnostic/');
  await expect(page.getByRole('alert').filter({ hasText: /./ }).first()).toBeVisible({ timeout: 20_000 });
  await expect(button(page, 'Submit answer')).toBeDisabled();
  await context.unroute('**/*.wasm');
  await page.reload();
  await expect(page.getByTestId('diagnostic-progress')).toHaveText('Question 1');
  await answer(page, true);
  await expect(page.getByTestId('diagnostic-progress')).toHaveText('Question 2');
});

test('18: onboarding, diagnostic, dashboard and preferences fit a narrow screen @mobile', async ({ page }) => {
  await page.goto('/');
  await noSidewaysScroll(page);
  await onboard(page, { experience: 'basic', deadline: '7', minutes: '30' });
  await openPlan(page);
  await expect(planItems(page).first()).toBeVisible();
  await noSidewaysScroll(page);
  await page.goto('/diagnostic/');
  await noSidewaysScroll(page);
  for (const correct of [true, true, false]) {
    await answer(page, correct);
    await noSidewaysScroll(page);
  }
  await button(page, 'Finish with these answers').click();
  await expect(page.getByTestId('diagnostic-summary')).toBeVisible();
  await noSidewaysScroll(page);
  for (const path of ['/preferences/', '/learn/', '/progress/', '/']) {
    await page.goto(path);
    await expect(page.getByText('Loading your progress…')).toHaveCount(0);
    await noSidewaysScroll(page);
  }
});

test('a finished plan can be extended', async ({ page }) => {
  await onboard(page, { experience: 'new', minutes: '15' });
  await openPlan(page);
  await expect(planItems(page).first()).toBeVisible();
  // Complete whatever a fifteen-minute first day holds.
  await page.goto('/learn/select-basics/#mistakes');
  await page.getByRole('button', { name: /^Continue:/ }).click();
  await solve(page, 'g-select-price-list');
  await page.goto('/');
  await expect(page.getByTestId('plan')).toContainText('Today’s plan is complete');
  const before = await planItems(page).count();
  await openPlan(page);
  await button(page, 'Add more for today').click();
  await expect.poll(() => planItems(page).count()).toBeGreaterThan(before);
});

test('a returning student can revise from an empty editor', async ({ page }) => {
  const id = 'filter-eng-sales-salary';
  await solve(page, id);
  await page.clock.setFixedTime(Date.now() + 10 * DAY);
  await page.goto('/');
  await openPlan(page);
  await planItems(page).getByRole('link', { name: `Revision: ${exercise(id).title}` }).click();
  await expect(page.getByRole('note').filter({ hasText: 'adds no new evidence' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'SQL query' })).toHaveText('');
  await submit(page, exercise(id).reference, 'Accepted');
  await page.goto('/');
  await expect(planItems(page).filter({ hasText: 'Revision:' })).toHaveAttribute('data-done', 'true');
  await page.goto('/progress/');
  await expect(skill(page, 'filtering')).toContainText('Solved without help: 1');
});
