'use client';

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
  // The whole card is the link (one tab stop), like ArticleCard and VideoCard,
  // so "Read more" is text rather than a second link to the same place.
  return (
    <a
      href={article.link}
      target="_blank"
      rel="noopener noreferrer"
      className="block spurs-text h-full"
    >
      <Card variant="spursAccent" padding="md" clickable={true} className="h-full">
        <div className="flex justify-between items-start mb-2">
          <h3 className="font-semibold spurs-text line-clamp-2 flex-1 mr-2">
            {article.title}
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
        <span className="inline-block mt-4 spurs-text text-sm font-medium">
          Read more →
        </span>
      </Card>
    </a>
  );
}
