import { render, screen } from '@testing-library/react';
import ArticleCard from '../ArticleCard';
import type { Media } from '@/types/media';

const article = (overrides: Partial<Media> = {}): Media => ({
  id: 'article-1',
  type: 'article',
  url: 'https://www.bbc.co.uk/sport/football/articles/abc',
  caption: null,
  title: 'Spurs deny Man City top spot with statement win',
  ...overrides,
});

describe('ArticleCard', () => {
  it('links to the article in a new tab', () => {
    render(<ArticleCard article={article()} />);
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', 'https://www.bbc.co.uk/sport/football/articles/abc');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('shows the title and the domain without www', () => {
    render(<ArticleCard article={article()} />);
    expect(screen.getByText('Spurs deny Man City top spot with statement win')).toBeInTheDocument();
    expect(screen.getByText('bbc.co.uk')).toBeInTheDocument();
  });

  it('falls back to the URL when there is no title', () => {
    render(<ArticleCard article={article({ title: null })} />);
    expect(
      screen.getByRole('heading', { name: 'https://www.bbc.co.uk/sport/football/articles/abc' })
    ).toBeInTheDocument();
  });

  it('shows no domain when the URL does not parse', () => {
    render(<ArticleCard article={article({ url: 'not a url', title: 'A title' })} />);
    expect(screen.getByText('A title').nextElementSibling).toBeNull();
  });

  // WEB-349: the content used to add its own p-4 inside the card's p-6, and the
  // title kept the global 16px heading margin, so each card took ~143px for one line.
  it('uses the compact card padding with no extra padding inside it', () => {
    render(<ArticleCard article={article()} />);
    const heading = screen.getByRole('heading');
    const card = screen.getByRole('link').firstElementChild as HTMLElement;
    expect(card).toHaveClass('p-4');
    expect(card).not.toHaveClass('p-6');
    expect(card.firstElementChild).not.toHaveClass('p-4');
    expect(heading).toHaveClass('mb-1');
  });
});
