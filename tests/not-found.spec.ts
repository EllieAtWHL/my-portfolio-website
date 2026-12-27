import { test, expect, type Page } from '@playwright/test';

// The main site's 404 and its goalpost game (WEB-101). The Spurs Women 404,
// which shares the game, is covered in tests/spurs-women/not-found.spec.ts.

async function open404(page: Page) {
  const response = await page.goto('/does-not-exist');
  expect(response?.status()).toBe(404);
  // The cookie banner sits over the bottom of a phone screen, ball included.
  await page.getByRole('region', { name: 'Cookie consent' }).getByRole('button', { name: 'Reject all' }).click();
  return page.getByRole('button', { name: /^Football/ });
}

// Pulls the ball back (away from the goal) by `down` stage units, then lets go.
async function pullBackAndRelease(page: Page, down: number) {
  const ball = page.getByRole('button', { name: /^Football/ });
  // Centre the game, so the pull stays on screen.
  await page.locator('.goalpost-game__stage').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const stage = (await page.locator('.goalpost-game__pitch').boundingBox())!;
  const unit = stage.width / 100;
  const box = (await ball.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + down * unit, { steps: 5 });
  await expect(page.getByTestId('goalpost-aim')).toBeVisible();
  await page.mouse.up();
}

test.describe('Main site 404', () => {
  test('shows the site header and footer around the game', async ({ page }) => {
    await open404(page);
    await expect(page.getByRole('heading', { name: 'Page not found', level: 1 })).toBeVisible();
    await expect(page.getByRole('banner')).toBeVisible();
    await expect(page.getByRole('contentinfo')).toBeVisible();
    await expect(page.locator('.goalpost-game')).toBeVisible();

    await page.getByRole('link', { name: 'Back to Home' }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test('pulling the ball back and letting go kicks it at the goal', async ({ page }) => {
    await open404(page);
    await pullBackAndRelease(page, 18);
    await expect(page.locator('.goalpost-game__message')).toHaveText(/Goal|Bullseye/);
    await expect(page.getByTestId('goalpost-balls-left')).toHaveText('9');
  });

  test('can be played with the keyboard', async ({ page }) => {
    const ball = await open404(page);
    await ball.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByTestId('goalpost-aim')).toBeVisible();
    await page.keyboard.press('Space');
    await expect(page.getByTestId('goalpost-balls-left')).toHaveText('9');
    // Focus stays on the ball, so the next shot is just another Space.
    await expect(ball).toBeFocused();
    await page.keyboard.press('Space');
    await expect(page.getByTestId('goalpost-balls-left')).toHaveText('8');
  });
});

test.describe('Main site 404 on a touchscreen', () => {
  // No isMobile: Firefox doesn't support it, and touch input only needs hasTouch.
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true });

  // Real touch input needs Chrome's DevTools protocol.
  test('a swipe kicks the ball without scrolling the page', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'touch events are sent through CDP');
    const ball = await open404(page);
    const stage = (await page.locator('.goalpost-game__pitch').boundingBox())!;
    const unit = stage.width / 100;
    const box = (await ball.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;

    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ty = y) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: ty }] });
    const scrollTop = () => page.evaluate(() => document.querySelector('.scrollable')?.scrollTop ?? window.scrollY);

    const before = await scrollTop();
    await touch('touchStart');
    for (let i = 1; i <= 6; i++) await touch('touchMove', y + (i * 18 * unit) / 6);
    expect(await scrollTop()).toBe(before);
    await touch('touchEnd');

    await expect(page.getByTestId('goalpost-balls-left')).toHaveText('9');
  });
});
