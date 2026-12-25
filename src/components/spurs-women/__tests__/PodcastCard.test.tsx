import { render, screen } from '@testing-library/react';
import PodcastCard from '../PodcastCard';
import type { PodcastEpisode } from '@/types/podcast';
import { imageSrc } from '@/test-utils/next-image';

function episode(podcastName: string): PodcastEpisode {
  return {
    title: 'Episode title',
    episodeNumber: podcastName,
    description: 'About the episode',
    duration: '25:53',
    publishDate: '15 Dec 2026',
    url: 'https://example.com/episode',
    podcastName,
  };
}

describe('PodcastCard', () => {
  it('shows the logo configured for the podcast', () => {
    render(<PodcastCard episode={episode('Hometown Glory')} />);
    expect(imageSrc(screen.getByAltText('Hometown Glory logo'))).toBe('/spurs-women/HometownGloryLogo.jpeg');
  });

  it('shows the Inside N17: Spurs Women logo', () => {
    render(<PodcastCard episode={episode('Inside N17: Spurs Women')} />);
    expect(imageSrc(screen.getByAltText('Inside N17: Spurs Women logo'))).toBe(
      '/spurs-women/InsideN17SpursWomenLogo.jpg'
    );
  });

  it('renders without a logo when the podcast has none configured', () => {
    render(<PodcastCard episode={episode('Unknown podcast')} />);
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('Episode title')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /listen now/i })).toHaveAttribute('href', 'https://example.com/episode');
  });

  // WEB-350: the whole card is the link, not just "Listen Now".
  it('makes the whole card a single link', () => {
    render(<PodcastCard episode={episode('Hometown Glory')} />);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', 'https://example.com/episode');
    expect(links[0]).toHaveAttribute('target', '_blank');
    expect(links[0]).toContainElement(screen.getByText('About the episode'));
    expect(links[0]).toContainElement(screen.getByText('Listen Now'));
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
