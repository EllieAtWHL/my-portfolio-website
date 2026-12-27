import { test, expect, type Page } from '@playwright/test';
import sharp from 'sharp';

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

// A pixel only counts as different if a colour channel moves by more than
// this (out of 255). WebKit antialiases the goal net's SVG pattern a little
// differently from one paint to the next, moving ~12k pixels by up to 3
// (WEB-365). Any real light/dark leak moves colours far further than this.
const COLOUR_TOLERANCE = 8;

async function countDifferingPixels(a: Buffer, b: Buffer) {
  const [x, y] = await Promise.all(
    [a, b].map((png) => sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true }))
  );
  expect({ width: y.info.width, height: y.info.height }, 'both screenshots are the same size').toEqual({
    width: x.info.width,
    height: x.info.height,
  });
  let count = 0;
  for (let i = 0; i < x.data.length; i += 3) {
    const delta = Math.max(
      Math.abs(x.data[i] - y.data[i]),
      Math.abs(x.data[i + 1] - y.data[i + 1]),
      Math.abs(x.data[i + 2] - y.data[i + 2])
    );
    if (delta > COLOUR_TOLERANCE) count++;
  }
  return count;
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

  test('looks the same with the site-wide setting on light and on dark', async ({ page }, testInfo) => {
    const shoot = async (theme: 'light' | 'dark') => {
      await page.evaluate((t) => localStorage.setItem('theme', t), theme).catch(() => {});
      await page.goto('/spurs-women/does-not-exist');
      await page.evaluate((t) => localStorage.setItem('theme', t), theme);
      await page.reload();
      await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${theme}\\b`));
      await expect(page.locator('html')).not.toHaveAttribute('data-theme-loading');
      // The first-visit cookie banner opens after hydration and then adds its
      // height to the page's bottom padding. Shooting before that lands made
      // one screenshot 93px shorter than the other (WEB-365).
      await expect(page.getByRole('region', { name: 'Cookie consent' })).toBeVisible();
      await expect
        .poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--cookie-banner-height')))
        .not.toBe('');
      await page.evaluate(() => document.fonts.ready);
      const shot = await page.screenshot({ animations: 'disabled', fullPage: true });
      await testInfo.attach(`${theme}.png`, { body: shot, contentType: 'image/png' });
      return shot;
    };
    const light = await shoot('light');
    const dark = await shoot('dark');
    expect(await countDifferingPixels(light, dark), 'pixels that differ between light and dark').toBe(0);
  });

  test('other unknown paths keep the main site 404', async ({ page }) => {
    const response = await page.goto('/does-not-exist');
    expect(response?.status()).toBe(404);
    await expect(page.locator('.goalpost-game')).toBeVisible();
    await expect(page.locator('.spurs-wrapper', { has: page.getByRole('main') })).toHaveCount(0);
  });
});
