import fs from 'fs';
import path from 'path';
import { PODCAST_FEEDS, describePodcastFeeds, getPodcastLogoSrc } from '../podcast-feeds';

describe('PODCAST_FEEDS', () => {
  it('gives every feed a unique name and RSS URL', () => {
    expect(new Set(PODCAST_FEEDS.map((feed) => feed.name)).size).toBe(PODCAST_FEEDS.length);
    expect(new Set(PODCAST_FEEDS.map((feed) => feed.rssUrl)).size).toBe(PODCAST_FEEDS.length);
  });

  it('gives every feed a show link, fallback description and tagline', () => {
    for (const feed of PODCAST_FEEDS) {
      expect(feed.latestEpisodeUrl).toMatch(/^https:\/\//);
      expect(feed.fallbackDescription.trim().length).toBeGreaterThan(0);
      expect(feed.tagline.trim().length).toBeGreaterThan(0);
    }
  });

  it('only sets an Acast show slug on Acast feeds', () => {
    for (const feed of PODCAST_FEEDS.filter((feed) => feed.acastShowSlug)) {
      expect(feed.rssUrl).toContain('acast.com');
    }
  });

  it('points every logo at a file that exists under public/', () => {
    for (const feed of PODCAST_FEEDS.filter((feed) => feed.logoSrc)) {
      expect(fs.existsSync(path.join(process.cwd(), 'public', feed.logoSrc!))).toBe(true);
    }
  });
});

describe('getPodcastLogoSrc', () => {
  it('returns the configured logo, or undefined for a podcast without one', () => {
    expect(getPodcastLogoSrc('N17 Women')).toBe('/spurs-women/N17WomenLogo.jpg');
    expect(getPodcastLogoSrc('Inside N17: Spurs Women')).toBe('/spurs-women/InsideN17SpursWomenLogo.jpg');
    expect(getPodcastLogoSrc('Unknown')).toBeUndefined();
  });
});

describe('describePodcastFeeds', () => {
  it('lists every configured podcast with its tagline', () => {
    expect(describePodcastFeeds()).toBe(
      'N17 Women (dedicated Spurs Women podcast), Hometown Glory (Spurs culture) and ' +
        'Inside N17: Spurs Women (stats, data and performances, from Inside N17)'
    );
  });

  it('handles one feed or none', () => {
    expect(describePodcastFeeds([PODCAST_FEEDS[0]])).toBe('N17 Women (dedicated Spurs Women podcast)');
    expect(describePodcastFeeds([])).toBe('');
  });
});
