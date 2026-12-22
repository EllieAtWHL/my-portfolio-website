'use client';

import { Card } from '@/components/Card';
import ReactMarkdown from 'react-markdown';
import { formatDateConsistent } from '@/lib/utils/date';

interface SeasonReview {
  id?: number;
  season_id: string;
  title: string;
  content: string;
  highlights?: string[];
  created_at?: string;
  updated_at?: string;
}

interface SeasonReviewCardProps {
  review?: SeasonReview | null;
}

export default function SeasonReviewCard({ review }: SeasonReviewCardProps) {
  if (!review) {
    return null;
  }

  return (
    <div className="mb-8">
      {/* Header outside the card */}
      <h2 className="spurs-text font-bold mb-4">Season Review</h2>
      
      <Card variant="spursAccent" padding="lg" clickable={false}>
        <div className="space-y-4">
          {/* One prose wrapper: a nested `prose` re-applies typography's 65ch
              max-width and stops the text filling the card. No whitespace-pre-wrap
              either: it showed the newlines ReactMarkdown leaves between paragraphs
              as extra blank lines on top of the paragraph margins. */}
          <div className="prose prose-lg prose-gray dark:prose-invert max-w-none text-[var(--spurs-text-body)] dark:text-[var(--spurs-text-body-dark)] leading-relaxed">
            <ReactMarkdown>{review.content}</ReactMarkdown>
          </div>

          {review.highlights && review.highlights.length > 0 && (
            <div>
              <h4 className="font-semibold text-lg mb-2 spurs-text">Key Highlights</h4>
              <ul className="list-disc list-inside space-y-1">
                {review.highlights.map((highlight, index) => (
                  <li key={index} className="text-[var(--spurs-text-body)] dark:text-[var(--spurs-text-body-dark)]">
                    {highlight}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {review.updated_at && (
            <div className="text-sm text-[var(--spurs-text-subtle)] dark:text-[var(--spurs-text-subtle-dark)] pt-2 border-t border-[var(--spurs-divider)] dark:border-[var(--spurs-divider-dark)]">
              Last updated: {formatDateConsistent(review.updated_at)}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
