import { supabase } from '@/utils/supabase';
import { createCachedFunction, CACHE_TAGS, CACHE_TTL } from './cache-utils';
import { Match } from './matches';
import { Team } from './stadiums';
import type { Player } from './players';
import { fetchAllFromDB, fetchByIdFromDB, fetchWithMatchCountFromDB } from './generic-fetchers';
import { fetchAllPaginated } from '@/lib/utils/paginate';
import {
  getCurrentClubFromHistory,
  getTottenhamSpellsFromHistory,
  PLAYER_HISTORY_WITH_TEAMS_SELECT,
  TOTTENHAM_TEAM_ID,
} from './player-history';
import {
  addToSummary,
  emptySummary,
  getPlayerRates,
  type PlayerStatInput,
  type PlayerStatsSummary,
} from '@/lib/utils/player-stats';

export interface TeamWithMatchCount extends Team {
  match_count?: number;
}

export interface PlayerWithStats extends Player, PlayerStatsAggregate {}

// A row on a team's roster tabs. Only Tottenham's roster carries stats:
// player_stats is only recorded for matches against Spurs, so another club's
// totals would read as her career there ("3 apps" for an Arsenal stalwart).
// Other clubs' rosters carry current_club and tottenham_spells instead (WEB-344).
export type TeamRosterPlayer = Player & Partial<PlayerStatsAggregate>;

export interface TeamPlayers {
  current: TeamRosterPlayer[];
  former: TeamRosterPlayer[];
}

// Raw database fetch functions
async function fetchAllTeamsFromDB(): Promise<Team[]> {
  return fetchAllFromDB<Team>('teams', 'name');
}

async function fetchTeamsWithMatchCountsFromDB(): Promise<TeamWithMatchCount[]> {
  return fetchWithMatchCountFromDB<Team>('teams', 'matches', 'home_team_id', 'away_team_id', 'name');
}

async function fetchTeamByIdFromDB(teamId: string): Promise<Team | null> {
  return fetchByIdFromDB<Team>('teams', teamId);
}

async function fetchMatchesForTeamFromDB(teamId: string): Promise<Match[]> {
  // Teams use integer IDs; validate before interpolating into the .or() filter string,
  // since PostgREST's .or() syntax (unlike .eq()) has no parameterized-value form.
  const numericTeamId = Number(teamId);
  if (!Number.isInteger(numericTeamId)) {
    console.error('Invalid teamId passed to fetchMatchesForTeamFromDB:', teamId);
    return [];
  }

  // Paginated (WEB-168) - for Tottenham this is every match in the table.
  const { data, error } = await fetchAllPaginated((from, to) =>
    supabase
      .from('matches_with_stadium')
      .select(
        `
        *,
        home_team:home_team_id(id, name, short_name, primary_color, secondary_color, is_tottenham),
        away_team:away_team_id(id, name, short_name, primary_color, secondary_color, is_tottenham),
        competitions:competition_id(name, type, icon_svg)
      `
      )
      .or(`home_team_id.eq.${numericTeamId},away_team_id.eq.${numericTeamId}`)
      .order('date', { ascending: false })
      .order('id', { ascending: true })
      .range(from, to)
  );

  // Throws rather than returning []: an empty list reads as "Tottenham haven't
  // played them" on the team page (WEB-337), so a failed query must not pass for one.
  if (error) {
    console.error('Error fetching matches for team:', error);
    throw error;
  }

  return data;
}

// A player's Tottenham totals as the players list and the team roster show
// them, from summarisePlayerStats (src/lib/utils/player-stats.ts), so they match
// the player page's own figures (WEB-375). The rates are null below the
// small-sample minimum or with nothing to divide by, and sort last.
export interface PlayerStatsAggregate {
  appearances: number;
  starts: number;
  sub_appearances: number;
  minutes: number;
  goals: number;
  assists: number;
  yellow_cards: number;
  red_cards: number;
  player_of_the_match: number;
  minutes_per_goal: number | null;
  goal_contributions_per_90: number | null;
}

export function toPlayerStatsAggregate(summary: PlayerStatsSummary): PlayerStatsAggregate {
  const rates = getPlayerRates(summary);
  return {
    appearances: summary.appearances,
    starts: summary.starts,
    sub_appearances: summary.sub_appearances,
    minutes: summary.minutes,
    goals: summary.goals,
    assists: summary.assists,
    yellow_cards: summary.yellow_cards,
    red_cards: summary.red_cards,
    player_of_the_match: summary.player_of_the_match,
    minutes_per_goal: rates.minutes_per_goal,
    goal_contributions_per_90: rates.goal_contributions_per_90,
  };
}

// For a player with no player_stats rows at all.
export const EMPTY_PLAYER_STATS_AGGREGATE: PlayerStatsAggregate = toPlayerStatsAggregate(emptySummary());

// Fetches and aggregates player_stats for a team, keyed by player_id - shared
// by fetchPlayersForTeamFromDB and players.ts's all-players index (which
// needs Tottenham's career stats for every player, not just this team's
// current/former squad members).
export async function fetchPlayerStatsAggregateForTeam(teamId: string): Promise<Map<string, PlayerStatsAggregate>> {
  // Fetch player_stats for all matches to aggregate stats, paginated via
  // fetchAllPaginated - Tottenham alone has more player_stats rows than PostgREST's
  // per-request cap, which was silently truncating (and undercounting) these
  // aggregates (see fetchAllPaginated for why/how). Ordered by id (a stable, unique
  // tiebreaker, unlike created_at - a whole match's rows can be upserted in one POST
  // and share a timestamp) so this single read's row order is deterministic.
  const { data: playerStats, error: statsError } = await fetchAllPaginated<PlayerStatRow>((from, to) =>
    supabase
      .from('player_stats')
      .select('*, match:matches!inner(cancelled)')
      .eq('team_id', teamId)
      .order('id', { ascending: true })
      .range(from, to)
  );

  // Throws rather than aggregating whatever pages arrived before the failure:
  // partial or missing rows would show (and cache) undercounted or zero career
  // stats (WEB-254).
  if (statsError) {
    console.error('Error fetching player stats for team:', statsError);
    throw statsError;
  }

  return aggregatePlayerStats(playerStats);
}

export interface PlayerStatRow extends PlayerStatInput {
  player_id: string;
}

// Sums player_stats rows into per-player totals, keyed by player_id. Shared by
// the team-wide aggregate above and the per-season one in players.ts (WEB-249).
// What counts as an appearance, a minute or a rate lives in
// summarisePlayerStats, which the player page uses too.
export function aggregatePlayerStats(rows: PlayerStatRow[]): Map<string, PlayerStatsAggregate> {
  const summaries = new Map<string, PlayerStatsSummary>();
  rows.forEach((row) => {
    if (!summaries.has(row.player_id)) summaries.set(row.player_id, emptySummary());
    addToSummary(summaries.get(row.player_id)!, row);
  });
  return new Map([...summaries].map(([playerId, summary]) => [playerId, toPlayerStatsAggregate(summary)]));
}

async function fetchPlayersForTeamFromDB(teamId: string): Promise<TeamPlayers> {
  const isTottenham = Number(teamId) === TOTTENHAM_TEAM_ID;

  // Fetch player_history records for this team - paginated (WEB-168), since
  // Tottenham's history grows with every season's signings. Another club's
  // roster also needs each player's full history (every club, not just this
  // one) to resolve her current club and Tottenham spells (WEB-344).
  const playerSelect = isTottenham ? 'player:players(*)' : `player:players(*, ${PLAYER_HISTORY_WITH_TEAMS_SELECT})`;
  const { data: playerHistory, error: historyError } = await fetchAllPaginated((from, to) =>
    supabase
      .from('player_history')
      .select(`*, ${playerSelect}`)
      .eq('team_id', teamId)
      .order('id', { ascending: true })
      .range(from, to)
  );

  if (historyError) {
    console.error('Error fetching player history for team:', historyError);
    // Throws rather than returning empty squads, which would show (and cache)
    // "no players" for the team (WEB-254).
    throw historyError;
  }

  // Only Tottenham's roster shows stats (see TeamRosterPlayer), so another
  // club's page skips the player_stats read altogether.
  const statsByPlayer = isTottenham ? await fetchPlayerStatsAggregateForTeam(teamId) : null;

  // Group history records by player first, rather than bucketing each record
  // independently - a player who left and later re-signed (e.g. a squad-number
  // change) has multiple records, and must be classified once overall, not
  // once per record (which would put them in both current and former).
  type HistoryRecord = {
    player: Player | null;
    left_on: string | null;
    squad_number: number | null;
    joined_on?: string | null;
  };
  const recordsByPlayer = new Map<string, { player: Player; records: HistoryRecord[] }>();

  playerHistory?.forEach((record: HistoryRecord) => {
    const player = record.player;
    if (!player) return;

    if (!recordsByPlayer.has(player.id)) {
      recordsByPlayer.set(player.id, { player, records: [] });
    }
    recordsByPlayer.get(player.id)!.records.push(record);
  });

  const isCurrentRecord = (record: HistoryRecord) => !record.left_on || new Date(record.left_on) > new Date();

  const currentPlayers: TeamRosterPlayer[] = [];
  const formerPlayers: TeamRosterPlayer[] = [];

  recordsByPlayer.forEach(({ player, records }) => {
    const currentRecord = records.find(isCurrentRecord);
    // A player with no current record is former - use their most recent stint
    // (by joined_on) for squad number, since that's the number they left under.
    const relevantRecord =
      currentRecord ??
      records.reduce((latest, record) => ((record.joined_on ?? '') > (latest.joined_on ?? '') ? record : latest));

    let rosterPlayer: TeamRosterPlayer;
    if (statsByPlayer) {
      const playerStats = statsByPlayer.get(player.id) ?? EMPTY_PLAYER_STATS_AGGREGATE;
      rosterPlayer = { ...player, squad_number: relevantRecord.squad_number, ...playerStats };
    } else {
      // Drop the raw embedded history once it's been resolved, so it isn't
      // cached and sent to the client alongside the fields derived from it.
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { player_history, ...playerFields } = player as Player & { player_history?: unknown };
      rosterPlayer = {
        ...playerFields,
        squad_number: relevantRecord.squad_number,
        current_club: getCurrentClubFromHistory(player),
        tottenham_spells: getTottenhamSpellsFromHistory(player),
      };
    }

    if (currentRecord) {
      currentPlayers.push(rosterPlayer);
    } else {
      formerPlayers.push(rosterPlayer);
    }
  });

  // Sort by last name
  currentPlayers.sort((a, b) => a.last_name.localeCompare(b.last_name));
  formerPlayers.sort((a, b) => a.last_name.localeCompare(b.last_name));

  return { current: currentPlayers, former: formerPlayers };
}

// Cached functions for team data
export const getAllTeams = createCachedFunction(fetchAllTeamsFromDB, {
  keyParts: ['teams', 'all'],
  tags: [CACHE_TAGS.TEAMS],
  revalidate: CACHE_TTL.TEAM_DATA,
});

export const getTeamsWithMatchCounts = createCachedFunction(fetchTeamsWithMatchCountsFromDB, {
  keyParts: ['teams', 'with-counts'],
  tags: [CACHE_TAGS.TEAMS],
  revalidate: CACHE_TTL.TEAM_DATA,
});

export const getTeamById = createCachedFunction(fetchTeamByIdFromDB, {
  keyParts: ['team', 'by-id'],
  tags: [CACHE_TAGS.TEAMS],
  revalidate: CACHE_TTL.TEAM_DATA,
});

export const getMatchesForTeam = createCachedFunction(fetchMatchesForTeamFromDB, {
  keyParts: ['matches', 'for-team'],
  tags: [CACHE_TAGS.MATCHES],
  revalidate: CACHE_TTL.CURRENT_SEASON_MATCHES,
});

export const getPlayersForTeam = createCachedFunction(fetchPlayersForTeamFromDB, {
  keyParts: ['players', 'for-team'],
  tags: [CACHE_TAGS.PLAYERS],
  revalidate: CACHE_TTL.PLAYER_DATA,
});
