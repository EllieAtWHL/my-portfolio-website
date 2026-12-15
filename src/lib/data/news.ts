import { fetchSpursWomenNews, fetchSpursWomenVideos } from '@/lib/rss';
import { createCachedFunction, CACHE_TTL, CACHE_TAGS, CACHE_KEYS } from './cache-utils';
import { NewsArticle, YouTubeVideo } from '@/lib/rss';
import { getHomePageMatches } from './matches';
import { retryWithBackoff } from '@/lib/retry';

// Podcast fetching logic extracted from API route
import { PodcastEpisode } from '@/types/podcast';
import { PODCAST_FEEDS, type PodcastFeed } from '@/lib/podcast-feeds';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function fetchRSSFeed(feed: PodcastFeed): Promise<any> {
  try {
    // Retried with backoff - a transient network failure or 5xx shouldn't
    // immediately fall back to static podcast data. Parsing failures below
    // (malformed feed content) aren't retried, since a retry would just see
    // the same malformed response.
    const response = await retryWithBackoff(async () => {
      const res = await fetch(feed.rssUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; PodcastAggregator/1.0)',
        },
      });

      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }

      return res;
    });

    const text = await response.text();
    
    // Find the first <item> tag
    const itemStartIndex = text.indexOf('<item>');
    if (itemStartIndex === -1) {
      throw new Error('No items found in RSS feed');
    }
    
    const itemEndIndex = text.indexOf('</item>', itemStartIndex);
    if (itemEndIndex === -1) {
      throw new Error('Malformed item tag in RSS feed');
    }
    
    const itemContent = text.substring(itemStartIndex + 6, itemEndIndex);
    
    // Extract title (handle both CDATA and plain text)
    // [\s\S] matches across newlines: some feeds (e.g. Anchor) put line
    // breaks inside the CDATA.
    const titleMatch = itemContent.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/) ||
                      itemContent.match(/<title>([\s\S]*?)<\/title>/);
    
    // Extract description (handle both CDATA and plain text, strip HTML)
    const descriptionMatch = itemContent.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>/) ||
                           itemContent.match(/<description>([\s\S]*?)<\/description>/);
    
    // Extract link (prefer acast:episodeUrl for proper episode links)
    const episodeUrlMatch = itemContent.match(/<acast:episodeUrl>(.*?)<\/acast:episodeUrl>/);
    const linkMatch = itemContent.match(/<link>(.*?)<\/link>/);
    
    // Extract publication date
    const pubDateMatch = itemContent.match(/<pubDate>(.*?)<\/pubDate>/);
    
    // Extract duration
    const durationMatch = itemContent.match(/<itunes:duration>(.*?)<\/itunes:duration>/);
    
    // Extract enclosure (audio file URL)
    const enclosureMatch = itemContent.match(/<enclosure[^>]*url="(.*?)"/);
    
    const title = titleMatch ? decodeEntities(titleMatch[1]).trim() : 'Unknown Title';
    let description = descriptionMatch ? descriptionMatch[1] : 'No description available';

    // Strip HTML tags, then decode entities (e.g. &#39;) and collapse whitespace
    description = decodeEntities(description.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
    if (description.length > 300) {
      description = description.substring(0, 300) + '...';
    }
    
    // Build the Acast episode URL when the feed is configured with a show slug
    let episodeUrl = '';
    if (episodeUrlMatch && feed.acastShowSlug) {
      const episodeSlug = episodeUrlMatch[1].trim();
      episodeUrl = `https://shows.acast.com/${feed.acastShowSlug}/episodes/${episodeSlug}`;
    }
    
    // Fallback to link or enclosure if episode URL construction fails
    if (!episodeUrl) {
      episodeUrl = linkMatch ? linkMatch[1].trim() : (enclosureMatch ? enclosureMatch[1].trim() : '');
    }
    
    return {
      title,
      description,
      url: episodeUrl,
      publishDate: pubDateMatch ? formatDate(new Date(pubDateMatch[1])) : 'Unknown Date',
      duration: durationMatch ? formatDuration(durationMatch[1].trim()) : 'Unknown Duration'
    };
  } catch (error) {
    console.error(`Error fetching RSS feed from ${feed.rssUrl}:`, error);
    return null;
  }
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
};

/** Decodes the HTML entities feeds commonly use (e.g. &#39;, &amp;, &#x2019;). */
function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === '#') {
      const code = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isNaN(code) || code > 0x10ffff ? match : String.fromCodePoint(code);
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

function formatDuration(duration: string): string {
  // Check if duration is already in HH:MM:SS or MM:SS format
  if (duration.includes(':')) {
    // It's already in time format, just normalize it
    const parts = duration.split(':').map(part => parseInt(part.trim()));
    
    if (parts.length === 3 && parts[0] > 0) {
      // HH:MM:SS format
      const [hours, minutes, seconds] = parts;
      return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    } else if (parts.length === 2 || parts.length === 3) {
      // MM:SS, or HH:MM:SS with zero hours (e.g. Anchor's 00:25:53)
      const [minutes, seconds] = parts.slice(-2);
      return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }
  }
  
  // If it's a number of seconds, convert to MM:SS or HH:MM:SS format
  const totalSeconds = parseInt(duration);
  if (isNaN(totalSeconds)) return duration;
  
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  } else {
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }
}

function formatDate(date: Date): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = date.getDate();
  const month = months[date.getMonth()];
  const year = date.getFullYear();
  
  return `${day} ${month} ${year}`;
}

async function fetchPodcastsFromAPI(): Promise<PodcastEpisode[]> {
  const episodes: PodcastEpisode[] = [];
  
  for (const feed of PODCAST_FEEDS) {
    try {
      let episode: PodcastEpisode | null = null;
      
      if (feed.rssUrl) {
        // Try to fetch from RSS feed
        const rssData = await fetchRSSFeed(feed);
        if (rssData) {
          episode = {
            title: rssData.title,
            episodeNumber: feed.name,
            description: rssData.description,
            duration: rssData.duration,
            publishDate: rssData.publishDate,
            url: rssData.url,
            podcastName: feed.name
          };
        }
      }
      
      // Fallback to static data if RSS fails or isn't available
      if (!episode) {
        episode = {
          title: 'Current Episode',
          episodeNumber: feed.name,
          description: feed.fallbackDescription,
          duration: 'Varies',
          publishDate: 'Regular Updates',
          url: feed.latestEpisodeUrl,
          podcastName: feed.name
        };
      }
      
      episodes.push(episode);
    } catch (error) {
      console.error(`Error processing ${feed.name}:`, error);
      // Add fallback episode
      episodes.push({
        title: 'Latest Episode',
        episodeNumber: feed.name,
        description: feed.fallbackDescription,
        duration: 'Varies',
        publishDate: 'Regular Updates',
        url: feed.latestEpisodeUrl,
        podcastName: feed.name
      });
    }
  }
  
  return episodes;
}

// Raw fetch functions
async function fetchSpursWomenNewsFromAPI(): Promise<NewsArticle[]> {
  try {
    const news = await fetchSpursWomenNews();
    return news;
  } catch (error) {
    console.error('Error fetching Spurs Women news:', error);
    throw error;
  }
}

async function fetchSpursWomenVideosFromAPI(): Promise<YouTubeVideo[]> {
  try {
    const videos = await fetchSpursWomenVideos();
    return videos;
  } catch (error) {
    console.error('Error fetching Spurs Women videos:', error);
    throw error;
  }
}

// Cached functions
export const getSpursWomenNews = createCachedFunction(
  fetchSpursWomenNewsFromAPI,
  {
    keyParts: [CACHE_KEYS.news('spurs-women')],
    tags: [CACHE_TAGS.NEWS],
    revalidate: CACHE_TTL.RSS_FEEDS, // Use the standardized TTL constant
  }
);

export const getSpursWomenVideos = createCachedFunction(
  fetchSpursWomenVideosFromAPI,
  {
    keyParts: [CACHE_KEYS.videos()],
    tags: [CACHE_TAGS.VIDEOS],
    revalidate: CACHE_TTL.YOUTUBE_VIDEOS,
  }
);

export const getPodcasts = createCachedFunction(
  fetchPodcastsFromAPI,
  {
    keyParts: [CACHE_KEYS.podcasts()],
    tags: [CACHE_TAGS.PODCASTS],
    revalidate: CACHE_TTL.RSS_FEEDS,
  }
);

// Helper functions for specific use cases
export async function getHomePageContent() {
  const [matches, news, videos, podcasts] = await Promise.all([
    getHomePageMatches(),
    getSpursWomenNews(),
    getSpursWomenVideos(),
    getPodcasts()
  ]);

  return {
    upcoming: matches.upcoming,
    previous: matches.previous,
    news: news.slice(0, 6), // Limit to 6 for home page
    videos,
    podcasts // One latest episode per configured feed
  };
}
