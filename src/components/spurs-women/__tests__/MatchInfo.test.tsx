import { render, screen } from '@testing-library/react';
import MatchInfo from '../MatchInfo';

// react-markdown is ESM-only; mocked the same way as in SeasonReviewCard.test.tsx.
jest.mock('react-markdown', () => {
  return function MockReactMarkdown({ children }: { children: string }) {
    return <>{children}</>;
  };
});

describe('MatchInfo', () => {
  it('renders nothing when there is nothing to show', () => {
    const { container } = render(<MatchInfo />);
    expect(container).toBeEmptyDOMElement();
  });

  it('links the venue to its stadium page when there is a slug', () => {
    render(<MatchInfo stadium_display_name="Joie Stadium" stadium_slug="academy-stadium" />);
    expect(screen.getByRole('link', { name: 'Joie Stadium' })).toHaveAttribute(
      'href',
      '/spurs-women/stadiums/academy-stadium'
    );
  });

  it('links the venue to a map search when there is no slug', () => {
    render(<MatchInfo stadium_display_name="Somewhere Park" />);
    const link = screen.getByRole('link', { name: 'Somewhere Park' });
    expect(link.getAttribute('href')).toContain('google.com/maps/search');
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('shows Behind-Closed-Doors as plain text, not a link', () => {
    render(<MatchInfo stadium_display_name="Behind-Closed-Doors" />);
    expect(screen.getByText('Behind-Closed-Doors')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('formats the attendance with thousands separators', () => {
    render(<MatchInfo attendance={1256} />);
    expect(screen.getByText(/1,256/)).toBeInTheDocument();
  });

  it('renders the notes', () => {
    render(<MatchInfo notes="Happy birthday to me!" />);
    expect(screen.getByText('Notes:')).toBeInTheDocument();
    expect(screen.getByText('Happy birthday to me!')).toBeInTheDocument();
  });

  // `prose` caps its width at 65ch, so without max-w-none the notes wrap
  // halfway across the card (WEB-349, the same bug WEB-331 fixed for the season review).
  it('lets the notes fill the card instead of the 65ch prose width', () => {
    render(<MatchInfo notes="Some notes." />);
    const prose = screen.getByText('Some notes.').closest('.prose');
    expect(prose).toHaveClass('max-w-none');
  });
});
