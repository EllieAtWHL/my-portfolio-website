import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { mockSupabaseFrom } from '@/test-utils/supabase-query-mock';

describe('teams data layer', () => {
  describe('thin wrappers around generic-fetchers', () => {
    beforeEach(() => {
      jest.resetModules();
    });

    it('getAllTeams delegates to fetchAllFromDB with the teams table ordered by name', async () => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const fetchAllFromDB = jest.fn(async (..._args: unknown[]) => [{ id: 1, name: 'Tottenham' }]);
      jest.doMock('@/lib/data/generic-fetchers', () => ({
        fetchAllFromDB,
        fetchByIdFromDB: jest.fn(),
        fetchWithMatchCountFromDB: jest.fn(),
      }));

      const { getAllTeams } = await import('@/lib/data/teams');
      const result = await getAllTeams();

      expect(fetchAllFromDB).toHaveBeenCalledWith('teams', 'name');
      expect(result).toEqual([{ id: 1, name: 'Tottenham' }]);
    });

    it('getTeamsWithMatchCounts delegates to fetchWithMatchCountFromDB with home/away columns', async () => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const fetchWithMatchCountFromDB = jest.fn(async (..._args: unknown[]) => [
        { id: 1, name: 'Tottenham', match_count: 5 },
      ]);
      jest.doMock('@/lib/data/generic-fetchers', () => ({
        fetchAllFromDB: jest.fn(),
        fetchByIdFromDB: jest.fn(),
        fetchWithMatchCountFromDB,
      }));

      const { getTeamsWithMatchCounts } = await import('@/lib/data/teams');
      const result = await getTeamsWithMatchCounts();

      expect(fetchWithMatchCountFromDB).toHaveBeenCalledWith(
        'teams',
        'matches',
        'home_team_id',
        'away_team_id',
        'name'
      );
      expect(result).toEqual([{ id: 1, name: 'Tottenham', match_count: 5 }]);
    });

    it('getTeamById delegates to fetchByIdFromDB with the teams table and given id', async () => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const fetchByIdFromDB = jest.fn(async (..._args: unknown[]) => ({ id: 7, name: 'Arsenal' }));
      jest.doMock('@/lib/data/generic-fetchers', () => ({
        fetchAllFromDB: jest.fn(),
        fetchByIdFromDB,
        fetchWithMatchCountFromDB: jest.fn(),
      }));

      const { getTeamById } = await import('@/lib/data/teams');
      const result = await getTeamById('7');

      expect(fetchByIdFromDB).toHaveBeenCalledWith('teams', '7');
      expect(result).toEqual({ id: 7, name: 'Arsenal' });
    });
  });

  describe('getMatchesForTeam', () => {
    beforeEach(() => {
      jest.resetModules();
    });

    it('returns [] and never calls supabase when teamId is not a valid integer', async () => {
      const mockFrom = mockSupabaseFrom({});
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getMatchesForTeam } = await import('@/lib/data/teams');
      const result = await getMatchesForTeam('not-a-number');

      expect(result).toEqual([]);
      expect(mockFrom).not.toHaveBeenCalled();
    });

    it('rejects non-integer numeric strings like "1.5"', async () => {
      const mockFrom = mockSupabaseFrom({});
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getMatchesForTeam } = await import('@/lib/data/teams');
      const result = await getMatchesForTeam('1.5');

      expect(result).toEqual([]);
      expect(mockFrom).not.toHaveBeenCalled();
    });

    it('queries matches_with_stadium for a valid integer teamId and returns the data', async () => {
      const matches = [{ id: 'm1', date: '2024-01-01' }];
      const mockFrom = mockSupabaseFrom({
        matches_with_stadium: { data: matches, error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getMatchesForTeam } = await import('@/lib/data/teams');
      const result = await getMatchesForTeam('3');

      expect(mockFrom).toHaveBeenCalledWith('matches_with_stadium');
      expect(result).toEqual(matches);
    });

    it('returns [] when data is null but there is no error', async () => {
      const mockFrom = mockSupabaseFrom({
        matches_with_stadium: { data: null, error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getMatchesForTeam } = await import('@/lib/data/teams');
      const result = await getMatchesForTeam('3');

      expect(result).toEqual([]);
    });

    it('throws when the query errors, so a failure never reads as "no matches"', async () => {
      const mockFrom = mockSupabaseFrom({
        matches_with_stadium: { data: null, error: { message: 'db down' } },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getMatchesForTeam } = await import('@/lib/data/teams');

      await expect(getMatchesForTeam('3')).rejects.toThrow();
    });
  });

  describe('getPlayersForTeam', () => {
    beforeEach(() => {
      jest.resetModules();
    });

    it('rejects when the player_history query errors, rather than caching empty squads (WEB-254)', async () => {
      const mockFrom = mockSupabaseFrom({
        player_history: { data: null, error: { message: 'db down' } },
        player_stats: { data: [], error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayersForTeam } = await import('@/lib/data/teams');

      await expect(getPlayersForTeam('1')).rejects.toThrow('Both cache and direct fetch failed');
    });

    it('splits players into current/former, dedupes, aggregates stats, and sorts by last name', async () => {
      const playerHistory = [
        // Duplicate current record for player A (should not produce a duplicate entry)
        { player: { id: 'A', last_name: 'Zeta', first_name: 'X' }, left_on: null, squad_number: 10 },
        { player: { id: 'A', last_name: 'Zeta', first_name: 'X' }, left_on: null, squad_number: 10 },
        // Current player B
        { player: { id: 'B', last_name: 'Alpha', first_name: 'Y' }, left_on: null, squad_number: 4 },
        // Former player C (left in the past)
        { player: { id: 'C', last_name: 'Mid', first_name: 'Z' }, left_on: '2000-01-01', squad_number: 7 },
        // Record with a null player - should be skipped entirely
        { player: null, left_on: null, squad_number: 1 },
      ];

      const playerStats = [
        { player_id: 'A', goals: 2, assists: 1, yellow_cards: 0, red_cards: 0 },
        { player_id: 'A', goals: 1, assists: 0, yellow_cards: 1, red_cards: 0 },
        { player_id: 'B', goals: 0, assists: null, yellow_cards: null, red_cards: null },
      ];

      const mockFrom = mockSupabaseFrom({
        player_history: { data: playerHistory, error: null },
        player_stats: { data: playerStats, error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayersForTeam } = await import('@/lib/data/teams');
      const result = await getPlayersForTeam('1');

      // current sorted by last_name: Alpha (B) before Zeta (A)
      expect(result.current.map((p) => p.id)).toEqual(['B', 'A']);
      expect(result.current).toHaveLength(2); // player A deduped despite two history rows

      const playerA = result.current.find((p) => p.id === 'A')!;
      expect(playerA.appearances).toBe(2);
      expect(playerA.goals).toBe(3);
      expect(playerA.assists).toBe(1);
      expect(playerA.yellow_cards).toBe(1);
      expect(playerA.red_cards).toBe(0);
      expect(playerA.squad_number).toBe(10);

      const playerB = result.current.find((p) => p.id === 'B')!;
      expect(playerB.appearances).toBe(1);
      expect(playerB.goals).toBe(0);
      expect(playerB.assists).toBe(0); // null coalesced to 0
      expect(playerB.yellow_cards).toBe(0);

      expect(result.former.map((p) => p.id)).toEqual(['C']);
      const playerC = result.former[0];
      // C never appears in player_stats, so default zero stats apply
      expect(playerC.appearances).toBe(0);
      expect(playerC.goals).toBe(0);
      expect(playerC.squad_number).toBe(7);
    });

    it('does not count an unused substitute record towards appearances', async () => {
      const playerHistory = [
        { player: { id: 'A', last_name: 'Zeta', first_name: 'X' }, left_on: null, squad_number: 10 },
      ];
      const playerStats = [
        { player_id: 'A', goals: 1, assists: 0, yellow_cards: 0, red_cards: 0, was_unused_substitute: false },
        { player_id: 'A', goals: 0, assists: 0, yellow_cards: 0, red_cards: 0, was_unused_substitute: true },
      ];
      const mockFrom = mockSupabaseFrom({
        player_history: { data: playerHistory, error: null },
        player_stats: { data: playerStats, error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayersForTeam } = await import('@/lib/data/teams');
      const result = await getPlayersForTeam('1');

      const playerA = result.current.find((p) => p.id === 'A')!;
      expect(playerA.appearances).toBe(1);
      expect(playerA.goals).toBe(1);
    });

    it('aggregates starts, sub apps, minutes, POTM and rates, skipping cancelled fixtures (WEB-375)', async () => {
      const playerHistory = [
        { player: { id: 'A', last_name: 'Zeta', first_name: 'X' }, left_on: null, squad_number: 10 },
      ];
      const row = (overrides: Record<string, unknown>) => ({
        player_id: 'A',
        started: true,
        was_unused_substitute: false,
        minutes_played: 90,
        goals: 0,
        assists: 0,
        yellow_cards: 0,
        red_cards: 0,
        player_of_the_match: false,
        match: { cancelled: false },
        ...overrides,
      });
      const playerStats = [
        row({ goals: 2, player_of_the_match: true }),
        row({ assists: 1 }),
        row({ started: false, minutes_played: 90, goals: 1 }),
        row({ started: false, was_unused_substitute: true, minutes_played: 0 }),
        row({ goals: 5, match: { cancelled: true } }),
      ];
      const mockFrom = mockSupabaseFrom({
        player_history: { data: playerHistory, error: null },
        player_stats: { data: playerStats, error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayersForTeam } = await import('@/lib/data/teams');
      const result = await getPlayersForTeam('1');

      expect(result.current.find((p) => p.id === 'A')).toMatchObject({
        appearances: 3,
        starts: 2,
        sub_appearances: 1,
        minutes: 270,
        goals: 3,
        assists: 1,
        player_of_the_match: 1,
        minutes_per_goal: 90,
        goal_contributions_per_90: expect.closeTo(4 / 3, 5),
      });
    });

    it('paginates past a 1000-row page to aggregate stats from every player_stats row', async () => {
      const playerHistory = [
        { player: { id: 'A', last_name: 'Zeta', first_name: 'X' }, left_on: null, squad_number: 10 },
      ];
      // A full first page of 1000 rows for other players, then a second page containing
      // the row that would be silently dropped without pagination.
      const firstPage = Array.from({ length: 1000 }, () => ({
        player_id: 'other',
        goals: 0,
        assists: 0,
        yellow_cards: 0,
        red_cards: 0,
        was_unused_substitute: false,
      }));
      const secondPage = [
        { player_id: 'A', goals: 1, assists: 0, yellow_cards: 0, red_cards: 0, was_unused_substitute: false },
      ];
      const mockFrom = mockSupabaseFrom({
        player_history: { data: playerHistory, error: null },
        player_stats: [
          { data: firstPage, error: null },
          { data: secondPage, error: null },
        ],
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayersForTeam } = await import('@/lib/data/teams');
      const result = await getPlayersForTeam('1');

      const playerA = result.current.find((p) => p.id === 'A')!;
      expect(playerA.appearances).toBe(1);
      expect(playerA.goals).toBe(1);
    });

    it('treats a future left_on date as still current', async () => {
      const playerHistory = [
        { player: { id: 'A', last_name: 'Future', first_name: 'X' }, left_on: '2099-01-01', squad_number: 1 },
      ];
      const mockFrom = mockSupabaseFrom({
        player_history: { data: playerHistory, error: null },
        player_stats: { data: [], error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayersForTeam } = await import('@/lib/data/teams');
      const result = await getPlayersForTeam('1');

      expect(result.current.map((p) => p.id)).toEqual(['A']);
      expect(result.former).toEqual([]);
    });

    it('only lists a player once, as current, when they have a past record and a current record (e.g. re-signed under a new squad number)', async () => {
      const playerHistory = [
        // Player left under squad number 22, then re-signed and is now current under 14
        {
          player: { id: 'A', last_name: 'Tandberg', first_name: 'Tinka' },
          left_on: '2022-06-30',
          squad_number: 22,
          joined_on: '2020-08-01',
        },
        {
          player: { id: 'A', last_name: 'Tandberg', first_name: 'Tinka' },
          left_on: null,
          squad_number: 14,
          joined_on: '2023-07-01',
        },
      ];
      const mockFrom = mockSupabaseFrom({
        player_history: { data: playerHistory, error: null },
        player_stats: { data: [], error: null },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayersForTeam } = await import('@/lib/data/teams');
      const result = await getPlayersForTeam('1');

      expect(result.current.map((p) => p.id)).toEqual(['A']);
      expect(result.former).toEqual([]);
      expect(result.current[0].squad_number).toBe(14);
    });

    describe('for a non-Tottenham team (WEB-344)', () => {
      const spursRow = (joined_on: string, left_on: string | null) => ({
        team_id: 1,
        joined_on,
        left_on,
        created_at: joined_on,
        team: { id: 1, name: 'Tottenham Hotspur' },
        on_loan_from_team: null,
      });

      it("skips player_stats, and resolves each player's current club and Tottenham spells from her full history", async () => {
        const exSpur = {
          id: 'A',
          last_name: 'Ex-Spur',
          first_name: 'X',
          retired_on: null,
          player_history: [
            spursRow('2019-07-01', '2021-06-30'),
            // Squad-number change: adjoining row, still one spell.
            spursRow('2021-07-01', '2023-06-30'),
            {
              team_id: 3,
              joined_on: '2023-07-01',
              left_on: null,
              created_at: '2023-07-01',
              team: { id: 3, name: 'Arsenal' },
              on_loan_from_team: null,
            },
          ],
        };
        const movedOn = {
          id: 'B',
          last_name: 'Moved-On',
          first_name: 'Y',
          retired_on: null,
          player_history: [
            {
              team_id: 3,
              joined_on: '2018-07-01',
              left_on: '2020-06-30',
              created_at: '2018-07-01',
              team: { id: 3, name: 'Arsenal' },
              on_loan_from_team: null,
            },
            {
              team_id: 4,
              joined_on: '2020-07-01',
              left_on: null,
              created_at: '2020-07-01',
              team: { id: 4, name: 'Chelsea' },
              on_loan_from_team: null,
            },
          ],
        };
        const playerHistory = [
          { player: exSpur, joined_on: '2023-07-01', left_on: null, squad_number: 9 },
          { player: movedOn, joined_on: '2018-07-01', left_on: '2020-06-30', squad_number: 4 },
        ];
        // No player_stats response configured: mockSupabaseFrom throws if it's queried.
        const mockFrom = mockSupabaseFrom({ player_history: { data: playerHistory, error: null } });
        jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

        const { getPlayersForTeam } = await import('@/lib/data/teams');
        const result = await getPlayersForTeam('3');

        expect(mockFrom.mock.calls.map(([table]) => table)).toEqual(['player_history']);
        const select = (mockFrom.mock.results[0].value as { select: jest.Mock }).select;
        expect(select.mock.calls[0][0]).toContain('player:players(*, player_history:player_history(');

        const [a] = result.current;
        expect(a.id).toBe('A');
        expect(a.squad_number).toBe(9);
        expect(a.current_club).toEqual({ id: 3, name: 'Arsenal', onLoanFrom: null });
        expect(a.tottenham_spells).toEqual([{ joined_on: '2019-07-01', left_on: '2023-06-30' }]);
        expect(a.appearances).toBeUndefined();
        expect(a).not.toHaveProperty('player_history');

        const [b] = result.former;
        expect(b.id).toBe('B');
        expect(b.current_club).toEqual({ id: 4, name: 'Chelsea', onLoanFrom: null });
        expect(b.tottenham_spells).toEqual([]);
      });

      it("still selects only the player (no nested history) for Tottenham's own roster", async () => {
        const mockFrom = mockSupabaseFrom({
          player_history: { data: [], error: null },
          player_stats: { data: [], error: null },
        });
        jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

        const { getPlayersForTeam } = await import('@/lib/data/teams');
        await getPlayersForTeam('1');

        const select = (mockFrom.mock.results[0].value as { select: jest.Mock }).select;
        expect(select.mock.calls[0][0]).toBe('*, player:players(*)');
        expect(mockFrom.mock.calls.map(([table]) => table)).toContain('player_stats');
      });
    });

    it('rejects when the player_stats query errors, rather than caching zeroed career stats (WEB-254)', async () => {
      const playerHistory = [
        { player: { id: 'A', last_name: 'Solo', first_name: 'X' }, left_on: null, squad_number: 1 },
      ];
      const mockFrom = mockSupabaseFrom({
        player_history: { data: playerHistory, error: null },
        player_stats: { data: null, error: { message: 'stats down' } },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getPlayersForTeam } = await import('@/lib/data/teams');

      await expect(getPlayersForTeam('1')).rejects.toThrow('Both cache and direct fetch failed');
    });
  });
});
