import { test, expect } from '@playwright/test';

const navLinks: Array<{ label: string; href: string }> = [
  { label: 'About Me', href: '/about-me' },
  { label: 'Experience', href: '/experience' },
  { label: 'Projects', href: '/projects' },
  { label: 'Spurs Women', href: '/spurs-women' },
  { label: 'Contact Me', href: '/contact-me' },
];

test.describe('Main navigation', () => {
  for (const { label, href } of navLinks) {
    test(`"${label}" link navigates to ${href}`, async ({ page }) => {
      await page.goto('/');

      await page.getByRole('navigation').getByRole('link', { name: label, exact: true }).click();

      await expect(page).toHaveURL(href);
    });
  }

  // London 2012 is reached from Projects (Volunteering tab) and About Me, not the header (WEB-275).
  test('has no London 2012 link', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('navigation').getByRole('link', { name: 'London 2012' })).toHaveCount(0);
  });

  test('mobile menu toggles nav visibility', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');

    const nav = page.getByRole('navigation');
    await expect(nav).not.toHaveClass(/active/);

    await page.getByRole('button', { name: 'Toggle menu' }).click();
    await expect(nav).toHaveClass(/active/);

    await nav.getByRole('link', { name: 'About Me', exact: true }).click();
    await expect(page).toHaveURL('/about-me');
  });
});
