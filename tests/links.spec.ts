import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

test.describe('Links page', () => {
  test('is reachable from the footer', async ({ page }) => {
    await page.goto('/about-me');
    // The open cookie banner sits over the fixed footer.
    await page.getByRole('region', { name: 'Cookie consent' }).getByRole('button', { name: 'Reject all' }).click();
    await page.locator('footer').getByRole('link', { name: 'all my links' }).click();

    await expect(page).toHaveURL('/links');
    await expect(page.getByRole('heading', { level: 1, name: 'Ellie Matthewman' })).toBeVisible();
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`has no automatically detectable WCAG 2.1 AA violations (${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto('/links');
      await page.getByRole('button', { name: 'Reject all' }).click();

      const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();

      expect(results.violations).toEqual([]);
    });
  }
});
