import Parser from 'rss-parser';
import { retryWithBackoff } from './retry';
import { spursSources, type NewsIncludeRule } from './news-sources';

// Exported so tests can run the real parser with the same options.
export const rssParserOptions: Parser.ParserOptions<Record<string, unknown>, Record<string, unknown>> = {
  timeout: 10000, // 10 second timeout for each RSS request
  customFields: {
    // `categoryTags` keeps every raw <category> element. rss-parser fills
    // `categories` itself, but only for RSS 2.0 feeds (as plain strings); Atom
    // feeds, such as Cartilage Free Captain and Blogger, get no categories
    // without this (their <category term="..."/> tags arrive as { $: { term } }).
    // normaliseCategories() reads both.
    item: ['pubDate', 'content', 'contentSnippet', ['category', 'categoryTags', { keepArray: true }]],
  },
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

/** A current squad member, as fetchSpursWomenNews' caller supplies it. */
export interface SquadMember {
  firstName: string | null;
  lastName: string;
}

// Staff aren't in the players table, so they're always added to the squad.
const STAFF: SquadMember[] = [{ firstName: 'Martin', lastName: 'Ho' }];

// Fallback squad, used only when the caller can't supply the current one (the
// players query failed). It goes stale, so the live squad is preferred.
// Last refreshed from the players table on 29 Dec 2026.
const FALLBACK_SQUAD: SquadMember[] = [
  { firstName: 'Alice', lastName: 'Sombath' },
  { firstName: 'Amanda', lastName: 'Nildén' },
  { firstName: 'Araya', lastName: 'Dennis' },
  { firstName: 'Caitlin', lastName: 'Dijkstra' },
  { firstName: 'Clare', lastName: 'Hunt' },
  { firstName: 'Drew', lastName: 'Spence' },
  { firstName: 'Ella', lastName: 'Morris' },
  { firstName: 'Erin', lastName: 'Radbourne' },
  { firstName: 'Eveliina', lastName: 'Summanen' },
  { firstName: 'Hanna', lastName: 'Wijk' },
  { firstName: 'Jessica', lastName: 'Naz' },
  { firstName: 'Jhanaie', lastName: 'Dezire-Pierre' },
  { firstName: 'Julie', lastName: 'Blakstad' },
  { firstName: 'Kirsty', lastName: 'Hanson' },
  { firstName: 'Lauren', lastName: 'Davidson' },
  { firstName: 'Lenna', lastName: 'Gunning-Williams' },
  { firstName: 'Lize', lastName: 'Kop' },
  { firstName: 'Maite', lastName: 'Oroz' },
  { firstName: 'Matilda', lastName: 'Nildén' },
  { firstName: 'Matilda', lastName: 'Vinberg' },
  { firstName: 'Olga', lastName: 'Ahtinen' },
  { firstName: 'Olivia', lastName: 'Holdt' },
  { firstName: 'Selma', lastName: 'Panengstuen' },
  { firstName: 'Shekiera', lastName: 'Martinez' },
  { firstName: 'Signe', lastName: 'Gaupset' },
  { firstName: 'Sophie', lastName: 'Jackson' },
  { firstName: 'Tinka', lastName: 'Tandberg' },
  { firstName: 'Tōko', lastName: 'Koga' },
  { firstName: 'Victoria', lastName: 'Pelova' },
];

/** Strips accents so "Nildén" and "Nilden" match, and straightens apostrophes. */
function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[‘’]/g, "'");
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Matches `word` as a whole word: no letter or digit directly either side. */
function wholeWord(word: string, flags = 'u'): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(word)}(?![\\p{L}\\p{N}])`, flags);
}

/** The squad, prepared once per fetch for both filters. */
interface SquadMatchers {
  /** Lowercased, folded full names for the keyword filter. */
  fullNames: string[];
  /** Whole-word full-name patterns for the club feed, matched on lowercased text. */
  fullNamePatterns: RegExp[];
  /** Case-sensitive surname patterns for the club feed, e.g. /Blakstad/. */
  surnames: RegExp[];
}

function buildSquadMatchers(squad: SquadMember[]): SquadMatchers {
  const members = [...squad, ...STAFF].filter((member) => member.lastName.trim());
  // A member with no first name has no full name: a bare surname here would be
  // substring-matched by the keyword filter ("naz" in "Nazareth").
  const fullNames = [
    ...new Set(
      members
        .filter((member) => member.firstName?.trim())
        .map((member) => fold(`${member.firstName!.trim()} ${member.lastName.trim()}`.toLowerCase()))
    ),
  ];
  return {
    fullNames,
    fullNamePatterns: fullNames.map((name) => wholeWord(name)),
    // Case-sensitive so a surname that's also an ordinary word ("Hunt") only
    // matches when capitalised, as a name.
    surnames: [...new Set(members.map((member) => fold(member.lastName.trim())))].map((surname) => wholeWord(surname)),
  };
}

const WOMENS_KEYWORDS = [
  'women',
  'wsl',
  "women's",
  'ladies',
  'female',
  "barclays women's",
  'super league women',
  "women's super league",
];

// Strong men's indicators to exclude. Word-boundary matched so "women's team"
// doesn't count as "men's team".
const STRONG_MENS_PATTERNS = [
  "men's team",
  "men's squad",
  "men's side",
  'premier league men',
  'male team',
  'premier league',
  'championship',
  'purchase option',
  'de zerbi',
].map((keyword) => new RegExp(`\\b${keyword}\\b`, 'i'));

// General content to exclude (open threads, roundups, etc.)
const GENERAL_CONTENT_KEYWORDS = [
  'open thread',
  'hoddle of coffee',
  'news and links',
  'roundup',
  'transfer rumours',
  'match preview',
  'match report',
];

/**
 * Has a Spurs keyword or squad name AND a women's keyword, and no strong
 * men's indicator or general roundup/open-thread wording, in its title,
 * snippet or content.
 */
function matchesKeywordFilter(article: NewsArticle, squad: SquadMatchers): boolean {
  const fields = [article.title, article.contentSnippet, article.content];
  const lowered = fields.map((field) => fold(field.toLowerCase()));
  const containsAny = (keywords: string[]) =>
    keywords.some((keyword) => lowered.some((field) => field.includes(keyword)));

  return (
    containsAny(SPURS_KEYWORDS.concat(squad.fullNames)) &&
    containsAny(WOMENS_KEYWORDS) &&
    !STRONG_MENS_PATTERNS.some((pattern) => fields.some((field) => pattern.test(field))) &&
    !containsAny(GENERAL_CONTENT_KEYWORDS)
  );
}

// Men's first team and academy wording on the club feed. An article naming a
// squad member is still dropped if it has any of these, since the feed mixes
// every team. Matched against folded, lowercased text.
const CLUB_FEED_EXCLUSIONS = [
  wholeWord("men's"), // not "women's": the lookbehind needs a non-letter before "men"
  wholeWord('mens'),
  /under-1[0-9]|under-2[0-9]|\bu1[0-9]s?\b|\bu2[0-9]s?\b/,
  /\bacademy\b/,
  /premier league/,
  /\bfpl\b/,
];

const MONTH_PAGE_TITLE =
  /^(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{4}$/i;

/** CMS pages (e.g. "June 2026", "... - Static Article") that leak into the club feed with no snippet. */
function isClubFeedPage(article: NewsArticle): boolean {
  if (article.contentSnippet.trim()) return false;
  const title = article.title.trim();
  return MONTH_PAGE_TITLE.test(title) || /static article|terms and conditions/i.test(title);
}

/**
 * The club feed covers every team, without categories. An article is Spurs
 * Women's if its link has the women's slug. Without it, the article must have
 * no men's or academy wording and either name a squad member in full, or give
 * just her surname alongside women's wording ("WSL", "Women's"). A surname on
 * its own isn't enough, since some are shared with men's players (Spence) or
 * are ordinary words (Kop, Hunt).
 */
function matchesClubFeed(article: NewsArticle, linkSlug: string, squad: SquadMatchers): boolean {
  if (isClubFeedPage(article)) return false;
  if (article.link.toLowerCase().includes(linkSlug.toLowerCase())) return true;

  const text = fold(`${article.title} ${article.contentSnippet}`);
  const lowered = text.toLowerCase();
  if (CLUB_FEED_EXCLUSIONS.some((pattern) => pattern.test(lowered))) return false;
  if (squad.fullNamePatterns.some((name) => name.test(lowered))) return true;
  return (
    squad.surnames.some((surname) => surname.test(text)) && WOMENS_KEYWORDS.some((keyword) => lowered.includes(keyword))
  );
}

function isIncluded(article: NewsArticle, rule: NewsIncludeRule, squad: SquadMatchers): boolean {
  if (rule.type === 'all') return true;
  if (rule.type === 'club') return matchesClubFeed(article, rule.linkSlug, squad);
  if (rule.type === 'categories') {
    const wanted = rule.categories.map(normaliseCategoryName);
    const tagged = (article.categories ?? []).some((category) => wanted.includes(normaliseCategoryName(category)));
    if (tagged) return true;
  }
  return matchesKeywordFilter(article, squad);
}

/** Makes a relative link (e.g. "/news/123/...") absolute against its feed's URL. */
function resolveLink(link: unknown, feedUrl: string): string {
  if (typeof link !== 'string' || !link.trim()) return '';
  try {
    return new URL(link.trim(), feedUrl).href;
  } catch {
    return link;
  }
}

export interface FetchSpursWomenNewsOptions {
  /**
   * The current squad, used to spot Spurs Women articles by player name. When
   * missing or empty, a static fallback list is used.
   */
  squad?: SquadMember[];
}

export async function fetchSpursWomenNews(options: FetchSpursWomenNewsOptions = {}): Promise<NewsArticle[]> {
  const squad = buildSquadMatchers(options.squad?.length ? options.squad : FALLBACK_SQUAD);

  // Fetch all RSS feeds in parallel instead of sequentially
  const feedPromises = spursSources.map(async (source) => {
    try {
      // Add timeout to prevent hanging, retried with backoff on transient
      // failures (a fresh 8s timeout window per attempt) before this source
      // is given up on for this fetch.
      const feed = (await retryWithBackoff(() => {
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error('RSS fetch timeout')), 8000)
        );
        return Promise.race([parser.parseURL(source.url), timeoutPromise]);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      })) as any;

      // Check if the feed is valid RSS
      if (!feed.items || feed.items.length === 0) {
        console.error(`Invalid or empty RSS feed from ${source.url}`);
        return [];
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const articles: NewsArticle[] = feed.items.map((item: any) => ({
        title: item.title || '',
        link: resolveLink(item.link, source.url),
        pubDate: item.pubDate || '',
        content: item.content || '',
        contentSnippet: item.contentSnippet || '',
        guid: item.guid || '',
        isoDate: item.isoDate || '',
        source: source.name,
        categories: normaliseCategories(item.categories, item.categoryTags),
      }));

      // Filter for Spurs women's content only
      return articles.filter((article) => isIncluded(article, source.include, squad));
    } catch (error) {
      console.error(`Error fetching from ${source.url}:`, error);
      return [];
    }
  });

  // Wait for all feeds to complete in parallel
  const allArticlesArrays = await Promise.all(feedPromises);
  const spursWomenNews = allArticlesArrays.flat();

  // Sort by date (newest first) and limit to 20 to include more content
  return spursWomenNews.sort((a, b) => new Date(b.isoDate).getTime() - new Date(a.isoDate).getTime()).slice(0, 20);
}

export async function fetchSpursWomenVideos(): Promise<YouTubeVideo[]> {
  // Only keep the working YouTube channel
  const channelUrls = ['https://www.youtube.com/feeds/videos.xml?channel_id=UCMl-nJrOKm3oRJprlb27Ptw'];

  // Fetch videos from the working channel
  const videoPromises = channelUrls.map(async (channelUrl) => {
    try {
      const feed = await retryWithBackoff(() => parser.parseURL(channelUrl));

      if (!feed.items || feed.items.length === 0) {
        return null;
      }

      const videos = feed.items.slice(0, 6).map((item) => {
        // Extract video ID from different YouTube URL formats
        let videoId = '';
        if (item.link) {
          videoId =
            item.link.match(/v=([^&]+)/)?.[1] ||
            item.link.match(/\.be\/([^?]+)/)?.[1] ||
            item.link.match(/\/shorts\/([^?]+)/)?.[1] ||
            '';
        }

        return {
          title: item.title || '',
          link: item.link || '',
          pubDate: item.pubDate || '',
          videoId: videoId,
          thumbnail: videoId ? `https://img.youtube.com/vi/${videoId}/mqdefault.jpg` : '',
          description: item.content || item.contentSnippet || '',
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
  const successfulResult = results.find((result) => result !== null);

  if (successfulResult) {
    return successfulResult;
  }

  console.error('All YouTube channel URLs failed');
  return [];
}
