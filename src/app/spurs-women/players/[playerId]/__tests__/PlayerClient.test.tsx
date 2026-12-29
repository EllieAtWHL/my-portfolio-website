import { render, screen, within, fireEvent } from '@testing-library/react';
import PlayerClient from '../PlayerClient';
import type { Player, PlayerMatchAppearance } from '@/lib/data/players';
import type { Match } from '@/lib/data/matches';
import { imageSrc } from '@/test-utils/next-image';

const makeMatch = (overrides: Partial<Match> = {}): Match => ({
  id: 'match-1',
  date: '2026-03-01',
  kickoff_time: '15:00',
  home_team: {
    id: 1,
    name: 'Tottenham Hotspur',
    short_name: 'Spurs',
    primary_color: '#132257',
    secondary_color: '#ffffff',
    is_tottenham: true,
  },
  away_team: {
    id: 2,
    name: 'Chelsea',
    short_name: 'Chelsea',
    primary_color: '#034694',
    secondary_color: '#ffffff',
    is_tottenham: false,
  },
  spurs_score: 2,
  opponent_score: 1,
  spurs_score_aet: null,
  opponent_score_aet: null,
  spurs_score_pens: null,
  opponent_score_pens: null,
  attended: false,
  is_home_match: true,
  is_neutral_venue: false,
  stadium_id: 'stadium-1',
  stadium_display_name: 'Tottenham Hotspur Stadium',
  stadium_slug: 'tottenham-hotspur-stadium',
  attendance: null,
  notes: null,
  competitions: { name: "Women's Super League", type: 'league' },
  season_id: 'season-1',
  home_possession: null,
  away_possession: null,
  home_total_shots: null,
  away_total_shots: null,
  home_shots_on_target: null,
  away_shots_on_target: null,
  home_corners: null,
  away_corners: null,
  ...overrides,
});

const region = (name: string) => within(screen.getByRole('region', { name }));
// A stat tile's value, by its label, in the named section (Overview by default).
const statValue = (label: string, section = 'Overview'): string =>
  region(section).getByText(label).previousElementSibling!.textContent!;
// A summary table row's cells (Apps, Starts, Sub, Mins, Goals, Assists).
const tableRow = (section: string, rowLabel: string) =>
  [...region(section).getByRole('rowheader', { name: rowLabel }).closest('tr')!.querySelectorAll('td')].map(
    (td) => td.textContent
  );

const makeAppearance = (overrides: Partial<PlayerMatchAppearance> = {}): PlayerMatchAppearance => ({
  match: makeMatch(),
  team_id: 1,
  started: true,
  was_substitute: false,
  was_unused_substitute: false,
  minutes_played: 90,
  goals: 1,
  assists: 0,
  yellow_cards: 0,
  red_cards: 0,
  player_rating: null,
  player_of_the_match: false,
  minute_on: null,
  minute_off: null,
  captain: null,
  clean_sheet: null,
  saves: null,
  ...overrides,
});

const basePlayer: Player = {
  id: 'player-1',
  first_name: 'Bethany',
  last_name: 'England',
  date_of_birth: null,
  nationality: 'England',
  position: 'Forward',
  height_cm: 170,
  weight_kg: 65,
  profile_image_url: null,
  squad_number: 9,
  legacy_number: null,
  retired_on: null,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
};

describe('PlayerClient', () => {
  it('renders the profile photo when profile_image_url is set', () => {
    render(<PlayerClient player={{ ...basePlayer, profile_image_url: 'https://cdn.example.com/photo.webp' }} />);

    const image = screen.getByRole('img', { name: 'Bethany England' });
    expect(imageSrc(image)).toBe('https://cdn.example.com/photo.webp');
  });

  it('shows a two-line initials placeholder with squad number instead of hiding the card when there is no photo', () => {
    render(<PlayerClient player={{ ...basePlayer, profile_image_url: null }} />);

    const profileCard = within(screen.getByTestId('player-photo'));
    expect(profileCard.queryByRole('img')).not.toBeInTheDocument();
    expect(profileCard.getByText('BE')).toBeInTheDocument();
    expect(profileCard.getByText('#9')).toBeInTheDocument();
  });

  it('falls back to a last-name-only initial when first_name is missing', () => {
    render(<PlayerClient player={{ ...basePlayer, profile_image_url: null, first_name: null }} />);

    const profileCard = within(screen.getByTestId('player-photo'));
    expect(profileCard.getByText('E')).toBeInTheDocument();
  });

  it('omits the squad number line when the player has none', () => {
    render(<PlayerClient player={{ ...basePlayer, profile_image_url: null, squad_number: null }} />);

    const profileCard = within(screen.getByTestId('player-photo'));
    expect(profileCard.queryByText(/^#/)).not.toBeInTheDocument();
  });

  it('shows the legacy number badge when the player has a legacy number', () => {
    render(<PlayerClient player={{ ...basePlayer, legacy_number: 42 }} />);

    expect(screen.getByRole('img', { name: 'Legacy number 42' })).toBeInTheDocument();
  });

  it('omits the legacy number badge when the player has none', () => {
    render(<PlayerClient player={{ ...basePlayer, legacy_number: null }} />);

    expect(screen.queryByRole('img', { name: /Legacy number/ })).not.toBeInTheDocument();
  });

  it('links Current Club to the team page when the player has a current club', () => {
    render(
      <PlayerClient player={{ ...basePlayer, current_club: { id: 1, name: 'Tottenham Hotspur', onLoanFrom: null } }} />
    );

    const link = screen.getByRole('link', { name: 'Tottenham Hotspur' });
    expect(link).toHaveAttribute('href', '/spurs-women/teams/1');
  });

  it('shows the parent club when the current club is an active loan', () => {
    render(
      <PlayerClient
        player={{
          ...basePlayer,
          current_club: { id: 20, name: 'Reading', onLoanFrom: { id: 1, name: 'Tottenham Hotspur' } },
        }}
      />
    );

    const link = screen.getByRole('link', { name: 'Reading' });
    expect(link).toHaveAttribute('href', '/spurs-women/teams/20');
    expect(screen.getByText('(on loan from Tottenham Hotspur)')).toBeInTheDocument();
  });

  it('shows "No club found" instead of a link when the player has no current club', () => {
    render(<PlayerClient player={{ ...basePlayer, current_club: null }} />);

    expect(screen.getByText('No club found')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /tottenham/i })).not.toBeInTheDocument();
  });

  it('shows "Retired" with the date for a retired player with no current club (WEB-165)', () => {
    render(<PlayerClient player={{ ...basePlayer, current_club: null, retired_on: '2025-05-31' }} />);

    expect(screen.getByText('Retired (31/05/2025)')).toBeInTheDocument();
    expect(screen.queryByText('No club found')).not.toBeInTheDocument();
  });

  it('shows her current club rather than "Retired" while a club spell is still open', () => {
    render(
      <PlayerClient
        player={{
          ...basePlayer,
          current_club: { id: 1, name: 'Tottenham Hotspur', onLoanFrom: null },
          retired_on: '2025-05-31',
        }}
      />
    );

    expect(screen.getByRole('link', { name: 'Tottenham Hotspur' })).toBeInTheDocument();
    expect(screen.queryByText(/Retired/)).not.toBeInTheDocument();
  });

  it('formats date of birth consistently regardless of runtime locale', () => {
    render(<PlayerClient player={{ ...basePlayer, date_of_birth: '1994-06-03' }} />);

    expect(screen.getByText('03/06/1994')).toBeInTheDocument();
  });

  it('renders a Club History entry with team link, dates, squad number, and loan tag', () => {
    render(
      <PlayerClient
        player={{
          ...basePlayer,
          history: [
            {
              team: { id: 5, name: 'Chelsea' },
              joined_on: '2020-07-01',
              left_on: '2023-01-04',
              squad_number: 10,
              on_loan_from_team: { id: 1, name: 'Tottenham Hotspur' },
            },
          ],
        }}
      />
    );

    expect(screen.getByText('Club History')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Chelsea' });
    expect(link).toHaveAttribute('href', '/spurs-women/teams/5');
    expect(screen.getByText('· #10')).toBeInTheDocument();
    expect(screen.getByText('· On loan from Tottenham Hotspur')).toBeInTheDocument();
    expect(screen.getByText('01/07/2020 – 04/01/2023')).toBeInTheDocument();
  });

  it('shows "Present" for an ongoing history entry with no left_on', () => {
    render(
      <PlayerClient
        player={{
          ...basePlayer,
          history: [
            {
              team: { id: 1, name: 'Tottenham Hotspur' },
              joined_on: '2023-01-05',
              left_on: null,
              squad_number: 7,
              on_loan_from_team: null,
            },
          ],
        }}
      />
    );

    expect(screen.getByText('05/01/2023 – Present')).toBeInTheDocument();
  });

  it('does not render the Club History section when history is empty or absent', () => {
    render(<PlayerClient player={{ ...basePlayer, history: [] }} />);
    expect(screen.queryByText('Club History')).not.toBeInTheDocument();
  });

  it('does not render Career Stats or Matches when there is no match history', () => {
    render(<PlayerClient player={basePlayer} matchHistory={[]} />);
    expect(screen.queryByText('Career Stats')).not.toBeInTheDocument();
    expect(screen.queryByText('Matches')).not.toBeInTheDocument();
  });

  it('sums appearances, goals, assists, and cards across all matches into Career Stats', () => {
    const matchHistory = [
      makeAppearance({ match: makeMatch({ id: 'm1' }), goals: 2, assists: 1, yellow_cards: 1, red_cards: 0 }),
      makeAppearance({
        match: makeMatch({ id: 'm2', date: '2026-03-08' }),
        goals: 0,
        assists: 1,
        yellow_cards: 0,
        red_cards: 1,
      }),
    ];
    render(<PlayerClient player={basePlayer} matchHistory={matchHistory} />);

    expect(screen.getByText('Career Stats')).toBeInTheDocument();
    expect(statValue('Appearances')).toBe('2');
    expect(statValue('Goals')).toBe('2'); // 2 + 0
    expect(statValue('Assists')).toBe('2'); // 1 + 1
    expect(statValue('Yellow Cards')).toBe('1'); // 1 + 0
    expect(statValue('Red Cards')).toBe('1'); // 0 + 1
  });

  it('does not count an unused substitute appearance towards Appearances', () => {
    const matchHistory = [
      makeAppearance({
        match: makeMatch({ id: 'm1' }),
        started: true,
        was_substitute: false,
        was_unused_substitute: false,
      }),
      makeAppearance({
        match: makeMatch({ id: 'm2' }),
        started: false,
        was_substitute: true,
        was_unused_substitute: false,
      }),
      makeAppearance({
        match: makeMatch({ id: 'm3' }),
        started: false,
        was_substitute: false,
        was_unused_substitute: true,
        minutes_played: 0,
        goals: 0,
        assists: 0,
        yellow_cards: 0,
        red_cards: 0,
      }),
    ];
    render(<PlayerClient player={basePlayer} matchHistory={matchHistory} />);

    expect(statValue('Appearances')).toBe('2');
    expect(region('Overview').getByText('+ 1 as unused sub')).toBeInTheDocument();
  });

  it('lists every match from player stats records with opponent, competition, result, and per-match stats', () => {
    const matchHistory = [
      makeAppearance({
        match: makeMatch({ id: 'm1', date: '2026-03-01' }),
        goals: 2,
        assists: 1,
        minutes_played: 90,
      }),
    ];
    render(<PlayerClient player={basePlayer} matchHistory={matchHistory} />);

    const matches = region('Matches');
    const link = matches.getByRole('link', { name: 'Chelsea (H)' });
    expect(link).toHaveAttribute('href', '/spurs-women/matches/m1');
    expect(matches.getByText("Women's Super League")).toBeInTheDocument();
    expect(matches.getByText('2 - 1')).toBeInTheDocument();
    expect(matches.getByText('Started')).toBeInTheDocument();
  });

  it("labels each match row with the player's role: Started, Sub (on), or Unused Sub", () => {
    const matchHistory = [
      makeAppearance({
        match: makeMatch({ id: 'm1' }),
        started: true,
        was_substitute: false,
        was_unused_substitute: false,
        minutes_played: 90,
      }),
      makeAppearance({
        match: makeMatch({ id: 'm2' }),
        started: false,
        was_substitute: true,
        was_unused_substitute: false,
        minutes_played: 20,
      }),
      makeAppearance({
        match: makeMatch({ id: 'm3' }),
        started: false,
        was_substitute: false,
        was_unused_substitute: true,
        minutes_played: 0,
      }),
    ];
    render(<PlayerClient player={basePlayer} matchHistory={matchHistory} />);

    expect(screen.getByText('Started')).toBeInTheDocument();
    expect(screen.getByText('Sub (on)')).toBeInTheDocument();
    expect(screen.getByText('Unused Sub')).toBeInTheDocument();
  });

  it('narrows Career Stats and Matches to the selected competition filter', () => {
    const matchHistory = [
      makeAppearance({
        match: makeMatch({ id: 'm1', competitions: { name: "Women's Super League", type: 'league' } }),
        goals: 3,
      }),
      makeAppearance({
        match: makeMatch({
          id: 'm2',
          competitions: { name: 'FA Cup', type: 'cup' },
          away_team: {
            id: 3,
            name: 'Arsenal',
            short_name: 'Arsenal',
            primary_color: '#EF0107',
            secondary_color: '#ffffff',
            is_tottenham: false,
          },
        }),
        goals: 5,
      }),
    ];
    render(
      <PlayerClient player={basePlayer} matchHistory={matchHistory} seasons={[{ id: 'season-1', name: '2025/26' }]} />
    );

    // Both matches show before filtering
    expect(region('Matches').getByRole('link', { name: 'Chelsea (H)' })).toBeInTheDocument();
    expect(region('Matches').getByRole('link', { name: 'Arsenal (H)' })).toBeInTheDocument();
    expect(statValue('Goals')).toBe('8'); // total goals before filtering (3 + 5)

    fireEvent.click(screen.getByRole('button', { name: 'Expand filters' }));
    fireEvent.click(screen.getByRole('button', { name: 'Competition All' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'FA Cup' }));

    expect(region('Matches').queryByRole('link', { name: 'Chelsea (H)' })).not.toBeInTheDocument();
    expect(region('Matches').getByRole('link', { name: 'Arsenal (H)' })).toBeInTheDocument();
    expect(statValue('Goals')).toBe('5'); // goals narrowed to just the FA Cup match
    expect(region('By Competition').queryByRole('rowheader', { name: 'League' })).not.toBeInTheDocument();
    // The career sections ignore the filters
    expect(tableRow('Season by Season', '2025/26')).toEqual(['2', '2', '0', '180', '8', '0']);
  });

  describe('richer stats (WEB-375)', () => {
    const seasons = [
      { id: 'season-0', name: '2024/25' },
      { id: 'season-1', name: '2025/26' },
    ];
    const opponent = (id: number, name: string) => ({
      id,
      name,
      short_name: name,
      primary_color: '#000000',
      secondary_color: '#ffffff',
      is_tottenham: false,
    });

    it('splits apps, starts, subs, minutes, goals and assists by competition type, with a total', () => {
      const matchHistory = [
        makeAppearance({ match: makeMatch({ id: 'l1' }), goals: 1, assists: 1 }),
        makeAppearance({
          match: makeMatch({ id: 'c1', competitions: { name: 'FA Cup', type: 'cup' } }),
          started: false,
          was_substitute: true,
          minutes_played: 30,
          goals: 2,
        }),
        makeAppearance({
          match: makeMatch({ id: 'f1', competitions: { name: 'Friendly', type: 'friendly' } }),
          minutes_played: 45,
          goals: 0,
        }),
      ];
      render(<PlayerClient player={basePlayer} matchHistory={matchHistory} seasons={seasons} />);

      expect(tableRow('By Competition', 'League')).toEqual(['1', '1', '0', '90', '1', '1']);
      expect(tableRow('By Competition', 'Cup')).toEqual(['1', '0', '1', '30', '2', '0']);
      expect(tableRow('By Competition', 'Friendly')).toEqual(['1', '1', '0', '45', '0', '0']);
      expect(tableRow('By Competition', 'Total')).toEqual(['3', '2', '1', '165', '3', '1']);
    });

    it('shows a dash for rates below the minimum minutes, and the rates once she has enough', () => {
      const { unmount } = render(
        <PlayerClient player={basePlayer} matchHistory={[makeAppearance({ minutes_played: 10, goals: 1 })]} />
      );
      expect(statValue('Goals per 90', 'Per Minute')).toBe('-');
      expect(statValue('Mins per Goal', 'Per Minute')).toBe('-');
      expect(statValue('Avg Mins per App', 'Per Minute')).toBe('10');
      unmount();

      const matchHistory = [1, 2, 3].map((n) =>
        makeAppearance({ match: makeMatch({ id: `m${n}` }), goals: n === 1 ? 2 : 0, assists: n === 2 ? 1 : 0 })
      );
      render(<PlayerClient player={basePlayer} matchHistory={matchHistory} />);
      expect(statValue('Mins per Goal', 'Per Minute')).toBe('135');
      expect(statValue('Goals per 90', 'Per Minute')).toBe('0.67');
      expect(statValue('Assists per 90', 'Per Minute')).toBe('0.33');
      expect(statValue('G+A per 90', 'Per Minute')).toBe('1.00');
    });

    it('notes appearances with no minutes recorded, which the minute figures leave out', () => {
      render(
        <PlayerClient
          player={basePlayer}
          matchHistory={[
            makeAppearance({ match: makeMatch({ id: 'm1' }), minutes_played: 60 }),
            makeAppearance({ match: makeMatch({ id: 'm2' }), minutes_played: null }),
          ]}
        />
      );

      expect(statValue('Minutes')).toBe('60');
      expect(statValue('Avg Mins per App', 'Per Minute')).toBe('60');
      expect(region('Per Minute').getByText(/1 appearance has no minutes recorded/)).toBeInTheDocument();
    });

    it("shows the team's record with her on the pitch, with clean sheets worked out from the score", () => {
      const matchHistory = [
        makeAppearance({ match: makeMatch({ id: 'w', spurs_score: 1, opponent_score: 0 }) }),
        makeAppearance({ match: makeMatch({ id: 'd', spurs_score: 1, opponent_score: 1 }) }),
        makeAppearance({ match: makeMatch({ id: 'l', spurs_score: 0, opponent_score: 2 }) }),
        makeAppearance({ match: makeMatch({ id: 'w2', spurs_score: 3, opponent_score: 0 }) }),
        // An unused sub in a win doesn't count towards her record
        makeAppearance({
          match: makeMatch({ id: 'u', spurs_score: 5, opponent_score: 0 }),
          was_unused_substitute: true,
        }),
      ];
      render(<PlayerClient player={basePlayer} matchHistory={matchHistory} />);

      const section = 'Team Record When She Played';
      expect(statValue('Played', section)).toBe('4');
      expect(statValue('Won-Drawn-Lost', section)).toBe('2-1-1');
      expect(statValue('Win Rate', section)).toBe('50%');
      expect(statValue('Clean Sheets', section)).toBe('2');
      expect(region(section).queryByText('Saves')).not.toBeInTheDocument();
    });

    it('lists a match she played for another club against Spurs, but leaves it out of her stats', () => {
      const matchHistory = [
        makeAppearance({ match: makeMatch({ id: 'spurs' }), goals: 1 }),
        makeAppearance({
          match: makeMatch({ id: 'other', date: '2026-04-01', away_team: opponent(4, 'Arsenal') }),
          team_id: 4,
          goals: 2,
        }),
      ];
      render(<PlayerClient player={basePlayer} matchHistory={matchHistory} seasons={seasons} />);

      expect(region('Matches').getByRole('link', { name: 'Arsenal (H)' })).toBeInTheDocument();
      expect(statValue('Appearances')).toBe('1');
      expect(statValue('Goals')).toBe('1');
      expect(tableRow('Season by Season', '2025/26')).toEqual(['1', '1', '0', '90', '1', '0']);
    });

    it('shows her hat-tricks under Goals, and her first hat-trick as a milestone', () => {
      const matchHistory = [
        makeAppearance({ match: makeMatch({ id: 'one', date: '2025-09-01' }), goals: 1 }),
        makeAppearance({
          match: makeMatch({ id: 'hat-trick', date: '2025-09-08', away_team: opponent(5, 'Everton') }),
          goals: 3,
        }),
        makeAppearance({ match: makeMatch({ id: 'four', date: '2025-09-15' }), goals: 4 }),
      ];
      render(<PlayerClient player={basePlayer} matchHistory={matchHistory} seasons={seasons} />);

      expect(statValue('Goals')).toBe('8');
      expect(region('Overview').getByText('incl. 2 hat-tricks')).toBeInTheDocument();
      const firstHatTrick = region('Milestones').getByText('First hat-trick').closest('li')!;
      expect(firstHatTrick).toHaveTextContent('Everton (H)');
      expect(firstHatTrick.querySelector('a')).toHaveAttribute('href', '/spurs-women/matches/hat-trick');
    });

    it('says nothing about hat-tricks when she has none', () => {
      render(<PlayerClient player={basePlayer} matchHistory={[makeAppearance({ goals: 2 })]} seasons={seasons} />);

      expect(screen.queryByText(/hat-trick/)).not.toBeInTheDocument();
    });

    it('lists a season-by-season breakdown and milestones linked to their matches', () => {
      const matchHistory = [
        makeAppearance({ match: makeMatch({ id: 'debut', date: '2024-09-01', season_id: 'season-0' }), goals: 0 }),
        makeAppearance({
          match: makeMatch({ id: 'goal', date: '2025-09-07', away_team: opponent(4, 'Arsenal') }),
          goals: 1,
          started: false,
          was_substitute: true,
          minutes_played: 20,
        }),
      ];
      render(<PlayerClient player={basePlayer} matchHistory={matchHistory} seasons={seasons} />);

      expect(tableRow('Season by Season', '2024/25')).toEqual(['1', '1', '0', '90', '0', '0']);
      expect(tableRow('Season by Season', '2025/26')).toEqual(['1', '0', '1', '20', '1', '0']);
      expect(tableRow('Season by Season', 'Total')).toEqual(['2', '1', '1', '110', '1', '0']);

      const milestones = region('Milestones');
      expect(milestones.getByText('Debut').closest('li')!.querySelector('a')).toHaveAttribute(
        'href',
        '/spurs-women/matches/debut'
      );
      expect(milestones.getByText('First goal').closest('li')).toHaveTextContent('Arsenal (H)');
    });
  });
});
