import { test, expect } from '@playwright/test';

test.describe('Talk pages', () => {
  test('a talk on the speaking page links to its own page', async ({ page }) => {
    await page.goto('/speaking');
    await page
      .getByRole('link', { name: 'Deploy Today, Release Tomorrow: Feature Flags in Salesforce' })
      .click();

    await expect(page).toHaveURL(/\/speaking\/feature-flags$/);
    await expect(page).toHaveTitle('Deploy Today, Release Tomorrow: Feature Flags in Salesforce | Ellie Matthewman');
    await expect(
      page.getByRole('heading', { name: 'Deploy Today, Release Tomorrow: Feature Flags in Salesforce', level: 1 })
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Slides', level: 2 })).toBeVisible();
  });

  test('keeps the Google Slides embed behind Embedded content until it is allowed', async ({ page }) => {
    await page.goto('/speaking/feature-flags');
    const banner = page.getByRole('region', { name: 'Cookie consent' });
    await banner.getByRole('button', { name: 'Reject all' }).click();

    await expect(page.getByRole('link', { name: 'View the slides on Google Slides' })).toBeVisible();
    await expect(page.locator('iframe[src*="docs.google.com"]')).toHaveCount(0);

    await page.getByRole('button', { name: 'Cookie preferences' }).first().click();
    await banner.getByRole('checkbox', { name: 'Embedded content' }).check();
    await banner.getByRole('button', { name: 'Save choices' }).click();

    await expect(page.locator('iframe[src*="docs.google.com/presentation/"]')).toHaveCount(1);
    await expect(page.getByRole('link', { name: 'Open the slides in a new tab' })).toBeVisible();
  });

  test('an unknown talk slug is a 404', async ({ page }) => {
    const response = await page.goto('/speaking/not-a-talk');
    expect(response?.status()).toBe(404);
  });
});
