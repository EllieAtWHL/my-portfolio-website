import { render, screen } from '@testing-library/react';
import TeamsPage from '../page';
import { getTeamsWithMatchCounts } from '@/lib/data';
import { getTeamColor } from '@/lib/utils/team-colors';

jest.mock('@/lib/data', () => ({ getTeamsWithMatchCounts: jest.fn() }));
jest.mock('@/lib/metadata', () => ({ generatePageMetadata: jest.fn() }));

const team = (
  id: number,
  name: string,
  match_count: number,
  primary_color: string | null = null,
  secondary_color: string | null = null,
  kit_pattern = 'plain'
) => ({
  id,
  name,
  short_name: null,
  primary_color,
  secondary_color,
  kit_pattern,
  is_tottenham: false,
  match_count,
});

describe('TeamsPage', () => {
  it('lists only teams with a match against Spurs, alphabetically', async () => {
    (getTeamsWithMatchCounts as jest.Mock).mockResolvedValue([
      team(2, 'Chelsea', 30),
      // Only in a player's club history (WEB-337), never played.
      team(3, 'Bristol City', 0),
      team(4, 'Arsenal', 1),
    ]);

    render(await TeamsPage());

    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/spurs-women/teams/4', '/spurs-women/teams/2']);
    expect(screen.queryByText('Bristol City')).not.toBeInTheDocument();
    expect(screen.queryByText('No matches')).not.toBeInTheDocument();
    expect(screen.getByText('1 match')).toBeInTheDocument();
    expect(screen.getByText('30 matches')).toBeInTheDocument();
  });

  it("draws each card's stripe and shirt in its own colours, resolved through getTeamColor, white included", async () => {
    (getTeamsWithMatchCounts as jest.Mock).mockResolvedValue([
      team(2, 'Chelsea', 30, 'blue-700', 'white'),
      team(4, 'Arsenal', 1, 'white', 'red-600'),
      // No colours stored: the same fallback as TeamPill.
      team(5, 'Brighton', 2),
    ]);

    render(await TeamsPage());

    const cards = screen.getAllByRole('link').map((link) => link.firstElementChild as HTMLElement);
    const stripes = cards.map((card) => [
      card.style.getPropertyValue('--team-stripe-top'),
      card.style.getPropertyValue('--team-stripe-bottom'),
    ]);
    expect(stripes).toEqual([
      [getTeamColor('white'), getTeamColor('red-600')],
      [getTeamColor(undefined), getTeamColor(undefined)],
      [getTeamColor('blue-700'), getTeamColor('white')],
    ]);
    cards.forEach((card) => {
      // The stripe is the card's own ::before, so it lifts with it on hover.
      expect(card).toHaveClass('spurs-accent-card', 'team-card', 'hover-enabled');
      expect(card.style.borderTop).toBe('');
      expect(card.parentElement?.style.borderTop).toBe('');
    });

    // The shirt sits before the pill.
    const arsenalCard = cards[0];
    const shirt = arsenalCard.querySelector('[data-testid="team-shirt"]');
    expect(shirt?.querySelector('g rect')).toHaveAttribute('fill', getTeamColor('white'));
    expect(shirt?.compareDocumentPosition(screen.getByText('Arsenal'))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("draws each card's shirt in its own kit pattern (WEB-378)", async () => {
    (getTeamsWithMatchCounts as jest.Mock).mockResolvedValue([
      team(6, 'Newcastle United', 2, 'gray-900', 'white', 'stripes'),
      team(4, 'Arsenal', 1, 'red-600', 'white', 'sleeves'),
      team(2, 'Chelsea', 30, 'blue-700', 'white'),
    ]);

    render(await TeamsPage());

    expect(screen.getAllByTestId('team-shirt').map((shirt) => shirt.getAttribute('data-kit-pattern'))).toEqual([
      'sleeves',
      'plain',
      'stripes',
    ]);
  });

  it('shows the empty message when no team has played Spurs', async () => {
    (getTeamsWithMatchCounts as jest.Mock).mockResolvedValue([team(3, 'Bristol City', 0)]);

    render(await TeamsPage());

    expect(screen.getByText('No team information available at the moment.')).toBeInTheDocument();
  });
});
