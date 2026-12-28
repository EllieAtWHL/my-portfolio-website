import { render, screen } from '@testing-library/react';
import SeasonStats from '../SeasonStats';
import { makeMatch } from '@/test-utils/match-fixture';

// Each stat is rendered as a label span followed by its value span.
const statValue = (label: string) => screen.getByText(label).nextElementSibling?.textContent;

describe('SeasonStats', () => {
  it('shows an empty state when no league match has a score', () => {
    render(<SeasonStats seasonName="2025-26" matches={[makeMatch({ spurs_score: null, opponent_score: null })]} />);

    expect(screen.getByText('No completed matches available for statistics calculation.')).toBeInTheDocument();
  });

  it('works out the league record, goals and clean sheets from scored WSL matches only', () => {
    render(
      <SeasonStats
        seasonName="2025-26"
        matches={[
          makeMatch({ id: 'w', spurs_score: 3, opponent_score: 0 }),
          makeMatch({ id: 'd', spurs_score: 1, opponent_score: 1 }),
          makeMatch({ id: 'l', spurs_score: 0, opponent_score: 2 }),
          makeMatch({ id: 'unplayed', spurs_score: null, opponent_score: null }),
          makeMatch({ id: 'cup', spurs_score: 5, opponent_score: 0, competitions: { name: 'FA Cup', type: 'cup' } }),
          makeMatch({
            id: 'friendly',
            spurs_score: 4,
            opponent_score: 0,
            competitions: { name: 'Friendly', type: 'friendly' },
          }),
        ]}
      />
    );

    expect(statValue('Total Matches')).toBe('3');
    expect(statValue('Wins')).toBe('1');
    expect(statValue('Draws')).toBe('1');
    expect(statValue('Losses')).toBe('1');
    expect(statValue('Points/Game')).toBe('1.33');
    expect(statValue('Goals Scored')).toBe('4');
    expect(statValue('Goals Conceded')).toBe('3');
    expect(statValue('Clean Sheets')).toBe('1');
    // Only the 0-2 loss; the unplayed league match and the cup win don't count
    expect(statValue('Failed to Score')).toBe('1');
  });

  it('classifies by competition type, so a second-tier league counts as league, not cup (WEB-375)', () => {
    render(
      <SeasonStats
        seasonName="2018-19"
        matches={[
          makeMatch({
            id: 'championship',
            spurs_score: 2,
            opponent_score: 0,
            competitions: { name: "FA Women's Championship", type: 'league' },
          }),
          makeMatch({ id: 'cup', spurs_score: 1, opponent_score: 0, competitions: { name: 'FA Cup', type: 'cup' } }),
        ]}
      />
    );

    expect(statValue('Total Matches')).toBe('1');
    expect(statValue('Goals Scored')).toBe('2');
  });

  it('uses the score after extra time, so a 90-minute draw won in extra time is a win', () => {
    render(
      <SeasonStats
        seasonName="2025-26"
        matches={[
          // 1-1 at 90 minutes, 2-1 after extra time
          makeMatch({ id: 'aet', spurs_score: 1, opponent_score: 1, spurs_score_aet: 2, opponent_score_aet: 1 }),
        ]}
      />
    );

    expect(statValue('Wins')).toBe('1');
    expect(statValue('Draws')).toBe('0');
    expect(statValue('Goals Scored')).toBe('2');
    expect(statValue('Goals Conceded')).toBe('1');
  });

  it('still counts a match decided on penalties as a draw', () => {
    render(
      <SeasonStats
        seasonName="2025-26"
        matches={[
          makeMatch({
            id: 'pens',
            spurs_score: 3,
            opponent_score: 3,
            spurs_score_aet: 3,
            opponent_score_aet: 3,
            spurs_score_pens: 3,
            opponent_score_pens: 4,
          }),
        ]}
      />
    );

    expect(statValue('Wins')).toBe('0');
    expect(statValue('Draws')).toBe('1');
    expect(statValue('Losses')).toBe('0');
  });

  it('shows my attendance and the average crowd, split home and away, over league and cup matches', () => {
    render(
      <SeasonStats
        seasonName="2025-26"
        matches={[
          makeMatch({ id: 'h1', is_home_match: true, attended: true, attendance: 3000 }),
          makeMatch({
            id: 'h2',
            is_home_match: true,
            attended: true,
            attendance: 4001,
            competitions: { name: 'FA Cup', type: 'cup' },
          }),
          makeMatch({ id: 'a1', is_home_match: false, attended: false, attendance: 1000 }),
          // No recorded crowd: still a game I could attend, but left out of the averages
          makeMatch({ id: 'a2', is_home_match: false, attended: false, attendance: null }),
          // Friendlies count for neither
          makeMatch({
            id: 'f',
            is_home_match: true,
            attended: true,
            attendance: 50000,
            competitions: { name: 'Friendly', type: 'friendly' },
          }),
        ]}
      />
    );

    expect(screen.getByText('My Attendance')).toBeInTheDocument();
    expect(statValue('Games I Attended')).toBe('2/4');
    expect(statValue('My Attendance %')).toBe('50.0%');
    expect(statValue('Avg Crowd')).toBe('2,667');
    expect(statValue('Avg Home Crowd')).toBe('3,501');
    expect(statValue('Avg Away Crowd')).toBe('1,000');
  });

  it('counts a neutral-ground crowd in the overall average but not as home or away', () => {
    render(
      <SeasonStats
        seasonName="2025-26"
        matches={[
          makeMatch({ id: 'h', is_home_match: true, attendance: 2000 }),
          makeMatch({ id: 'a', is_home_match: false, attendance: 4000 }),
          makeMatch({
            id: 'final',
            is_home_match: false,
            is_neutral_venue: true,
            attendance: 60000,
            competitions: { name: 'FA Cup', type: 'cup' },
          }),
        ]}
      />
    );

    expect(statValue('Avg Crowd')).toBe('22,000');
    expect(statValue('Avg Home Crowd')).toBe('2,000');
    expect(statValue('Avg Away Crowd')).toBe('4,000');
  });

  it('shows a dash for an average with no recorded crowds', () => {
    render(
      <SeasonStats seasonName="2025-26" matches={[makeMatch({ id: 'h', is_home_match: true, attendance: 2500 })]} />
    );

    expect(statValue('Avg Home Crowd')).toBe('2,500');
    expect(statValue('Avg Away Crowd')).toBe('-');
  });

  it("averages the opponent's shots and corners as shots faced and corners conceded", () => {
    render(
      <SeasonStats
        seasonName="2025-26"
        matches={[
          // At home Spurs are the home side, so the opponent's figures are the away ones
          makeMatch({
            id: 'home',
            is_home_match: true,
            home_possession: 60,
            away_possession: 40,
            home_total_shots: 15,
            away_total_shots: 6,
            home_corners: 8,
            away_corners: 2,
          }),
          makeMatch({
            id: 'away',
            is_home_match: false,
            home_possession: 55,
            away_possession: 45,
            home_total_shots: 10,
            away_total_shots: 9,
            home_corners: 6,
            away_corners: 4,
          }),
          // No match stats recorded: left out of the averages
          makeMatch({ id: 'none' }),
        ]}
      />
    );

    expect(statValue('Avg Total Shots')).toBe('12.0');
    expect(statValue('Avg Shots Faced')).toBe('8.0');
    expect(statValue('Avg Corners')).toBe('6.0');
    expect(statValue('Avg Corners Conceded')).toBe('4.0');
  });
});
