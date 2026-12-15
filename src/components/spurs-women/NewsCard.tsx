'use client';

import Link from 'next/link';
import { formatDateForCard } from '@/lib/utils/date';
import { Card } from '@/components/Card';

export interface NewsArticle {
  title: string;
  link: string;
  pubDate: string;
  content: string;
  contentSnippet: string;
  guid: string;
  isoDate: string;
  source?: string;
}

interface NewsCardProps {
  article: NewsArticle;
}

// Badge colours per news source, keyed by the display `name` in spursSources
// (src/lib/rss.ts). A test there checks every source has an entry, so a new
// or renamed source can't silently fall back to DEFAULT_SOURCE_BADGE.
export const SOURCE_BADGE_CLASSES: Record<string, string> = {
  'Spurs Women Blog': 'bg-yellow-500 text-black',
  'BBC Sport': 'bg-yellow-500 text-black',
  'The Guardian': 'bg-blue-900 text-white',
  'Cartilage Free Captain': 'bg-blue-900 text-white',
  'WSL Full-Time': 'bg-teal-400 text-black',
  'She Kicks': 'bg-purple-700 text-white',
  'Girls on the Ball': 'bg-purple-700 text-white',
  'Spurs Across the Pond': 'bg-sky-400 text-black',
  'Veinte Futbol': 'bg-neutral-800 text-white',
};

const DEFAULT_SOURCE_BADGE = 'bg-gray-100 text-gray-800';

export default function NewsCard({ article }: NewsCardProps) {
  return (
    <Card variant="spursAccent" padding="md">
      <div className="flex justify-between items-start mb-2">
        <h3 className="font-semibold spurs-text line-clamp-2 flex-1 mr-2">
          <Link 
            href={article.link} 
            target="_blank" 
            rel="noopener noreferrer"
            className="spurs-text"
          >
            {article.title}
          </Link>
        </h3>
        {article.source && (
          <span className={`text-xs px-2 py-1 rounded-full whitespace-nowrap ${
            SOURCE_BADGE_CLASSES[article.source] ?? DEFAULT_SOURCE_BADGE
          }`}>
            {article.source}
          </span>
        )}
      </div>
      {/* No dark: variant needed - NewsCard only renders inside .spurs-accent-card,
          which is always dark regardless of the site-wide light/dark toggle. */}
      <p className="text-sm text-gray-400 mb-3">
        {formatDateForCard(article.isoDate)}
      </p>
      <p className="text-gray-300 line-clamp-3">
        {article.contentSnippet}
      </p>
      <Link 
        href={article.link} 
        target="_blank" 
        rel="noopener noreferrer"
        className="inline-block mt-4 spurs-text text-sm font-medium"
      >
        Read more →
      </Link>
    </Card>
  );
}
