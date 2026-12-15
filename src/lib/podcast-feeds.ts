// Spurs Women podcast feeds. Kept free of imports so the client-side
// PodcastCard can read logos without pulling the data layer into the browser
// bundle; src/lib/data/news.ts reads the same list to fetch each feed's latest
// episode. Adding or removing a podcast is a single entry here.

export interface PodcastFeed {
  /** Display name, shown on PodcastCard and returned as `podcastName`. */
  name: string;
  rssUrl: string;
  /** Show page, used as the link when the feed can't be fetched. */
  latestEpisodeUrl: string;
  /**
   * Acast show slug. When set, episode links are built as
   * https://shows.acast.com/{slug}/episodes/{acast:episodeUrl}; otherwise the
   * item's <link> (or its audio enclosure) is used.
   */
  acastShowSlug?: string;
  /** Shown on the card when the feed can't be fetched. */
  fallbackDescription: string;
  /** Short description for the home page's podcasts intro. */
  tagline: string;
  /** Logo under /public, shown on PodcastCard. */
  logoSrc?: string;
}

export const PODCAST_FEEDS: PodcastFeed[] = [
  {
    name: 'N17 Women',
    rssUrl: 'https://feeds.acast.com/public/shows/62af54f51783a000139efa2f',
    latestEpisodeUrl: 'https://shows.acast.com/n17women',
    acastShowSlug: 'n17women',
    fallbackDescription:
      'We are a fan-produced podcast about all things Tottenham Hotspur Women. Since 2022, we\'ve been talking about the mighty Spurs Women, from the transfer window to pre-season to cup games and everything in between.',
    tagline: 'dedicated Spurs Women podcast',
    logoSrc: '/spurs-women/N17WomenLogo.jpg',
  },
  {
    name: 'Hometown Glory',
    rssUrl: 'https://feeds.acast.com/public/shows/6166a5b881a77f0012f27d9e',
    latestEpisodeUrl: 'https://open.spotify.com/show/7meFK8F2RWHACIHjoRqso9',
    acastShowSlug: 'hometown-glory-a-spurs-x-culture-podcast',
    fallbackDescription:
      'HG is committed to covering both Tottenham men\'s and women\'s teams, tapping into the full Spurs fan experience. Women\'s team coverage is helpfully time-stamped.',
    tagline: 'Spurs culture',
    logoSrc: '/spurs-women/HometownGloryLogo.jpeg',
  },
  {
    name: 'Inside N17: Spurs Women',
    rssUrl: 'https://anchor.fm/s/11a91ba34/podcast/rss',
    latestEpisodeUrl: 'https://open.spotify.com/show/6V51QBSG0kwoL6pTmEsCiJ',
    fallbackDescription:
      'Inside N17\'s podcast focusing on the stats, data and performances behind Spurs Women.',
    tagline: 'stats, data and performances, from Inside N17',
    logoSrc: '/spurs-women/InsideN17SpursWomenLogo.jpg',
  },
];

/** Logo for a podcast name, or undefined if it has none. */
export function getPodcastLogoSrc(podcastName: string): string | undefined {
  return PODCAST_FEEDS.find(feed => feed.name === podcastName)?.logoSrc;
}

/** "A (x), B (y) and C (z)" for the home page's podcasts intro. */
export function describePodcastFeeds(feeds: PodcastFeed[] = PODCAST_FEEDS): string {
  const parts = feeds.map(feed => `${feed.name} (${feed.tagline})`);
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}
