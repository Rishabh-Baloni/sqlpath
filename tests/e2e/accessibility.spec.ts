/** Automated checks only (axe). They find some problems, not all, and are no substitute for screen-reader testing. */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { button, stillColours, submit } from './helpers';

async function scan(page: Page, where: string) {
  await stillColours(page);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations.map((v) => `${where}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`main pages have no detectable WCAG A/AA violations (${scheme})`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ colorScheme: scheme });
    await page.clock.setFixedTime(new Date('2026-06-01T09:00:00Z'));
    await page.goto('/');
    await expect(page.getByTestId('recommendation')).toBeVisible();
    await scan(page, 'onboarding');
    await page.goto('/exercise/null-email-only/');
    await submit(page, 'SELECT id, name FROM customers WHERE phone = NULL', 'Wrong answer');
    await scan(page, 'exercise');
    for (const path of ['/', '/revision/', '/progress/', '/learn/', '/learn/nulls/', '/practice/', '/playground/', '/diagnostic/', '/patterns/', '/theory/', '/interview/', '/learn/window-ranking/']) {
      await page.goto(path);
      await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
      await scan(page, path);
    }
    await page.goto('/notebook/');
    await page.getByRole('button', { name: /^Show submissions/ }).click();
    await scan(page, 'notebook');
    await page.goto('/revision/');
    // With almost no history, only interview preparation has anything to offer.
    await page.getByRole('radio', { name: /^Interview preparation/ }).check();
    await button(page, 'Start revision session').click();
    await scan(page, 'session');
    await page.goto('/settings/');
    await button(page, 'Reset progress…').click();
    await scan(page, 'settings');
  });
}
