import { render, screen } from '@testing-library/react';
import MatchCard from '../MatchCard';
import { makeMatch } from '@/test-utils/match-fixture';

describe('MatchCard', () => {
  it('shows the score home side first, linking to the match', () => {
    render(<MatchCard match={makeMatch({ is_home_match: false, spurs_score: 3, opponent_score: 1 })} />);

    expect(screen.getByText('1 - 3')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/spurs-women/matches/match-1');
  });

  it('labels an extra-time result', () => {
    render(
      <MatchCard match={makeMatch({ spurs_score: 1, opponent_score: 1, spurs_score_aet: 2, opponent_score_aet: 1 })} />
    );

    expect(screen.getByText('(2) 1 - 1 (1)')).toBeInTheDocument();
    expect(screen.getByText('AET')).toBeInTheDocument();
  });

  it('shows a cancelled fixture as cancelled rather than a blank score (WEB-117)', () => {
    render(<MatchCard match={makeMatch({ spurs_score: null, opponent_score: null, cancelled: true })} />);

    expect(screen.getByText('v')).toBeInTheDocument();
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
  });
});
