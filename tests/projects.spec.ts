import { test, expect } from '@playwright/test';

test.describe('Projects page', () => {
  test('loads with expected title and heading', async ({ page }) => {
    await page.goto('/projects');

    await expect(page).toHaveTitle('Projects | Ellie Matthewman');
    await expect(page.getByRole('heading', { name: 'Projects', level: 1 })).toBeVisible();
  });

  test('Salesforce tab shows its projects by default', async ({ page }) => {
    await page.goto('/projects');

    await expect(page.getByRole('tab', { name: 'Salesforce' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('link', { name: 'All Salesforce projects' })).toHaveAttribute('href', '/salesforce');
    await expect(page.getByRole('link', { name: 'Lightning Rollout' })).toHaveAttribute('href', '/salesforce/lightning-rollout');
    await expect(page.getByRole('link', { name: 'Fantasy Football Draft' })).toHaveAttribute(
      'href',
      '/salesforce/fantasy-football-draft'
    );
  });

  test('a tab can be opened by URL hash', async ({ page }) => {
    await page.goto('/projects#games');

    await expect(page.getByRole('tab', { name: 'Games' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('link', { name: 'Regicide' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Lightning Rollout' })).toBeHidden();
  });

  test('Speaking & Media tab opens the speaking page', async ({ page }) => {
    await page.goto('/projects');
    await page.getByRole('tab', { name: 'Speaking & Media' }).click();
    await expect(page).toHaveURL(/\/projects#speaking$/);
    await page.getByRole('link', { name: 'All talks & media' }).click();

    await expect(page).toHaveURL(/\/speaking$/);
    await expect(page.getByRole('heading', { name: 'Speaking & Media', level: 1 })).toBeVisible();
  });
});
