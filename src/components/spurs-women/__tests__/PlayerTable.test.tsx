import { render, screen, fireEvent } from '@testing-library/react';
import PlayerTable from '../PlayerTable';
import type { PlayerWithStats } from '@/lib/data/teams';

const makePlayer = (overrides: Partial<PlayerWithStats>): PlayerWithStats => ({
  id: '1',
  first_name: 'First',
  last_name: 'Last',
  date_of_birth: null,
  nationality: 'England',
  position: 'Midfielder',
  height_cm: null,
  weight_kg: null,
  profile_image_url: null,
  squad_number: 10,
  legacy_number: null,
  retired_on: null,
  current_club: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  appearances: 1,
  starts: 1,
  sub_appearances: 0,
  minutes: 90,
  goals: 0,
  assists: 0,
  yellow_cards: 0,
  red_cards: 0,
  player_of_the_match: 0,
  minutes_per_goal: null,
  goal_contributions_per_90: null,
  ...overrides,
});

const STAT_HEADERS = [
  /^Apps/,
  /^Starts/,
  /^Sub/,
  /^Mins$/,
  /^Goals/,
  /^Assists/,
  /^Mins\/Goal/,
  /^G\+A\/90/,
  /^POTM/,
  /^Yellows/,
  /^Reds/,
];

describe('PlayerTable', () => {
  it('shows an empty-state message when there are no players', () => {
    render(<PlayerTable players={[]} />);

    expect(screen.getByText('No players to display')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('renders a row per player with their stats', () => {
    const players = [
      makePlayer({
        id: '1',
        first_name: 'Bethany',
        last_name: 'England',
        squad_number: 9,
        nationality: 'England',
        position: 'Forward',
        appearances: 12,
        goals: 5,
        assists: 2,
        yellow_cards: 1,
        red_cards: 0,
      }),
    ];
    render(<PlayerTable players={players} />);

    const row = screen.getByRole('link', { name: 'Bethany England' }).closest('tr')!;
    expect(row).toHaveTextContent('9');
    expect(row).toHaveTextContent('England');
    expect(row).toHaveTextContent('Forward');
    expect(row).toHaveTextContent('12');
    expect(row).toHaveTextContent('5');
    expect(row).toHaveTextContent('2');
    expect(row).toHaveTextContent('1');
  });

  it('constrains the table to a fixed scrollable height by default, but not when constrainHeight is false', () => {
    const players = [makePlayer({})];
    const { container, rerender } = render(<PlayerTable players={players} />);

    expect(container.querySelector('.max-h-96')).toBeInTheDocument();

    rerender(<PlayerTable players={players} constrainHeight={false} />);

    expect(container.querySelector('.max-h-96')).not.toBeInTheDocument();
  });

  it('links each player to their profile page', () => {
    render(<PlayerTable players={[makePlayer({ id: 'p42', first_name: 'Ann', last_name: 'Onym' })]} />);

    expect(screen.getByRole('link', { name: 'Ann Onym' })).toHaveAttribute('href', '/spurs-women/players/p42');
  });

  it('shows a dash for a missing squad number, nationality, or position', () => {
    const players = [makePlayer({ squad_number: null as unknown as number, nationality: '', position: '' })];
    render(<PlayerTable players={players} />);

    const row = screen.getByRole('link', { name: /Last/ }).closest('tr')!;
    const cells = row.querySelectorAll('td');
    expect(cells[0]).toHaveTextContent('-');
    expect(cells[3]).toHaveTextContent('-');
    expect(cells[4]).toHaveTextContent('-');
  });

  it('omits the Current Club column unless showCurrentClub is set, since a team-scoped fetch never resolves it', () => {
    const players = [makePlayer({ current_club: { id: 5, name: 'Chelsea', onLoanFrom: null } })];
    render(<PlayerTable players={players} />);

    expect(screen.queryByRole('columnheader', { name: /Current Club/ })).not.toBeInTheDocument();
    expect(screen.queryByText('Chelsea')).not.toBeInTheDocument();
  });

  it("shows a player's current club when showCurrentClub is set, e.g. where a former Spurs player has gone on to, and a dash when unknown", () => {
    const players = [
      makePlayer({
        first_name: 'Left',
        last_name: 'Player',
        current_club: { id: 5, name: 'Chelsea', onLoanFrom: null },
      }),
      makePlayer({ id: '2', first_name: 'Unknown', last_name: 'Whereabouts', current_club: null }),
    ];
    render(<PlayerTable players={players} showCurrentClub />);

    expect(screen.getByRole('link', { name: 'Left Player' }).closest('tr')).toHaveTextContent('Chelsea');
    expect(screen.getByRole('link', { name: 'Unknown Whereabouts' }).closest('tr')).toHaveTextContent('-');
  });

  it('shows "Retired" for a retired player with no current club (WEB-165)', () => {
    const players = [makePlayer({ first_name: 'Hung', last_name: 'Up', current_club: null, retired_on: '2025-05-31' })];
    render(<PlayerTable players={players} showCurrentClub />);

    expect(screen.getByRole('link', { name: 'Hung Up' }).closest('tr')).toHaveTextContent('Retired');
  });

  it("shows the parent club when a player's current club is an active loan", () => {
    const players = [
      makePlayer({
        first_name: 'On',
        last_name: 'Loan',
        current_club: { id: 20, name: 'Reading', onLoanFrom: { id: 1, name: 'Tottenham Hotspur' } },
      }),
    ];
    render(<PlayerTable players={players} showCurrentClub />);

    expect(screen.getByRole('link', { name: 'On Loan' }).closest('tr')).toHaveTextContent(
      'Reading (on loan from Tottenham Hotspur)'
    );
  });

  it('shows a legacy number badge in the Legacy # column (not next to the name), and a dash when unset', () => {
    const players = [
      makePlayer({ id: '1', first_name: 'Has', last_name: 'Legacy', legacy_number: 7 }),
      makePlayer({ id: '2', first_name: 'No', last_name: 'Legacy', legacy_number: null }),
    ];
    render(<PlayerTable players={players} />);

    const badge = screen.getByRole('img', { name: 'Legacy number 7' });
    expect(badge).toBeInTheDocument();
    expect(badge.closest('tr')).toBe(screen.getByRole('link', { name: 'Has Legacy' }).closest('tr'));
    expect(screen.getByRole('link', { name: 'Has Legacy' }).parentElement).not.toContainElement(badge);

    const noLegacyRow = screen.getByRole('link', { name: 'No Legacy' }).closest('tr')!;
    expect(noLegacyRow.querySelectorAll('td')[1]).toHaveTextContent('-');
  });

  it('defaults to sorting by name ascending', () => {
    const players = [
      makePlayer({ id: '1', first_name: 'Zoe', last_name: 'Zeta' }),
      makePlayer({ id: '2', first_name: 'Amy', last_name: 'Alpha' }),
    ];
    render(<PlayerTable players={players} />);

    const links = screen.getAllByRole('link');
    expect(links[0]).toHaveTextContent('Amy Alpha');
    expect(links[1]).toHaveTextContent('Zoe Zeta');
  });

  it('sorts by a numeric column when its header is clicked, and shows a sort indicator', () => {
    const players = [
      makePlayer({ id: '1', first_name: 'Low', last_name: 'Scorer', goals: 1 }),
      makePlayer({ id: '2', first_name: 'High', last_name: 'Scorer', goals: 9 }),
    ];
    render(<PlayerTable players={players} />);

    fireEvent.click(screen.getByRole('button', { name: /^Goals/ }));

    const links = screen.getAllByRole('link');
    expect(links[0]).toHaveTextContent('Low Scorer');
    expect(links[1]).toHaveTextContent('High Scorer');
    expect(screen.getByRole('columnheader', { name: /^Goals/ })).toHaveAttribute('aria-sort', 'ascending');
  });

  it('reverses sort direction when the same header is clicked again', () => {
    const players = [
      makePlayer({ id: '1', first_name: 'Low', last_name: 'Scorer', goals: 1 }),
      makePlayer({ id: '2', first_name: 'High', last_name: 'Scorer', goals: 9 }),
    ];
    render(<PlayerTable players={players} />);

    const goalsHeader = screen.getByRole('button', { name: /^Goals/ });
    fireEvent.click(goalsHeader);
    fireEvent.click(screen.getByRole('button', { name: /^Goals/ }));

    const links = screen.getAllByRole('link');
    expect(links[0]).toHaveTextContent('High Scorer');
    expect(links[1]).toHaveTextContent('Low Scorer');
    expect(screen.getByRole('columnheader', { name: /^Goals/ })).toHaveAttribute('aria-sort', 'descending');
  });

  it('sorts by legacy number, with unset numbers sorted last in both directions', () => {
    const players = [
      makePlayer({ id: '1', first_name: 'Has', last_name: 'Legacy', legacy_number: 7 }),
      makePlayer({ id: '2', first_name: 'No', last_name: 'Legacy', legacy_number: null }),
      makePlayer({ id: '3', first_name: 'Also', last_name: 'Has', legacy_number: 101 }),
    ];
    render(<PlayerTable players={players} />);

    const legacyHeader = screen.getByRole('button', { name: /^Legacy #/ });
    fireEvent.click(legacyHeader);

    let links = screen.getAllByRole('link');
    expect(links[0]).toHaveTextContent('Has Legacy');
    expect(links[1]).toHaveTextContent('Also Has');
    expect(links[2]).toHaveTextContent('No Legacy');

    // Reversing direction should flip the two set values, but the unset one
    // should stay last rather than jumping to the front.
    fireEvent.click(screen.getByRole('button', { name: /^Legacy #/ }));

    links = screen.getAllByRole('link');
    expect(links[0]).toHaveTextContent('Also Has');
    expect(links[1]).toHaveTextContent('Has Legacy');
    expect(links[2]).toHaveTextContent('No Legacy');
  });

  it('sorts by current club alphabetically, with unset clubs sorted first and "Retired" among the club names', () => {
    const players = [
      makePlayer({
        id: '1',
        first_name: 'At',
        last_name: 'Wolves',
        current_club: { id: 9, name: 'Wolves', onLoanFrom: null },
      }),
      makePlayer({ id: '2', first_name: 'No', last_name: 'Club', current_club: null }),
      makePlayer({
        id: '3',
        first_name: 'At',
        last_name: 'Chelsea',
        current_club: { id: 5, name: 'Chelsea', onLoanFrom: null },
      }),
      makePlayer({ id: '4', first_name: 'Is', last_name: 'Retired', current_club: null, retired_on: '2025-05-31' }),
    ];
    render(<PlayerTable players={players} showCurrentClub />);

    fireEvent.click(screen.getByRole('button', { name: /^Current Club/ }));

    const links = screen.getAllByRole('link');
    expect(links[0]).toHaveTextContent('No Club');
    expect(links[1]).toHaveTextContent('At Chelsea');
    expect(links[2]).toHaveTextContent('Is Retired');
    expect(links[3]).toHaveTextContent('At Wolves');
  });

  it('sorts by position in on-pitch order (GK, DEF, MID, FWD), not alphabetically, with unset/unrecognised sorted last in both directions', () => {
    const players = [
      makePlayer({ id: '1', first_name: 'Is', last_name: 'Forward', position: 'Forward' }),
      makePlayer({ id: '2', first_name: 'Is', last_name: 'Goalkeeper', position: 'Goalkeeper' }),
      makePlayer({ id: '3', first_name: 'No', last_name: 'Position', position: '' }),
      makePlayer({ id: '4', first_name: 'Is', last_name: 'Defender', position: 'Defender' }),
      makePlayer({ id: '5', first_name: 'Is', last_name: 'Midfielder', position: 'Midfielder' }),
    ];
    render(<PlayerTable players={players} />);

    const positionHeader = screen.getByRole('button', { name: /^Position/ });
    fireEvent.click(positionHeader);

    let links = screen.getAllByRole('link');
    expect(links[0]).toHaveTextContent('Is Goalkeeper');
    expect(links[1]).toHaveTextContent('Is Defender');
    expect(links[2]).toHaveTextContent('Is Midfielder');
    expect(links[3]).toHaveTextContent('Is Forward');
    expect(links[4]).toHaveTextContent('No Position');

    // Alphabetically, "Forward" would sort before "Goalkeeper" - confirms
    // this isn't a plain string comparison.
    fireEvent.click(screen.getByRole('button', { name: /^Position/ }));

    links = screen.getAllByRole('link');
    expect(links[0]).toHaveTextContent('Is Forward');
    expect(links[1]).toHaveTextContent('Is Midfielder');
    expect(links[2]).toHaveTextContent('Is Defender');
    expect(links[3]).toHaveTextContent('Is Goalkeeper');
    expect(links[4]).toHaveTextContent('No Position');
  });

  it('sorts by squad number, with unset numbers sorted last in both directions', () => {
    const players = [
      makePlayer({ id: '1', first_name: 'Has', last_name: 'Number', squad_number: 5 }),
      makePlayer({ id: '2', first_name: 'No', last_name: 'Number', squad_number: null as unknown as number }),
      makePlayer({ id: '3', first_name: 'Also', last_name: 'Has', squad_number: 10 }),
    ];
    render(<PlayerTable players={players} />);

    const squadHeader = screen.getByRole('button', { name: /^#/ });
    fireEvent.click(squadHeader);

    let links = screen.getAllByRole('link');
    expect(links[0]).toHaveTextContent('Has Number');
    expect(links[1]).toHaveTextContent('Also Has');
    expect(links[2]).toHaveTextContent('No Number');

    fireEvent.click(screen.getByRole('button', { name: /^#/ }));

    links = screen.getAllByRole('link');
    expect(links[0]).toHaveTextContent('Also Has');
    expect(links[1]).toHaveTextContent('Has Number');
    expect(links[2]).toHaveTextContent('No Number');
  });

  it('switching to a new sort column resets direction to ascending', () => {
    const players = [
      makePlayer({ id: '1', first_name: 'A', last_name: 'Aaronson', squad_number: 2, goals: 9 }),
      makePlayer({ id: '2', first_name: 'B', last_name: 'Barrett', squad_number: 1, goals: 1 }),
    ];
    render(<PlayerTable players={players} />);

    fireEvent.click(screen.getByRole('button', { name: /^Goals/ }));
    fireEvent.click(screen.getByRole('button', { name: /^#/ }));

    expect(screen.getByRole('columnheader', { name: /^#/ })).toHaveAttribute('aria-sort', 'ascending');
    const links = screen.getAllByRole('link');
    expect(links[0]).toHaveTextContent('B Barrett');
    expect(links[1]).toHaveTextContent('A Aaronson');
  });

  describe('starts, minutes, rates and POTM (WEB-375)', () => {
    it('shows each new figure, with a dash for a rate that has no value', () => {
      render(
        <PlayerTable
          players={[
            makePlayer({
              first_name: 'Ann',
              last_name: 'Onym',
              appearances: 7,
              starts: 5,
              sub_appearances: 2,
              minutes: 512,
              goals: 4,
              assists: 3,
              minutes_per_goal: 128,
              goal_contributions_per_90: 1.2305,
              player_of_the_match: 2,
            }),
            makePlayer({ id: '2', first_name: 'No', last_name: 'Rates' }),
          ]}
        />
      );

      const cells = (name: string) =>
        [...screen.getByRole('link', { name }).closest('tr')!.querySelectorAll('td')]
          .slice(5)
          .map((td) => td.textContent);
      expect(cells('Ann Onym')).toEqual(['7', '5', '2', '512', '4', '3', '128', '1.23', '2', '0', '0']);
      expect(cells('No Rates')).toEqual(['1', '1', '0', '90', '0', '0', '-', '-', '0', '0', '0']);
    });

    it('explains each abbreviated header', () => {
      render(<PlayerTable players={[makePlayer({})]} />);

      expect(screen.getByTitle('Player of the match awards')).toHaveTextContent('POTM');
      expect(screen.getByTitle(/^Goals plus assists per 90 minutes/)).toHaveTextContent('G+A/90');
      expect(screen.getByTitle(/^Minutes per goal/)).toHaveTextContent('Mins/Goal');
    });

    it('sorts a rate with dashes last in both directions', () => {
      render(
        <PlayerTable
          players={[
            makePlayer({ id: '1', last_name: 'Dash', goal_contributions_per_90: null }),
            makePlayer({ id: '2', last_name: 'Low', goal_contributions_per_90: 0.2 }),
            makePlayer({ id: '3', last_name: 'High', goal_contributions_per_90: 0.9 }),
          ]}
        />
      );
      const order = () => screen.getAllByRole('link').map((link) => link.textContent?.trim());

      fireEvent.click(screen.getByRole('button', { name: /^G\+A\/90/ }));
      expect(order()).toEqual(['First Low', 'First High', 'First Dash']);

      fireEvent.click(screen.getByRole('button', { name: /^G\+A\/90/ }));
      expect(order()).toEqual(['First High', 'First Low', 'First Dash']);
    });

    it('sorts from a header button, so it works from the keyboard, and marks the sorted column', () => {
      render(<PlayerTable players={[makePlayer({})]} />);

      const mins = screen.getByRole('columnheader', { name: /^Mins$/ });
      expect(mins).toHaveAttribute('aria-sort', 'none');
      expect(screen.getByRole('columnheader', { name: /^Name/ })).toHaveAttribute('aria-sort', 'ascending');

      fireEvent.click(screen.getByRole('button', { name: /^Mins$/ }));
      expect(mins).toHaveAttribute('aria-sort', 'ascending');
    });
  });

  describe('without stats, with Spurs spells (a non-Tottenham team roster, WEB-344)', () => {
    const noStats = {
      appearances: undefined,
      starts: undefined,
      sub_appearances: undefined,
      minutes: undefined,
      goals: undefined,
      assists: undefined,
      yellow_cards: undefined,
      red_cards: undefined,
      player_of_the_match: undefined,
      minutes_per_goal: undefined,
      goal_contributions_per_90: undefined,
    };

    it('shows the stats columns by default, and hides them when showStats is false', () => {
      const players = [makePlayer({})];
      const { rerender } = render(<PlayerTable players={players} />);

      for (const name of STAT_HEADERS) {
        expect(screen.getByRole('columnheader', { name })).toBeInTheDocument();
      }

      rerender(<PlayerTable players={[makePlayer(noStats)]} showStats={false} />);

      for (const name of STAT_HEADERS) {
        expect(screen.queryByRole('columnheader', { name })).not.toBeInTheDocument();
      }
      expect(screen.getByRole('link', { name: 'First Last' }).closest('tr')!.querySelectorAll('td')).toHaveLength(5);
    });

    it('omits the Spurs Spell column unless showSpursSpell is set', () => {
      render(
        <PlayerTable
          players={[makePlayer({ tottenham_spells: [{ joined_on: '2019-07-01', left_on: '2023-06-30' }] })]}
        />
      );

      expect(screen.queryByRole('columnheader', { name: /Spurs Spell/ })).not.toBeInTheDocument();
      expect(screen.queryByText('2019–2023')).not.toBeInTheDocument();
    });

    it("shows each player's Tottenham spells, and a dash for one who never played for Spurs", () => {
      const players = [
        makePlayer({
          id: '1',
          first_name: 'Two',
          last_name: 'Spells',
          tottenham_spells: [
            { joined_on: '2017-07-01', left_on: '2019-06-30' },
            { joined_on: '2021-07-01', left_on: '2023-06-30' },
          ],
        }),
        makePlayer({
          id: '2',
          first_name: 'Still',
          last_name: 'Spurs',
          tottenham_spells: [{ joined_on: '2024-07-01', left_on: null }],
        }),
        makePlayer({ id: '3', first_name: 'Never', last_name: 'Spurs', tottenham_spells: [] }),
      ];
      render(<PlayerTable players={players} showStats={false} showSpursSpell />);

      expect(screen.getByRole('columnheader', { name: /Spurs Spell/ })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Two Spells' }).closest('tr')).toHaveTextContent('2017–2019, 2021–2023');
      expect(screen.getByRole('link', { name: 'Still Spurs' }).closest('tr')).toHaveTextContent('2024–');
      const neverCells = screen.getByRole('link', { name: 'Never Spurs' }).closest('tr')!.querySelectorAll('td');
      expect(neverCells[neverCells.length - 1]).toHaveTextContent('-');
    });

    it('sorts by Spurs spell start, with players who never played for Spurs last in both directions', () => {
      const players = [
        makePlayer({ id: '1', first_name: 'Never', last_name: 'Spurs', tottenham_spells: [] }),
        makePlayer({
          id: '2',
          first_name: 'Late',
          last_name: 'Joiner',
          tottenham_spells: [{ joined_on: '2022-07-01', left_on: null }],
        }),
        makePlayer({
          id: '3',
          first_name: 'Early',
          last_name: 'Joiner',
          tottenham_spells: [{ joined_on: '2016-07-01', left_on: '2018-06-30' }],
        }),
      ];
      render(<PlayerTable players={players} showStats={false} showSpursSpell />);

      const names = () => screen.getAllByRole('link').map((link) => link.textContent);

      fireEvent.click(screen.getByRole('button', { name: /^Spurs Spell/ }));
      expect(names()).toEqual(['Early Joiner', 'Late Joiner', 'Never Spurs']);
      expect(screen.getByRole('columnheader', { name: /Spurs Spell/ })).toHaveTextContent('Spurs Spell ↑');

      fireEvent.click(screen.getByRole('button', { name: /^Spurs Spell/ }));
      expect(names()).toEqual(['Late Joiner', 'Early Joiner', 'Never Spurs']);
    });
  });
});
