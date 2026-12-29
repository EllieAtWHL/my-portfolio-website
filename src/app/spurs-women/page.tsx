import { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/Button';
import MatchCard from '@/components/spurs-women/MatchCard';
import NewsCard from '@/components/spurs-women/NewsCard';
import PodcastCard from '@/components/spurs-women/PodcastCard';
import VideoCard from '@/components/spurs-women/VideoCard';
import SocialLinks from '@/components/spurs-women/SocialLinks';
import TikTokProfileEmbed from '@/components/spurs-women/TikTokProfileEmbed';
import FacebookPagePlugin from '@/components/spurs-women/FacebookPagePlugin';
import { getHomePageContent } from '@/lib/data';
import { Match, NewsArticle, YouTubeVideo } from '@/lib/data';
import { PodcastEpisode } from '@/types/podcast';
import { describePodcastFeeds } from '@/lib/podcast-feeds';
import { generatePageMetadata } from '@/lib/metadata';

export async function generateMetadata(): Promise<Metadata> {
  return generatePageMetadata(
    'Home - Tottenham Hotspur Women',
    'Latest news, matches, videos, and podcasts for Tottenham Hotspur Women FC',
    '/spurs-women'
  );
}

export default async function HomePage() {
  // Fetch data on server side using cached functions
  const contentData = await getHomePageContent();
  const { upcoming, previous, news, videos, podcasts } = contentData;

  // Helper function to generate dynamic header text
  const getMatchesHeaderText = (matches: Match[], isUpcoming: boolean) => {
    const count = matches.length;
    const type = isUpcoming ? 'Next' : 'Previous';

    if (count === 0) {
      return `No ${isUpcoming ? 'upcoming' : 'previous'} matches`;
    }
    if (count === 1) {
      return `${type} Match`;
    }
    return `${type} ${count} Matches`;
  };

  return (
    <main id="main-content" className="p-8 pb-footer-clearance">
      <h1 className="spurs-text font-bold mb-8 text-center">Tottenham Hotspur Women</h1>

      <div className="lg:grid lg:grid-cols-2 lg:gap-8 space-y-8 lg:space-y-0">
        {/* Upcoming Matches Section */}
        <section>
          <h2 className="font-semibold mb-4">{getMatchesHeaderText(upcoming, true)}</h2>
          <div className="space-y-4">
            {upcoming.length > 0 ? (
              upcoming.map((match: Match) => <MatchCard key={match.id} match={match} />)
            ) : (
              <p className="text-[var(--spurs-text-subtle)] italic">No upcoming matches scheduled</p>
            )}
          </div>
        </section>

        {/* Previous Matches Section */}
        <section>
          <h2 className="font-semibold mb-4">{getMatchesHeaderText(previous, false)}</h2>
          <div className="space-y-4">
            {previous.length > 0 ? (
              previous.map((match: Match) => <MatchCard key={match.id} match={match} />)
            ) : (
              <p className="text-[var(--spurs-text-subtle)] italic">No previous matches</p>
            )}
          </div>
        </section>
      </div>

      {/* Link to Seasons page */}
      <div className="mt-12 text-center">
        <Button variant="primary" asChild>
          <Link href="/spurs-women/seasons">View All Seasons</Link>
        </Button>
      </div>

      {/* News Sections */}
      <div className="mt-12 space-y-12">
        {/* Spurs Women News Section */}
        <section>
          <h2 className="font-semibold mb-6 text-center">Latest Spurs Women News</h2>
          <div className="mt-6 mb-8 text-center">
            <p className="text-[var(--spurs-text-muted)] text-sm mb-4">
              Curated feed from selected sources bringing you the latest Spurs Women news and updates
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {news.length > 0 ? (
              news.map((article: NewsArticle, index: number) => (
                <NewsCard key={`${article.guid}-${index}`} article={article} />
              ))
            ) : (
              <div className="col-span-full text-center text-[var(--spurs-text-subtle)] italic">
                No Spurs Women news available at the moment.
              </div>
            )}
          </div>
        </section>

        {/* Spurs Women Podcasts Section */}
        <section>
          <h2 className="font-semibold mb-6 text-center">Latest Podcast Episodes</h2>
          <div className="mt-6 mb-8 text-center">
            <p className="text-[var(--spurs-text-muted)] text-sm mb-4">
              Featuring {describePodcastFeeds()}. These are independent podcasts and are not affiliated with this
              website or Tottenham Hotspur.
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {podcasts.length > 0 ? (
              podcasts.map((episode: PodcastEpisode, index: number) => (
                <PodcastCard key={`${episode.episodeNumber}-${index}`} episode={episode} />
              ))
            ) : (
              <div className="col-span-full text-center text-[var(--spurs-text-subtle)] italic">
                No podcast episodes available at the moment.
              </div>
            )}
          </div>
        </section>

        {/* Spurs Women Videos Section */}
        <section>
          <h2 className="font-semibold mb-6 text-center">Latest Videos</h2>
          <div className="mt-6 mb-8 text-center">
            <p className="text-[var(--spurs-text-muted)] text-sm mb-4">
              Official videos from the Spurs Women YouTube channel
            </p>
            <a
              href="https://www.youtube.com/@SpursWomen"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center spurs-text text-sm font-medium"
            >
              <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 24 24">
                <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
              </svg>
              Visit Spurs Women YouTube
            </a>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {videos.length > 0 ? (
              videos.map((video: YouTubeVideo, index: number) => (
                <VideoCard key={`${video.videoId}-${index}`} video={video} />
              ))
            ) : (
              <div className="col-span-full text-center text-[var(--spurs-text-subtle)] italic">
                No videos available at the moment.
              </div>
            )}
          </div>
        </section>

        {/* WEB-390 MOCK-UP: TikTok Creator Profile Embed, behind "Embedded content" consent */}
        <section>
          <h2 className="font-semibold mb-6 text-center">Latest on TikTok</h2>
          <div className="mt-6 mb-8 text-center">
            <p className="text-[var(--spurs-text-muted)] text-sm mb-4">
              The latest videos from the official Spurs Women TikTok account
            </p>
          </div>
          <TikTokProfileEmbed />
        </section>

        {/* WEB-390 MOCK-UP (comparison only): Facebook Page Plugin */}
        <section>
          <h2 className="font-semibold mb-6 text-center">Latest on Facebook (comparison)</h2>
          <div className="mt-6 mb-8 text-center">
            <p className="text-[var(--spurs-text-muted)] text-sm mb-4">
              Mock-up for comparison: Meta&apos;s Page Plugin for the official Spurs Women page
            </p>
          </div>
          <FacebookPagePlugin />
        </section>

        {/* Official social media accounts (WEB-389): links, not embedded feeds - see decision 0024 */}
        <section>
          <h2 className="font-semibold mb-6 text-center">Follow Spurs Women</h2>
          <div className="mt-6 mb-8 text-center">
            <p className="text-[var(--spurs-text-muted)] text-sm mb-4">
              The team&apos;s official social media accounts
            </p>
          </div>
          <SocialLinks />
        </section>
      </div>
    </main>
  );
}
