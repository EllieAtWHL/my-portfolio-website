import { AdminServiceError } from '../errors';
import { PENS_WITHOUT_EXTRA_TIME_WARNING } from '@/lib/admin/match-score-rules';

// A fake of the chained Supabase query builder: records each query's table,
// operation, values and filters, and answers it via `respond`.
interface Query {
  table: string;
  op: 'select' | 'insert' | 'upsert' | 'update' | 'delete';
  values?: unknown;
  options?: unknown;
  selectOptions?: unknown;
  filters: [string, unknown][];
}
type Answer = { data?: unknown; error?: { message: string; code?: string } | null; count?: number | null };

const queries: Query[] = [];
let respond: (query: Query) => Answer = () => ({ data: [], error: null });

function from(table: string) {
  const query: Query = { table, op: 'select', filters: [] };
  queries.push(query);
  const answer = () => Promise.resolve({ data: null, error: null, count: null, ...respond(query) });
  const builder = {
    select: (_columns?: string, options?: unknown) => {
      query.selectOptions = options;
      return builder;
    },
    insert: (values: unknown) => Object.assign(query, { op: 'insert', values }) && builder,
    upsert: (values: unknown, options: unknown) => Object.assign(query, { op: 'upsert', values, options }) && builder,
    update: (values: unknown) => Object.assign(query, { op: 'update', values }) && builder,
    delete: () => Object.assign(query, { op: 'delete' }) && builder,
    eq: (column: string, value: unknown) => {
      query.filters.push([column, value]);
      return builder;
    },
    or: (filter: string) => {
      query.filters.push(['or', filter]);
      return builder;
    },
    order: () => builder,
    range: () => builder,
    maybeSingle: answer,
    then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
      answer().then(resolve, reject),
  };
  return builder;
}

jest.mock('@/lib/admin-api', () => ({ supabaseAdmin: { from: (table: string) => from(table) } }));

jest.mock('@/lib/data/cache-invalidation', () => ({
  invalidateMatchCache: jest.fn(),
  invalidateStadiumCache: jest.fn(),
  invalidatePlayerCache: jest.fn(),
  invalidateTeamCache: jest.fn(),
  invalidateMediaCache: jest.fn(),
  invalidatePlayerHistoryCache: jest.fn(),
  invalidatePlayerStatsCache: jest.fn(),
  invalidateStadiumNamesCache: jest.fn(),
}));

import * as cacheInvalidation from '@/lib/data/cache-invalidation';
import * as services from '../index';

const invalidation = cacheInvalidation as unknown as Record<string, jest.Mock>;

const MATCH_ID = '11111111-1111-4111-8111-111111111111';
const UUID_A = '22222222-2222-4222-8222-222222222222';
const UUID_B = '33333333-3333-4333-8333-333333333333';

const validMatch = {
  season_id: UUID_A,
  competition_id: UUID_B,
  date: '2026-02-23',
  kickoff_time: '14:00',
  is_home_match: true,
  home_team_id: 1,
  away_team_id: 2,
  stadium_id: UUID_A,
  attended: false,
  notes: '',
  spurs_score: 1,
  opponent_score: 1,
  spurs_score_aet: null,
  opponent_score_aet: null,
  spurs_score_pens: null,
  opponent_score_pens: null,
};

const writes = () => queries.filter((q) => q.op !== 'select');

async function expectServiceError(promise: Promise<unknown>, status: 400 | 404, message?: string | RegExp) {
  const error = await promise.then(
    () => {
      throw new Error('expected the service to reject');
    },
    (e: unknown) => e
  );
  expect(error).toBeInstanceOf(AdminServiceError);
  expect((error as AdminServiceError).status).toBe(status);
  if (message) expect((error as AdminServiceError).message).toMatch(message);
}

beforeEach(() => {
  queries.length = 0;
  respond = (query) => ({ data: query.op === 'select' ? null : [{ id: MATCH_ID }], error: null });
  jest.clearAllMocks();
});

describe('match service', () => {
  describe('createMatch', () => {
    it('inserts a valid match and invalidates the match and stadium caches', async () => {
      const result = await services.createMatch(validMatch);

      expect(result).toEqual({ data: [{ id: MATCH_ID }], warnings: [] });
      expect(writes()).toEqual([expect.objectContaining({ table: 'matches', op: 'insert' })]);
      expect(invalidation.invalidateMatchCache).toHaveBeenCalledTimes(1);
      expect(invalidation.invalidateStadiumCache).toHaveBeenCalledTimes(1);
    });

    it('stores blank text, select and score inputs as null, never "" or 0', async () => {
      await services.createMatch({
        ...validMatch,
        notes: '  ',
        kickoff_time: '',
        stadium_id: '',
        spurs_score: null,
        opponent_score: null,
      });

      expect(writes()[0].values).toEqual(
        expect.objectContaining({
          notes: null,
          kickoff_time: null,
          stadium_id: null,
          spurs_score: null,
          opponent_score: null,
        })
      );
    });

    it('strips keys that are not writable columns', async () => {
      await services.createMatch({ ...validMatch, id: MATCH_ID, created_at: 'x', stadium_display_name: 'y' });

      const values = writes()[0].values as Record<string, unknown>;
      expect(values).not.toHaveProperty('id');
      expect(values).not.toHaveProperty('created_at');
      expect(values).not.toHaveProperty('stadium_display_name');
    });

    it.each([
      ['a missing season', { season_id: undefined }, /season_id/],
      ['a bad date', { date: '23/02/2026' }, /date: must be a date/],
      ['a negative score', { spurs_score: -1 }, /spurs_score: can't be negative/],
      ['a fractional score', { spurs_score: 1.5 }, /spurs_score: must be a whole number/],
      ['a string score', { spurs_score: '2' }, /spurs_score/],
      ['a bad kickoff time', { kickoff_time: '25:00' }, /kickoff_time/],
      ['a uuid team id', { home_team_id: UUID_A }, /home_team_id/],
      ['possession over 100', { home_possession: 101 }, /home_possession: must be 0-100/],
      ['the same team twice', { away_team_id: 1 }, /home and away teams must be different/],
      ['more shots on target than shots', { home_total_shots: 2, home_shots_on_target: 3 }, /Home shots on target/],
    ])('rejects %s with a 400 and writes nothing', async (_label, change, message) => {
      await expectServiceError(services.createMatch({ ...validMatch, ...change }), 400, message);
      expect(writes()).toEqual([]);
      expect(invalidation.invalidateMatchCache).not.toHaveBeenCalled();
    });

    it('rejects input that is not an object', async () => {
      await expectServiceError(services.createMatch('nope'), 400);
    });

    it.each([
      ['a half-entered extra-time score', { spurs_score_aet: 2 }, 'Enter both extra-time scores, or neither.'],
      [
        'extra time after a decisive 90 minutes',
        { spurs_score: 2, spurs_score_aet: 3, opponent_score_aet: 1 },
        'Extra time is only possible',
      ],
      [
        'penalties after a decisive extra time',
        { spurs_score_aet: 2, opponent_score_aet: 1, spurs_score_pens: 4, opponent_score_pens: 3 },
        'Penalties are only possible',
      ],
      ['a level shootout', { spurs_score_pens: 4, opponent_score_pens: 4 }, "can't end level"],
      ['extra-time goals going down', { spurs_score_aet: 0, opponent_score_aet: 0 }, "can't be lower"],
    ])('enforces the match score rules: rejects %s', async (_label, change, message) => {
      await expectServiceError(services.createMatch({ ...validMatch, ...change }), 400, message);
      expect(writes()).toEqual([]);
    });

    it('saves penalties with no extra-time score, returning the warning', async () => {
      const result = await services.createMatch({ ...validMatch, spurs_score_pens: 4, opponent_score_pens: 3 });

      expect(result.warnings).toEqual([PENS_WITHOUT_EXTRA_TIME_WARNING]);
      expect(writes()).toHaveLength(1);
    });

    it('maps a database constraint violation to a 400', async () => {
      respond = (q) =>
        q.op === 'insert' ? { data: null, error: { message: 'violates foreign key', code: '23503' } } : {};
      await expectServiceError(services.createMatch(validMatch), 400, 'violates foreign key');
      expect(invalidation.invalidateMatchCache).not.toHaveBeenCalled();
    });

    it('treats any other database error as unexpected (a 500)', async () => {
      respond = (q) => (q.op === 'insert' ? { data: null, error: { message: 'connection reset', code: '08006' } } : {});
      const error = await services.createMatch(validMatch).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(Error);
      expect(error).not.toBeInstanceOf(AdminServiceError);
    });
  });

  describe('updateMatch', () => {
    const stored = { ...validMatch, id: MATCH_ID, notes: null };

    it('checks the score rules against the stored row merged with the changes', async () => {
      respond = (q) => (q.op === 'select' ? { data: stored } : { data: [{ id: MATCH_ID }] });

      const result = await services.updateMatch({ id: MATCH_ID, spurs_score_aet: 2, opponent_score_aet: 1 });

      expect(result.warnings).toEqual([]);
      const update = writes()[0];
      expect(update).toEqual(expect.objectContaining({ op: 'update', filters: [['id', MATCH_ID]] }));
      expect(update.values).toEqual({ spurs_score_aet: 2, opponent_score_aet: 1 });
    });

    it('rejects a partial change that breaks a rule given the stored scores', async () => {
      respond = (q) => (q.op === 'select' ? { data: { ...stored, spurs_score: 2 } } : { data: [] });

      await expectServiceError(
        services.updateMatch({ id: MATCH_ID, spurs_score_aet: 2, opponent_score_aet: 2 }),
        400,
        'Extra time is only possible'
      );
      expect(writes()).toEqual([]);
    });

    it('returns a 404 when the match does not exist', async () => {
      respond = () => ({ data: null });
      await expectServiceError(services.updateMatch({ id: MATCH_ID, notes: 'x' }), 404, 'Match not found');
      expect(writes()).toEqual([]);
    });

    it('requires a valid id', async () => {
      await expectServiceError(services.updateMatch({ notes: 'x' }), 400, /id/);
      await expectServiceError(services.updateMatch({ id: 'not-a-uuid', notes: 'x' }), 400, /id: must be a valid id/);
    });

    it('refuses an update with nothing to change', async () => {
      await expectServiceError(services.updateMatch({ id: MATCH_ID, unknown_column: 1 }), 400, 'Nothing to update');
    });

    it('refuses to mark a scored match cancelled until its score is cleared (WEB-117)', async () => {
      respond = (q) => (q.op === 'select' ? { data: { ...stored, attendance: 900 } } : { data: [{ id: MATCH_ID }] });

      await expectServiceError(
        services.updateMatch({ id: MATCH_ID, cancelled: true }),
        400,
        "A cancelled match was never played, so it can't have a score, stats or attendance (clear spurs_score, opponent_score, attendance)."
      );
      expect(writes()).toEqual([]);

      await services.updateMatch({
        id: MATCH_ID,
        cancelled: true,
        spurs_score: null,
        opponent_score: null,
        attendance: null,
      });
      expect(writes()).toHaveLength(1);
    });
  });

  describe('cancelled fixtures (WEB-117)', () => {
    const cancelledFixture = { ...validMatch, cancelled: true, spurs_score: null, opponent_score: null };

    it('saves a cancelled fixture with no score, stats or attendance', async () => {
      await services.createMatch({ ...cancelledFixture, notes: 'Cancelled: season curtailed (COVID-19).' });

      expect(writes()[0].values).toEqual(
        expect.objectContaining({ cancelled: true, spurs_score: null, opponent_score: null })
      );
    });

    it.each([
      [{ spurs_score: 0, opponent_score: 0 }, 'spurs_score, opponent_score'],
      [{ home_possession: 50, away_possession: 50 }, 'home_possession, away_possession'],
      [{ attendance: 1200 }, 'attendance'],
    ])('rejects a cancelled fixture with %o', async (change, fields) => {
      await expectServiceError(services.createMatch({ ...cancelledFixture, ...change }), 400, `(clear ${fields})`);
      expect(writes()).toEqual([]);
    });

    it('rejects a cancelled flag that is not a boolean', async () => {
      await expectServiceError(services.createMatch({ ...cancelledFixture, cancelled: 'yes' }), 400, /cancelled/);
    });
  });

  describe('deleteMatch', () => {
    it('deletes by id and invalidates caches', async () => {
      await services.deleteMatch({ id: MATCH_ID });
      expect(writes()).toEqual([expect.objectContaining({ op: 'delete', filters: [['id', MATCH_ID]] })]);
      expect(invalidation.invalidateMatchCache).toHaveBeenCalled();
    });

    it('returns a 404 when nothing was deleted', async () => {
      respond = () => ({ data: [] });
      await expectServiceError(services.deleteMatch({ id: MATCH_ID }), 404);
      expect(invalidation.invalidateMatchCache).not.toHaveBeenCalled();
    });

    it('rejects a missing id', async () => {
      await expectServiceError(services.deleteMatch({}), 400, /id/);
    });
  });
});

describe('stadium service', () => {
  const stadium = { name: 'Brisbane Road', slug: 'brisbane-road', spurs_women: true };

  it('validates slug format and coordinates', async () => {
    await expectServiceError(services.createStadium({ ...stadium, slug: 'Brisbane Road' }), 400, /slug/);
    await expectServiceError(services.createStadium({ ...stadium, latitude: 91 }), 400, /latitude/);
  });

  it('rejects a closed date before the opened date', async () => {
    await expectServiceError(
      services.createStadium({ ...stadium, opened_date: '2000-01-01', closed_date: '1999-01-01' }),
      400,
      'closed date'
    );
  });

  it('refuses to un-tick "Spurs Women ground" on a ground with matches', async () => {
    respond = (q) => {
      if (q.table === 'matches') return { count: 3 };
      return q.op === 'select' ? { data: { ...stadium, id: UUID_A } } : { data: [{ id: UUID_A }] };
    };

    await expectServiceError(
      services.updateStadium({ id: UUID_A, spurs_women: false }),
      400,
      'This ground has 3 matches, so it has to stay a Spurs Women ground.'
    );
    const matchCount = queries.find((q) => q.table === 'matches');
    expect(matchCount?.filters).toEqual([['stadium_id', UUID_A]]);
    expect(writes()).toEqual([]);
  });

  it('allows editing a Groundhopper-only ground, even one with cancelled fixtures (WEB-370)', async () => {
    // A cancelled fixture never promotes its ground (WEB-117), so a
    // Groundhopper-only ground can have some; editing it mustn't trip the guard.
    respond = (q) => {
      if (q.table === 'matches') return { count: 1 };
      return q.op === 'select' ? { data: { ...stadium, spurs_women: false, id: UUID_A } } : { data: [{ id: UUID_A }] };
    };

    await services.updateStadium({ id: UUID_A, latitude: 51.39 });
    expect(queries.find((q) => q.table === 'matches')).toBeUndefined();
    expect(writes()).toEqual([expect.objectContaining({ table: 'stadia', op: 'update', values: { latitude: 51.39 } })]);
  });

  it('still refuses to un-tick a Spurs Women ground whose only matches are cancelled', async () => {
    // Cancelled match pages link to the ground's page too, which would 404.
    respond = (q) => {
      if (q.table === 'matches') return { count: 1 };
      return q.op === 'select' ? { data: { ...stadium, id: UUID_A } } : { data: [{ id: UUID_A }] };
    };

    await expectServiceError(services.updateStadium({ id: UUID_A, spurs_women: false }), 400, /1 match,/);
    expect(writes()).toEqual([]);
  });

  it('allows un-ticking it on a ground with no matches', async () => {
    respond = (q) => {
      if (q.table === 'matches') return { count: 0 };
      return q.op === 'select' ? { data: { ...stadium, id: UUID_A } } : { data: [{ id: UUID_A }] };
    };

    await services.updateStadium({ id: UUID_A, spurs_women: false });
    expect(writes()).toEqual([
      expect.objectContaining({ table: 'stadia', op: 'update', values: { spurs_women: false } }),
    ]);
    expect(invalidation.invalidateStadiumCache).toHaveBeenCalled();
  });
});

describe('findAllStadiums (WEB-370)', () => {
  it('returns every ground, Groundhopper-only ones included, with its other names', async () => {
    respond = (q) =>
      q.table === 'stadia'
        ? {
            data: [
              { id: UUID_A, name: 'Brisbane Road', slug: 'brisbane-road', city: 'Leyton', spurs_women: true },
              { id: UUID_B, name: 'Adams Park', slug: 'adams-park', city: 'High Wycombe', spurs_women: false },
            ],
          }
        : {
            data: [
              { id: 'n1', stadium_id: UUID_A, name: 'Breyer Group Stadium', valid_from: '2023-08-01' },
              { id: 'n2', stadium_id: UUID_A, name: 'Brisbane Road', valid_from: '1937-01-01' },
              { id: 'n3', stadium_id: UUID_A, name: 'Breyer Group Stadium', valid_from: '2015-08-01' },
            ],
          };

    expect(await services.findAllStadiums()).toEqual([
      expect.objectContaining({
        id: UUID_A,
        spurs_women: true,
        other_names: ['Breyer Group Stadium'],
        name_history: [
          expect.objectContaining({ name_id: 'n1', name: 'Breyer Group Stadium', valid_from: '2023-08-01' }),
          expect.objectContaining({ name_id: 'n2', name: 'Brisbane Road' }),
          expect.objectContaining({ name_id: 'n3', name: 'Breyer Group Stadium' }),
        ],
      }),
      expect.objectContaining({ id: UUID_B, spurs_women: false, other_names: [], name_history: [] }),
    ]);
    // Not filtered to Spurs Women grounds.
    expect(queries.find((q) => q.table === 'stadia')?.filters).toEqual([]);
  });

  it('throws when the read fails, rather than reporting no grounds', async () => {
    respond = (q) => (q.table === 'stadia' ? { error: { message: 'boom' } } : { data: [] });

    await expect(services.findAllStadiums()).rejects.toThrow();
  });
});

/** The overlap check's read of every name for one ground. */
const isNamesForGround = (q: Query) =>
  q.table === 'stadium_names' && q.op === 'select' && q.filters.some(([column]) => column === 'stadium_id');

describe('stadium name service', () => {
  it('supports updates (the admin form edits names with a PUT)', async () => {
    const stored = { id: UUID_A, stadium_id: UUID_B, name: 'Old', valid_from: '2020-01-01', valid_to: null };
    respond = (q) => {
      if (q.op !== 'select') return { data: [{ id: UUID_A }] };
      // The ground's names, for the overlap check: just this one, so it doesn't overlap itself.
      if (isNamesForGround(q)) return { data: [stored] };
      return { data: stored };
    };

    await services.updateStadiumName({ id: UUID_A, name: 'New' });
    expect(writes()).toEqual([
      expect.objectContaining({ table: 'stadium_names', op: 'update', values: { name: 'New' } }),
    ]);
    expect(invalidation.invalidateStadiumNamesCache).toHaveBeenCalled();
  });

  it('requires valid_from and rejects valid_to before it', async () => {
    await expectServiceError(services.createStadiumName({ stadium_id: UUID_B, name: 'X' }), 400, /valid_from/);
    await expectServiceError(
      services.createStadiumName({ stadium_id: UUID_B, name: 'X', valid_from: '2020-01-01', valid_to: '2019-01-01' }),
      400,
      "Valid To can't be before Valid From."
    );
  });

  describe('overlapping names (WEB-370)', () => {
    const current = { id: UUID_A, name: 'Brisbane Road', valid_from: '1937-01-01', valid_to: null };
    const sponsor = { stadium_id: UUID_B, name: 'Breyer Group Stadium', valid_from: '2015-08-01' };

    it('refuses a new name while another is still in use, and writes nothing', async () => {
      respond = (q) => (isNamesForGround(q) ? { data: [current] } : { data: [{ id: MATCH_ID }] });

      await expectServiceError(
        services.createStadiumName(sponsor),
        400,
        'Its dates overlap "Brisbane Road" (from 1937-01-01, still in use), which would show matches there twice.'
      );
      expect(writes()).toEqual([]);
      expect(queries.find(isNamesForGround)?.filters).toEqual([['stadium_id', UUID_B]]);
    });

    it('refuses an end date on the same day the next name starts, since both ends count', async () => {
      respond = (q) =>
        isNamesForGround(q) ? { data: [{ ...current, valid_to: '2015-08-01' }] } : { data: [{ id: MATCH_ID }] };

      await expectServiceError(services.createStadiumName(sponsor), 400, /to 2015-08-01/);
    });

    it('accepts a name that starts the day after the other ends', async () => {
      respond = (q) =>
        isNamesForGround(q) ? { data: [{ ...current, valid_to: '2015-07-31' }] } : { data: [{ id: MATCH_ID }] };

      await services.createStadiumName(sponsor);
      expect(writes()).toEqual([expect.objectContaining({ table: 'stadium_names', op: 'insert' })]);
    });

    it('refuses re-opening an ended name that a later name has replaced', async () => {
      const ended = {
        id: UUID_A,
        stadium_id: UUID_B,
        name: 'Brisbane Road',
        valid_from: '1937-01-01',
        valid_to: '2015-07-31',
      };
      const later = { id: MATCH_ID, name: 'Breyer Group Stadium', valid_from: '2015-08-01', valid_to: null };
      respond = (q) => {
        if (q.op !== 'select') return { data: [{ id: UUID_A }] };
        if (isNamesForGround(q)) return { data: [ended, later] };
        return { data: ended };
      };

      await expectServiceError(services.updateStadiumName({ id: UUID_A, valid_to: null }), 400, /Breyer Group Stadium/);
      expect(writes()).toEqual([]);
    });

    it("doesn't check an update that leaves the dates alone, even if older names overlap", async () => {
      const stored = { id: UUID_A, stadium_id: UUID_B, name: 'Brisbane Rd', valid_from: '1937-01-01', valid_to: null };
      respond = (q) => {
        if (q.op !== 'select') return { data: [{ id: UUID_A }] };
        if (isNamesForGround(q)) return { data: [stored, { ...current, id: MATCH_ID, name: 'Breyer Group Stadium' }] };
        return { data: stored };
      };

      await services.updateStadiumName({ id: UUID_A, name: 'Brisbane Road' });
      expect(queries.find(isNamesForGround)).toBeUndefined();
      expect(writes()).toHaveLength(1);
    });

    it("doesn't check a name of its own with no valid_from", async () => {
      const stored = { id: UUID_A, stadium_id: UUID_B, name: 'Old', valid_from: null, valid_to: null };
      respond = (q) => {
        if (q.op !== 'select') return { data: [{ id: UUID_A }] };
        if (isNamesForGround(q)) return { data: [stored, current] };
        return { data: stored };
      };

      await services.updateStadiumName({ id: UUID_A, valid_to: '2000-01-01' });
      expect(queries.find(isNamesForGround)).toBeUndefined();
    });

    it('ignores a name with no valid_from, which never matches a match date', async () => {
      respond = (q) =>
        isNamesForGround(q) ? { data: [{ ...current, valid_from: null }] } : { data: [{ id: MATCH_ID }] };

      await services.createStadiumName(sponsor);
      expect(writes()).toHaveLength(1);
    });
  });
});

describe('player service', () => {
  it('stores blanks as null and validates position and image URL', async () => {
    await services.createPlayer({ first_name: '', last_name: 'Grant', position: '', profile_image_url: '' });
    expect(writes()[0].values).toEqual({
      first_name: null,
      last_name: 'Grant',
      position: null,
      profile_image_url: null,
    });

    await expectServiceError(services.createPlayer({ last_name: 'Grant', position: 'Winger' }), 400, /position/);
    await expectServiceError(
      services.createPlayer({ last_name: 'Grant', profile_image_url: 'javascript:alert(1)' }),
      400,
      /profile_image_url/
    );
    await expectServiceError(services.createPlayer({ last_name: '   ' }), 400, 'last_name: is required');
  });

  describe('retired_on (WEB-165)', () => {
    const grant = { id: UUID_A, last_name: 'Grant', date_of_birth: '1995-03-01', retired_on: null };

    it('stores a retirement date and a blank one as null', async () => {
      await services.createPlayer({ last_name: 'Grant', retired_on: '2025-05-31' });
      await services.createPlayer({ last_name: 'Grant', retired_on: '' });
      expect(writes().map((q) => (q.values as Record<string, unknown>).retired_on)).toEqual(['2025-05-31', null]);

      await expectServiceError(
        services.createPlayer({ last_name: 'Grant', retired_on: '31/05/2025' }),
        400,
        /retired_on/
      );
    });

    it('rejects a retirement date before her date of birth', async () => {
      await expectServiceError(
        services.createPlayer({ last_name: 'Grant', date_of_birth: '1995-03-01', retired_on: '1990-01-01' }),
        400,
        "Retired On can't be before Date of Birth."
      );
    });

    it('warns when she has a club spell running past her retirement date', async () => {
      respond = (q) => {
        if (q.table === 'player_history') return { count: 1 };
        return q.op === 'select' ? { data: grant } : { data: [{ id: UUID_A }] };
      };

      const result = await services.updatePlayer({ id: UUID_A, retired_on: '2025-05-31' });
      expect(result.warnings).toEqual([services.RETIRED_WITH_CURRENT_CLUB_WARNING]);
      const openSpells = queries.find((q) => q.table === 'player_history');
      expect(openSpells?.filters).toEqual([
        ['player_id', UUID_A],
        ['or', 'left_on.is.null,left_on.gt.2025-05-31'],
      ]);
      expect(writes()).toEqual([
        expect.objectContaining({ table: 'players', op: 'update', values: { retired_on: '2025-05-31' } }),
      ]);
    });

    it('saves without a warning once every spell ends on or before her retirement date', async () => {
      respond = (q) => {
        if (q.table === 'player_history') return { count: 0 };
        return q.op === 'select' ? { data: grant } : { data: [{ id: UUID_A }] };
      };

      const result = await services.updatePlayer({ id: UUID_A, retired_on: '2025-05-31' });
      expect(result.warnings).toEqual([]);
    });

    it('does not look up her history when she is not retired', async () => {
      respond = (q) => (q.op === 'select' ? { data: grant } : { data: [{ id: UUID_A }] });

      await services.updatePlayer({ id: UUID_A, nationality: 'England' });
      expect(queries.some((q) => q.table === 'player_history')).toBe(false);
    });
  });
});

describe('team service', () => {
  it('uses integer ids', async () => {
    respond = (q) => (q.op === 'select' ? { data: { id: 5 } } : { data: [{ id: 5 }] });
    await services.updateTeam({ id: 5, name: 'Arsenal' });
    expect(writes()[0].filters).toEqual([['id', 5]]);

    await expectServiceError(services.deleteTeam({ id: UUID_A }), 400, /id/);
  });

  it("trims the names, so a stray space can't get stored (WEB-339)", async () => {
    respond = (q) => (q.op === 'select' ? { data: { id: 12 } } : { data: [{ id: 12 }] });
    await services.updateTeam({ id: 12, name: 'Brighton & Hove Albion ', short_name: ' Brighton' });
    expect(writes()[0].values).toEqual({ name: 'Brighton & Hove Albion', short_name: 'Brighton' });
  });

  it('saves a kit pattern (WEB-378)', async () => {
    respond = (q) => (q.op === 'select' ? { data: { id: 7 } } : { data: [{ id: 7 }] });
    await services.updateTeam({ id: 7, kit_pattern: 'stripes' });
    expect(writes()[0].values).toEqual({ kit_pattern: 'stripes' });
  });

  it('accepts the WEB-381 patterns', async () => {
    for (const kit_pattern of ['centre_band', 'centre_stripe', 'chest_band']) {
      await services.updateTeam({ id: 7, kit_pattern });
    }
    expect(writes().map((w) => w.values)).toEqual([
      { kit_pattern: 'centre_band' },
      { kit_pattern: 'centre_stripe' },
      { kit_pattern: 'chest_band' },
    ]);
  });

  it('refuses a kit pattern outside the allowed list with a 400, and writes nothing', async () => {
    for (const kit_pattern of ['checks', 'Stripes', '', null]) {
      await expectServiceError(services.createTeam({ name: 'Newcastle United', kit_pattern }), 400, /kit_pattern/);
    }
    expect(writes()).toEqual([]);
  });
});

describe('media service', () => {
  const media = { match_id: MATCH_ID, type: 'article', url: 'https://www.bbc.co.uk/sport' };

  it('requires an http(s) link, except for a photo album folder key', async () => {
    await services.createMedia(media);
    await services.createMedia({ ...media, type: 'photo album', url: '2023-24/20231008 WSL Spurs v Man Utd' });
    expect(writes()).toHaveLength(2);

    await expectServiceError(services.createMedia({ ...media, url: 'javascript:alert(1)' }), 400, /http/);
    await expectServiceError(services.createMedia({ ...media, type: 'podcast' }), 400, /type/);
  });

  describe('findMediaRow', () => {
    it('looks the row up by id', async () => {
      const row = { id: UUID_A, match_id: MATCH_ID, type: 'article', url: media.url };
      respond = () => ({ data: row, error: null });

      expect(await services.findMediaRow({ id: UUID_A })).toEqual(row);
      expect(queries).toEqual([expect.objectContaining({ table: 'media', op: 'select', filters: [['id', UUID_A]] })]);
    });

    it('returns null for an unknown id, and rejects a malformed one without querying', async () => {
      expect(await services.findMediaRow({ id: UUID_A })).toBeNull();
      queries.length = 0;
      await expectServiceError(services.findMediaRow({ id: 'nope' }), 400, /id/);
      expect(queries).toEqual([]);
    });
  });

  describe('findMediaIdsByUrl', () => {
    it('looks the link up by match and trimmed url', async () => {
      respond = () => ({ data: [{ id: UUID_A }, { id: UUID_B }], error: null });

      expect(await services.findMediaIdsByUrl({ match_id: MATCH_ID, url: '  https://www.bbc.co.uk/sport ' })).toEqual([
        UUID_A,
        UUID_B,
      ]);
      expect(queries).toEqual([
        expect.objectContaining({
          table: 'media',
          op: 'select',
          filters: [
            ['match_id', MATCH_ID],
            ['url', 'https://www.bbc.co.uk/sport'],
          ],
        }),
      ]);
    });

    it('returns an empty list when the match has no such link', async () => {
      respond = () => ({ data: [], error: null });

      expect(await services.findMediaIdsByUrl(media)).toEqual([]);
    });

    it('rejects a malformed match id without querying', async () => {
      await expectServiceError(services.findMediaIdsByUrl({ match_id: 'nope', url: media.url }), 400, /match_id/);
      expect(queries).toEqual([]);
    });

    it('surfaces a database error rather than reporting no link', async () => {
      respond = () => ({ data: null, error: { message: 'connection reset' } });

      await expect(services.findMediaIdsByUrl(media)).rejects.toThrow('connection reset');
    });
  });
});

describe('player history service', () => {
  const stint = { player_id: UUID_A, team_id: 1, joined_on: '2024-07-01' };

  it('rejects leaving before joining, and a loan from the same team', async () => {
    await expectServiceError(services.createPlayerHistory({ ...stint, left_on: '2024-06-30' }), 400, 'Left On');
    await expectServiceError(services.createPlayerHistory({ ...stint, on_loan_from_team_id: 1 }), 400, 'on loan');
  });

  it('stores a blank left_on as null', async () => {
    await services.createPlayerHistory({ ...stint, left_on: '' });
    expect(writes()[0].values).toEqual(expect.objectContaining({ left_on: null }));
    expect(invalidation.invalidatePlayerHistoryCache).toHaveBeenCalled();
  });

  describe('a spell for a retired player (WEB-165, WEB-337)', () => {
    const retired = (q: Query): Answer => {
      if (q.table === 'players') return { data: { retired_on: '2025-05-31' } };
      return q.op === 'select' ? { data: { id: UUID_B, ...stint, left_on: '2025-05-31' } } : { data: [{ id: UUID_B }] };
    };

    it.each([
      ['an open spell', {}],
      ['a spell ending after her retirement', { left_on: '2025-06-30' }],
    ])('warns about %s, but still saves it', async (_label, change) => {
      respond = retired;
      const result = await services.createPlayerHistory({ ...stint, ...change });
      expect(result.warnings).toEqual([services.SPELL_AFTER_RETIREMENT_WARNING]);
      expect(queries.find((q) => q.table === 'players')?.filters).toEqual([['id', UUID_A]]);
      expect(writes()).toHaveLength(1);
    });

    it('checks the row as it will be after an update', async () => {
      respond = retired;
      const result = await services.updatePlayerHistory({ id: UUID_B, left_on: null });
      expect(result.warnings).toEqual([services.SPELL_AFTER_RETIREMENT_WARNING]);
    });

    it("does not warn for a spell that ended by her retirement, or a player who hasn't retired", async () => {
      respond = retired;
      expect((await services.createPlayerHistory({ ...stint, left_on: '2025-05-31' })).warnings).toEqual([]);

      respond = (q) => (q.table === 'players' ? { data: { retired_on: null } } : { data: [{ id: UUID_B }] });
      expect((await services.createPlayerHistory(stint)).warnings).toEqual([]);
    });
  });

  describe('findPlayerHistoryIds', () => {
    it('finds her spells at a club from a date', async () => {
      respond = () => ({ data: [{ id: UUID_B }] });
      expect(await services.findPlayerHistoryIds(stint)).toEqual([UUID_B]);
      expect(queries[0]).toEqual(
        expect.objectContaining({
          table: 'player_history',
          filters: [
            ['player_id', UUID_A],
            ['team_id', 1],
            ['joined_on', '2024-07-01'],
          ],
        })
      );
    });

    it('rejects a bad date before querying', async () => {
      await expectServiceError(services.findPlayerHistoryIds({ ...stint, joined_on: 'July' }), 400, /joined_on/);
      expect(queries).toEqual([]);
    });
  });
});

describe('player stats service', () => {
  const stats = { player_id: UUID_A, match_id: MATCH_ID, team_id: 1, started: true, goals: 1 };

  it('creates with an upsert on player and match', async () => {
    await services.createPlayerStats(stats);
    expect(writes()).toEqual([
      expect.objectContaining({
        table: 'player_stats',
        op: 'upsert',
        options: { onConflict: 'player_id, match_id', ignoreDuplicates: false },
      }),
    ]);
    expect(invalidation.invalidatePlayerStatsCache).toHaveBeenCalled();
  });

  it.each([
    ['minute off before minute on', { minute_on: 60, minute_off: 45 }, 'Minute off'],
    ['more shots on target than shots', { shots: 1, shots_on_target: 2 }, 'Shots on target'],
    ['more passes completed than attempted', { passes_completed: 10, passes_attempted: 5 }, 'Passes completed'],
    ['a rating over 10', { player_rating: 10.5 }, /player_rating/],
    ['two red cards', { red_cards: 2 }, /red_cards/],
    ['a null goal count', { goals: null }, /goals/],
  ])('rejects %s', async (_label, change, message) => {
    await expectServiceError(services.createPlayerStats({ ...stats, ...change }), 400, message);
    expect(writes()).toEqual([]);
  });

  describe('findPlayerStatsId', () => {
    it('looks the row up by player and match', async () => {
      respond = () => ({ data: { id: UUID_B }, error: null });

      expect(await services.findPlayerStatsId({ player_id: UUID_A, match_id: MATCH_ID })).toBe(UUID_B);
      expect(queries).toEqual([
        expect.objectContaining({
          table: 'player_stats',
          op: 'select',
          filters: [
            ['player_id', UUID_A],
            ['match_id', MATCH_ID],
          ],
        }),
      ]);
    });

    it('returns null when she has no stats for that match', async () => {
      expect(await services.findPlayerStatsId({ player_id: UUID_A, match_id: MATCH_ID })).toBeNull();
    });

    it('rejects a malformed id without querying', async () => {
      await expectServiceError(services.findPlayerStatsId({ player_id: 'nope', match_id: MATCH_ID }), 400, /player_id/);
      expect(queries).toEqual([]);
    });

    it('surfaces a database error rather than reporting no row', async () => {
      respond = () => ({ data: null, error: { message: 'connection reset' } });

      await expect(services.findPlayerStatsId({ player_id: UUID_A, match_id: MATCH_ID })).rejects.toThrow(
        'connection reset'
      );
    });
  });
});
