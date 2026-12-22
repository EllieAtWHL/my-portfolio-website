'use client';

import Link from 'next/link';
import { formatDateForCard } from '@/lib/utils/date';
import { Card } from '@/components/Card';
import { getSourceBadgeClass } from '@/lib/news-sources';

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
            getSourceBadgeClass(article.source)
          }`}>
            {article.source}
          </span>
        )}
      </div>
      {/* No dark: variant needed - NewsCard only renders inside .spurs-accent-card,
          which is always dark regardless of the site-wide light/dark toggle. */}
      <p className="text-sm text-[var(--spurs-text-subtle-dark)] mb-3">
        {formatDateForCard(article.isoDate)}
      </p>
      <p className="text-[var(--spurs-text-body-dark)] line-clamp-3">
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
