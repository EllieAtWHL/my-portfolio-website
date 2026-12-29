jest.mock('rss-parser', () => {
  return jest.fn().mockImplementation(() => ({
    parseURL: jest.fn(),
  }));
});

import Parser from 'rss-parser';
import { fetchSpursWomenNews, fetchSpursWomenVideos, normaliseCategories } from '../rss';
import { DEFAULT_SOURCE_BADGE, getSourceBadgeClass, spursSources } from '../news-sources';

// src/lib/rss.ts instantiates `new Parser(...)` exactly once at module load
// time, so the single mocked instance (and its parseURL jest.fn()) can be
// recovered from the mock constructor's recorded results.
const MockedParser = Parser as unknown as jest.Mock;
const mockParseURL = MockedParser.mock.results[0].value.parseURL as jest.Mock;

// spursSources order (from src/lib/news-sources.ts), used to target parseURL calls by index:
// 0: spurswomen.uk (Spurs Women Blog - always included)
// 1: veintefutbol
// 2: spurs-across-the-pond
// 3: bbc
// 4: fawslfulltime
// 5: shekicks
// 6: theguardian
// 7: cartilagefreecaptain (CFC)
// 8: girlsontheball
// 9: tottenhamhotspur.com (the club's all-teams feed, `club` rule)

function emptyFeed() {
  return { items: [] };
}

describe('fetchSpursWomenNews', () => {
  beforeEach(() => {
    mockParseURL.mockReset();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('includes every article from the dedicated Spurs Women Blog source unconditionally', async () => {
    mockParseURL.mockImplementation(async (url: string) => {
      if (url.includes('spurswomen')) {
        return {
          items: [
            {
              title: 'Totally unrelated title',
              link: 'https://spurswomen.uk/a',
              pubDate: '2026-01-01',
              content: 'no keywords here at all',
              contentSnippet: 'no keywords here at all',
              guid: 'a',
              isoDate: '2026-01-01T00:00:00Z',
            },
          ],
        };
      }
      return emptyFeed();
    });

    const result = await fetchSpursWomenNews();

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      title: 'Totally unrelated title',
      source: 'Spurs Women Blog',
    });
  });

  it('includes Cartilage Free Captain articles categorised "Tottenham Hotspur Women" even without women\'s keywords in the text', async () => {
    mockParseURL.mockImplementation(async (url: string) => {
      if (url.includes('cartilagefreecaptain')) {
        return {
          items: [
            {
              title: 'Match report',
              link: 'https://cartilagefreecaptain.sbnation.com/a',
              pubDate: '2026-01-01',
              content: 'general content',
              contentSnippet: 'general content',
              guid: 'cfc-a',
              isoDate: '2026-01-01T00:00:00Z',
              // CFC's feed is Atom: rss-parser leaves `categories` unset and the
              // raw <category term="..."/> tags arrive in `categoryTags`.
              categoryTags: [
                { $: { scheme: 'https://cartilagefreecaptain.sbnation.com', term: 'Tottenham Hotspur Women' } },
              ],
            },
          ],
        };
      }
      return emptyFeed();
    });

    const result = await fetchSpursWomenNews();

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ source: 'Cartilage Free Captain', title: 'Match report' });
  });

  it('excludes a Cartilage Free Captain article without the Tottenham Hotspur Women category, even if the title mentions Spurs', async () => {
    mockParseURL.mockImplementation(async (url: string) => {
      if (url.includes('cartilagefreecaptain')) {
        return {
          items: [
            {
              title: 'Tottenham transfer news',
              link: 'https://cartilagefreecaptain.sbnation.com/b',
              pubDate: '2026-01-01',
              content: "transfer rumours about the men's team",
              contentSnippet: 'transfer rumours',
              guid: 'cfc-b',
              isoDate: '2026-01-01T00:00:00Z',
              categoryTags: [{ $: { scheme: 'https://cartilagefreecaptain.sbnation.com', term: 'Tottenham Hotspur' } }],
            },
          ],
        };
      }
      return emptyFeed();
    });

    const result = await fetchSpursWomenNews();

    expect(result).toHaveLength(0);
  });

  it('includes Spurs Across the Pond articles categorised "Women\'s Team" from the plain-string RSS categories', async () => {
    mockParseURL.mockImplementation(async (url: string) => {
      if (url.includes('spurs-across-the-pond')) {
        return {
          items: [
            {
              title: 'Respectable Again',
              link: 'https://spurs-across-the-pond.ghost.io/a',
              pubDate: '2026-01-01',
              content: 'general content',
              contentSnippet: 'general content',
              guid: 'satp-a',
              isoDate: '2026-01-01T00:00:00Z',
              // RSS 2.0: rss-parser gives plain strings in both fields.
              categories: ["Men's Team", "Women's Team", 'News'],
              categoryTags: ["Men's Team", "Women's Team", 'News'],
            },
          ],
        };
      }
      return emptyFeed();
    });

    const result = await fetchSpursWomenNews();

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ source: 'Spurs Across the Pond', title: 'Respectable Again' });
    expect(result[0].categories).toEqual(["Men's Team", "Women's Team", 'News']);
  });

  it('matches include categories case-insensitively, with curly apostrophes, and from the attributed { _ } shape', async () => {
    mockParseURL.mockImplementation(async (url: string) => {
      if (url.includes('spurs-across-the-pond')) {
        return {
          items: [
            {
              title: 'Curly apostrophe',
              link: 'https://spurs-across-the-pond.ghost.io/b',
              pubDate: '2026-01-01',
              content: '',
              contentSnippet: '',
              guid: 'satp-b',
              isoDate: '2026-01-02T00:00:00Z',
              categories: ['WOMEN\u2019S TEAM'],
            },
            {
              title: 'Attributed category',
              link: 'https://spurs-across-the-pond.ghost.io/c',
              pubDate: '2026-01-01',
              content: '',
              contentSnippet: '',
              guid: 'satp-c',
              isoDate: '2026-01-01T00:00:00Z',
              categories: [{ _: "Women's Team", $: { domain: 'x' } }],
            },
          ],
        };
      }
      return emptyFeed();
    });

    const result = await fetchSpursWomenNews();

    expect(result.map((article) => article.title)).toEqual(['Curly apostrophe', 'Attributed category']);
  });

  it("still runs the keyword filter on a category source's untagged articles", async () => {
    mockParseURL.mockImplementation(async (url: string) => {
      if (url.includes('spurs-across-the-pond')) {
        return {
          items: [
            {
              title: 'Tottenham Hotspur Women win in the WSL',
              link: 'https://spurs-across-the-pond.ghost.io/d',
              pubDate: '2026-01-01',
              content: 'a big win',
              contentSnippet: 'a big win',
              guid: 'satp-d',
              isoDate: '2026-01-02T00:00:00Z',
              categories: ['News'],
            },
            {
              title: 'Disappointing Derby',
              link: 'https://spurs-across-the-pond.ghost.io/e',
              pubDate: '2026-01-01',
              content: 'the men drew again',
              contentSnippet: 'the men drew again',
              guid: 'satp-e',
              isoDate: '2026-01-01T00:00:00Z',
              categories: ["Men's Team"],
            },
          ],
        };
      }
      return emptyFeed();
    });

    const result = await fetchSpursWomenNews();

    expect(result.map((article) => article.title)).toEqual(['Tottenham Hotspur Women win in the WSL']);
  });

  it("includes a generic source article that has both Spurs and women's keywords and no exclusion keywords", async () => {
    mockParseURL.mockImplementation(async (url: string) => {
      if (url.includes('bbci.co.uk')) {
        return {
          items: [
            {
              title: 'Tottenham Hotspur Women beat Arsenal in WSL clash',
              link: 'https://bbc.co.uk/a',
              pubDate: '2026-01-01',
              content: 'A great win for the Lilywhites in the Womens Super League',
              contentSnippet: 'A great win for the Lilywhites in the Womens Super League',
              guid: 'bbc-a',
              isoDate: '2026-01-02T00:00:00Z',
            },
          ],
        };
      }
      return emptyFeed();
    });

    const result = await fetchSpursWomenNews();

    expect(result).toHaveLength(1);
    expect(result[0].source).toBe('BBC Sport');
  });

  it("excludes a generic source article that has Spurs keywords but no women's keywords", async () => {
    mockParseURL.mockImplementation(async (url: string) => {
      if (url.includes('bbci.co.uk')) {
        return {
          items: [
            {
              title: 'Tottenham Hotspur beat Arsenal',
              link: 'https://bbc.co.uk/b',
              pubDate: '2026-01-01',
              content: 'A great win for the Lilywhites',
              contentSnippet: 'A great win for the Lilywhites',
              guid: 'bbc-b',
              isoDate: '2026-01-01T00:00:00Z',
            },
          ],
        };
      }
      return emptyFeed();
    });

    const result = await fetchSpursWomenNews();

    expect(result).toHaveLength(0);
  });

  it("excludes a generic source article with Spurs + women's keywords when a strong men's indicator is also present", async () => {
    mockParseURL.mockImplementation(async (url: string) => {
      if (url.includes('theguardian')) {
        return {
          items: [
            {
              title: "Tottenham Hotspur Women and the men's team news roundup",
              link: 'https://theguardian.com/a',
              pubDate: '2026-01-01',
              content: "Meanwhile the men's team also played in the premier league",
              contentSnippet: "Meanwhile the men's team also played in the premier league",
              guid: 'gdn-a',
              isoDate: '2026-01-01T00:00:00Z',
            },
          ],
        };
      }
      return emptyFeed();
    });

    const result = await fetchSpursWomenNews();

    expect(result).toHaveLength(0);
  });

  it("excludes a generic source article with Spurs + women's keywords when it matches general roundup/open-thread content", async () => {
    mockParseURL.mockImplementation(async (url: string) => {
      if (url.includes('shekicks')) {
        return {
          items: [
            {
              title: 'Open thread: Tottenham Hotspur Women WSL news and links',
              link: 'https://shekicks.net/a',
              pubDate: '2026-01-01',
              content: 'roundup of the week',
              contentSnippet: 'roundup of the week',
              guid: 'sk-a',
              isoDate: '2026-01-01T00:00:00Z',
            },
          ],
        };
      }
      return emptyFeed();
    });

    const result = await fetchSpursWomenNews();

    expect(result).toHaveLength(0);
  });

  it('does not false-positive-exclude "women\'s team" as a men\'s-team match via word-boundary matching', async () => {
    mockParseURL.mockImplementation(async (url: string) => {
      if (url.includes('shekicks')) {
        return {
          items: [
            {
              title: "Tottenham Hotspur women's team WSL preview",
              link: 'https://shekicks.net/b',
              pubDate: '2026-01-01',
              content: 'The Lilywhites womens team look ahead to their next match',
              contentSnippet: 'The Lilywhites womens team look ahead to their next match',
              guid: 'sk-b',
              isoDate: '2026-01-02T00:00:00Z',
            },
          ],
        };
      }
      return emptyFeed();
    });

    const result = await fetchSpursWomenNews();

    expect(result).toHaveLength(1);
  });

  it('treats an empty-items feed as invalid and logs an error, contributing zero articles', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    mockParseURL.mockResolvedValue(emptyFeed());

    const result = await fetchSpursWomenNews();

    expect(result).toEqual([]);
    expect(errorSpy).toHaveBeenCalled();
  });

  it('treats a feed with no items property the same as an empty feed, without throwing', async () => {
    mockParseURL.mockImplementation(async (url: string) => {
      if (url.includes('spurswomen')) {
        return {}; // no `.items` at all
      }
      return emptyFeed();
    });

    const result = await fetchSpursWomenNews();

    expect(result).toEqual([]);
  });

  it('does not fail the whole batch when one feed source throws - other sources still contribute', async () => {
    mockParseURL.mockImplementation(async (url: string) => {
      if (url.includes('spurswomen')) {
        throw new Error('feed down');
      }
      if (url.includes('bbci.co.uk')) {
        return {
          items: [
            {
              title: 'Tottenham Hotspur Women beat Chelsea in the WSL',
              link: 'https://bbc.co.uk/c',
              pubDate: '2026-01-01',
              content: 'a dominant away win',
              contentSnippet: 'a dominant away win',
              guid: 'bbc-c',
              isoDate: '2026-01-01T00:00:00Z',
            },
          ],
        };
      }
      return emptyFeed();
    });

    const result = await fetchSpursWomenNews();

    expect(result).toHaveLength(1);
    expect(result[0].source).toBe('BBC Sport');
  });

  it('retries a source up to 3 times on transient failure before giving up on it', async () => {
    jest.useFakeTimers();
    try {
      mockParseURL.mockImplementation(async (url: string) => {
        if (url.includes('spurswomen')) {
          throw new Error('feed down');
        }
        return emptyFeed();
      });

      const promise = fetchSpursWomenNews();

      // Let each source's first attempt (and the failing source's two
      // retries) settle - no real waiting, since retryWithBackoff's only
      // real timer is its own backoff delay between attempts.
      await jest.advanceTimersByTimeAsync(300);
      await jest.advanceTimersByTimeAsync(600);
      await promise;

      const spurswomenCalls = mockParseURL.mock.calls.filter(([url]) => url.includes('spurswomen'));
      expect(spurswomenCalls).toHaveLength(3);
    } finally {
      jest.useRealTimers();
    }
  });

  it('sorts included articles newest first by isoDate and caps the result at 20', async () => {
    mockParseURL.mockImplementation(async (url: string) => {
      if (url.includes('spurswomen')) {
        return {
          items: Array.from({ length: 25 }, (_, i) => ({
            title: `Article ${i}`,
            link: `https://spurswomen.uk/${i}`,
            pubDate: '2026-01-01',
            content: '',
            contentSnippet: '',
            guid: `sw-${i}`,
            // staggered dates, article 0 is oldest, article 24 is newest
            isoDate: new Date(2026, 0, 1 + i).toISOString(),
          })),
        };
      }
      return emptyFeed();
    });

    const result = await fetchSpursWomenNews();

    expect(result).toHaveLength(20);
    expect(result[0].title).toBe('Article 24');
    expect(result[19].title).toBe('Article 5');
  });
});

describe('fetchSpursWomenNews - the club feed (tottenhamhotspur.com)', () => {
  const squad = [
    { firstName: 'Julie', lastName: 'Blakstad' },
    { firstName: 'Clare', lastName: 'Hunt' },
    { firstName: 'Matilda', lastName: 'Nildén' },
  ];

  function clubItem(overrides: Record<string, string>) {
    return {
      title: '',
      link: '/news/1/item',
      pubDate: '',
      content: '',
      contentSnippet: 'A club news story.',
      guid: overrides.link ?? overrides.title,
      isoDate: '2026-12-01T12:00:00Z',
      ...overrides,
    };
  }

  function serveClubFeed(items: ReturnType<typeof clubItem>[]) {
    mockParseURL.mockImplementation(async (url: string) =>
      url.includes('tottenhamhotspur.com') ? { items } : emptyFeed()
    );
  }

  beforeEach(() => {
    mockParseURL.mockReset();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('includes an article with the spurs-women slug and makes its relative link absolute', async () => {
    serveClubFeed([
      clubItem({
        title: 'Confirmed line-ups | Spurs vs Leicester, Players Cup',
        link: '/news/123/spurs-women-confirmed-line-ups',
      }),
    ]);

    const result = await fetchSpursWomenNews({ squad });

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      source: 'Tottenham Hotspur',
      link: 'https://www.tottenhamhotspur.com/news/123/spurs-women-confirmed-line-ups',
    });
  });

  it('includes an article without the slug that names a squad member in full', async () => {
    serveClubFeed([
      clubItem({
        title: 'Blakstad assigned Legacy Number',
        contentSnippet: 'Julie Blakstad has been assigned her Legacy Number.',
        link: '/news/2/legacy-number',
      }),
    ]);

    expect(await fetchSpursWomenNews({ squad })).toHaveLength(1);
  });

  it("includes a surname-only article when it has women's wording", async () => {
    serveClubFeed([clubItem({ title: 'Blakstad up for WSL Goal of the Month', link: '/news/2/goal' })]);

    expect(await fetchSpursWomenNews({ squad })).toHaveLength(1);
  });

  it("excludes a surname-only article without women's wording, since men's players can share it", async () => {
    serveClubFeed([
      clubItem({
        title: 'Spence: We go again against Chelsea',
        contentSnippet: 'The full-back looks ahead.',
        link: '/news/2/spence',
      }),
    ]);

    expect(await fetchSpursWomenNews({ squad: [...squad, { firstName: 'Drew', lastName: 'Spence' }] })).toEqual([]);
  });

  it('matches names whatever the accents, and in the snippet as well as the title', async () => {
    serveClubFeed([
      clubItem({
        title: 'Squad depth',
        contentSnippet: 'Matilda Nilden on the importance of rotation.',
        link: '/news/3/a',
      }),
    ]);

    expect(await fetchSpursWomenNews({ squad })).toHaveLength(1);
  });

  it('only matches a surname that is also an ordinary word when it is capitalised as a name', async () => {
    serveClubFeed([
      clubItem({
        title: 'The hunt for WSL silverware',
        contentSnippet: 'The squad trained on Monday.',
        link: '/news/4/a',
      }),
      clubItem({ title: 'Hunt back in WSL training', link: '/news/5/b' }),
    ]);

    const result = await fetchSpursWomenNews({ squad });

    expect(result.map((article) => article.title)).toEqual(['Hunt back in WSL training']);
  });

  it("does not match a men's or academy article, even when it names a squad member", async () => {
    serveClubFeed([
      clubItem({ title: 'Travel information | Spurs v Ipswich Town, Premier League', link: '/news/6/a' }),
      clubItem({ title: 'Gallery: Under-18s in training', contentSnippet: 'Blakstad watched on.', link: '/news/7/b' }),
      clubItem({ title: 'Hunt joins the Academy coaching team', link: '/news/8/c' }),
      clubItem({ title: 'Men’s players deliver Christmas gifts', contentSnippet: 'With Blakstad.', link: '/news/9/d' }),
      clubItem({ title: 'FPL | Blakstad-style differentials', link: '/news/10/e' }),
    ]);

    expect(await fetchSpursWomenNews({ squad })).toEqual([]);
  });

  it("does not treat women's as men's", async () => {
    serveClubFeed([clubItem({ title: "Blakstad up for Women's Super League award", link: '/news/11/a' })]);

    expect(await fetchSpursWomenNews({ squad })).toHaveLength(1);
  });

  it('drops CMS pages with no snippet, even with the slug', async () => {
    serveClubFeed([
      clubItem({ title: 'June 2026', contentSnippet: '', link: '/news/12/spurs-women-june-2026' }),
      clubItem({ title: 'Season Ticket Finance Options - Static Article', contentSnippet: '', link: '/news/13/a' }),
      clubItem({ title: 'Terms and Conditions', contentSnippet: '', link: '/news/14/spurs-women-terms' }),
    ]);

    expect(await fetchSpursWomenNews({ squad })).toEqual([]);
  });

  it('uses the fallback squad when none is supplied', async () => {
    serveClubFeed([clubItem({ title: 'Victoria Pelova returns from injury', link: '/news/15/a' })]);

    expect(await fetchSpursWomenNews()).toHaveLength(1);
    expect(await fetchSpursWomenNews({ squad: [] })).toHaveLength(1);
  });

  it('always matches staff, who are not in the squad list', async () => {
    serveClubFeed([
      clubItem({
        title: "'You need everyone' | Ho on squad depth",
        contentSnippet: 'Martin Ho on the importance of the whole group.',
        link: '/news/16/a',
      }),
    ]);

    expect(await fetchSpursWomenNews({ squad })).toHaveLength(1);
  });

  it('still returns the other sources when the club feed fails', async () => {
    mockParseURL.mockImplementation(async (url: string) => {
      if (url.includes('tottenhamhotspur.com')) throw new Error('feed down');
      if (url.includes('spurswomen')) {
        return { items: [clubItem({ title: 'Blog post', link: 'https://spurswomen.uk/a' })] };
      }
      return emptyFeed();
    });

    const result = await fetchSpursWomenNews({ squad });

    expect(result.map((article) => article.source)).toEqual(['Spurs Women Blog']);
  });

  it("doesn't let a squad member with no first name substring-match on the keyword sources", async () => {
    mockParseURL.mockImplementation(async (url: string) =>
      url.includes('bbci.co.uk')
        ? { items: [clubItem({ title: "Nazareth's WSL hopes", link: 'https://bbc.co.uk/a' })] }
        : emptyFeed()
    );

    expect(await fetchSpursWomenNews({ squad: [{ firstName: null, lastName: 'Naz' }] })).toEqual([]);
  });

  it('sorts a newer club article ahead of an older blog post', async () => {
    mockParseURL.mockImplementation(async (url: string) => {
      if (url.includes('tottenhamhotspur.com')) {
        return {
          items: [clubItem({ title: 'Club news', link: '/news/17/spurs-women-a', isoDate: '2026-12-02T00:00:00Z' })],
        };
      }
      if (url.includes('spurswomen')) {
        return {
          items: [clubItem({ title: 'Blog post', link: 'https://spurswomen.uk/a', isoDate: '2026-12-01T00:00:00Z' })],
        };
      }
      return emptyFeed();
    });

    const result = await fetchSpursWomenNews({ squad });

    expect(result.map((article) => article.title)).toEqual(['Club news', 'Blog post']);
  });

  it('leaves absolute links alone and blanks a missing one', async () => {
    serveClubFeed([
      clubItem({ title: 'A', link: 'https://www.tottenhamhotspur.com/news/18/spurs-women-a' }),
      { ...clubItem({ title: 'Julie Blakstad B' }), link: undefined as unknown as string },
    ]);

    const result = await fetchSpursWomenNews({ squad });

    expect(result.map((article) => article.link).sort()).toEqual([
      '',
      'https://www.tottenhamhotspur.com/news/18/spurs-women-a',
    ]);
  });
});

describe('normaliseCategories', () => {
  it('reads plain strings, the attributed { _ } shape and Atom { $: { term } } tags', () => {
    expect(
      normaliseCategories(
        ['News', { _: "Women's Team", $: { domain: 'x' } }],
        [{ $: { scheme: 'https://example.com', term: 'Tottenham Hotspur Women' } }]
      )
    ).toEqual(['News', "Women's Team", 'Tottenham Hotspur Women']);
  });

  it('drops duplicates across both fields, ignoring case and apostrophe style', () => {
    expect(normaliseCategories(["Women's Team", 'News'], ['women\u2019s team', 'News'])).toEqual([
      "Women's Team",
      'News',
    ]);
  });

  it('returns an empty array for missing, non-array or unrecognised input', () => {
    expect(normaliseCategories(undefined, null, 'News', [42, {}, '  ', { $: {} }])).toEqual([]);
  });
});

describe('spursSources', () => {
  it('gives every source a unique url and display name', () => {
    expect(new Set(spursSources.map((source) => source.url)).size).toBe(spursSources.length);
    expect(new Set(spursSources.map((source) => source.name)).size).toBe(spursSources.length);
    expect(spursSources.every((source) => source.name.trim().length > 0)).toBe(true);
  });

  it('gives every source a badge colour', () => {
    const missing = spursSources.filter((source) => source.badgeClass.trim().length === 0).map((source) => source.name);
    expect(missing).toEqual([]);
  });

  it('looks up badge colours by source name, falling back to the default', () => {
    expect(getSourceBadgeClass('Spurs Across the Pond')).toBe('bg-sky-400 text-black');
    expect(getSourceBadgeClass('Unknown Source')).toBe(DEFAULT_SOURCE_BADGE);
  });

  it("gives the club source its own white-on-navy badge from the section's CSS variables", () => {
    expect(getSourceBadgeClass('Tottenham Hotspur')).toBe('bg-[var(--spurs-text)] text-[var(--spurs-bg)]');
  });

  it('gives every category rule at least one category', () => {
    for (const source of spursSources) {
      if (source.include.type === 'categories') {
        expect(source.include.categories.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('fetchSpursWomenVideos', () => {
  beforeEach(() => {
    mockParseURL.mockReset();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('extracts a videoId from a watch?v= link and builds a thumbnail URL', async () => {
    mockParseURL.mockResolvedValue({
      items: [
        {
          title: 'Highlights',
          link: 'https://www.youtube.com/watch?v=abc123XYZ',
          pubDate: '2026-01-01',
          content: 'desc',
        },
      ],
    });

    const result = await fetchSpursWomenVideos();

    expect(result).toEqual([
      {
        title: 'Highlights',
        link: 'https://www.youtube.com/watch?v=abc123XYZ',
        pubDate: '2026-01-01',
        videoId: 'abc123XYZ',
        thumbnail: 'https://img.youtube.com/vi/abc123XYZ/mqdefault.jpg',
        description: 'desc',
      },
    ]);
  });

  it('extracts a videoId from a youtu.be short link', async () => {
    mockParseURL.mockResolvedValue({
      items: [{ title: 'Short', link: 'https://youtu.be/short123', pubDate: '2026-01-01' }],
    });

    const result = await fetchSpursWomenVideos();

    expect(result[0].videoId).toBe('short123');
    expect(result[0].thumbnail).toBe('https://img.youtube.com/vi/short123/mqdefault.jpg');
  });

  it('extracts a videoId from a /shorts/ link', async () => {
    mockParseURL.mockResolvedValue({
      items: [{ title: 'A Short', link: 'https://www.youtube.com/shorts/shortabc', pubDate: '2026-01-01' }],
    });

    const result = await fetchSpursWomenVideos();

    expect(result[0].videoId).toBe('shortabc');
  });

  it('falls back to an empty videoId/thumbnail when the link has no recognisable id', async () => {
    mockParseURL.mockResolvedValue({
      items: [{ title: 'No id', link: 'https://example.com/video', pubDate: '2026-01-01' }],
    });

    const result = await fetchSpursWomenVideos();

    expect(result[0].videoId).toBe('');
    expect(result[0].thumbnail).toBe('');
  });

  it('limits results to the first 6 items from the feed', async () => {
    mockParseURL.mockResolvedValue({
      items: Array.from({ length: 10 }, (_, i) => ({
        title: `Video ${i}`,
        link: `https://youtu.be/vid${i}`,
        pubDate: '2026-01-01',
      })),
    });

    const result = await fetchSpursWomenVideos();

    expect(result).toHaveLength(6);
    expect(result[0].title).toBe('Video 0');
    expect(result[5].title).toBe('Video 5');
  });

  it('returns an empty array when the only channel fails', async () => {
    mockParseURL.mockRejectedValue(new Error('channel down'));

    const result = await fetchSpursWomenVideos();

    expect(result).toEqual([]);
  });

  it('returns an empty array when the feed has no items', async () => {
    mockParseURL.mockResolvedValue(emptyFeed());

    const result = await fetchSpursWomenVideos();

    expect(result).toEqual([]);
  });

  it('uses contentSnippet as the description fallback when content is absent', async () => {
    mockParseURL.mockResolvedValue({
      items: [
        {
          title: 'Snippet Video',
          link: 'https://youtu.be/snippetvid',
          pubDate: '2026-01-01',
          contentSnippet: 'snippet text',
        },
      ],
    });

    const result = await fetchSpursWomenVideos();

    expect(result[0].description).toBe('snippet text');
  });
});
