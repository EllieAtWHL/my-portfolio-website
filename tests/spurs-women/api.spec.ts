import { test, expect } from '@playwright/test';

// The API moved from /api/* to /spurs-women/api/* in WEB-255 (decision 0025).
// The old public and cache URLs are published and called by scripts, so they
// permanently redirect (redirects() in next.config.ts). Only the redirect
// itself is checked for the feed-backed routes, since following them would
// hit the upstream RSS/YouTube/Supabase sources.
const MOVED_ROUTES = [
  { from: '/api/spurs-women-news', to: '/spurs-women/api/news' },
  { from: '/api/spurs-women-videos', to: '/spurs-women/api/videos' },
  { from: '/api/podcasts', to: '/spurs-women/api/podcasts' },
  { from: '/api/seasons', to: '/spurs-women/api/seasons' },
  { from: '/api/cache/matches/upcoming?limit=5', to: '/spurs-women/api/cache/matches/upcoming?limit=5' },
  { from: '/api/cache/matches/previous', to: '/spurs-women/api/cache/matches/previous' },
  { from: '/api/cache/revalidate', to: '/spurs-women/api/cache/revalidate' },
  { from: '/api/cache/revalidate-all', to: '/spurs-women/api/cache/revalidate-all' },
];

test.describe('Spurs Women API', () => {
  for (const { from, to } of MOVED_ROUTES) {
    test(`${from} permanently redirects to ${to}`, async ({ request }) => {
      const response = await request.get(from, { maxRedirects: 0 });
      expect(response.status()).toBe(308);
      expect(response.headers()['location']).toBe(to);
    });
  }

  test('a POST to the old revalidate URL keeps its method through the redirect', async ({ request }) => {
    // No API key, so the moved route answers 401. A 405 here would mean the
    // POST was turned into a GET on the way.
    const response = await request.post('/api/cache/revalidate', { data: { tags: [] } });
    expect(response.url()).toMatch(/\/spurs-women\/api\/cache\/revalidate$/);
    expect(response.status()).toBe(401);
  });

  test('the admin API refuses a signed-out request with 401, not a login redirect', async ({ request }) => {
    const response = await request.get('/spurs-women/api/admin/matches', { maxRedirects: 0 });
    expect(response.status()).toBe(401);
  });

  test('the old admin API URLs are gone rather than redirected or served', async ({ request }) => {
    const response = await request.get('/api/admin/matches', { maxRedirects: 0 });
    expect(response.status()).toBe(404);
  });
});
