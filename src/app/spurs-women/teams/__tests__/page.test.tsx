import { render, screen } from '@testing-library/react';
import TeamsPage from '../page';
import { getTeamsWithMatchCounts } from '@/lib/data';

jest.mock('@/lib/data', () => ({ getTeamsWithMatchCounts: jest.fn() }));
jest.mock('@/lib/metadata', () => ({ generatePageMetadata: jest.fn() }));

const team = (id: number, name: string, match_count: number) => ({
  id,
  name,
  short_name: null,
  primary_color: null,
  secondary_color: null,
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
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/spurs-women/teams/4',
      '/spurs-women/teams/2',
    ]);
    expect(screen.queryByText('Bristol City')).not.toBeInTheDocument();
    expect(screen.queryByText('No matches')).not.toBeInTheDocument();
    expect(screen.getByText('1 match')).toBeInTheDocument();
    expect(screen.getByText('30 matches')).toBeInTheDocument();
  });

  it('shows the empty message when no team has played Spurs', async () => {
    (getTeamsWithMatchCounts as jest.Mock).mockResolvedValue([team(3, 'Bristol City', 0)]);

    render(await TeamsPage());

    expect(screen.getByText('No team information available at the moment.')).toBeInTheDocument();
  });
});
