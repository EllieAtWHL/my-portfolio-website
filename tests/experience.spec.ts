import { test, expect } from '@playwright/test';

test.describe('Experience page', () => {
  test('loads with expected title and heading', async ({ page }) => {
    await page.goto('/experience');

    await expect(page).toHaveTitle('Experience | Ellie Matthewman');
    await expect(page.getByRole('heading', { name: 'Experience', level: 1 })).toBeVisible();
    // The years figure is derived from Ellie's start date (src/lib/site.ts), so don't pin it.
    await expect(page.getByText(/^\d+\+ Years of Technological Excellence$/)).toBeVisible();
  });
});
