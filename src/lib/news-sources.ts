// Spurs Women news sources. Kept free of imports so the client-side NewsCard
// can read badge colours without pulling rss-parser into the browser bundle;
// src/lib/rss.ts reads the same list to fetch and filter the feeds.

/**
 * How a source's articles are chosen for the Spurs Women news feed.
 * - `all`: dedicated Spurs Women sources; every article is included.
 * - `categories`: articles tagged with any of these categories are included
 *   (case-insensitive); the rest still go through the keyword filter.
 * - `keywords`: only the keyword filter (`matchesKeywordFilter` in rss.ts) applies.
 * - `club`: the club's own all-teams feed, which has no categories and rarely
 *   says "women". Articles whose link contains `linkSlug` are included, and so
 *   are those naming a current squad member with no men's or academy wording
 *   (`matchesClubFeed` in rss.ts).
 */
export type NewsIncludeRule =
  | { type: 'all' }
  | { type: 'categories'; categories: string[] }
  | { type: 'keywords' }
  | { type: 'club'; linkSlug: string };

export interface NewsSource {
  url: string;
  /** Display name shown on each article, e.g. on NewsCard. */
  name: string;
  include: NewsIncludeRule;
  /** Tailwind classes for the source's badge on NewsCard. */
  badgeClass: string;
}

/** Every Spurs Women news source: adding one is a single entry here. */
export const spursSources: NewsSource[] = [
  {
    url: 'https://spurswomen.uk/feed/',
    name: 'Spurs Women Blog',
    include: { type: 'all' },
    badgeClass: 'bg-yellow-500 text-black',
  },
  {
    url: 'https://veintefutbol.blogspot.com/feeds/posts/default',
    name: 'Veinte Futbol',
    include: { type: 'keywords' },
    badgeClass: 'bg-neutral-800 text-white',
  },
  {
    url: 'https://spurs-across-the-pond.ghost.io/rss/',
    name: 'Spurs Across the Pond',
    include: { type: 'categories', categories: ["Women's Team"] },
    badgeClass: 'bg-sky-400 text-black',
  },
  {
    url: 'https://feeds.bbci.co.uk/sport/football/womens-super-league/rss.xml',
    name: 'BBC Sport',
    include: { type: 'keywords' },
    badgeClass: 'bg-yellow-500 text-black',
  },
  {
    url: 'https://fawslfulltime.co.uk/feed/',
    name: 'WSL Full-Time',
    include: { type: 'keywords' },
    badgeClass: 'bg-teal-400 text-black',
  },
  {
    url: 'https://shekicks.net/feed/',
    name: 'She Kicks',
    include: { type: 'keywords' },
    badgeClass: 'bg-purple-700 text-white',
  },
  {
    url: 'https://www.theguardian.com/football/tottenham-hotspur-women/rss',
    name: 'The Guardian',
    include: { type: 'keywords' },
    badgeClass: 'bg-blue-900 text-white',
  },
  {
    url: 'https://cartilagefreecaptain.sbnation.com/rss/index.xml',
    name: 'Cartilage Free Captain',
    include: { type: 'categories', categories: ['Tottenham Hotspur Women'] },
    badgeClass: 'bg-blue-900 text-white',
  },
  {
    url: 'https://girlsontheball.com/feed/',
    name: 'Girls on the Ball',
    include: { type: 'keywords' },
    badgeClass: 'bg-purple-700 text-white',
  },
  {
    url: 'https://www.tottenhamhotspur.com/rss',
    name: 'Tottenham Hotspur',
    include: { type: 'club', linkSlug: '/spurs-women' },
    // The section's own white-on-navy pair, not club branding.
    badgeClass: 'bg-[var(--spurs-text)] text-[var(--spurs-bg)]',
  },
];

/** Badge for an article whose source isn't in spursSources. */
export const DEFAULT_SOURCE_BADGE = 'bg-gray-100 text-gray-800';

/** Badge classes for a source display name, falling back to DEFAULT_SOURCE_BADGE. */
export function getSourceBadgeClass(sourceName: string): string {
  return spursSources.find((source) => source.name === sourceName)?.badgeClass ?? DEFAULT_SOURCE_BADGE;
}
