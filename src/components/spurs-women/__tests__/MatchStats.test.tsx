import { render, screen } from '@testing-library/react';
import MatchStats from '../MatchStats';

const spurs = { primary_color: 'white', secondary_color: 'blue-900' };

function barColors() {
  const card = screen.getByText('Possession').parentElement!;
  const bars = card.querySelectorAll<HTMLElement>('.rounded-full');
  return Array.from(bars).map((bar) => bar.style.backgroundColor);
}

describe('MatchStats', () => {
  it('renders nothing without stats', () => {
    const { container } = render(<MatchStats homeTeamColors={spurs} awayTeamColors={spurs} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("colours the bars in each team's primary colour", () => {
    render(
      <MatchStats
        possession={{ home: 60, away: 40 }}
        homeTeamColors={spurs}
        awayTeamColors={{ primary_color: 'red-600', secondary_color: 'white' }}
      />
    );
    expect(barColors()).toEqual(['rgb(243, 244, 246)', 'rgb(220, 38, 38)']);
  });

  it('changes the away team to its secondary colour when both wear white (WEB-69)', () => {
    render(
      <MatchStats
        possession={{ home: 45, away: 55 }}
        homeTeamColors={{ primary_color: 'white', secondary_color: 'black' }}
        awayTeamColors={spurs}
      />
    );
    expect(barColors()).toEqual(['rgb(243, 244, 246)', 'rgb(30, 58, 138)']);
  });
});
