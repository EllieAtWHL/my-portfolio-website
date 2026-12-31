import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';
import { talkPath, talksWithPages } from '@/lib/speaking';
import { getAllMatches, getAllStadiums, getSeasons, getTeamsWithMatchCounts } from '@/lib/data';
import { getAllPlayers } from '@/lib/data/players';
import { isProjectListed } from '@/lib/projects';

// The Spurs Women detail pages come from the database, so the sitemap is
// regenerated in the background rather than on every crawler hit (they share
// the free-plan Vercel/Supabase quotas). Next.js lowers this to the shortest
// TTL of the cached reads below (30 minutes, for matches), and each
// regeneration is served from that data cache. A failed regeneration throws,
// so the last good sitemap stays up rather than a partial one being cached.
export const revalidate = 86400;

type SitemapRoute = {
  path: string;
  priority: number;
  changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
};

/**
 * Core-site pages listed in /sitemap.xml (WEB-238). Kept as an explicit list
 * rather than read from the filesystem at runtime (src/ isn't deployed), with
 * a Jest test that fails if a new core-site page.tsx isn't listed here or in
 * EXCLUDED_ROUTES. Spurs Women pages are listed separately below (WEB-317).
 */
export const CORE_SITE_ROUTES: ReadonlyArray<SitemapRoute> = [
  { path: '/', priority: 1, changeFrequency: 'monthly' },
  { path: '/about-me', priority: 0.9, changeFrequency: 'monthly' },
  { path: '/experience', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/projects', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/speaking', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/links', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/contact-me', priority: 0.7, changeFrequency: 'yearly' },
  { path: '/salesforce', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/salesforce/lightning-rollout', priority: 0.5, changeFrequency: 'yearly' },
  { path: '/salesforce/lightning-rollout/part-1', priority: 0.5, changeFrequency: 'yearly' },
  { path: '/salesforce/lightning-rollout/part-2', priority: 0.5, changeFrequency: 'yearly' },
  { path: '/salesforce/lightning-rollout/part-3', priority: 0.5, changeFrequency: 'yearly' },
  { path: '/salesforce/fantasy-football-draft', priority: 0.5, changeFrequency: 'yearly' },
  { path: '/salesforce/free-and-trial-orgs', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/london-2012', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/london-2012/an-invitation-to-audition', priority: 0.4, changeFrequency: 'yearly' },
  { path: '/london-2012/my-first-audition', priority: 0.4, changeFrequency: 'yearly' },
  { path: '/london-2012/drumming-audition', priority: 0.4, changeFrequency: 'yearly' },
  { path: '/london-2012/the-decision-arrives', priority: 0.4, changeFrequency: 'yearly' },
  { path: '/london-2012/it-begins', priority: 0.4, changeFrequency: 'yearly' },
  { path: '/london-2012/my-first-rehearsal', priority: 0.4, changeFrequency: 'yearly' },
  { path: '/london-2012/1000-drummers', priority: 0.4, changeFrequency: 'yearly' },
  { path: '/london-2012/costume-fitting', priority: 0.4, changeFrequency: 'yearly' },
  { path: '/regicide', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/microbrew', priority: 0.4, changeFrequency: 'monthly' },
  { path: '/privacy-policy', priority: 0.3, changeFrequency: 'yearly' },
];

/** Core-site pages deliberately left out of the sitemap (noindex'd). */
export const EXCLUDED_ROUTES = ['/contact-me/thank-you'] as const;

/** Data-driven core-site pages: one per talk with a page (WEB-304, /speaking/[slug]). */
export function dynamicCoreSiteRoutes(): ReadonlyArray<SitemapRoute> {
  return talksWithPages().map(({ slug }) => ({ path: talkPath(slug), priority: 0.6, changeFrequency: 'monthly' }));
}

/** Spurs Women index pages (WEB-317), guarded by the same Jest test as CORE_SITE_ROUTES. */
export const SPURS_WOMEN_ROUTES: ReadonlyArray<SitemapRoute> = [
  { path: '/spurs-women', priority: 0.8, changeFrequency: 'daily' },
  { path: '/spurs-women/matches', priority: 0.7, changeFrequency: 'daily' },
  { path: '/spurs-women/players', priority: 0.6, changeFrequency: 'weekly' },
  { path: '/spurs-women/seasons', priority: 0.6, changeFrequency: 'weekly' },
  { path: '/spurs-women/stadiums', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/spurs-women/teams', priority: 0.5, changeFrequency: 'monthly' },
  // Left out while it's hidden from /projects (WEB-394): see isProjectListed.
  ...(isProjectListed('groundhopper')
    ? [{ path: '/spurs-women/groundhopper', priority: 0.5, changeFrequency: 'daily' } as const]
    : []),
];

/**
 * Spurs Women pages left out of the sitemap: the private ones robots.ts
 * disallows, the catch-all 404, and Groundhopper while it's hidden (WEB-394).
 */
export const SPURS_WOMEN_EXCLUDED_ROUTES: ReadonlyArray<string> = [
  '/spurs-women/admin',
  '/spurs-women/login',
  '/spurs-women/profile',
  '/spurs-women/unauthorised',
  '/spurs-women/[...missing]',
  ...(isProjectListed('groundhopper') ? [] : ['/spurs-women/groundhopper']),
];

/**
 * Every Spurs Women detail page, read through the cached data layer. The
 * matches, players and teams lists grow every season, and their getAll*
 * readers paginate past PostgREST's 1000-row cap (WEB-167/WEB-168).
 * getAllStadiums returns Spurs Women grounds only, not Groundhopper-only ones,
 * which have no page. Teams are limited to those with a match on record, the
 * same list the teams index shows by default: the rest are mostly league
 * rivals imported with the Groundhopper grounds, whose pages are near-empty.
 */
export async function dynamicSpursWomenRoutes(): Promise<SitemapRoute[]> {
  const [matches, players, seasons, stadiums, teams] = await Promise.all([
    getAllMatches(),
    getAllPlayers(),
    getSeasons(),
    getAllStadiums(),
    getTeamsWithMatchCounts(),
  ]);

  return [
    ...seasons.map((s) => ({
      path: `/spurs-women/seasons/${s.id}`,
      priority: 0.6,
      changeFrequency: 'weekly' as const,
    })),
    ...matches.map((m) => ({
      path: `/spurs-women/matches/${m.id}`,
      priority: 0.5,
      changeFrequency: 'weekly' as const,
    })),
    ...players.map((p) => ({
      path: `/spurs-women/players/${p.id}`,
      priority: 0.5,
      changeFrequency: 'weekly' as const,
    })),
    ...teams
      .filter((t) => (t.match_count ?? 0) > 0)
      .map((t) => ({ path: `/spurs-women/teams/${t.id}`, priority: 0.4, changeFrequency: 'monthly' as const })),
    ...stadiums.map((s) => ({
      path: `/spurs-women/stadiums/${s.slug}`,
      priority: 0.4,
      changeFrequency: 'monthly' as const,
    })),
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const routes = [
    ...CORE_SITE_ROUTES,
    ...dynamicCoreSiteRoutes(),
    ...SPURS_WOMEN_ROUTES,
    ...(await dynamicSpursWomenRoutes()),
  ];
  return routes.map(({ path, priority, changeFrequency }) => ({
    url: path === '/' ? SITE_URL : `${SITE_URL}${path}`,
    changeFrequency,
    priority,
  }));
}
