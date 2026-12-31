import fs from 'fs';
import path from 'path';
import sitemap, {
  CORE_SITE_ROUTES,
  EXCLUDED_ROUTES,
  SPURS_WOMEN_EXCLUDED_ROUTES,
  SPURS_WOMEN_ROUTES,
  dynamicCoreSiteRoutes,
  dynamicSpursWomenRoutes,
} from '../sitemap';
import { talksWithPages } from '@/lib/speaking';
import robots from '../robots';
import { SITE_URL } from '@/lib/site';
import { getAllMatches, getAllStadiums, getSeasons, getTeamsWithMatchCounts } from '@/lib/data';
import { getAllPlayers } from '@/lib/data/players';

jest.mock('@/lib/data', () => ({
  getAllMatches: jest.fn(),
  getAllStadiums: jest.fn(),
  getSeasons: jest.fn(),
  getTeamsWithMatchCounts: jest.fn(),
}));
jest.mock('@/lib/data/players', () => ({ getAllPlayers: jest.fn() }));

const mockData = (rows: {
  matches?: object[];
  players?: object[];
  seasons?: object[];
  stadiums?: object[];
  teams?: object[];
}) => {
  (getAllMatches as jest.Mock).mockResolvedValue(rows.matches ?? []);
  (getAllPlayers as jest.Mock).mockResolvedValue(rows.players ?? []);
  (getSeasons as jest.Mock).mockResolvedValue(rows.seasons ?? []);
  (getAllStadiums as jest.Mock).mockResolvedValue(rows.stadiums ?? []);
  (getTeamsWithMatchCounts as jest.Mock).mockResolvedValue(rows.teams ?? []);
};

beforeEach(() => mockData({}));

const APP_DIR = path.join(__dirname, '..');
const SPURS_DIR = path.join(APP_DIR, 'spurs-women');

/** Every Spurs Women page.tsx, as a route path. */
function findSpursWomenPageRoutes(dir = SPURS_DIR, route = '/spurs-women'): string[] {
  const routes: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (entry.name === '__tests__') continue;
      routes.push(...findSpursWomenPageRoutes(path.join(dir, entry.name), `${route}/${entry.name}`));
    } else if (entry.name === 'page.tsx') {
      routes.push(route);
    }
  }
  return routes.sort();
}

/** Dynamic Spurs Women routes, listed via dynamicSpursWomenRoutes(). */
const DYNAMIC_SPURS_WOMEN_ROUTES = [
  '/spurs-women/matches/[matchId]',
  '/spurs-women/players/[playerId]',
  '/spurs-women/seasons/[seasonId]',
  '/spurs-women/stadiums/[stadiumSlug]',
  '/spurs-women/teams/[teamId]',
];

/** Every core-site page.tsx under src/app, as a route path. */
function findCoreSitePageRoutes(dir: string, route = ''): string[] {
  const routes: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (['api', 'spurs-women', '__tests__'].includes(entry.name)) continue;
      routes.push(...findCoreSitePageRoutes(path.join(dir, entry.name), `${route}/${entry.name}`));
    } else if (entry.name === 'page.tsx') {
      routes.push(route || '/');
    }
  }
  return routes;
}

/** Dynamic core-site routes, listed via dynamicCoreSiteRoutes() rather than CORE_SITE_ROUTES. */
const DYNAMIC_ROUTES = ['/speaking/[slug]'];
const isDynamic = (route: string) => route.includes('[');

describe('sitemap', () => {
  it('lists every core-site page (or explicitly excludes it)', () => {
    const listed = new Set<string>([...CORE_SITE_ROUTES.map((r) => r.path), ...EXCLUDED_ROUTES]);
    const missing = findCoreSitePageRoutes(APP_DIR).filter((r) => !isDynamic(r) && !listed.has(r));
    expect(missing).toEqual([]);
  });

  it('knows how to list every dynamic core-site route', () => {
    expect(findCoreSitePageRoutes(APP_DIR).filter(isDynamic)).toEqual(DYNAMIC_ROUTES);
  });

  it('lists a page for every talk with a slug', async () => {
    const slugs = talksWithPages().map((t) => t.slug);
    expect(slugs.length).toBeGreaterThan(0);
    expect(dynamicCoreSiteRoutes().map((r) => r.path)).toEqual(slugs.map((slug) => `/speaking/${slug}`));
    const urls = (await sitemap()).map((e) => e.url);
    for (const slug of slugs) expect(urls).toContain(`${SITE_URL}/speaking/${slug}`);
  });

  it('only lists pages that exist', () => {
    const existing = new Set(findCoreSitePageRoutes(APP_DIR));
    const stale = CORE_SITE_ROUTES.map((r) => r.path).filter((r) => !existing.has(r));
    expect(stale).toEqual([]);
  });

  it('uses absolute canonical-domain URLs with the home page first', async () => {
    mockData({ matches: [{ id: 'm1' }], players: [{ id: 'p1' }], seasons: [{ id: 's1' }] });
    const entries = await sitemap();
    expect(entries[0].url).toBe(SITE_URL);
    for (const entry of entries) {
      expect(entry.url.startsWith(SITE_URL)).toBe(true);
      expect(entry.url.endsWith('/')).toBe(false);
    }
    expect(new Set(entries.map((e) => e.url)).size).toBe(entries.length);
  });
});

describe('sitemap: Spurs Women', () => {
  it('lists every Spurs Women page (or explicitly excludes it)', () => {
    const known = new Set<string>([
      ...SPURS_WOMEN_ROUTES.map((r) => r.path),
      ...SPURS_WOMEN_EXCLUDED_ROUTES,
      ...DYNAMIC_SPURS_WOMEN_ROUTES,
    ]);
    expect(findSpursWomenPageRoutes().filter((r) => !known.has(r))).toEqual([]);
  });

  it('only lists Spurs Women pages that exist', () => {
    const existing = new Set(findSpursWomenPageRoutes());
    const listed = [
      ...SPURS_WOMEN_ROUTES.map((r) => r.path),
      ...SPURS_WOMEN_EXCLUDED_ROUTES,
      ...DYNAMIC_SPURS_WOMEN_ROUTES,
    ];
    expect(listed.filter((r) => !existing.has(r))).toEqual([]);
  });

  it('lists every match, player, season, stadium and team detail page', async () => {
    mockData({
      matches: [{ id: 'match-a' }, { id: 'match-b' }],
      players: [{ id: 'player-a' }],
      seasons: [{ id: 'season-a' }],
      stadiums: [{ id: 'stadium-a', slug: 'brisbane-road' }],
      teams: [
        { id: 7, match_count: 3 },
        { id: 8, match_count: 0 },
      ],
    });
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toEqual(
      expect.arrayContaining([
        `${SITE_URL}/spurs-women`,
        `${SITE_URL}/spurs-women/matches/match-a`,
        `${SITE_URL}/spurs-women/matches/match-b`,
        `${SITE_URL}/spurs-women/players/player-a`,
        `${SITE_URL}/spurs-women/seasons/season-a`,
        `${SITE_URL}/spurs-women/stadiums/brisbane-road`,
        `${SITE_URL}/spurs-women/teams/7`,
      ])
    );
    // A team Spurs Women have never played has a near-empty page.
    expect(urls).not.toContain(`${SITE_URL}/spurs-women/teams/8`);
    // Left out while it's hidden from /projects (WEB-394); back when WEB-397 un-hides it.
    expect(urls).not.toContain(`${SITE_URL}/spurs-women/groundhopper`);
  });

  it('keeps every row beyond 1000 (the data layer paginates; the sitemap must not cap)', async () => {
    const matches = Array.from({ length: 2500 }, (_, i) => ({ id: `m${i}` }));
    mockData({ matches });
    const routes = await dynamicSpursWomenRoutes();
    expect(routes.filter((r) => r.path.startsWith('/spurs-women/matches/'))).toHaveLength(2500);
  });

  it('never lists a private route robots.txt disallows', async () => {
    mockData({ matches: [{ id: 'm1' }] });
    const rules = robots().rules;
    const disallow = (Array.isArray(rules) ? rules[0] : rules).disallow as string[];
    const paths = (await sitemap()).map((e) => e.url.slice(SITE_URL.length) || '/');
    for (const blocked of disallow) {
      expect(paths.filter((p) => p.startsWith(blocked))).toEqual([]);
    }
  });

  it('throws rather than publishing a partial sitemap when a read fails', async () => {
    (getAllPlayers as jest.Mock).mockRejectedValue(new Error('db down'));
    await expect(sitemap()).rejects.toThrow('db down');
  });
});

describe('robots', () => {
  it('points at the sitemap and blocks admin/API paths', () => {
    const result = robots();
    expect(result.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
    const rules = Array.isArray(result.rules) ? result.rules[0] : result.rules;
    expect(rules.disallow).toEqual(
      expect.arrayContaining(['/api/', '/spurs-women/api/', '/spurs-women/admin', '/spurs-women/mcp'])
    );
  });
});
