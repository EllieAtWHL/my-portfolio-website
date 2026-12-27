import { test, expect, type Page } from '@playwright/test';

// Spurs pages are the navy theme whatever the site-wide light/dark setting.
async function expectSpurs404(page: Page) {
  await expect(page.getByRole('heading', { name: 'Page not found', level: 1 })).toBeVisible();
  // Inside the Spurs Women layout (navbar and footer), with the shared
  // goalpost game in Spurs colours (WEB-101).
  await expect(page.locator('.spurs-wrapper', { has: page.getByRole('main') })).toBeVisible();
  await expect(page.getByRole('contentinfo')).toBeVisible();
  await expect(page.locator('.spurs-wrapper .goalpost-game')).toBeVisible();
  // Next.js serves notFound() renders as its bare error shell, which skips
  // theme-script.js; ThemeProvider has to reveal the page itself, well before
  // the 2s CSS safety net in globals.css (WEB-364).
  await expect(page.locator('html')).not.toHaveAttribute('data-theme-loading', { timeout: 1500 });
}

test.describe('Spurs Women 404', () => {
  test('an unknown /spurs-women path shows the Spurs 404', async ({ page }) => {
    const response = await page.goto('/spurs-women/does-not-exist');
    expect(response?.status()).toBe(404);
    await expectSpurs404(page);

    await page.getByRole('link', { name: 'Back to Spurs Women home' }).click();
    await expect(page).toHaveURL(/\/spurs-women$/);
  });

  test('an unknown nested path also gets the Spurs 404', async ({ page }) => {
    const response = await page.goto('/spurs-women/matches/not-a-match/extra');
    expect(response?.status()).toBe(404);
    await expectSpurs404(page);
  });

  test('a Spurs page that calls notFound() gets the Spurs 404', async ({ page }) => {
    const response = await page.goto('/spurs-women/matches/00000000-0000-0000-0000-000000000000');
    expect(response?.status()).toBe(404);
    await expectSpurs404(page);
  });

  test('looks the same with the site-wide setting on light and on dark', async ({ page }) => {
    const shoot = async (theme: 'light' | 'dark') => {
      await page.evaluate((t) => localStorage.setItem('theme', t), theme).catch(() => {});
      await page.goto('/spurs-women/does-not-exist');
      await page.evaluate((t) => localStorage.setItem('theme', t), theme);
      await page.reload();
      await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${theme}\\b`));
      await expect(page.locator('html')).not.toHaveAttribute('data-theme-loading');
      return page.screenshot({ animations: 'disabled', fullPage: true });
    };
    const light = await shoot('light');
    const dark = await shoot('dark');
    expect(light.equals(dark)).toBe(true);
  });

  test('other unknown paths keep the main site 404', async ({ page }) => {
    const response = await page.goto('/does-not-exist');
    expect(response?.status()).toBe(404);
    await expect(page.locator('.goalpost-game')).toBeVisible();
    await expect(page.locator('.spurs-wrapper', { has: page.getByRole('main') })).toHaveCount(0);
  });
});
