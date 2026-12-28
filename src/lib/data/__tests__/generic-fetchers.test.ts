import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { mockSupabaseFrom } from '@/test-utils/supabase-query-mock';

// mockFrom is reassigned per-test via jest.mock's factory closure trick:
// we keep a mutable reference so each test can configure its own responses.
let currentMockFrom: ReturnType<typeof mockSupabaseFrom>;

jest.mock('@/utils/supabase', () => ({
  supabase: {
    from: (...args: [string]) => currentMockFrom(...args),
  },
}));

import {
  fetchAllFromDB,
  fetchByIdFromDB,
  fetchWithMatchCountFromDB,
  fetchWithSingleMatchCountFromDB,
  isMalformedIdError,
} from '../generic-fetchers';

describe('generic-fetchers', () => {
  let errorSpy: jest.SpiedFunction<typeof console.error>;

  beforeEach(() => {
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  describe('fetchAllFromDB', () => {
    it('returns the fetched rows on success', async () => {
      currentMockFrom = mockSupabaseFrom({
        teams: {
          data: [
            { id: 1, name: 'A' },
            { id: 2, name: 'B' },
          ],
          error: null,
        },
      });

      const result = await fetchAllFromDB('teams');
      expect(result).toEqual([
        { id: 1, name: 'A' },
        { id: 2, name: 'B' },
      ]);
    });

    it('defaults to ordering by "name" ascending when no order args given', async () => {
      currentMockFrom = mockSupabaseFrom({ teams: { data: [], error: null } });

      await fetchAllFromDB('teams');
      const chain = currentMockFrom.mock.results[0].value;

      expect(chain.order).toHaveBeenCalledWith('name', { ascending: true });
    });

    it('passes through a custom order column and direction', async () => {
      currentMockFrom = mockSupabaseFrom({ stadia: { data: [], error: null } });

      await fetchAllFromDB('stadia', 'capacity', false);
      const chain = currentMockFrom.mock.results[0].value;

      expect(chain.order).toHaveBeenCalledWith('capacity', { ascending: false });
    });

    it('queries the exact table name passed in', async () => {
      currentMockFrom = mockSupabaseFrom({ players: { data: [], error: null } });

      await fetchAllFromDB('players');

      expect(currentMockFrom).toHaveBeenCalledWith('players');
    });

    it('logs and re-throws the error when the query fails', async () => {
      const dbError = { message: 'boom' };
      currentMockFrom = mockSupabaseFrom({ teams: { data: null, error: dbError } });

      await expect(fetchAllFromDB('teams')).rejects.toEqual(dbError);
      expect(errorSpy).toHaveBeenCalledWith('Error fetching teams:', dbError);
    });

    it('pages past the 1000-row response cap rather than truncating (WEB-168)', async () => {
      const firstPage = Array.from({ length: 1000 }, (_, i) => ({ id: i, name: `Team ${i}` }));
      currentMockFrom = mockSupabaseFrom({
        teams: [
          { data: firstPage, error: null },
          { data: [{ id: 1000, name: 'Team 1000' }], error: null },
        ],
      });

      const result = await fetchAllFromDB('teams');

      expect(result).toHaveLength(1001);
      expect(currentMockFrom.mock.results[0].value.range).toHaveBeenCalledWith(0, 999);
      expect(currentMockFrom.mock.results[1].value.range).toHaveBeenCalledWith(1000, 1999);
    });

    it("orders by id after the caller's column so ties have a stable order across pages", async () => {
      currentMockFrom = mockSupabaseFrom({ teams: { data: [], error: null } });

      await fetchAllFromDB('teams');
      const chain = currentMockFrom.mock.results[0].value;

      expect(chain.order).toHaveBeenNthCalledWith(1, 'name', { ascending: true });
      expect(chain.order).toHaveBeenNthCalledWith(2, 'id', { ascending: true });
    });
  });

  describe('fetchByIdFromDB', () => {
    it('returns the single matching row on success', async () => {
      currentMockFrom = mockSupabaseFrom({
        teams: { data: { id: 5, name: 'Spurs' }, error: null },
      });

      const result = await fetchByIdFromDB('teams', 5);
      expect(result).toEqual({ id: 5, name: 'Spurs' });
    });

    it('filters by the exact id field and value passed in', async () => {
      currentMockFrom = mockSupabaseFrom({ teams: { data: { id: 5 }, error: null } });

      await fetchByIdFromDB('teams', 5);
      const chain = currentMockFrom.mock.results[0].value;

      expect(chain.eq).toHaveBeenCalledWith('id', 5);
      // maybeSingle, not single: zero rows is data: null with no error, so
      // "not found" can't be confused with a failed query (WEB-254).
      expect(chain.maybeSingle).toHaveBeenCalled();
      expect(chain.single).not.toHaveBeenCalled();
    });

    it('works with a string id as well as a numeric id', async () => {
      currentMockFrom = mockSupabaseFrom({ stadia: { data: { id: 'abc' }, error: null } });

      await fetchByIdFromDB('stadia', 'abc');
      const chain = currentMockFrom.mock.results[0].value;

      expect(chain.eq).toHaveBeenCalledWith('id', 'abc');
    });

    it('returns null when there is no such record', async () => {
      currentMockFrom = mockSupabaseFrom({ teams: { data: null, error: null } });

      await expect(fetchByIdFromDB('teams', 999)).resolves.toBeNull();
      expect(errorSpy).not.toHaveBeenCalled();
    });

    it('returns null for a malformed id (22P02), which no row can match', async () => {
      currentMockFrom = mockSupabaseFrom({
        teams: { data: null, error: { message: 'invalid input syntax for type integer', code: '22P02' } },
      });

      await expect(fetchByIdFromDB('teams', 'not-a-number')).resolves.toBeNull();
    });

    it('returns null for an integer id too big for the column (22003)', async () => {
      currentMockFrom = mockSupabaseFrom({
        teams: {
          data: null,
          error: { message: 'value "99999999999" is out of range for type integer', code: '22003' },
        },
      });

      await expect(fetchByIdFromDB('teams', '99999999999')).resolves.toBeNull();
    });

    it('throws (and logs) when the query fails, rather than reporting not-found', async () => {
      const dbError = { message: 'connection reset', code: '08006' };
      currentMockFrom = mockSupabaseFrom({ teams: { data: null, error: dbError } });

      await expect(fetchByIdFromDB('teams', 5)).rejects.toBe(dbError);
      expect(errorSpy).toHaveBeenCalledWith('Error fetching teams by ID:', dbError);
    });
  });

  describe('fetchWithMatchCountFromDB', () => {
    it('throws and logs if fetching the base entities fails (never attempts count queries)', async () => {
      const dbError = { message: 'entities failed' };
      currentMockFrom = mockSupabaseFrom({ teams: { data: null, error: dbError } });

      await expect(fetchWithMatchCountFromDB('teams')).rejects.toEqual(dbError);
      expect(errorSpy).toHaveBeenCalledWith('Error fetching teams:', dbError);
    });

    it('sums home and away counts across multiple entities using one batched query per column', async () => {
      currentMockFrom = mockSupabaseFrom({
        teams: {
          data: [
            { id: 1, name: 'Spurs' },
            { id: 2, name: 'Arsenal' },
          ],
          error: null,
        },
        matches: [
          {
            data: [{ home_team_id: 1 }, { home_team_id: 1 }, { home_team_id: 2 }],
            error: null,
          }, // home counts
          { data: [{ away_team_id: 1 }], error: null }, // away counts
        ],
      });

      const result = await fetchWithMatchCountFromDB<{ id: number; name: string }>('teams');

      expect(result).toEqual([
        { id: 1, name: 'Spurs', match_count: 3 },
        { id: 2, name: 'Arsenal', match_count: 1 },
      ]);
      // Entities + one count query per column, regardless of how many entities there are.
      expect(currentMockFrom).toHaveBeenCalledTimes(3);
    });

    it.each([
      [
        'home',
        [
          { data: null, error: { message: 'fail' } },
          { data: [{ away_team_id: 1 }], error: null },
        ],
      ],
      [
        'away',
        [
          { data: [{ home_team_id: 1 }], error: null },
          { data: null, error: { message: 'fail' } },
        ],
      ],
    ])('throws and logs when the %s-count query errors, rather than counting 0', async (_side, matches) => {
      currentMockFrom = mockSupabaseFrom({
        teams: { data: [{ id: 1, name: 'Spurs' }], error: null },
        matches,
      });

      await expect(fetchWithMatchCountFromDB('teams')).rejects.toEqual({ message: 'fail' });
      expect(errorSpy).toHaveBeenCalled();
    });

    it('treats no matching rows as 0', async () => {
      currentMockFrom = mockSupabaseFrom({
        teams: { data: [{ id: 1, name: 'Spurs' }], error: null },
        matches: [
          { data: [], error: null },
          { data: [], error: null },
        ],
      });

      const result = await fetchWithMatchCountFromDB<{ id: number; name: string }>('teams');

      expect(result).toEqual([{ id: 1, name: 'Spurs', match_count: 0 }]);
    });

    it('pages the count query past the 1000-row response cap rather than undercounting (WEB-168)', async () => {
      currentMockFrom = mockSupabaseFrom({
        teams: { data: [{ id: 1, name: 'Spurs' }], error: null },
        // Calls run in Promise.all order: home page 1, away page 1, then home page 2.
        matches: [
          { data: Array.from({ length: 1000 }, () => ({ home_team_id: 1 })), error: null },
          { data: [{ away_team_id: 1 }], error: null },
          { data: [{ home_team_id: 1 }], error: null },
        ],
      });

      const result = await fetchWithMatchCountFromDB<{ id: number; name: string }>('teams');

      expect(result).toEqual([{ id: 1, name: 'Spurs', match_count: 1002 }]);
    });

    it('returns an empty array when there are no entities (no count queries attempted)', async () => {
      currentMockFrom = mockSupabaseFrom({ teams: { data: [], error: null } });

      const result = await fetchWithMatchCountFromDB('teams');

      expect(result).toEqual([]);
      expect(currentMockFrom).toHaveBeenCalledTimes(1);
    });

    it('queries counts against the custom match table/columns when provided', async () => {
      currentMockFrom = mockSupabaseFrom({
        stadia: { data: [{ id: 1, name: 'Stadium A' }], error: null },
        appearances: [
          { data: [{ home_stadium_id: 1 }], error: null },
          { data: [], error: null },
        ],
      });

      const result = await fetchWithMatchCountFromDB('stadia', 'appearances', 'home_stadium_id', 'away_stadium_id');

      // Call 0 = entities('stadia'); call 1 = home counts('appearances'); call 2 = away
      // counts('appearances') - deterministic order since Promise.all evaluates its array
      // left-to-right and each query resolves synchronously up to its first await.
      expect(currentMockFrom).toHaveBeenNthCalledWith(2, 'appearances');
      expect(currentMockFrom).toHaveBeenNthCalledWith(3, 'appearances');
      const homeChain = currentMockFrom.mock.results[1].value;
      const awayChain = currentMockFrom.mock.results[2].value;
      // Whole rows, so cancelled fixtures can be skipped (WEB-117); each count
      // still reads its own column.
      expect(homeChain.select).toHaveBeenCalledWith('*');
      expect(awayChain.select).toHaveBeenCalledWith('*');
      expect(result).toEqual([{ id: 1, name: 'Stadium A', match_count: 1 }]);
    });
  });

  describe('fetchWithSingleMatchCountFromDB', () => {
    it('throws and logs if fetching the base entities fails', async () => {
      const dbError = { message: 'entities failed' };
      currentMockFrom = mockSupabaseFrom({ stadia: { data: null, error: dbError } });

      await expect(fetchWithSingleMatchCountFromDB('stadia')).rejects.toEqual(dbError);
      expect(errorSpy).toHaveBeenCalledWith('Error fetching stadia:', dbError);
    });

    it('attaches match counts for multiple entities using a single batched query', async () => {
      currentMockFrom = mockSupabaseFrom({
        stadia: {
          data: [
            { id: 1, name: 'Stadium A' },
            { id: 2, name: 'Stadium B' },
          ],
          error: null,
        },
        matches: {
          data: [{ stadium_id: 1 }, { stadium_id: 1 }, { stadium_id: 2 }],
          error: null,
        },
      });

      const result = await fetchWithSingleMatchCountFromDB<{ id: number; name: string }>('stadia');

      expect(result).toEqual([
        { id: 1, name: 'Stadium A', match_count: 2 },
        { id: 2, name: 'Stadium B', match_count: 1 },
      ]);
      // Entities + a single count query, regardless of how many entities there are.
      expect(currentMockFrom).toHaveBeenCalledTimes(2);
    });

    it('throws when the count query errors, rather than counting 0', async () => {
      currentMockFrom = mockSupabaseFrom({
        stadia: { data: [{ id: 1, name: 'Stadium A' }], error: null },
        matches: { data: null, error: { message: 'fail' } },
      });

      await expect(fetchWithSingleMatchCountFromDB('stadia')).rejects.toEqual({ message: 'fail' });
    });

    it('treats no matching rows as 0', async () => {
      currentMockFrom = mockSupabaseFrom({
        stadia: { data: [{ id: 1, name: 'Stadium A' }], error: null },
        matches: { data: [], error: null },
      });

      const result = await fetchWithSingleMatchCountFromDB<{ id: number; name: string }>('stadia');

      expect(result).toEqual([{ id: 1, name: 'Stadium A', match_count: 0 }]);
    });

    it('counts every match by the custom column without an id filter (no URL-length limit, WEB-168)', async () => {
      currentMockFrom = mockSupabaseFrom({
        stadia: { data: [{ id: 9, name: 'Stadium A' }], error: null },
        matches: { data: [{ stadium_id: 9 }], error: null },
      });

      await fetchWithSingleMatchCountFromDB('stadia', 'matches', 'stadium_id');
      // Call 0 = entities('stadia'); call 1 = counts('matches')
      const matchesChain = currentMockFrom.mock.results[1].value;

      expect(matchesChain.select).toHaveBeenCalledWith('*');
      expect(matchesChain.in).not.toHaveBeenCalled();
    });

    it("doesn't count a cancelled fixture, which was never played (WEB-117)", async () => {
      currentMockFrom = mockSupabaseFrom({
        stadia: { data: [{ id: 9, name: 'Stadium A' }], error: null },
        matches: {
          data: [
            { stadium_id: 9, cancelled: false },
            { stadium_id: 9, cancelled: true },
            // Before the migration adds the column, nothing is cancelled.
            { stadium_id: 9 },
          ],
          error: null,
        },
      });

      const result = await fetchWithSingleMatchCountFromDB<{ id: number; name: string }>('stadia');

      expect(result).toEqual([{ id: 9, name: 'Stadium A', match_count: 2 }]);
    });

    it('returns an empty array when there are no entities (no count query attempted)', async () => {
      currentMockFrom = mockSupabaseFrom({ stadia: { data: [], error: null } });

      const result = await fetchWithSingleMatchCountFromDB('stadia');

      expect(result).toEqual([]);
      expect(currentMockFrom).toHaveBeenCalledTimes(1);
    });
  });

  describe('isMalformedIdError', () => {
    it('is true only for a malformed (22P02) or out-of-range (22003) id', () => {
      expect(isMalformedIdError({ code: '22P02' })).toBe(true);
      expect(isMalformedIdError({ code: '22003' })).toBe(true);
      expect(isMalformedIdError({ code: 'PGRST116' })).toBe(false);
      expect(isMalformedIdError({ code: '08006' })).toBe(false);
      expect(isMalformedIdError({})).toBe(false);
      expect(isMalformedIdError(null)).toBe(false);
      expect(isMalformedIdError(undefined)).toBe(false);
    });
  });
});
