import Parser from 'rss-parser';
import { retryWithBackoff } from './retry';

// Exported so tests can run the real parser with the same options.
export const rssParserOptions: Parser.ParserOptions<Record<string, unknown>, Record<string, unknown>> = {
  timeout: 10000, // 10 second timeout for each RSS request
  customFields: {
    // `categoryTags` keeps every raw <category> element. rss-parser fills
    // `categories` itself, but only for RSS 2.0 feeds (as plain strings); Atom
    // feeds, such as Cartilage Free Captain and Blogger, get no categories
    // without this (their <category term="..."/> tags arrive as { $: { term } }).
    // normaliseCategories() reads both.
    item: ['pubDate', 'content', 'contentSnippet', ['category', 'categoryTags', { keepArray: true }]]
  }
};

const parser = new Parser(rssParserOptions);

export interface NewsArticle {
  title: string;
  link: string;
  pubDate: string;
  content: string;
  contentSnippet: string;
  guid: string;
  isoDate: string;
  source?: string;
  isSpursRelated?: boolean;
  categories?: string[];
}

export interface YouTubeVideo {
  title: string;
  link: string;
  pubDate: string;
  videoId: string;
  thumbnail: string;
  description: string;
}

/**
 * How a source's articles are chosen for the Spurs Women news feed.
 * - `all`: dedicated Spurs Women sources; every article is included.
 * - `categories`: articles tagged with any of these categories are included
 *   (case-insensitive); the rest still go through the keyword filter.
 * - `keywords`: only the keyword filter (`matchesKeywordFilter`) applies.
 */
export type NewsIncludeRule =
  | { type: 'all' }
  | { type: 'categories'; categories: string[] }
  | { type: 'keywords' };

export interface NewsSource {
  url: string;
  /** Display name shown on each article, e.g. on NewsCard. */
  name: string;
  include: NewsIncludeRule;
}

/**
 * Every Spurs Women news source: adding one is a single entry here, plus its
 * badge colour in NewsCard's SOURCE_BADGE_CLASSES (a test checks it's there).
 */
export const spursSources: NewsSource[] = [
  { url: 'https://spurswomen.uk/feed/', name: 'Spurs Women Blog', include: { type: 'all' } },
  { url: 'https://veintefutbol.blogspot.com/feeds/posts/default', name: 'Veinte Futbol', include: { type: 'keywords' } },
  {
    url: 'https://spurs-across-the-pond.ghost.io/rss/',
    name: 'Spurs Across the Pond',
    include: { type: 'categories', categories: ["Women's Team"] },
  },
  { url: 'https://feeds.bbci.co.uk/sport/football/womens-super-league/rss.xml', name: 'BBC Sport', include: { type: 'keywords' } },
  { url: 'https://fawslfulltime.co.uk/feed/', name: 'WSL Full-Time', include: { type: 'keywords' } },
  { url: 'https://shekicks.net/feed/', name: 'She Kicks', include: { type: 'keywords' } },
  { url: 'https://www.theguardian.com/football/tottenham-hotspur-women/rss', name: 'The Guardian', include: { type: 'keywords' } },
  {
    url: 'https://cartilagefreecaptain.sbnation.com/rss/index.xml',
    name: 'Cartilage Free Captain',
    include: { type: 'categories', categories: ['Tottenham Hotspur Women'] },
  },
  { url: 'https://girlsontheball.com/feed/', name: 'Girls on the Ball', include: { type: 'keywords' } },
];

/** Lowercased, trimmed, with curly apostrophes made straight, for category matching. */
function normaliseCategoryName(name: string): string {
  return name.trim().toLowerCase().replace(/[‘’]/g, "'");
}

/**
 * Turns the category shapes rss-parser can produce into display strings:
 * RSS 2.0 `<category>text</category>` -> `"text"`, or `{ _: "text", $: {...} }`
 * when the tag has attributes; Atom `<category term="text"/>` -> `{ $: { term } }`.
 * Duplicates (the same tag seen through both fields) are dropped.
 */
export function normaliseCategories(...sources: unknown[]): string[] {
  const names = new Map<string, string>();
  for (const source of sources) {
    if (!Array.isArray(source)) continue;
    for (const category of source) {
      let name: unknown;
      if (typeof category === 'string') {
        name = category;
      } else if (category && typeof category === 'object') {
        const c = category as { _?: unknown; term?: unknown; $?: { term?: unknown } };
        name = c._ ?? c.term ?? c.$?.term;
      }
      if (typeof name === 'string' && name.trim()) {
        const key = normaliseCategoryName(name);
        if (!names.has(key)) names.set(key, name.trim());
      }
    }
  }
  return [...names.values()];
}

// Keyword filter, applied to every source whose rule isn't `all` (and to
// `categories` sources' untagged articles).
const SPURS_KEYWORDS = ['tottenham', 'spurs', 'hotspur', 'n17', 'lilywhite'];

// Names that identify Spurs Women content on general women's football sites.
// These go stale: review them each transfer window.
const SQUAD_NAMES = [
  'martin ho', 'clare hunt', 'signe gaupset', 'hanna wijk', 'matilda nilden', 'toko koga',
  'kirsty hanson', 'alice sombath', 'shekiera martinez', 'victoria pelova', 'olivia holdt',
  'caitlin dijkstra', 'tinka tandberg', 'lisa kop',
];

const WOMENS_KEYWORDS = [
  'women', 'wsl', 'women\'s', 'ladies', 'female', 'barclays women\'s',
  'super league women', 'women\'s super league'
];

// Strong men's indicators to exclude. Word-boundary matched so "women's team"
// doesn't count as "men's team".
const STRONG_MENS_PATTERNS = [
  'men\'s team', 'men\'s squad', 'men\'s side', 'premier league men',
  'male team', 'premier league', 'championship',
  'purchase option', 'de zerbi'
].map(keyword => new RegExp(`\\b${keyword}\\b`, 'i'));

// General content to exclude (open threads, roundups, etc.)
const GENERAL_CONTENT_KEYWORDS = [
  'open thread', 'hoddle of coffee', 'news and links', 'roundup',
  'transfer rumours', 'match preview', 'match report'
];

/**
 * Has a Spurs keyword or squad name AND a women's keyword, and no strong
 * men's indicator or general roundup/open-thread wording, in its title,
 * snippet or content.
 */
function matchesKeywordFilter(article: NewsArticle): boolean {
  const fields = [article.title, article.contentSnippet, article.content];
  const lowered = fields.map(field => field.toLowerCase());
  const containsAny = (keywords: string[]) =>
    keywords.some(keyword => lowered.some(field => field.includes(keyword)));

  return containsAny(SPURS_KEYWORDS.concat(SQUAD_NAMES)) &&
    containsAny(WOMENS_KEYWORDS) &&
    !STRONG_MENS_PATTERNS.some(pattern => fields.some(field => pattern.test(field))) &&
    !containsAny(GENERAL_CONTENT_KEYWORDS);
}

function isIncluded(article: NewsArticle, rule: NewsIncludeRule): boolean {
  if (rule.type === 'all') return true;
  if (rule.type === 'categories') {
    const wanted = rule.categories.map(normaliseCategoryName);
    const tagged = (article.categories ?? []).some(category => wanted.includes(normaliseCategoryName(category)));
    if (tagged) return true;
  }
  return matchesKeywordFilter(article);
}

export async function fetchSpursWomenNews(): Promise<NewsArticle[]> {
  // Fetch all RSS feeds in parallel instead of sequentially
  const feedPromises = spursSources.map(async (source) => {
    try {
      // Add timeout to prevent hanging, retried with backoff on transient
      // failures (a fresh 8s timeout window per attempt) before this source
      // is given up on for this fetch.
      const feed = await retryWithBackoff(() => {
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error('RSS fetch timeout')), 8000)
        );
        return Promise.race([parser.parseURL(source.url), timeoutPromise]);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      }) as any;

      // Check if the feed is valid RSS
      if (!feed.items || feed.items.length === 0) {
        console.error(`Invalid or empty RSS feed from ${source.url}`);
        return [];
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const articles: NewsArticle[] = feed.items.map((item: any) => ({
        title: item.title || '',
        link: item.link || '',
        pubDate: item.pubDate || '',
        content: item.content || '',
        contentSnippet: item.contentSnippet || '',
        guid: item.guid || '',
        isoDate: item.isoDate || '',
        source: source.name,
        categories: normaliseCategories(item.categories, item.categoryTags)
      }));

      // Filter for Spurs women's content only
      return articles.filter(article => isIncluded(article, source.include));
    } catch (error) {
      console.error(`Error fetching from ${source.url}:`, error);
      return [];
    }
  });

  // Wait for all feeds to complete in parallel
  const allArticlesArrays = await Promise.all(feedPromises);
  const spursWomenNews = allArticlesArrays.flat();

  // Sort by date (newest first) and limit to 20 to include more content
  return spursWomenNews
    .sort((a, b) => new Date(b.isoDate).getTime() - new Date(a.isoDate).getTime())
    .slice(0, 20);
}

export async function fetchSpursWomenVideos(): Promise<YouTubeVideo[]> {
  // Only keep the working YouTube channel
  const channelUrls = [
    'https://www.youtube.com/feeds/videos.xml?channel_id=UCMl-nJrOKm3oRJprlb27Ptw'
  ];

  // Fetch videos from the working channel
  const videoPromises = channelUrls.map(async (channelUrl) => {
    try {
      const feed = await retryWithBackoff(() => parser.parseURL(channelUrl));

      if (!feed.items || feed.items.length === 0) {
        return null;
      }

      const videos = feed.items.slice(0, 6).map(item => {
        // Extract video ID from different YouTube URL formats
        let videoId = '';
        if (item.link) {
          videoId = item.link.match(/v=([^&]+)/)?.[1] || 
                   item.link.match(/\.be\/([^?]+)/)?.[1] ||
                   item.link.match(/\/shorts\/([^?]+)/)?.[1] || '';
        }
        
        return {
          title: item.title || '',
          link: item.link || '',
          pubDate: item.pubDate || '',
          videoId: videoId,
          thumbnail: videoId ? `https://img.youtube.com/vi/${videoId}/mqdefault.jpg` : '',
          description: item.content || item.contentSnippet || ''
        };
      });

      return videos;
    } catch (error) {
      console.warn(`Failed to fetch from ${channelUrl}:`, error instanceof Error ? error.message : 'Unknown error');
      return null;
    }
  });

  // Wait for all requests and return the first successful result
  const results = await Promise.all(videoPromises);
  const successfulResult = results.find(result => result !== null);

  if (successfulResult) {
    return successfulResult;
  }

  console.error('All YouTube channel URLs failed');
  return [];
}