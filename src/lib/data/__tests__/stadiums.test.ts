import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { mockSupabaseFrom } from '@/test-utils/supabase-query-mock';

// NOTE: getCurrentStadiumName's date-range branching is already covered
// thoroughly in stadiums-import.test.ts - this file focuses on the
// Supabase-backed data fetchers (getStadiumBySlug, getAllStadiums,
// getStadiumsWithMatchCounts, getStadiumNames, getAllStadiumNames,
// getMatchesAtStadium) to avoid
// duplicating that coverage. Cache invalidation for stadium/stadium-name
// writes now lives in cache-invalidation.ts, covered by its own test file.

describe('stadiums data layer', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  describe('getStadiumBySlug', () => {
    it('returns the stadium (with joined home_team) on success', async () => {
      const stadium = {
        id: 's1',
        name: 'Tottenham Hotspur Stadium',
        slug: 'tottenham-hotspur-stadium',
        home_team: {
          id: 1,
          name: 'Tottenham',
          short_name: 'Spurs',
          primary_color: null,
          secondary_color: null,
          is_tottenham: true,
        },
      };
      const mockFrom = mockSupabaseFrom({ stadia: { data: stadium, error: null } });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getStadiumBySlug } = await import('@/lib/data/stadiums');
      const result = await getStadiumBySlug('tottenham-hotspur-stadium');

      expect(result).toEqual(stadium);
      expect(mockFrom).toHaveBeenCalledWith('stadia');
      const chain = mockFrom.mock.results[0].value;
      expect(chain.eq).toHaveBeenCalledWith('slug', 'tottenham-hotspur-stadium');
      expect(chain.eq).toHaveBeenCalledWith('spurs_women', true);
      expect(chain.maybeSingle).toHaveBeenCalled();
    });

    it('returns null when there is no such stadium', async () => {
      const mockFrom = mockSupabaseFrom({ stadia: { data: null, error: null } });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getStadiumBySlug } = await import('@/lib/data/stadiums');

      await expect(getStadiumBySlug('missing-slug')).resolves.toBeNull();
    });

    it('rejects when the query errors, rather than reporting not-found (WEB-254)', async () => {
      const mockFrom = mockSupabaseFrom({ stadia: { data: null, error: { message: 'db down' } } });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getStadiumBySlug } = await import('@/lib/data/stadiums');

      await expect(getStadiumBySlug('tottenham-hotspur-stadium')).rejects.toThrow('Both cache and direct fetch failed');
    });
  });

  describe('getStadiumsForTeam', () => {
    // A team can have more than one stadium on record (e.g. Arsenal have both Emirates
    // Stadium and Meadow Park) - home_team_id is one-to-many, so this always returns a list.
    it('returns every stadium on record for the team', async () => {
      const stadiums = [
        { id: 's1', name: 'Emirates Stadium', slug: 'emirates-stadium', home_team_id: 4 },
        { id: 's2', name: 'Meadow Park', slug: 'meadow-park', home_team_id: 4 },
      ];
      const mockFrom = mockSupabaseFrom({ stadia: { data: stadiums, error: null } });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getStadiumsForTeam } = await import('@/lib/data/stadiums');
      const result = await getStadiumsForTeam('4');

      expect(result).toEqual(stadiums);
      expect(mockFrom).toHaveBeenCalledWith('stadia');
      const chain = mockFrom.mock.results[0].value;
      expect(chain.eq).toHaveBeenCalledWith('home_team_id', '4');
      expect(chain.eq).toHaveBeenCalledWith('spurs_women', true);
      expect(chain.order).toHaveBeenCalledWith('name');
    });

    it('returns [] (not throw) when the team has no stadium on record', async () => {
      const mockFrom = mockSupabaseFrom({ stadia: { data: [], error: null } });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getStadiumsForTeam } = await import('@/lib/data/stadiums');
      const result = await getStadiumsForTeam('99');

      expect(result).toEqual([]);
    });

    it('rejects when the query errors, rather than caching "no home ground" (WEB-254)', async () => {
      const mockFrom = mockSupabaseFrom({ stadia: { data: null, error: { message: 'db down' } } });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getStadiumsForTeam } = await import('@/lib/data/stadiums');

      await expect(getStadiumsForTeam('4')).rejects.toThrow('Both cache and direct fetch failed');
    });

    it('returns [] for a malformed team id (22P02), so a bad team URL still 404s', async () => {
      const mockFrom = mockSupabaseFrom({
        stadia: { data: null, error: { message: 'invalid input syntax for type integer', code: '22P02' } },
      });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getStadiumsForTeam } = await import('@/lib/data/stadiums');

      await expect(getStadiumsForTeam('not-a-number')).resolves.toEqual([]);
    });
  });

  describe('getStadiumNames', () => {
    it('returns the stadium name history on success', async () => {
      const names = [
        { id: '1', stadium_id: 's1', name: 'New Name', valid_from: '2020-01-01', valid_to: null },
        { id: '2', stadium_id: 's1', name: 'Old Name', valid_from: '2000-01-01', valid_to: '2020-01-01' },
      ];
      const mockFrom = mockSupabaseFrom({ stadium_names: { data: names, error: null } });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getStadiumNames } = await import('@/lib/data/stadiums');
      const result = await getStadiumNames('s1');

      expect(result).toEqual(names);
      const chain = mockFrom.mock.results[0].value;
      expect(chain.eq).toHaveBeenCalledWith('stadium_id', 's1');
      expect(chain.order).toHaveBeenCalledWith('valid_from', { ascending: false });
    });

    it('throws (unlike the other fetchers, which return null/[]) when the query errors', async () => {
      const mockFrom = mockSupabaseFrom({ stadium_names: { data: null, error: { message: 'db down' } } });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getStadiumNames } = await import('@/lib/data/stadiums');
      await expect(getStadiumNames('s1')).rejects.toBeTruthy();
    });
  });

  describe('getAllStadiumNames', () => {
    it('fetches every stadium name in one paginated read, grouped by stadium', async () => {
      const names = [
        { id: '1', stadium_id: 's1', name: 'New Name', valid_from: '2020-01-01', valid_to: null },
        { id: '2', stadium_id: 's2', name: 'Other Ground', valid_from: '2010-01-01', valid_to: null },
        { id: '3', stadium_id: 's1', name: 'Old Name', valid_from: '2000-01-01', valid_to: '2020-01-01' },
      ];
      const mockFrom = mockSupabaseFrom({ stadium_names: { data: names, error: null } });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getAllStadiumNames } = await import('@/lib/data/stadiums');
      const result = await getAllStadiumNames();

      expect(result).toEqual({ s1: [names[0], names[2]], s2: [names[1]] });
      expect(mockFrom).toHaveBeenCalledTimes(1);
      const chain = mockFrom.mock.results[0].value;
      expect(chain.eq).not.toHaveBeenCalled();
      expect(chain.order).toHaveBeenCalledWith('valid_from', { ascending: false });
      expect(chain.order).toHaveBeenCalledWith('id', { ascending: true });
      expect(chain.range).toHaveBeenCalledWith(0, 999);
    });

    it('throws when the query errors', async () => {
      const mockFrom = mockSupabaseFrom({ stadium_names: { data: null, error: { message: 'db down' } } });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getAllStadiumNames } = await import('@/lib/data/stadiums');
      await expect(getAllStadiumNames()).rejects.toBeTruthy();
    });
  });

  describe('getMatchesAtStadium', () => {
    it('returns matches played at the stadium on success', async () => {
      const matches = [{ id: 'm1', date: '2024-01-01' }];
      const mockFrom = mockSupabaseFrom({ matches_with_stadium: { data: matches, error: null } });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getMatchesAtStadium } = await import('@/lib/data/stadiums');
      const result = await getMatchesAtStadium('tottenham-hotspur-stadium');

      expect(result).toEqual(matches);
      expect(mockFrom).toHaveBeenCalledWith('matches_with_stadium');
      const chain = mockFrom.mock.results[0].value;
      expect(chain.eq).toHaveBeenCalledWith('stadium_slug', 'tottenham-hotspur-stadium');
      expect(chain.order).toHaveBeenCalledWith('date', { ascending: false });
    });

    it('returns [] when data is null but there is no error', async () => {
      const mockFrom = mockSupabaseFrom({ matches_with_stadium: { data: null, error: null } });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getMatchesAtStadium } = await import('@/lib/data/stadiums');
      const result = await getMatchesAtStadium('some-slug');

      expect(result).toEqual([]);
    });

    it('rejects when the query errors, rather than caching "no matches here" (WEB-254)', async () => {
      const mockFrom = mockSupabaseFrom({ matches_with_stadium: { data: null, error: { message: 'db down' } } });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getMatchesAtStadium } = await import('@/lib/data/stadiums');

      await expect(getMatchesAtStadium('some-slug')).rejects.toThrow('Both cache and direct fetch failed');
    });
  });

  describe('getAllStadiums / getStadiumsWithMatchCounts (thin wrappers)', () => {
    it('getAllStadiums delegates to fetchAllFromDB with the stadia table ordered by name', async () => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const fetchAllFromDB = jest.fn(async (..._args: unknown[]) => [{ id: 's1', name: 'Tottenham Hotspur Stadium' }]);
      jest.doMock('@/lib/data/generic-fetchers', () => ({
        fetchAllFromDB,
        fetchWithSingleMatchCountFromDB: jest.fn(),
      }));

      const { getAllStadiums } = await import('@/lib/data/stadiums');
      const result = await getAllStadiums();

      expect(fetchAllFromDB).toHaveBeenCalledWith('stadia', 'name', true, { spurs_women: true });
      expect(result).toEqual([{ id: 's1', name: 'Tottenham Hotspur Stadium' }]);
    });

    it('getStadiumsWithMatchCounts delegates to fetchWithSingleMatchCountFromDB with the stadium_id column', async () => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const fetchWithSingleMatchCountFromDB = jest.fn(async (..._args: unknown[]) => [
        { id: 's1', name: 'Tottenham Hotspur Stadium', match_count: 12 },
      ]);
      jest.doMock('@/lib/data/generic-fetchers', () => ({
        fetchAllFromDB: jest.fn(),
        fetchWithSingleMatchCountFromDB,
      }));

      const { getStadiumsWithMatchCounts } = await import('@/lib/data/stadiums');
      const result = await getStadiumsWithMatchCounts();

      expect(fetchWithSingleMatchCountFromDB).toHaveBeenCalledWith('stadia', 'matches', 'stadium_id', 'name', {
        spurs_women: true,
      });
      expect(result).toEqual([{ id: 's1', name: 'Tottenham Hotspur Stadium', match_count: 12 }]);
    });
  });
  // WEB-222: stadia also holds Groundhopper-only grounds (spurs_women = false).
  // A Spurs Women fetcher that forgot the filter would put them all on the
  // Spurs Women pages, so every one is pinned here.
  describe('Spurs Women filter (WEB-222)', () => {
    it.each([
      ['getStadiumBySlug', (m: typeof import('@/lib/data/stadiums')) => m.getStadiumBySlug('any-slug')],
      ['getStadiumsForTeam', (m: typeof import('@/lib/data/stadiums')) => m.getStadiumsForTeam('4')],
    ])('%s only returns spurs_women grounds', async (_name, call) => {
      const mockFrom = mockSupabaseFrom({ stadia: { data: [], error: null } });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      await call(await import('@/lib/data/stadiums'));

      expect(mockFrom.mock.results[0].value.eq).toHaveBeenCalledWith('spurs_women', true);
    });

    it.each([
      ['getAllStadiums', 'fetchAllFromDB', (m: typeof import('@/lib/data/stadiums')) => m.getAllStadiums()],
      [
        'getStadiumsWithMatchCounts',
        'fetchWithSingleMatchCountFromDB',
        (m: typeof import('@/lib/data/stadiums')) => m.getStadiumsWithMatchCounts(),
      ],
    ])('%s passes the spurs_women filter to %s', async (_name, fetcher, call) => {
      const mocks = {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        fetchAllFromDB: jest.fn(async (..._args: unknown[]) => []),
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        fetchWithSingleMatchCountFromDB: jest.fn(async (..._args: unknown[]) => []),
      };
      jest.doMock('@/lib/data/generic-fetchers', () => mocks);

      await call(await import('@/lib/data/stadiums'));

      const args = mocks[fetcher as keyof typeof mocks].mock.calls[0];
      expect(args[args.length - 1]).toEqual({ spurs_women: true });
    });
  });

  describe('getGroundhopperStadiums', () => {
    it('returns every ground with coordinates, Spurs Women or not', async () => {
      const stadiums = [
        { id: 's1', name: 'Emirates Stadium', spurs_women: true, latitude: 51.55, longitude: -0.1 },
        { id: 's2', name: 'Anfield', spurs_women: false, latitude: 53.43, longitude: -2.96 },
      ];
      const mockFrom = mockSupabaseFrom({ stadia: { data: stadiums, error: null } });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getGroundhopperStadiums } = await import('@/lib/data/stadiums');
      const result = await getGroundhopperStadiums();

      expect(result).toEqual(stadiums);
      const chain = mockFrom.mock.results[0].value;
      expect(chain.eq).not.toHaveBeenCalledWith('spurs_women', expect.anything());
      expect(chain.not).toHaveBeenCalledWith('latitude', 'is', null);
      expect(chain.not).toHaveBeenCalledWith('longitude', 'is', null);
    });

    it('throws when the query errors', async () => {
      const mockFrom = mockSupabaseFrom({ stadia: { data: null, error: { message: 'db down' } } });
      jest.doMock('@/utils/supabase', () => ({ supabase: { from: mockFrom } }));

      const { getGroundhopperStadiums } = await import('@/lib/data/stadiums');
      await expect(getGroundhopperStadiums()).rejects.toBeTruthy();
    });
  });
});
