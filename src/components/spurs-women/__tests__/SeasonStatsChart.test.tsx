import { render, screen } from '@testing-library/react';
import SeasonStatsChart from '../SeasonStatsChart';
import type { SeasonStatsData } from '@/lib/data/seasons';

// jsdom has no layout, so ResponsiveContainer would measure 0x0 and draw
// nothing. Give the chart a fixed size instead.
jest.mock('recharts', () => {
  const actual = jest.requireActual('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactElement }) => (
      <actual.ResponsiveContainer width={800} height={320}>
        {children}
      </actual.ResponsiveContainer>
    ),
  };
});

function season(overrides: Partial<SeasonStatsData>): SeasonStatsData {
  return {
    seasonId: 's1',
    seasonName: '2025/2026',
    winPercentage: 50,
    goalsPerGame: 1.6,
    goalsConcededPerGame: 1.7,
    attendancePercentage: 69,
    averagePossession: 0,
    averageTotalShots: 0,
    averageShotsOnTarget: 0,
    averageCorners: 0,
    ...overrides,
  };
}

describe('SeasonStatsChart', () => {
  it('splits goals and percentages into two charts', () => {
    render(<SeasonStatsChart stats={[season({})]} />);

    expect(screen.getByRole('heading', { name: 'Goals per game' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Win % and games I attended' })).toBeInTheDocument();
  });

  it('renders nothing when no season has data', () => {
    const { container } = render(
      <SeasonStatsChart
        stats={[season({ winPercentage: 0, goalsPerGame: 0, goalsConcededPerGame: 0, attendancePercentage: 0 })]}
      />
    );

    expect(container).toBeEmptyDOMElement();
  });
});
