import { test, expect } from '@playwright/test';

test.describe('Home page', () => {
  test('loads with expected title and hero content', async ({ page }) => {
    await page.goto('/');

    await expect(page).toHaveTitle('Ellie Matthewman | Technical Leader & Community Advocate');
    await expect(page.getByRole('heading', { name: 'Ellie Matthewman', level: 1 })).toBeVisible();
    await expect(page.getByText('Leader.', { exact: true })).toBeVisible();
    await expect(page.getByText('Mentor.', { exact: true })).toBeVisible();
    await expect(page.getByText('Advocate.', { exact: true })).toBeVisible();
    await expect(page.getByText('Building scalable Salesforce solutions and the developers of tomorrow')).toBeVisible();
  });

  test('contact me CTA navigates to the contact page', async ({ page }) => {
    await page.goto('/');

    await page.locator('.contactMe').getByRole('link', { name: 'Contact Me' }).click();

    await expect(page).toHaveURL('/contact-me');
    await expect(page.getByRole('heading', { name: 'Get In Touch' })).toBeVisible();
  });

  test('logo links back to the home page', async ({ page }) => {
    await page.goto('/about-me');

    await page.getByRole('link', { name: 'EllieAtWHL' }).click();

    await expect(page).toHaveURL('/');
  });

  // WEB-274: each highlight links to the page (or Experience tab) that backs it up.
  test('credentials strip links to the Experience Awards tab', async ({ page }) => {
    await page.goto('/');

    await page.getByRole('list', { name: 'Highlights' }).getByRole('link', { name: /Golden Hoodie/ }).click();

    await expect(page).toHaveURL('/experience#awards');
    await expect(page.getByRole('tab', { name: 'Awards' })).toHaveAttribute('aria-selected', 'true');
  });
});

// WEB-341 verification, do not merge
