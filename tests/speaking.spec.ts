import { test, expect } from '@playwright/test';

test.describe('Talk pages', () => {
  test('a talk on the speaking page links to its own page', async ({ page }) => {
    await page.goto('/speaking');
    await page.getByRole('link', { name: 'Deploy Today, Release Tomorrow: Feature Flags in Salesforce' }).click();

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

  test('offers share links and the branded QR code (WEB-306)', async ({ page }) => {
    await page.goto('/speaking/feature-flags');
    await page.getByRole('region', { name: 'Cookie consent' }).getByRole('button', { name: 'Reject all' }).click();

    await expect(page.getByRole('heading', { name: 'Share this talk', level: 2 })).toBeVisible();
    await expect(page.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute(
      'href',
      `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent('https://ellieatwhl.co.uk/speaking/feature-flags')}`
    );
    await expect(page.getByRole('link', { name: 'Bluesky' })).toHaveAttribute(
      'href',
      /^https:\/\/bsky\.app\/intent\/compose\?text=/
    );

    await page.getByText('QR code', { exact: true }).click();
    const qr = page.getByAltText('QR code linking to https://ellieatwhl.co.uk/speaking/feature-flags');
    await expect(qr).toBeVisible();
    await expect.poll(() => qr.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await expect(page.getByRole('link', { name: 'PNG' })).toHaveAttribute(
      'download',
      'ellieatwhl-qr-feature-flags.png'
    );
  });

  test('serves the QR code as SVG and PNG (WEB-306)', async ({ request }) => {
    const svg = await request.get('/speaking/feature-flags/qr.svg');
    expect(svg.status()).toBe(200);
    expect(svg.headers()['content-type']).toBe('image/svg+xml');
    expect(await svg.text()).toMatch(/^<svg /);

    const png = await request.get('/speaking/feature-flags/qr.png');
    expect(png.status()).toBe(200);
    expect(png.headers()['content-type']).toBe('image/png');

    expect((await request.get('/speaking/not-a-talk/qr.svg')).status()).toBe(404);
  });

  test('breadcrumbs lead back to Speaking & Media (WEB-306)', async ({ page }) => {
    await page.goto('/speaking/feature-flags');
    await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Speaking & Media' }).click();
    await expect(page).toHaveURL(/\/speaking$/);
  });

  test('the Projects breadcrumb opens the Speaking tab (WEB-306)', async ({ page }) => {
    await page.goto('/speaking/feature-flags');
    await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Projects' }).click();
    await expect(page).toHaveURL(/\/projects#speaking$/);
    await expect(page.getByRole('tab', { name: 'Speaking & Media' })).toHaveAttribute('aria-selected', 'true');
  });

  test('on a phone the breadcrumbs leave out the talk title, which the heading repeats (WEB-306)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/speaking/feature-flags');
    const breadcrumbs = page.getByRole('navigation', { name: 'Breadcrumb' });

    await expect(breadcrumbs.getByRole('link', { name: 'Speaking & Media' })).toBeVisible();
    // Still there for screen readers, just not on screen.
    const current = breadcrumbs.locator('[aria-current="page"]');
    await expect(current).toHaveText('Deploy Today, Release Tomorrow: Feature Flags in Salesforce');
    expect(await current.evaluate((el) => el.closest('li')!.getBoundingClientRect().width)).toBeLessThanOrEqual(1);
    // The trail fits on one line.
    const rows = await breadcrumbs
      .locator('li')
      .evaluateAll(
        (items) =>
          new Set(
            items
              .filter((li) => li.getBoundingClientRect().width > 1)
              .map((li) => Math.round(li.getBoundingClientRect().top))
          ).size
      );
    expect(rows).toBe(1);
  });

  test('an unknown talk slug is a 404', async ({ page }) => {
    const response = await page.goto('/speaking/not-a-talk');
    expect(response?.status()).toBe(404);
  });
});
