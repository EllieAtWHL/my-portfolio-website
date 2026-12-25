import { render, screen } from '@testing-library/react';
import NewsCard, { type NewsArticle } from '../NewsCard';

const article = (overrides: Partial<NewsArticle> = {}): NewsArticle => ({
  title: 'Ho, Blakstad nominated for award',
  link: 'https://example.com/news/1',
  pubDate: 'Wed, 23 Dec 2026 10:00:00 GMT',
  content: '<p>Full content</p>',
  contentSnippet: 'Two Spurs players are on the shortlist.',
  guid: 'news-1',
  isoDate: '2026-12-23T10:00:00.000Z',
  source: 'BBC Sport',
  ...overrides,
});

describe('NewsCard', () => {
  it('shows the title, snippet and source', () => {
    render(<NewsCard article={article()} />);
    expect(screen.getByRole('heading', { name: 'Ho, Blakstad nominated for award' })).toBeInTheDocument();
    expect(screen.getByText('Two Spurs players are on the shortlist.')).toBeInTheDocument();
    expect(screen.getByText('BBC Sport')).toBeInTheDocument();
  });

  it('leaves out the source badge when there is no source', () => {
    render(<NewsCard article={article({ source: undefined })} />);
    expect(screen.queryByText('BBC Sport')).not.toBeInTheDocument();
  });

  // WEB-350: the whole card is one link. It used to link only the title and a
  // separate "Read more", two tab stops to the same place.
  it('makes the whole card a single link to the article', () => {
    render(<NewsCard article={article()} />);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', 'https://example.com/news/1');
    expect(links[0]).toHaveAttribute('target', '_blank');
    expect(links[0]).toHaveAttribute('rel', 'noopener noreferrer');
    expect(links[0]).toContainElement(screen.getByText('Two Spurs players are on the shortlist.'));
    expect(links[0]).toContainElement(screen.getByText('Read more →'));
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
