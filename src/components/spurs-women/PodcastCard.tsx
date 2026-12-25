'use client';

import Image from 'next/image';
import { Card } from '@/components/Card';

import { PodcastEpisode } from '@/types/podcast';
import { getPodcastLogoSrc } from '@/lib/podcast-feeds';

interface PodcastCardProps {
  episode: PodcastEpisode;
}

export default function PodcastCard({ episode }: PodcastCardProps) {
  const logoSrc = getPodcastLogoSrc(episode.podcastName);

  // The whole card is the link (one tab stop), like ArticleCard and VideoCard,
  // so "Listen Now" is text rather than the only clickable part.
  return (
    <a
      href={episode.url}
      target="_blank"
      rel="noopener noreferrer"
      className="block spurs-text h-full"
    >
      <Card variant="spursAccent" padding="md" clickable={true} className="h-full">
        <div className="flex items-start space-x-4 mb-3">
          {logoSrc && (
            <Image
              src={logoSrc}
              alt={`${episode.podcastName} logo`}
              width={64}
              height={64}
              className="w-16 h-16 object-contain flex-shrink-0"
            />
          )}
          <div className="flex-1">
            <h3 className="font-semibold spurs-text">
              {episode.episodeNumber}
            </h3>
            <h4 className="text-xl font-medium spurs-text mb-2">
              {episode.title}
            </h4>
          </div>
        </div>
        
        <p className="spurs-text text-sm mb-4 line-clamp-3">
          {episode.description}
        </p>
        
        <div className="flex items-center justify-between text-xs spurs-text mb-4">
          <span>{episode.duration}</span>
          <span>{episode.publishDate}</span>
        </div>
        
        <span className="spurs-text inline-flex items-center justify-center w-full text-sm font-medium">
          Listen Now
          <svg className="w-4 h-4 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
          </svg>
        </span>
      </Card>
    </a>
  );
}
