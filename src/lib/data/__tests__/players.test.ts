import { beforeEach, describe, it, expect, jest } from '@jest/globals';
import { mockSupabaseFrom } from '@/test-utils/supabase-query-mock';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function makePlayer(overrides: Record<string, any> = {}) {
  return {
    id: 'player-1',
    first_name: 'Bethany',
    last_name: 'England',
    date_of_birth: '1994-06-09',
    nationality: 'England',
    position: 'Forward',
    height_cm: 173,
    weight_kg: 65,
    profile_image_url: null,
    squad_number: null,
    created_at: '2020-01-01T00:00:00.000Z',
    updated_at: '2020-01-01T00:00:00.000Z',
    player_history: [],
    ...overrides,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function makeStatRow(overrides: Record<string, any> = {}) {
  return {
    id: 'stat-1',
    player_id: 'player-1',
    match_id: 'match-1',
    team_id: 1,
    started: true,
    was_substitute: false,
    was_unused_substitute: false,
    minute_on: 0,
    minute_off: null,
    minutes_played: 90,
    goals: 1,
    assists: 0,
    yellow_cards: 0,
    red_cards: 0,
    clean_sheet: null,
    saves: null,
    shots: 3,
    shots_on_target: 2,
    passes_completed: 40,
    passes_attempted: 50,
    tackles: 1,
    interceptions: 2,
    clearances: 0,
    fouls_committed: 1,
    fouls_won: 2,
    offsides: 0,
    player_rating: 7.5,
    player_of_the_match: false,
    created_at: '2024-01-01T00:00:00.000Z',
    player: makePlayer(),
    ...overrides,
  };
}

describe('players data layer', () => {
  describe('getPlayersByMatch', () => {
    it('maps player_stats rows to PlayerWithStats, resolving squad_number from active Tottenham history', async () => {
      jest.resetModules();
      const statRow = makeStatRow({
        player: makePlayer({
          player_history: [
            { team_id: 2, squad_number: 99, left_on: null }, // wrong team, ignored
            { team_id: 1, squad_number: 9, left_on: null }, // active Tottenham history
          ],
        }),
      });
      const mockFrom = mockSupabaseFrom({
        player_stats: { data: [statRow], error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayersByMatch } = await import('@/lib/data/players');
      const result = await getPlayersByMatch('match-1');

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('player-1');
      expect(result[0].squad_number).toBe(9);
      expect(result[0].player_stats).toMatchObject({
        id: 'stat-1',
        player_id: 'player-1',
        match_id: 'match-1',
        goals: 1,
        player_rating: 7.5,
      });
    });

    it('returns squad_number null when the only history entry has already left the team', async () => {
      jest.resetModules();
      const statRow = makeStatRow({
        player: makePlayer({
          player_history: [{ team_id: 1, squad_number: 9, left_on: '2000-01-01' }],
        }),
      });
      const mockFrom = mockSupabaseFrom({
        player_stats: { data: [statRow], error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayersByMatch } = await import('@/lib/data/players');
      const result = await getPlayersByMatch('match-1');

      expect(result[0].squad_number).toBeNull();
    });

    it('returns squad_number null when a future left_on has not yet taken effect (still counts as active)', async () => {
      jest.resetModules();
      const statRow = makeStatRow({
        player: makePlayer({
          player_history: [{ team_id: 1, squad_number: 4, left_on: '2099-01-01' }],
        }),
      });
      const mockFrom = mockSupabaseFrom({
        player_stats: { data: [statRow], error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayersByMatch } = await import('@/lib/data/players');
      const result = await getPlayersByMatch('match-1');

      // left_on is in the future, so this history record is still "current" -> squad number applies
      expect(result[0].squad_number).toBe(4);
    });

    it('returns squad_number null when player has no player_history at all', async () => {
      jest.resetModules();
      const statRow = makeStatRow({ player: makePlayer({ player_history: undefined }) });
      const mockFrom = mockSupabaseFrom({
        player_stats: { data: [statRow], error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayersByMatch } = await import('@/lib/data/players');
      const result = await getPlayersByMatch('match-1');

      expect(result[0].squad_number).toBeNull();
    });

    it('propagates the error when the query fails', async () => {
      jest.resetModules();
      const mockFrom = mockSupabaseFrom({
        player_stats: { data: null, error: { message: 'db down' } },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayersByMatch } = await import('@/lib/data/players');
      await expect(getPlayersByMatch('match-1')).rejects.toBeTruthy();
    });

    it('resolves squad_number as of the match date, not today, for a player who has since left the team', async () => {
      // Regression test for WEB-116: a player who has left Tottenham by "today"
      // should still show the squad number they wore on the date of this (older) match.
      jest.resetModules();
      const statRow = makeStatRow({
        match: { date: '2024-03-01' },
        player: makePlayer({
          player_history: [{ team_id: 1, squad_number: 9, joined_on: '2022-01-01', left_on: '2025-06-30' }],
        }),
      });
      const mockFrom = mockSupabaseFrom({
        player_stats: { data: [statRow], error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayersByMatch } = await import('@/lib/data/players');
      const result = await getPlayersByMatch('match-1');

      expect(result[0].squad_number).toBe(9);
    });

    it('resolves squad_number null when the match predates the player joining the team', async () => {
      jest.resetModules();
      const statRow = makeStatRow({
        match: { date: '2021-01-01' },
        player: makePlayer({
          player_history: [{ team_id: 1, squad_number: 9, joined_on: '2022-01-01', left_on: null }],
        }),
      });
      const mockFrom = mockSupabaseFrom({
        player_stats: { data: [statRow], error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayersByMatch } = await import('@/lib/data/players');
      const result = await getPlayersByMatch('match-1');

      expect(result[0].squad_number).toBeNull();
    });

    it('resolves the correct squad number when a player wore different numbers in different stints', async () => {
      jest.resetModules();
      const statRow = makeStatRow({
        match: { date: '2019-05-01' },
        player: makePlayer({
          player_history: [
            { team_id: 1, squad_number: 7, joined_on: '2023-01-01', left_on: null }, // current number
            { team_id: 1, squad_number: 22, joined_on: '2018-01-01', left_on: '2020-01-01' }, // number worn on the match date
          ],
        }),
      });
      const mockFrom = mockSupabaseFrom({
        player_stats: { data: [statRow], error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayersByMatch } = await import('@/lib/data/players');
      const result = await getPlayersByMatch('match-1');

      expect(result[0].squad_number).toBe(22);
    });
  });

  describe('getTeamLineupsByMatch', () => {
    it('groups player_stats rows by team_id into separate lineups', async () => {
      jest.resetModules();
      const rowTeam1 = makeStatRow({
        id: 'stat-1',
        team_id: 1,
        player_id: 'p1',
        player: makePlayer({ id: 'p1', last_name: 'Blindkilde Brown' }),
      });
      const rowTeam2a = makeStatRow({
        id: 'stat-2',
        team_id: 2,
        player_id: 'p2',
        player: makePlayer({ id: 'p2', last_name: 'Opponent One' }),
      });
      const rowTeam2b = makeStatRow({
        id: 'stat-3',
        team_id: 2,
        player_id: 'p3',
        player: makePlayer({ id: 'p3', last_name: 'Opponent Two' }),
      });

      const mockFrom = mockSupabaseFrom({
        player_history: { data: [], error: null },
        player_stats: { data: [rowTeam1, rowTeam2a, rowTeam2b], error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getTeamLineupsByMatch } = await import('@/lib/data/players');
      const result = await getTeamLineupsByMatch('match-1');

      expect(result).toHaveLength(2);

      const team1 = result.find((t) => t.team_id === 1);
      const team2 = result.find((t) => t.team_id === 2);

      expect(team1?.players).toHaveLength(1);
      expect(team1?.players[0].id).toBe('p1');

      expect(team2?.players).toHaveLength(2);
      expect(team2?.players.map((p) => p.id)).toEqual(['p2', 'p3']);
    });

    it('parses team_id keys as numbers, not strings', async () => {
      jest.resetModules();
      const row = makeStatRow({ team_id: 42 });
      const mockFrom = mockSupabaseFrom({
        player_history: { data: [], error: null },
        player_stats: { data: [row], error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getTeamLineupsByMatch } = await import('@/lib/data/players');
      const result = await getTeamLineupsByMatch('match-1');

      expect(result[0].team_id).toBe(42);
      expect(typeof result[0].team_id).toBe('number');
    });

    it('propagates the error when the player_stats query fails', async () => {
      jest.resetModules();
      const mockFrom = mockSupabaseFrom({
        player_history: { data: [], error: null },
        player_stats: { data: null, error: { message: 'db down' } },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getTeamLineupsByMatch } = await import('@/lib/data/players');
      await expect(getTeamLineupsByMatch('match-1')).rejects.toBeTruthy();
    });

    it('resolves squad_number as of the match date, not today, for a player who has since left the team', async () => {
      // Regression test for WEB-116.
      jest.resetModules();
      const row = makeStatRow({
        match: { date: '2024-03-01' },
        player: makePlayer({
          player_history: [{ team_id: 1, squad_number: 9, joined_on: '2022-01-01', left_on: '2025-06-30' }],
        }),
      });
      const mockFrom = mockSupabaseFrom({
        player_history: { data: [], error: null },
        player_stats: { data: [row], error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getTeamLineupsByMatch } = await import('@/lib/data/players');
      const result = await getTeamLineupsByMatch('match-1');

      expect(result[0].players[0].squad_number).toBe(9);
    });
  });

  describe('getPlayerById', () => {
    it('returns the player on success', async () => {
      jest.resetModules();
      const player = makePlayer({ id: 'player-42' });
      const mockFrom = mockSupabaseFrom({
        players: { data: player, error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayerById } = await import('@/lib/data/players');
      const result = await getPlayerById('player-42');

      expect(result).toEqual({ ...player, current_club: null, history: [] });
    });

    it('resolves squad_number from active Tottenham history rather than the players table', async () => {
      // squad_number doesn't live on the players table - it's per team_id stint
      // in player_history, since it can change (e.g. a renumbering).
      jest.resetModules();
      const player = makePlayer({
        id: 'player-42',
        player_history: [
          { team_id: 5, squad_number: 99, left_on: null }, // different team, ignored
          { team_id: 1, squad_number: 32, left_on: '2020-01-01' }, // past Tottenham stint, ignored
          { team_id: 1, squad_number: 7, left_on: null }, // current Tottenham stint
        ],
      });
      const mockFrom = mockSupabaseFrom({
        players: { data: player, error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayerById } = await import('@/lib/data/players');
      const result = await getPlayerById('player-42');

      expect(result?.squad_number).toBe(7);
    });

    it('resolves current_club from whichever history entry is current, regardless of team', async () => {
      // Unlike squad_number, current club isn't limited to Tottenham - a player's
      // current_club should reflect whichever team they have an ongoing stint with.
      jest.resetModules();
      const player = makePlayer({
        id: 'player-42',
        player_history: [
          { team_id: 1, left_on: '2023-01-04', team: { id: 1, name: 'Tottenham Hotspur' } }, // past stint, ignored
          { team_id: 5, left_on: null, team: { id: 5, name: 'Chelsea' } }, // current stint, different club
        ],
      });
      const mockFrom = mockSupabaseFrom({
        players: { data: player, error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayerById } = await import('@/lib/data/players');
      const result = await getPlayerById('player-42');

      expect(result?.current_club).toEqual({ id: 5, name: 'Chelsea', onLoanFrom: null });
    });

    it('prefers the loan record when an active loan overlaps an open parent-club record', async () => {
      // The bug this guards against: a player can have two simultaneously-open
      // player_history rows (an outbound loan while their Tottenham contract
      // stays open with no left_on). Picking one via plain .find() with no
      // ordering was previously arbitrary/DB-order-dependent - the most
      // recently joined open record wins deterministically, which here is the
      // loan (its parent club is surfaced via onLoanFrom).
      jest.resetModules();
      const player = makePlayer({
        id: 'player-42',
        player_history: [
          {
            team_id: 1,
            joined_on: '2022-01-01',
            left_on: null,
            team: { id: 1, name: 'Tottenham Hotspur' },
            on_loan_from_team: null,
          },
          {
            team_id: 20,
            joined_on: '2026-01-04',
            left_on: null,
            team: { id: 20, name: 'Reading' },
            on_loan_from_team: { id: 1, name: 'Tottenham Hotspur' },
          },
        ],
      });
      const mockFrom = mockSupabaseFrom({
        players: { data: player, error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayerById } = await import('@/lib/data/players');
      const result = await getPlayerById('player-42');

      expect(result?.current_club).toEqual({
        id: 20,
        name: 'Reading',
        onLoanFrom: { id: 1, name: 'Tottenham Hotspur' },
      });
    });

    it('prefers a newer non-loan record over a stale loan record left open by mistake', async () => {
      // Picking "the most recent open record" rather than "any open loan record"
      // matters here: if an admin forgets to close out an old loan row's left_on
      // when the player returns and a fresh Tottenham record is opened, the newer
      // non-loan record must win - not the stale loan, even though it's also open.
      jest.resetModules();
      const player = makePlayer({
        id: 'player-42',
        player_history: [
          {
            team_id: 20,
            joined_on: '2024-01-04',
            left_on: null,
            team: { id: 20, name: 'Reading' },
            on_loan_from_team: { id: 1, name: 'Tottenham Hotspur' },
          },
          {
            team_id: 1,
            joined_on: '2025-07-01',
            left_on: null,
            team: { id: 1, name: 'Tottenham Hotspur' },
            on_loan_from_team: null,
          },
        ],
      });
      const mockFrom = mockSupabaseFrom({
        players: { data: player, error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayerById } = await import('@/lib/data/players');
      const result = await getPlayerById('player-42');

      expect(result?.current_club).toEqual({
        id: 1,
        name: 'Tottenham Hotspur',
        onLoanFrom: null,
      });
    });

    it('breaks a tie on identical joined_on dates using created_at, rather than DB return order', async () => {
      // Array.sort is only stable relative to input order, and PostgREST doesn't
      // guarantee embedded-relation row order without an explicit .order() - so an
      // unbroken joined_on tie would silently reintroduce the same DB-order-dependent
      // ambiguity getCurrentClubFromHistory exists to avoid. created_at (always
      // effectively unique) breaks the tie deterministically instead.
      jest.resetModules();
      const player = makePlayer({
        id: 'player-42',
        player_history: [
          {
            team_id: 1,
            joined_on: '2026-01-04',
            left_on: null,
            created_at: '2026-01-04T09:00:00.000Z',
            team: { id: 1, name: 'Tottenham Hotspur' },
            on_loan_from_team: null,
          },
          {
            team_id: 20,
            joined_on: '2026-01-04',
            left_on: null,
            created_at: '2026-01-04T10:30:00.000Z',
            team: { id: 20, name: 'Reading' },
            on_loan_from_team: { id: 1, name: 'Tottenham Hotspur' },
          },
        ],
      });
      const mockFrom = mockSupabaseFrom({
        players: { data: player, error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayerById } = await import('@/lib/data/players');
      const result = await getPlayerById('player-42');

      expect(result?.current_club).toEqual({
        id: 20,
        name: 'Reading',
        onLoanFrom: { id: 1, name: 'Tottenham Hotspur' },
      });
    });

    it('returns current_club null when the player has no ongoing history entry', async () => {
      jest.resetModules();
      const player = makePlayer({
        id: 'player-42',
        player_history: [{ team_id: 1, left_on: '2023-01-04', team: { id: 1, name: 'Tottenham Hotspur' } }],
      });
      const mockFrom = mockSupabaseFrom({
        players: { data: player, error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayerById } = await import('@/lib/data/players');
      const result = await getPlayerById('player-42');

      expect(result?.current_club).toBeNull();
    });

    it('builds full club history sorted with the ongoing stint first, then most recently joined', async () => {
      jest.resetModules();
      const player = makePlayer({
        id: 'player-42',
        player_history: [
          {
            team_id: 1,
            joined_on: '2018-08-01',
            left_on: '2020-06-30',
            squad_number: 22,
            on_loan_from_team: null,
            team: { id: 1, name: 'Tottenham Hotspur' },
          },
          {
            team_id: 5,
            joined_on: '2020-07-01',
            left_on: '2023-01-04',
            squad_number: 10,
            on_loan_from_team: { id: 1, name: 'Tottenham Hotspur' },
            team: { id: 5, name: 'Chelsea' },
          },
          {
            team_id: 1,
            joined_on: '2023-01-05',
            left_on: null,
            squad_number: 7,
            on_loan_from_team: null,
            team: { id: 1, name: 'Tottenham Hotspur' },
          },
        ],
      });
      const mockFrom = mockSupabaseFrom({
        players: { data: player, error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayerById } = await import('@/lib/data/players');
      const result = await getPlayerById('player-42');

      expect(result?.history).toEqual([
        {
          team: { id: 1, name: 'Tottenham Hotspur' },
          joined_on: '2023-01-05',
          left_on: null,
          squad_number: 7,
          on_loan_from_team: null,
        },
        {
          team: { id: 5, name: 'Chelsea' },
          joined_on: '2020-07-01',
          left_on: '2023-01-04',
          squad_number: 10,
          on_loan_from_team: { id: 1, name: 'Tottenham Hotspur' },
        },
        {
          team: { id: 1, name: 'Tottenham Hotspur' },
          joined_on: '2018-08-01',
          left_on: '2020-06-30',
          squad_number: 22,
          on_loan_from_team: null,
        },
      ]);
    });

    it('breaks a history-ordering tie on identical joined_on dates using created_at', async () => {
      // Same rationale as the current_club tie-break test above: two closed
      // records sharing a joined_on must not fall back to unguaranteed DB
      // return order in the rendered Club History list either.
      jest.resetModules();
      const player = makePlayer({
        id: 'player-42',
        player_history: [
          {
            team_id: 5,
            joined_on: '2020-07-01',
            left_on: '2023-01-04',
            squad_number: 10,
            created_at: '2020-07-01T09:00:00.000Z',
            on_loan_from_team: null,
            team: { id: 5, name: 'Chelsea' },
          },
          {
            team_id: 8,
            joined_on: '2020-07-01',
            left_on: '2023-01-04',
            squad_number: 4,
            created_at: '2020-07-01T10:30:00.000Z',
            on_loan_from_team: null,
            team: { id: 8, name: 'Leicester City' },
          },
        ],
      });
      const mockFrom = mockSupabaseFrom({
        players: { data: player, error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayerById } = await import('@/lib/data/players');
      const result = await getPlayerById('player-42');

      expect(result?.history).toEqual([
        {
          team: { id: 8, name: 'Leicester City' },
          joined_on: '2020-07-01',
          left_on: '2023-01-04',
          squad_number: 4,
          on_loan_from_team: null,
        },
        {
          team: { id: 5, name: 'Chelsea' },
          joined_on: '2020-07-01',
          left_on: '2023-01-04',
          squad_number: 10,
          on_loan_from_team: null,
        },
      ]);
    });

    it('returns an empty history array when the player has no player_history rows', async () => {
      jest.resetModules();
      const player = makePlayer({ id: 'player-42', player_history: [] });
      const mockFrom = mockSupabaseFrom({
        players: { data: player, error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayerById } = await import('@/lib/data/players');
      const result = await getPlayerById('player-42');

      expect(result?.history).toEqual([]);
    });

    it('returns null when there is no such player', async () => {
      jest.resetModules();
      const mockFrom = mockSupabaseFrom({ players: { data: null, error: null } });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayerById } = await import('@/lib/data/players');

      await expect(getPlayerById('missing')).resolves.toBeNull();
      expect(mockFrom.mock.results[0].value.maybeSingle).toHaveBeenCalled();
    });

    it('returns null for a malformed id (22P02), so a bad URL still 404s', async () => {
      jest.resetModules();
      const mockFrom = mockSupabaseFrom({
        players: { data: null, error: { message: 'invalid input syntax for type uuid', code: '22P02' } },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayerById } = await import('@/lib/data/players');

      await expect(getPlayerById('not-a-uuid')).resolves.toBeNull();
    });

    it('rejects when the query errors, rather than reporting not-found (WEB-254)', async () => {
      jest.resetModules();
      jest.spyOn(console, 'error').mockImplementation(() => {});
      const mockFrom = mockSupabaseFrom({
        players: { data: null, error: { message: 'connection reset' } },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayerById } = await import('@/lib/data/players');

      await expect(getPlayerById('player-42')).rejects.toThrow('Both cache and direct fetch failed');
    });
  });

  describe('getPlayerMatchHistory', () => {
    it('maps player_stats rows to appearances, sorted most recent match first', async () => {
      jest.resetModules();
      const rows = [
        {
          started: true,
          was_substitute: false,
          was_unused_substitute: false,
          minutes_played: 90,
          goals: 1,
          assists: 0,
          yellow_cards: 0,
          red_cards: 0,
          player_rating: 7.5,
          player_of_the_match: false,
          match: { id: 'm1', date: '2026-01-01' },
        },
        {
          started: true,
          was_substitute: false,
          was_unused_substitute: false,
          minutes_played: 90,
          goals: 2,
          assists: 1,
          yellow_cards: 1,
          red_cards: 0,
          player_rating: 8.2,
          player_of_the_match: true,
          match: { id: 'm2', date: '2026-03-01' },
        },
      ];
      const mockFrom = mockSupabaseFrom({
        player_stats: { data: rows, error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayerMatchHistory } = await import('@/lib/data/players');
      const result = await getPlayerMatchHistory('player-1');

      expect(result.map((a) => a.match.id)).toEqual(['m2', 'm1']);
      expect(result[0]).toEqual({
        match: { id: 'm2', date: '2026-03-01' },
        started: true,
        was_substitute: false,
        was_unused_substitute: false,
        minutes_played: 90,
        goals: 2,
        assists: 1,
        yellow_cards: 1,
        red_cards: 0,
        player_rating: 8.2,
        player_of_the_match: true,
      });
    });

    it('drops rows with no matching match record', async () => {
      jest.resetModules();
      const rows = [
        {
          started: true,
          was_substitute: false,
          was_unused_substitute: false,
          minutes_played: 90,
          goals: 0,
          assists: 0,
          yellow_cards: 0,
          red_cards: 0,
          player_rating: null,
          player_of_the_match: false,
          match: null,
        },
        {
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
          match: { id: 'm1', date: '2026-01-01' },
        },
      ];
      const mockFrom = mockSupabaseFrom({
        player_stats: { data: rows, error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayerMatchHistory } = await import('@/lib/data/players');
      const result = await getPlayerMatchHistory('player-1');

      expect(result).toHaveLength(1);
      expect(result[0].match.id).toBe('m1');
    });

    it('rejects when the query errors, rather than caching "no appearances" (WEB-254)', async () => {
      jest.resetModules();
      jest.spyOn(console, 'error').mockImplementation(() => {});
      const mockFrom = mockSupabaseFrom({
        player_stats: { data: null, error: { message: 'db down' } },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayerMatchHistory } = await import('@/lib/data/players');

      await expect(getPlayerMatchHistory('player-1')).rejects.toThrow('Both cache and direct fetch failed');
    });
  });

  describe('getAllPlayers', () => {
    it('returns every player in the players table, including those with no Tottenham history, with squad number/current club/stats resolved per player', async () => {
      jest.resetModules();
      const spursPlayer = makePlayer({
        id: 'player-1',
        last_name: 'England',
        player_history: [{ team_id: 1, squad_number: 9, left_on: null, team: { id: 1, name: 'Tottenham Hotspur' } }],
      });
      const formerSpursPlayer = makePlayer({
        id: 'player-2',
        last_name: 'Retired',
        player_history: [
          {
            team_id: 1,
            squad_number: 21,
            joined_on: '2020-01-01',
            left_on: '2023-06-30',
            team: { id: 1, name: 'Tottenham Hotspur' },
          },
        ],
      });
      const neverSpursPlayer = makePlayer({
        id: 'player-3',
        last_name: 'Someone',
        player_history: [],
      });
      const mockFrom = mockSupabaseFrom({
        players: { data: [spursPlayer, formerSpursPlayer, neverSpursPlayer], error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));
      const fetchPlayerStatsAggregateForTeam = jest.fn(
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        async (_teamId: string) =>
          new Map([['player-1', { appearances: 10, goals: 2, assists: 1, yellow_cards: 0, red_cards: 0 }]])
      );
      jest.doMock('@/lib/data/teams', () => ({
        fetchPlayerStatsAggregateForTeam,
        EMPTY_PLAYER_STATS_AGGREGATE:
          jest.requireActual<typeof import('@/lib/data/teams')>('@/lib/data/teams').EMPTY_PLAYER_STATS_AGGREGATE,
      }));

      const { getAllPlayers } = await import('@/lib/data/players');
      const result = await getAllPlayers();

      expect(fetchPlayerStatsAggregateForTeam).toHaveBeenCalledWith('1');
      expect(result).toHaveLength(3);
      expect(result[0]).toMatchObject({
        id: 'player-1',
        squad_number: 9,
        current_club: { id: 1, name: 'Tottenham Hotspur' },
        appearances: 10,
        goals: 2,
      });
      // A departed player shows a dash, not the number they last wore -
      // squad numbers only show for players currently on the books, since a
      // former player's old number may since have been reassigned.
      expect(result[1]).toMatchObject({
        id: 'player-2',
        squad_number: null,
        current_club: null,
      });
      // A player with no Tottenham history at all still appears, rather than
      // being filtered out - just with null squad number/current club and
      // zeroed stats instead of an error or an omitted row.
      expect(result[2]).toMatchObject({
        id: 'player-3',
        squad_number: null,
        current_club: null,
        appearances: 0,
        goals: 0,
      });
    });
  });

  describe('getAllPlayers errors (WEB-254)', () => {
    it('rejects when the players query errors, rather than caching an empty index', async () => {
      jest.resetModules();
      jest.spyOn(console, 'error').mockImplementation(() => {});
      const mockFrom = mockSupabaseFrom({
        players: { data: null, error: { message: 'db down' } },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));
      const fetchPlayerStatsAggregateForTeam = jest.fn(async () => new Map());
      jest.doMock('@/lib/data/teams', () => ({ fetchPlayerStatsAggregateForTeam }));

      const { getAllPlayers } = await import('@/lib/data/players');

      await expect(getAllPlayers()).rejects.toThrow('Both cache and direct fetch failed');
    });

    it('rejects when the career-stats aggregate fails, rather than caching zeroed stats', async () => {
      jest.resetModules();
      // Use the real aggregate (earlier tests doMock it, and doMock survives resetModules).
      jest.dontMock('@/lib/data/teams');
      jest.spyOn(console, 'error').mockImplementation(() => {});
      const mockFrom = mockSupabaseFrom({
        players: { data: [makePlayer({ id: 'player-1' })], error: null },
        player_stats: { data: null, error: { message: 'stats down' } },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getAllPlayers } = await import('@/lib/data/players');

      await expect(getAllPlayers()).rejects.toThrow('Both cache and direct fetch failed');
    });
  });

  describe('getPlayerTotals', () => {
    // The getAllPlayers test above doMocks ./teams with only
    // fetchPlayerStatsAggregateForTeam, and doMock outlives resetModules -
    // these tests need the real aggregatePlayerStats.
    beforeEach(() => {
      jest.unmock('@/lib/data/teams');
    });

    it("sums one season's Tottenham player_stats per player, not counting unused subs as appearances", async () => {
      jest.resetModules();
      const mockFrom = mockSupabaseFrom({
        player_stats: {
          data: [
            {
              id: 's1',
              player_id: 'player-1',
              goals: 2,
              assists: 0,
              yellow_cards: 1,
              red_cards: 0,
              was_unused_substitute: false,
            },
            {
              id: 's2',
              player_id: 'player-1',
              goals: 1,
              assists: 1,
              yellow_cards: 0,
              red_cards: 0,
              was_unused_substitute: false,
            },
            {
              id: 's3',
              player_id: 'player-2',
              goals: null,
              assists: null,
              yellow_cards: null,
              red_cards: null,
              was_unused_substitute: true,
            },
          ],
          error: null,
        },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayerTotals } = await import('@/lib/data/players');
      const result = await getPlayerTotals('season-1');

      expect(mockFrom).toHaveBeenCalledWith('player_stats');
      expect(result).toEqual([
        expect.objectContaining({
          player_id: 'player-1',
          appearances: 2,
          goals: 3,
          assists: 1,
          yellow_cards: 1,
          red_cards: 0,
        }),
        expect.objectContaining({
          player_id: 'player-2',
          appearances: 0,
          goals: 0,
          assists: 0,
          yellow_cards: 0,
          red_cards: 0,
        }),
      ]);
    });

    it('throws on a database error rather than reporting an empty season', async () => {
      jest.resetModules();
      jest.spyOn(console, 'error').mockImplementation(() => {});
      const mockFrom = mockSupabaseFrom({
        player_stats: { data: null, error: { message: 'boom' } },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayerTotals } = await import('@/lib/data/players');

      await expect(getPlayerTotals('season-1')).rejects.toThrow();
    });
  });
});
