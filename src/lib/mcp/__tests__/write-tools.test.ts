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
    createTeam: jest.fn(),
    createStadiumName: jest.fn(),
  };
});
jest.mock('@/lib/data/teams', () => ({ getAllTeams: jest.fn() }));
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
});

describe('tool registry', () => {
  it('has the write tools from the ticket, with unique names that never look like read tools', () => {
    const names = writeTools.map((t) => t.name);
    expect(names.sort()).toEqual([
      'add_player_stats',
      'add_stadium_name',
      'create_match',
      'create_player',
      'create_team',
      'set_match_score',
      'update_match',
      'update_player',
      'update_player_stats',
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
    const destructive = writeTools.filter((t) => t.annotations.destructiveHint).map((t) => t.name).sort();
    expect(destructive).toEqual(['add_player_stats', 'set_match_score', 'update_match', 'update_player', 'update_player_stats']);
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
      'spurs_score', 'opponent_score', 'spurs_score_aet', 'opponent_score_aet', 'spurs_score_pens',
      'opponent_score_pens', 'attendance', 'home_possession', 'away_possession', 'home_total_shots',
      'away_total_shots', 'home_shots_on_target', 'away_shots_on_target', 'home_corners', 'away_corners',
    ]) {
      expect(payload[field]).toBeNull();
    }
    expect(payload).toEqual(expect.objectContaining({
      season_id: SEASON_ID,
      competition_id: COMPETITION_ID,
      date: '2026-12-06',
      stadium_id: STADIUM_ID,
      kickoff_time: null,
      attended: false,
    }));
  });

  it('keeps a genuine 0 score', async () => {
    await call('create_match', { ...fixture, spurs_score: 0, opponent_score: 0 });

    expect(mocked.createMatch.mock.calls[0][0]).toEqual(expect.objectContaining({ spurs_score: 0, opponent_score: 0 }));
  });

  it('puts Tottenham at home or away from is_home_match', async () => {
    await call('create_match', fixture);
    await call('create_match', { ...fixture, is_home_match: false });

    expect(mocked.createMatch.mock.calls[0][0]).toEqual(expect.objectContaining({ home_team_id: SPURS_ID, away_team_id: ARSENAL_ID }));
    expect(mocked.createMatch.mock.calls[1][0]).toEqual(expect.objectContaining({ home_team_id: ARSENAL_ID, away_team_id: SPURS_ID }));
  });

  it('passes the neutral-venue flag and the result through', async () => {
    await call('create_match', { ...fixture, is_neutral_venue: true, spurs_score: 2, opponent_score: 1, kickoff_time: '12:30' });

    expect(mocked.createMatch.mock.calls[0][0]).toEqual(expect.objectContaining({
      is_neutral_venue: true,
      spurs_score: 2,
      opponent_score: 1,
      kickoff_time: '12:30',
    }));
  });

  it('returns the saved row and any warnings from the service', async () => {
    mocked.createMatch.mockResolvedValue({ data: [{ id: MATCH_ID }], warnings: ['Penalties without extra time.'] });

    expect(await call('create_match', fixture)).toEqual({ saved: { id: MATCH_ID }, warnings: ['Penalties without extra time.'] });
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

    expect(mocked.updateMatch.mock.calls[0][0]).toEqual(expect.objectContaining({ spurs_score_pens: 4, opponent_score_pens: 3 }));
  });

  it('can clear a result by passing null', async () => {
    await call('set_match_score', { match_id: MATCH_ID, spurs_score: null, opponent_score: null });

    expect(mocked.updateMatch.mock.calls[0][0]).toEqual(expect.objectContaining({ spurs_score: null, opponent_score: null }));
  });

  it('requires both 90-minute scores to be given explicitly', async () => {
    const result: ToolOutput = await callWriteTool(tool('set_match_score'), { match_id: MATCH_ID, spurs_score: 2 });

    expect(result.isError).toBe(true);
    expect(mocked.updateMatch).not.toHaveBeenCalled();
  });

  it('explains a broken score rule from the service, with nothing saved', async () => {
    mocked.updateMatch.mockRejectedValue(new AdminServiceError('Extra time can only be entered if the 90-minute score was level.'));

    const result: ToolOutput = await callWriteTool(tool('set_match_score'), {
      match_id: MATCH_ID, spurs_score: 2, opponent_score: 1, spurs_score_aet: 3, opponent_score_aet: 1,
    });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toBe('Extra time can only be entered if the 90-minute score was level. Nothing was saved.');
  });

  it('reports a missing match', async () => {
    mocked.updateMatch.mockRejectedValue(new AdminServiceError('Match not found', 404));

    const result: ToolOutput = await callWriteTool(tool('set_match_score'), { match_id: MATCH_ID, spurs_score: 1, opponent_score: 0 });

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
    await call('add_player_stats', { player_id: PLAYER_ID, match_id: MATCH_ID, team_id: ARSENAL_ID, saves: null, player_rating: null });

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

  it('add_player_stats changes an existing row\'s team only when asked', async () => {
    mocked.findPlayerStatsId.mockResolvedValue(STATS_ID);

    await call('add_player_stats', { player_id: PLAYER_ID, match_id: MATCH_ID, team_id: ARSENAL_ID });

    expect(mocked.updatePlayerStats).toHaveBeenCalledWith({ id: STATS_ID, team_id: ARSENAL_ID });
  });

  it('update_player_stats updates the row by its id', async () => {
    await call('update_player_stats', { player_stats_id: STATS_ID, goals: 2, minute_off: null });

    expect(mocked.updatePlayerStats).toHaveBeenCalledWith({ id: STATS_ID, goals: 2, minute_off: null });
  });

  it('passes a validation failure back to the model', async () => {
    mocked.createPlayerStats.mockRejectedValue(new AdminServiceError('Minute off can\'t be before minute on.'));

    const result: ToolOutput = await callWriteTool(tool('add_player_stats'), {
      player_id: PLAYER_ID, match_id: MATCH_ID, minute_on: 70, minute_off: 60,
    });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain('Minute off can\'t be before minute on.');
  });
});

describe('player, team and stadium name tools', () => {
  it('create_player passes the profile to the service', async () => {
    await call('create_player', { first_name: 'Matilda', last_name: 'Vinberg', position: 'Forward' });

    expect(mocked.createPlayer).toHaveBeenCalledWith({ first_name: 'Matilda', last_name: 'Vinberg', position: 'Forward' });
  });

  it('create_player rejects an unknown position', async () => {
    const result: ToolOutput = await callWriteTool(tool('create_player'), { last_name: 'Vinberg', position: 'Striker' });

    expect(result.isError).toBe(true);
    expect(mocked.createPlayer).not.toHaveBeenCalled();
  });

  it('update_player updates by id', async () => {
    await call('update_player', { player_id: PLAYER_ID, nationality: 'Sweden' });

    expect(mocked.updatePlayer).toHaveBeenCalledWith({ id: PLAYER_ID, nationality: 'Sweden' });
  });

  it('create_team never lets the model mark a team as Tottenham', async () => {
    await call('create_team', { name: 'Tottenham Hotspur Two', is_tottenham: true });

    expect(mocked.createTeam).toHaveBeenCalledWith({ name: 'Tottenham Hotspur Two' });
  });

  it('add_stadium_name passes the name to the service', async () => {
    const name = { stadium_id: STADIUM_ID, name: 'Sponsor Stadium', valid_from: '2026-08-01', is_primary: true };
    await call('add_stadium_name', name);

    expect(mocked.createStadiumName).toHaveBeenCalledWith(name);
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
