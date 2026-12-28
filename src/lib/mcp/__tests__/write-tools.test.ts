/**
 * @jest-environment node
 */
jest.mock('@/lib/admin/services', () => {
  // The real error class, so instanceof checks in callWriteTool still work.
  const { AdminServiceError } = jest.requireActual('@/lib/admin/services/errors');
  return {
    AdminServiceError,
    createMatch: jest.fn(),
    updateMatch: jest.fn(),
    createPlayerStats: jest.fn(),
    findPlayerStatsId: jest.fn(),
    updatePlayerStats: jest.fn(),
    createPlayer: jest.fn(),
    updatePlayer: jest.fn(),
    createPlayerHistory: jest.fn(),
    updatePlayerHistory: jest.fn(),
    findPlayerHistoryIds: jest.fn(),
    createTeam: jest.fn(),
    updateTeam: jest.fn(),
    createStadium: jest.fn(),
    updateStadium: jest.fn(),
    createStadiumName: jest.fn(),
    updateStadiumName: jest.fn(),
    createMedia: jest.fn(),
    findMediaIdsByUrl: jest.fn(),
    findMediaRow: jest.fn(),
    updateMedia: jest.fn(),
  };
});
jest.mock('@/lib/data/teams', () => ({ getAllTeams: jest.fn() }));
jest.mock('../revalidate-site', () => ({ revalidateSiteTags: jest.fn() }));
// write-tools imports ToolInputError from read-tools, which imports the whole
// data layer; stub the rest so nothing reaches Supabase.
jest.mock('@/lib/data/matches', () => ({}));
jest.mock('@/lib/data/players', () => ({}));
jest.mock('@/lib/data/seasons', () => ({}));
jest.mock('@/lib/data/stadiums', () => ({}));
jest.mock('@/lib/data/media', () => ({}));
jest.mock('@/lib/data/news', () => ({}));

import * as services from '@/lib/admin/services';
import { AdminServiceError } from '@/lib/admin/services/errors';
import { getAllTeams } from '@/lib/data/teams';
import { revalidateSiteTags } from '../revalidate-site';
import { CACHE_TAGS } from '@/lib/data/cache-utils';
import { readTools } from '../read-tools';
import { callWriteTool, registerWriteTools, writeTools } from '../write-tools';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ToolOutput = any;

const MATCH_ID = 'bf4eb036-2ead-447c-9305-0f8b7aad4e81';
const PLAYER_ID = '1e377cb1-24a9-4e10-b11f-fe986fabd051';
const SEASON_ID = 'b94b8778-6dbc-4cc3-b6fc-dc78f9b31eac';
const COMPETITION_ID = '6f1c1e0e-2f43-4c55-9f43-5b1f3b8e2a10';
const STADIUM_ID = '0c1f9a36-7d3e-4c0c-8a43-0d0f6f4d6a22';
const STATS_ID = '9a2b3c4d-1111-4222-8333-444455556666';
const MEDIA_ID = '7d8e9f00-2222-4333-8444-555566667777';
const HISTORY_ID = '3c4d5e6f-3333-4444-8555-666677778888';
const SPURS_ID = 1;
const ARSENAL_ID = 4;

const mocked = services as unknown as Record<string, jest.Mock>;

function tool(name: string) {
  const found = writeTools.find((candidate) => candidate.name === name);
  if (!found) throw new Error(`no tool ${name}`);
  return found;
}

/** Calls a tool and returns its parsed JSON payload, failing if it errored. */
async function call(name: string, args: unknown): Promise<ToolOutput> {
  const result = await callWriteTool(tool(name), args);
  if ('isError' in result && result.isError) throw new Error(result.content[0].text);
  return JSON.parse(result.content[0].text);
}

beforeEach(() => {
  jest.clearAllMocks();
  (getAllTeams as jest.Mock).mockResolvedValue([
    { id: ARSENAL_ID, name: 'Arsenal', is_tottenham: false },
    { id: SPURS_ID, name: 'Tottenham Hotspur', is_tottenham: true },
  ]);
  for (const service of Object.values(mocked)) {
    if (typeof service === 'function' && 'mockResolvedValue' in service) {
      service.mockResolvedValue({ data: [{ id: 'saved-row' }], warnings: [] });
    }
  }
  // By default the player has no stats for the match yet.
  mocked.findPlayerStatsId.mockResolvedValue(null);
  // ...and the match has no media yet.
  mocked.findMediaIdsByUrl.mockResolvedValue([]);
  // ...and the player has no matching club spell.
  mocked.findPlayerHistoryIds.mockResolvedValue([]);
  mocked.findMediaRow.mockResolvedValue({
    id: MEDIA_ID,
    match_id: MATCH_ID,
    type: 'video-external',
    url: 'https://youtu.be/stored',
  });
});

describe('tool registry', () => {
  it('has the write tools from the ticket, with unique names that never look like read tools', () => {
    const names = writeTools.map((t) => t.name);
    expect(names.sort()).toEqual([
      'add_media',
      'add_player_history',
      'add_player_stats',
      'add_stadium_name',
      'create_match',
      'create_player',
      'create_stadium',
      'create_team',
      'refresh_cache',
      'set_match_score',
      'update_match',
      'update_media',
      'update_player',
      'update_player_history',
      'update_player_stats',
      'update_stadium',
      'update_stadium_name',
      'update_team',
    ]);
    const readNames = new Set(readTools.map((t) => t.name));
    for (const name of names) {
      expect(name).not.toMatch(/^(get|list|search)_/);
      expect(readNames.has(name)).toBe(false);
    }
  });

  it('has no delete tools', () => {
    for (const { name } of writeTools) {
      expect(name).not.toMatch(/delete|remove/);
    }
  });

  it('registers every tool as a write, with a description', () => {
    const registerTool = jest.fn();
    registerWriteTools({ registerTool } as never);

    expect(registerTool).toHaveBeenCalledTimes(writeTools.length);
    for (const [, config] of registerTool.mock.calls) {
      expect(config.annotations.readOnlyHint).toBe(false);
      expect(config.annotations.openWorldHint).toBe(false);
      expect(config.description).toBeTruthy();
    }
  });

  it('marks tools that can overwrite data as destructive', () => {
    const destructive = writeTools
      .filter((t) => t.annotations.destructiveHint)
      .map((t) => t.name)
      .sort();
    expect(destructive).toEqual([
      'add_player_stats',
      'set_match_score',
      'update_match',
      'update_media',
      'update_player',
      'update_player_history',
      'update_player_stats',
      'update_stadium',
      'update_stadium_name',
      'update_team',
    ]);
  });

  it('wires the registered callback to the tool', async () => {
    const registerTool = jest.fn();
    registerWriteTools({ registerTool } as never);
    const [, , callback] = registerTool.mock.calls.find(([name]) => name === 'create_team');

    const result = await callback({ name: 'Arsenal Women' });

    expect(mocked.createTeam).toHaveBeenCalledWith({ name: 'Arsenal Women' });
    expect(JSON.parse(result.content[0].text)).toEqual({ saved: { id: 'saved-row' }, warnings: [] });
  });
});

describe('create_team and update_team kit_pattern (WEB-378)', () => {
  it('pass a kit pattern through to the team service', async () => {
    await call('create_team', { name: 'Newcastle United Women', kit_pattern: 'stripes' });
    expect(mocked.createTeam).toHaveBeenCalledWith({ name: 'Newcastle United Women', kit_pattern: 'stripes' });

    await call('update_team', { team_id: 9, kit_pattern: 'sash' });
    expect(mocked.updateTeam).toHaveBeenCalledWith({ id: 9, kit_pattern: 'sash' });
  });

  it('list every pattern in the schema and refuse any other value before reaching the service', async () => {
    for (const name of ['create_team', 'update_team']) {
      const args = name === 'create_team' ? { name: 'Newcastle United Women' } : { team_id: 9 };
      for (const kit_pattern of [
        'plain',
        'stripes',
        'hoops',
        'halves',
        'sleeves',
        'sash',
        'centre_band',
        'centre_stripe',
        'chest_band',
      ]) {
        await call(name, { ...args, kit_pattern });
      }
      const result = await callWriteTool(tool(name), { ...args, kit_pattern: 'checks' });
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('kit_pattern');
    }
    expect(mocked.createTeam).toHaveBeenCalledTimes(9);
    expect(mocked.updateTeam).toHaveBeenCalledTimes(9);
  });
});

describe('create_match', () => {
  const fixture = {
    season_id: SEASON_ID,
    competition_id: COMPETITION_ID,
    date: '2026-12-06',
    is_home_match: true,
    opponent_team_id: ARSENAL_ID,
    stadium_id: STADIUM_ID,
  };

  it('saves missing scores and stats as null, never 0', async () => {
    await call('create_match', fixture);

    const payload = mocked.createMatch.mock.calls[0][0];
    for (const field of [
      'spurs_score',
      'opponent_score',
      'spurs_score_aet',
      'opponent_score_aet',
      'spurs_score_pens',
      'opponent_score_pens',
      'attendance',
      'home_possession',
      'away_possession',
      'home_total_shots',
      'away_total_shots',
      'home_shots_on_target',
      'away_shots_on_target',
      'home_corners',
      'away_corners',
    ]) {
      expect(payload[field]).toBeNull();
    }
    expect(payload).toEqual(
      expect.objectContaining({
        season_id: SEASON_ID,
        competition_id: COMPETITION_ID,
        date: '2026-12-06',
        stadium_id: STADIUM_ID,
        kickoff_time: null,
        attended: false,
        cancelled: false,
      })
    );
  });

  it('records a cancelled fixture with its note and no score (WEB-117)', async () => {
    await call('create_match', { ...fixture, cancelled: true, notes: 'Cancelled: season curtailed (COVID-19).' });

    expect(mocked.createMatch.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        cancelled: true,
        notes: 'Cancelled: season curtailed (COVID-19).',
        spurs_score: null,
        opponent_score: null,
      })
    );
  });

  it('keeps a genuine 0 score', async () => {
    await call('create_match', { ...fixture, spurs_score: 0, opponent_score: 0 });

    expect(mocked.createMatch.mock.calls[0][0]).toEqual(expect.objectContaining({ spurs_score: 0, opponent_score: 0 }));
  });

  it('puts Tottenham at home or away from is_home_match', async () => {
    await call('create_match', fixture);
    await call('create_match', { ...fixture, is_home_match: false });

    expect(mocked.createMatch.mock.calls[0][0]).toEqual(
      expect.objectContaining({ home_team_id: SPURS_ID, away_team_id: ARSENAL_ID })
    );
    expect(mocked.createMatch.mock.calls[1][0]).toEqual(
      expect.objectContaining({ home_team_id: ARSENAL_ID, away_team_id: SPURS_ID })
    );
  });

  it('passes the neutral-venue flag and the result through', async () => {
    await call('create_match', {
      ...fixture,
      is_neutral_venue: true,
      spurs_score: 2,
      opponent_score: 1,
      kickoff_time: '12:30',
    });

    expect(mocked.createMatch.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        is_neutral_venue: true,
        spurs_score: 2,
        opponent_score: 1,
        kickoff_time: '12:30',
      })
    );
  });

  it('returns the saved row and any warnings from the service', async () => {
    mocked.createMatch.mockResolvedValue({ data: [{ id: MATCH_ID }], warnings: ['Penalties without extra time.'] });

    expect(await call('create_match', fixture)).toEqual({
      saved: { id: MATCH_ID },
      warnings: ['Penalties without extra time.'],
    });
  });

  it('rejects a missing required field without calling the service', async () => {
    const result: ToolOutput = await callWriteTool(tool('create_match'), { ...fixture, opponent_team_id: undefined });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/^Invalid input:/);
    expect(result.content[0].text).toContain('opponent_team_id');
    expect(result.content[0].text).toContain('Nothing was saved.');
    expect(mocked.createMatch).not.toHaveBeenCalled();
  });
});

describe('update_match', () => {
  it('sends only the fields given, keyed by the match id', async () => {
    await call('update_match', { match_id: MATCH_ID, attendance: 2500, notes: null });

    expect(mocked.updateMatch).toHaveBeenCalledWith({ id: MATCH_ID, attendance: 2500, notes: null });
  });

  it('recomputes home and away teams when both is_home_match and opponent_team_id are given', async () => {
    await call('update_match', { match_id: MATCH_ID, is_home_match: false, opponent_team_id: ARSENAL_ID });

    expect(mocked.updateMatch).toHaveBeenCalledWith({
      id: MATCH_ID,
      is_home_match: false,
      home_team_id: ARSENAL_ID,
      away_team_id: SPURS_ID,
    });
  });

  it('refuses is_home_match or opponent_team_id on its own', async () => {
    for (const args of [{ is_home_match: false }, { opponent_team_id: ARSENAL_ID }]) {
      const result: ToolOutput = await callWriteTool(tool('update_match'), { match_id: MATCH_ID, ...args });
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('Pass is_home_match and opponent_team_id together');
    }
    expect(mocked.updateMatch).not.toHaveBeenCalled();
  });
});

describe('set_match_score', () => {
  it('sets all six score fields, clearing any extra time or penalties left out', async () => {
    await call('set_match_score', { match_id: MATCH_ID, spurs_score: 2, opponent_score: 1 });

    expect(mocked.updateMatch).toHaveBeenCalledWith({
      id: MATCH_ID,
      spurs_score: 2,
      opponent_score: 1,
      spurs_score_aet: null,
      opponent_score_aet: null,
      spurs_score_pens: null,
      opponent_score_pens: null,
    });
  });

  it('records extra time and a shootout', async () => {
    await call('set_match_score', {
      match_id: MATCH_ID,
      spurs_score: 1,
      opponent_score: 1,
      spurs_score_aet: 1,
      opponent_score_aet: 1,
      spurs_score_pens: 4,
      opponent_score_pens: 3,
    });

    expect(mocked.updateMatch.mock.calls[0][0]).toEqual(
      expect.objectContaining({ spurs_score_pens: 4, opponent_score_pens: 3 })
    );
  });

  it('can clear a result by passing null', async () => {
    await call('set_match_score', { match_id: MATCH_ID, spurs_score: null, opponent_score: null });

    expect(mocked.updateMatch.mock.calls[0][0]).toEqual(
      expect.objectContaining({ spurs_score: null, opponent_score: null })
    );
  });

  it('requires both 90-minute scores to be given explicitly', async () => {
    const result: ToolOutput = await callWriteTool(tool('set_match_score'), { match_id: MATCH_ID, spurs_score: 2 });

    expect(result.isError).toBe(true);
    expect(mocked.updateMatch).not.toHaveBeenCalled();
  });

  it('explains a broken score rule from the service, with nothing saved', async () => {
    mocked.updateMatch.mockRejectedValue(
      new AdminServiceError('Extra time can only be entered if the 90-minute score was level.')
    );

    const result: ToolOutput = await callWriteTool(tool('set_match_score'), {
      match_id: MATCH_ID,
      spurs_score: 2,
      opponent_score: 1,
      spurs_score_aet: 3,
      opponent_score_aet: 1,
    });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toBe(
      'Extra time can only be entered if the 90-minute score was level. Nothing was saved.'
    );
  });

  it('reports a missing match', async () => {
    mocked.updateMatch.mockRejectedValue(new AdminServiceError('Match not found', 404));

    const result: ToolOutput = await callWriteTool(tool('set_match_score'), {
      match_id: MATCH_ID,
      spurs_score: 1,
      opponent_score: 0,
    });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toBe('Match not found. Nothing was saved.');
  });
});

describe('player stats tools', () => {
  it('add_player_stats defaults the team to Tottenham', async () => {
    await call('add_player_stats', { player_id: PLAYER_ID, match_id: MATCH_ID, started: true, goals: 1 });

    expect(mocked.createPlayerStats).toHaveBeenCalledWith({
      player_id: PLAYER_ID,
      match_id: MATCH_ID,
      team_id: SPURS_ID,
      started: true,
      goals: 1,
    });
  });

  it('add_player_stats keeps an explicit team and saves blank stats as null, not 0', async () => {
    await call('add_player_stats', {
      player_id: PLAYER_ID,
      match_id: MATCH_ID,
      team_id: ARSENAL_ID,
      saves: null,
      player_rating: null,
    });

    const payload = mocked.createPlayerStats.mock.calls[0][0];
    expect(payload.team_id).toBe(ARSENAL_ID);
    expect(payload.saves).toBeNull();
    expect(payload.player_rating).toBeNull();
    // Stats not mentioned aren't sent, so the database default (null, or 0
    // for the goals/assists/cards tallies) applies rather than a made-up 0.
    expect(payload).not.toHaveProperty('shots');
    expect(getAllTeams).not.toHaveBeenCalled();
  });

  it('add_player_stats corrects an existing row through the update service, keeping her team', async () => {
    mocked.findPlayerStatsId.mockResolvedValue(STATS_ID);

    await call('add_player_stats', { player_id: PLAYER_ID, match_id: MATCH_ID, goals: 2, saves: null });

    expect(mocked.findPlayerStatsId).toHaveBeenCalledWith({ player_id: PLAYER_ID, match_id: MATCH_ID });
    // No team_id, so an opponent's player isn't moved to Tottenham, and the
    // update service checks the merged row rather than just these fields.
    expect(mocked.updatePlayerStats).toHaveBeenCalledWith({ id: STATS_ID, goals: 2, saves: null });
    expect(mocked.createPlayerStats).not.toHaveBeenCalled();
    expect(getAllTeams).not.toHaveBeenCalled();
  });

  it("add_player_stats changes an existing row's team only when asked", async () => {
    mocked.findPlayerStatsId.mockResolvedValue(STATS_ID);

    await call('add_player_stats', { player_id: PLAYER_ID, match_id: MATCH_ID, team_id: ARSENAL_ID });

    expect(mocked.updatePlayerStats).toHaveBeenCalledWith({ id: STATS_ID, team_id: ARSENAL_ID });
  });

  it('update_player_stats updates the row by its id', async () => {
    await call('update_player_stats', { player_stats_id: STATS_ID, goals: 2, minute_off: null });

    expect(mocked.updatePlayerStats).toHaveBeenCalledWith({ id: STATS_ID, goals: 2, minute_off: null });
  });

  it('passes a validation failure back to the model', async () => {
    mocked.createPlayerStats.mockRejectedValue(new AdminServiceError("Minute off can't be before minute on."));

    const result: ToolOutput = await callWriteTool(tool('add_player_stats'), {
      player_id: PLAYER_ID,
      match_id: MATCH_ID,
      minute_on: 70,
      minute_off: 60,
    });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("Minute off can't be before minute on.");
  });
});

describe('player, team and stadium name tools', () => {
  it('create_player passes the profile to the service', async () => {
    await call('create_player', { first_name: 'Matilda', last_name: 'Vinberg', position: 'Forward' });

    expect(mocked.createPlayer).toHaveBeenCalledWith({
      first_name: 'Matilda',
      last_name: 'Vinberg',
      position: 'Forward',
    });
  });

  it('create_player rejects an unknown position', async () => {
    const result: ToolOutput = await callWriteTool(tool('create_player'), {
      last_name: 'Vinberg',
      position: 'Striker',
    });

    expect(result.isError).toBe(true);
    expect(mocked.createPlayer).not.toHaveBeenCalled();
  });

  it('update_player updates by id', async () => {
    await call('update_player', { player_id: PLAYER_ID, nationality: 'Sweden' });

    expect(mocked.updatePlayer).toHaveBeenCalledWith({ id: PLAYER_ID, nationality: 'Sweden' });
  });

  it('update_player can record and clear a retirement date (WEB-165)', async () => {
    await call('update_player', { player_id: PLAYER_ID, retired_on: '2025-05-31' });
    expect(mocked.updatePlayer).toHaveBeenLastCalledWith({ id: PLAYER_ID, retired_on: '2025-05-31' });

    await call('update_player', { player_id: PLAYER_ID, retired_on: null });
    expect(mocked.updatePlayer).toHaveBeenLastCalledWith({ id: PLAYER_ID, retired_on: null });
  });

  it('create_team never lets the model mark a team as Tottenham', async () => {
    await call('create_team', { name: 'Tottenham Hotspur Two', is_tottenham: true });

    expect(mocked.createTeam).toHaveBeenCalledWith({ name: 'Tottenham Hotspur Two' });
  });

  it('update_team changes only the fields passed, by integer id', async () => {
    await call('update_team', { team_id: 12, name: 'Brighton & Hove Albion' });
    expect(mocked.updateTeam).toHaveBeenLastCalledWith({ id: 12, name: 'Brighton & Hove Albion' });

    await call('update_team', { team_id: ARSENAL_ID, primary_color: 'red-600', short_name: null });
    expect(mocked.updateTeam).toHaveBeenLastCalledWith({ id: ARSENAL_ID, primary_color: 'red-600', short_name: null });
  });

  it('update_team never lets the model change is_tottenham', async () => {
    await call('update_team', { team_id: ARSENAL_ID, is_tottenham: true });

    expect(mocked.updateTeam).toHaveBeenCalledWith({ id: ARSENAL_ID });
  });

  it('update_team requires an integer team id', async () => {
    const result: ToolOutput = await callWriteTool(tool('update_team'), { team_id: 'brighton', name: 'Brighton' });

    expect(result.isError).toBe(true);
    expect(mocked.updateTeam).not.toHaveBeenCalled();
  });

  it('add_stadium_name passes the name to the service', async () => {
    const name = { stadium_id: STADIUM_ID, name: 'Sponsor Stadium', valid_from: '2026-08-01', is_primary: true };
    await call('add_stadium_name', name);

    expect(mocked.createStadiumName).toHaveBeenCalledWith(name);
  });

  it('update_stadium_name ends a name by its id, changing only the fields passed (WEB-370)', async () => {
    const NAME_ID = '5e6f7a8b-4444-4555-8666-777788889999';
    await call('update_stadium_name', { name_id: NAME_ID, valid_to: '2026-07-31' });
    expect(mocked.updateStadiumName).toHaveBeenLastCalledWith({ id: NAME_ID, valid_to: '2026-07-31' });

    await call('update_stadium_name', { name_id: NAME_ID, valid_to: null, is_primary: true });
    expect(mocked.updateStadiumName).toHaveBeenLastCalledWith({ id: NAME_ID, valid_to: null, is_primary: true });
  });

  it('update_stadium_name never moves a name to another ground', async () => {
    const NAME_ID = '5e6f7a8b-4444-4555-8666-777788889999';
    await call('update_stadium_name', { name_id: NAME_ID, stadium_id: STADIUM_ID, name: 'Breyer Group Stadium' });

    expect(mocked.updateStadiumName).toHaveBeenCalledWith({ id: NAME_ID, name: 'Breyer Group Stadium' });
  });

  it("update_stadium_name returns the service's refusal as a tool error", async () => {
    mocked.updateStadiumName.mockRejectedValue(new AdminServiceError("Valid To can't be before Valid From."));

    const result: ToolOutput = await callWriteTool(tool('update_stadium_name'), {
      name_id: '5e6f7a8b-4444-4555-8666-777788889999',
      valid_to: '1999-01-01',
    });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toBe("Valid To can't be before Valid From. Nothing was saved.");
  });
});

describe('ground tools (WEB-370)', () => {
  const ground = {
    name: 'Twerton Park',
    slug: 'twerton-park',
    city: 'Bath',
    country: 'England',
    latitude: 51.3925,
    longitude: -2.4086,
    capacity: 8840,
    opened_date: '1909-01-01',
    home_team_id: 12,
    wikidata_qid: 'Q7859125',
  };

  it('create_stadium passes the ground to the service and returns the new id', async () => {
    mocked.createStadium.mockResolvedValue({ data: [{ id: STADIUM_ID, ...ground }], warnings: [] });

    const output = await call('create_stadium', ground);

    expect(mocked.createStadium).toHaveBeenCalledWith({ ...ground, spurs_women: false });
    expect(output.saved.id).toBe(STADIUM_ID);
  });

  it('create_stadium makes a Groundhopper-only ground by default', async () => {
    await call('create_stadium', { name: 'Haig Avenue', slug: 'haig-avenue' });

    expect(mocked.createStadium).toHaveBeenCalledWith({ name: 'Haig Avenue', slug: 'haig-avenue', spurs_women: false });
  });

  it('create_stadium passes spurs_women through when it is set explicitly', async () => {
    await call('create_stadium', { name: 'Damson Park', slug: 'damson-park', spurs_women: true });

    expect(mocked.createStadium).toHaveBeenCalledWith({ name: 'Damson Park', slug: 'damson-park', spurs_women: true });
  });

  it('create_stadium requires a name', async () => {
    const result: ToolOutput = await callWriteTool(tool('create_stadium'), { slug: 'damson-park' });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/name/);
    expect(mocked.createStadium).not.toHaveBeenCalled();
  });

  it('create_stadium makes the slug from the name when none is given (WEB-371)', async () => {
    await call('create_stadium', { name: "St Andrew's Stadium" });

    expect(mocked.createStadium).toHaveBeenCalledWith({
      name: "St Andrew's Stadium",
      slug: 'st-andrews-stadium',
      spurs_women: false,
    });
  });

  it('create_stadium keeps a slug that is passed rather than making one', async () => {
    await call('create_stadium', { name: 'Memorial Stadium', slug: 'memorial-stadium-bristol' });

    expect(mocked.createStadium).toHaveBeenCalledWith({
      name: 'Memorial Stadium',
      slug: 'memorial-stadium-bristol',
      spurs_women: false,
    });
  });

  it("create_stadium returns the service's refusal as a tool error", async () => {
    mocked.createStadium.mockRejectedValue(
      new AdminServiceError('Invalid input: slug must be lowercase letters, numbers and single hyphens')
    );

    const result: ToolOutput = await callWriteTool(tool('create_stadium'), {
      name: 'Damson Park',
      slug: 'Damson Park',
    });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toBe(
      'Invalid input: slug must be lowercase letters, numbers and single hyphens. Nothing was saved.'
    );
  });

  it('update_stadium changes only the fields passed, by id', async () => {
    await call('update_stadium', { stadium_id: STADIUM_ID, latitude: 51.39, capacity: null });

    expect(mocked.updateStadium).toHaveBeenCalledWith({ id: STADIUM_ID, latitude: 51.39, capacity: null });
  });

  it("update_stadium returns the service's refusal to un-tick a ground with matches", async () => {
    mocked.updateStadium.mockRejectedValue(
      new AdminServiceError('This ground has 3 matches, so it has to stay a Spurs Women ground.')
    );

    const result: ToolOutput = await callWriteTool(tool('update_stadium'), {
      stadium_id: STADIUM_ID,
      spurs_women: false,
    });

    expect(mocked.updateStadium).toHaveBeenCalledWith({ id: STADIUM_ID, spurs_women: false });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toBe(
      'This ground has 3 matches, so it has to stay a Spurs Women ground. Nothing was saved.'
    );
  });

  it('update_stadium requires the ground id', async () => {
    const result: ToolOutput = await callWriteTool(tool('update_stadium'), { capacity: 9000 });

    expect(result.isError).toBe(true);
    expect(mocked.updateStadium).not.toHaveBeenCalled();
  });
});

describe('player history tools (WEB-337)', () => {
  it('add_player_history records a spell at another club', async () => {
    const spell = {
      player_id: PLAYER_ID,
      team_id: ARSENAL_ID,
      joined_on: '2019-07-01',
      left_on: '2021-06-30',
      squad_number: 9,
    };
    const output = await call('add_player_history', spell);

    expect(mocked.createPlayerHistory).toHaveBeenCalledWith(spell);
    expect(output).toEqual({ saved: { id: 'saved-row' }, warnings: [] });
  });

  it('add_player_history records a loan with its parent club', async () => {
    const loan = { player_id: PLAYER_ID, team_id: ARSENAL_ID, joined_on: '2024-01-10', on_loan_from_team_id: SPURS_ID };
    await call('add_player_history', loan);

    expect(mocked.createPlayerHistory).toHaveBeenCalledWith(loan);
  });

  it('add_player_history refuses a spell at the same club from the same date, with nothing saved', async () => {
    mocked.findPlayerHistoryIds.mockResolvedValue([HISTORY_ID]);

    const result: ToolOutput = await callWriteTool(tool('add_player_history'), {
      player_id: PLAYER_ID,
      team_id: ARSENAL_ID,
      joined_on: '2019-07-01',
    });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain(`history id ${HISTORY_ID}`);
    expect(result.content[0].text).toContain('Nothing was saved.');
    expect(mocked.findPlayerHistoryIds).toHaveBeenCalledWith({
      player_id: PLAYER_ID,
      team_id: ARSENAL_ID,
      joined_on: '2019-07-01',
    });
    expect(mocked.createPlayerHistory).not.toHaveBeenCalled();
  });

  it('passes on the warning for a spell running past her retirement (WEB-165)', async () => {
    mocked.createPlayerHistory.mockResolvedValue({ data: [{ id: HISTORY_ID }], warnings: ['She has retired'] });

    const output = await call('add_player_history', {
      player_id: PLAYER_ID,
      team_id: ARSENAL_ID,
      joined_on: '2019-07-01',
    });

    expect(output).toEqual({ saved: { id: HISTORY_ID }, warnings: ['She has retired'] });
  });

  it('add_player_history needs a join date, without calling the service', async () => {
    const result: ToolOutput = await callWriteTool(tool('add_player_history'), {
      player_id: PLAYER_ID,
      team_id: ARSENAL_ID,
    });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain('joined_on');
    expect(mocked.createPlayerHistory).not.toHaveBeenCalled();
  });

  it("passes the service's validation failure back to the model, with nothing saved", async () => {
    mocked.createPlayerHistory.mockRejectedValue(new AdminServiceError("Left On can't be before Joined On."));

    const result: ToolOutput = await callWriteTool(tool('add_player_history'), {
      player_id: PLAYER_ID,
      team_id: ARSENAL_ID,
      joined_on: '2021-07-01',
      left_on: '2020-06-30',
    });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toBe("Left On can't be before Joined On. Nothing was saved.");
  });

  it('update_player_history changes only the fields given, by the row id', async () => {
    await call('update_player_history', { history_id: HISTORY_ID, left_on: '2025-06-30' });

    expect(mocked.updatePlayerHistory).toHaveBeenCalledWith({ id: HISTORY_ID, left_on: '2025-06-30' });
  });

  it('update_player_history can reopen a spell or end a loan by passing null', async () => {
    await call('update_player_history', { history_id: HISTORY_ID, left_on: null, on_loan_from_team_id: null });

    expect(mocked.updatePlayerHistory).toHaveBeenCalledWith({
      id: HISTORY_ID,
      left_on: null,
      on_loan_from_team_id: null,
    });
  });

  it('update_player_history never moves a spell to another player', async () => {
    await call('update_player_history', { history_id: HISTORY_ID, player_id: PLAYER_ID, squad_number: 4 });

    expect(mocked.updatePlayerHistory).toHaveBeenCalledWith({ id: HISTORY_ID, squad_number: 4 });
  });
});

describe('media tools', () => {
  const link = {
    match_id: MATCH_ID,
    type: 'video-external',
    url: 'https://www.youtube.com/watch?v=abc123',
    title: 'Highlights',
  };

  it('add_media links a new url to the match', async () => {
    const result = await call('add_media', link);

    expect(mocked.findMediaIdsByUrl).toHaveBeenCalledWith({ match_id: MATCH_ID, url: link.url });
    expect(mocked.createMedia).toHaveBeenCalledWith(link);
    expect(result).toEqual({ saved: { id: 'saved-row' }, warnings: [] });
  });

  it('add_media refuses a url already linked to the match, with nothing saved', async () => {
    mocked.findMediaIdsByUrl.mockResolvedValue([MEDIA_ID]);

    const result: ToolOutput = await callWriteTool(tool('add_media'), { ...link, url: ` ${link.url} ` });

    expect(mocked.findMediaIdsByUrl).toHaveBeenCalledWith({ match_id: MATCH_ID, url: link.url });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain(MEDIA_ID);
    expect(result.content[0].text).toMatch(/Nothing was saved\.$/);
    expect(mocked.createMedia).not.toHaveBeenCalled();
  });

  it('add_media only takes links: photos and albums go through the upload flow', async () => {
    for (const type of ['photo', 'photo album']) {
      const result: ToolOutput = await callWriteTool(tool('add_media'), { ...link, type });
      expect(result.isError).toBe(true);
    }
    expect(mocked.createMedia).not.toHaveBeenCalled();
  });

  it('add_media passes a service validation failure back to the model', async () => {
    mocked.createMedia.mockRejectedValue(new AdminServiceError('url: must be an http(s) link.'));

    const result: ToolOutput = await callWriteTool(tool('add_media'), { ...link, url: 'javascript:alert(1)' });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toBe('url: must be an http(s) link. Nothing was saved.');
  });

  it('update_media changes only the fields given, by the media id', async () => {
    await call('update_media', { media_id: MEDIA_ID, title: 'Extended highlights', caption: null });

    expect(mocked.updateMedia).toHaveBeenCalledWith({ id: MEDIA_ID, title: 'Extended highlights', caption: null });
    // Neither the match nor the url changed, so there's no duplicate to check for.
    expect(mocked.findMediaIdsByUrl).not.toHaveBeenCalled();
  });

  it('update_media allows a row to keep or re-save its own url', async () => {
    mocked.findMediaIdsByUrl.mockResolvedValue([MEDIA_ID]);

    await call('update_media', { media_id: MEDIA_ID, url: 'https://youtu.be/stored' });

    expect(mocked.updateMedia).toHaveBeenCalled();
  });

  it('update_media refuses a new url that another row on the match already has', async () => {
    const OTHER_ID = '0a0b0c0d-3333-4444-8555-666677778888';
    mocked.findMediaIdsByUrl.mockResolvedValue([OTHER_ID]);

    const result: ToolOutput = await callWriteTool(tool('update_media'), { media_id: MEDIA_ID, url: link.url });

    expect(mocked.findMediaIdsByUrl).toHaveBeenCalledWith({ match_id: MATCH_ID, url: link.url });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain(OTHER_ID);
    expect(mocked.updateMedia).not.toHaveBeenCalled();
  });

  it('update_media checks the stored url on the new match when moving a link', async () => {
    const OTHER_MATCH = '5e6f7a8b-9999-4aaa-8bbb-cccccccccccc';

    await call('update_media', { media_id: MEDIA_ID, match_id: OTHER_MATCH });

    expect(mocked.findMediaIdsByUrl).toHaveBeenCalledWith({ match_id: OTHER_MATCH, url: 'https://youtu.be/stored' });
    expect(mocked.updateMedia).toHaveBeenCalledWith({ id: MEDIA_ID, match_id: OTHER_MATCH });
  });

  it('update_media leaves photos and photo albums to the admin UI', async () => {
    for (const type of ['photo', 'photo album']) {
      mocked.findMediaRow.mockResolvedValue({ id: MEDIA_ID, match_id: MATCH_ID, type, url: '2023-24/folder' });

      const result: ToolOutput = await callWriteTool(tool('update_media'), { media_id: MEDIA_ID, title: 'Gallery' });

      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('admin UI');
    }
    expect(mocked.updateMedia).not.toHaveBeenCalled();
  });

  it('update_media reports a missing row', async () => {
    mocked.findMediaRow.mockResolvedValue(null);

    const result: ToolOutput = await callWriteTool(tool('update_media'), { media_id: MEDIA_ID, title: 'x' });

    expect(result.content[0].text).toBe('Media not found. Nothing was saved.');
    expect(mocked.updateMedia).not.toHaveBeenCalled();
  });
});

describe('refresh_cache', () => {
  it('clears the tags given', async () => {
    expect(await call('refresh_cache', { tags: ['media'] })).toEqual({ refreshed: ['media'] });
    expect(revalidateSiteTags).toHaveBeenCalledWith(['media']);
  });

  it('clears every tag when none are given', async () => {
    await call('refresh_cache', {});
    expect(revalidateSiteTags).toHaveBeenCalledWith(Object.values(CACHE_TAGS));
  });

  it('rejects an unknown tag without clearing anything', async () => {
    const result: ToolOutput = await callWriteTool(tool('refresh_cache'), { tags: ['everything'] });

    expect(result.isError).toBe(true);
    expect(revalidateSiteTags).not.toHaveBeenCalled();
  });
});

describe('refresh_cache failures', () => {
  it('says the cache refresh failed rather than pointing at the data', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    (revalidateSiteTags as jest.Mock).mockRejectedValueOnce(new Error('returned 401'));

    const result: ToolOutput = await callWriteTool(tool('refresh_cache'), {});

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain('The cache could not be refreshed (returned 401)');
    expect(result.content[0].text).toContain('Earlier saves are kept');
  });
});

describe('callWriteTool', () => {
  it('hides unexpected errors but logs them', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    mocked.createTeam.mockRejectedValue(new Error('connection to server at "db.internal" failed'));

    const result: ToolOutput = await callWriteTool(tool('create_team'), { name: 'Arsenal Women' });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).not.toContain('db.internal');
    expect(result.content[0].text).toContain('Check the current data');
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });
});
