import { createCachedFunction, CACHE_TTL, CACHE_TAGS } from './cache-utils';
import { buildMatchQuery, buildMatchNavQuery } from './query-builders';
import { fetchAllPaginated } from '@/lib/utils/paginate';
import { isMalformedIdError } from './generic-fetchers';

export interface Match {
  id: string;
  date: string;
  kickoff_time: string | null;
  home_team: {
    id: number;
    name: string;
    short_name: string;
    primary_color: string | null;
    secondary_color: string | null;
    is_tottenham: boolean;
  } | null;
  away_team: {
    id: number;
    name: string;
    short_name: string;
    primary_color: string | null;
    secondary_color: string | null;
    is_tottenham: boolean;
  } | null;
  spurs_score?: number | null;
  opponent_score?: number | null;
  spurs_score_aet?: number | null;
  opponent_score_aet?: number | null;
  spurs_score_pens?: number | null;
  opponent_score_pens?: number | null;
  attended: boolean;
  // Called off and never played (WEB-117): scores and stats stay null.
  // Optional because test fixtures and hand-built matches don't always set it.
  cancelled?: boolean;
  is_home_match: boolean;
  is_neutral_venue: boolean;
  stadium_id: string;
  stadium_display_name: string | null;
  stadium_slug: string | null;
  attendance: number | null;
  notes: string | null;
  // Every match select is `*` on matches_with_stadium, so the raw foreign key
  // is there alongside the joined `competitions`. Optional because test
  // fixtures and hand-built matches don't always set it.
  competition_id?: string;
  competitions?: {
    name: string;
    // league / cup / friendly - read it through getCompetitionType
    // (src/lib/utils/competition-type.ts). Optional for the same reason.
    type?: string | null;
    icon_svg?: string;
  } | null;
  season_id: string;
  // Match statistics
  home_possession: number | null;
  away_possession: number | null;
  home_total_shots: number | null;
  away_total_shots: number | null;
  home_shots_on_target: number | null;
  away_shots_on_target: number | null;
  home_corners: number | null;
  away_corners: number | null;
}

// Minimal shape needed to render a previous/next match nav link
export interface MatchNavSummary {
  id: string;
  date: string;
  home_team: {
    id: number;
    name: string;
    short_name: string;
  } | null;
  away_team: {
    id: number;
    name: string;
    short_name: string;
  } | null;
}

// How many extra future fixtures getUpcomingMatches fetches, in case some of
// them turn out to be cancelled. More than a few in a row is very unlikely.
const CANCELLED_HEADROOM = 3;

async function fetchUpcomingMatchesFromDB(limit: number = 3): Promise<Match[]> {
  const now = new Date();
  // Use UTC date to avoid timezone issues
  const todayUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const tomorrowUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));

  // First fetch: Get today's matches WITHOUT scores (unscored matches)
  const { data, error } = await buildMatchQuery()
    .gte('date', todayUTC.toISOString())
    .lt('date', tomorrowUTC.toISOString())
    .is('spurs_score', null)
    .is('opponent_score', null)
    .order('date', { ascending: true })
    .limit(limit);

  if (error) {
    console.error('Error fetching upcoming matches:', error);
    throw error;
  }

  // A cancelled fixture is unscored too, but it isn't coming up (WEB-117).
  // Filtered here rather than in the queries so this works before and after
  // the column exists: the build prerenders against production, which a
  // migration only reaches on merge.
  const notCancelled = (rows: unknown) => ((rows as Match[] | null) || []).filter((match) => !match.cancelled);
  const today = notCancelled(data);
  const stillNeeded = limit - today.length;

  // Second fetch: Get future matches (after today), with headroom for any
  // cancelled ones among them, so they don't leave the list short.
  const { data: futureData, error: futureError } = await buildMatchQuery()
    .gte('date', tomorrowUTC.toISOString())
    .order('date', { ascending: true })
    .limit(stillNeeded > 0 ? stillNeeded + CANCELLED_HEADROOM : 0);

  if (futureError) {
    console.error('Error fetching future matches:', futureError);
    throw futureError;
  }

  return [...today, ...notCancelled(futureData)].slice(0, limit);
}

async function fetchPreviousMatchesFromDB(limit: number = 3): Promise<Match[]> {
  const now = new Date();
  // Use UTC date to avoid timezone issues
  const todayUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const tomorrowUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));

  // First fetch: Get today's matches that have scores (completed matches)
  const { data: todayData, error: todayError } = await buildMatchQuery()
    .gte('date', todayUTC.toISOString())
    .lt('date', tomorrowUTC.toISOString())
    .not('spurs_score', 'is', null)
    .not('opponent_score', 'is', null)
    .order('date', { ascending: false })
    .limit(limit);

  if (todayError) {
    console.error("Error fetching today's completed matches:", todayError);
    throw todayError;
  }

  // Second fetch: Get matches before today (only if we still need more matches)
  const { data, error } = await buildMatchQuery()
    .lt('date', todayUTC.toISOString())
    .order('date', { ascending: false })
    .limit(limit - (todayData?.length || 0));

  if (error) {
    console.error('Error fetching previous matches:', error);
    throw error;
  }

  // Combine both sets of matches with today's matches first (more recent), then limit
  const allMatches = [...((todayData as Match[]) || []), ...((data as Match[]) || [])];
  return allMatches.slice(0, limit);
}

// Unbounded - the matches table grows every season - so paginated via fetchAllPaginated
// rather than risking a silent cut-off at PostgREST's 1000-row response cap (WEB-168),
// with id as a unique tiebreaker after date so the row order is deterministic.
async function fetchAllMatchesFromDB(filter?: 'upcoming' | 'previous'): Promise<Match[]> {
  const now = new Date().toISOString();

  const { data, error } = await fetchAllPaginated<Match>((from, to) => {
    let query = buildMatchQuery();

    if (filter === 'upcoming') {
      query = query.gte('date', now);
    } else if (filter === 'previous') {
      query = query.lt('date', now);
    }

    return query.order('date', { ascending: false }).order('id', { ascending: true }).range(from, to);
  });

  if (error) {
    console.error('Error fetching all matches:', error);
    throw error;
  }

  return data;
}

async function fetchSeasonMatchesFromDB(seasonId: string): Promise<Match[]> {
  const { data, error } = await buildMatchQuery().eq('season_id', seasonId).order('date', { ascending: true });

  if (error) {
    // A malformed season id (a bad URL) has no matches; the season page 404s on it.
    if (isMalformedIdError(error)) return [];
    console.error('Error fetching season matches:', error);
    throw error;
  }

  return (data as Match[]) || [];
}

export const getUpcomingMatches = createCachedFunction(fetchUpcomingMatchesFromDB, {
  keyParts: ['matches', 'upcoming'],
  tags: [CACHE_TAGS.UPCOMING_MATCHES, CACHE_TAGS.MATCHES],
  revalidate: CACHE_TTL.CURRENT_SEASON_MATCHES,
});

export const getPreviousMatches = createCachedFunction(fetchPreviousMatchesFromDB, {
  keyParts: ['matches', 'previous'],
  tags: [CACHE_TAGS.PREVIOUS_MATCHES, CACHE_TAGS.MATCHES],
  revalidate: CACHE_TTL.CURRENT_SEASON_MATCHES,
});

export const getAllMatches = createCachedFunction(fetchAllMatchesFromDB, {
  keyParts: ['matches', 'all'],
  tags: [CACHE_TAGS.MATCHES],
  revalidate: CACHE_TTL.CURRENT_SEASON_MATCHES,
});

export const getSeasonMatches = createCachedFunction(fetchSeasonMatchesFromDB, {
  // 'v2': buildMatchQuery started selecting competitions.type (WEB-375), which
  // SeasonStats and getAllSeasonStats classify by. This function's own source
  // didn't change, so without a new key unstable_cache would keep serving
  // pre-change rows with no type (zero league/cup stats) for up to 7 days.
  keyParts: ['matches', 'season', 'v2'],
  tags: [CACHE_TAGS.MATCHES],
  revalidate: CACHE_TTL.PAST_SEASONS,
});

export async function getHomePageMatches() {
  const [upcoming, previous] = await Promise.all([getUpcomingMatches(3), getPreviousMatches(3)]);

  return {
    upcoming,
    previous,
  };
}

export async function getMatchesWithFilter(filter?: 'all' | 'upcoming' | 'previous') {
  return getAllMatches(filter === 'all' ? undefined : filter);
}

export async function getMatchesBySeason(seasonId: string) {
  return getSeasonMatches(seasonId);
}

async function fetchMatchByIdFromDB(matchId: string): Promise<Match | null> {
  // Use matches_with_stadium to get stadium information
  const { data, error } = await buildMatchQuery().eq('id', matchId).maybeSingle();

  // null only for a genuine not-found (or a malformed id); a failed query
  // throws, so it can't be cached as "no such match" (WEB-254).
  if (error) {
    if (isMalformedIdError(error)) return null;
    console.error('Error fetching match:', error);
    throw error;
  }

  if (!data) {
    return null;
  }

  // Ensure stats fields exist for compatibility
  if (data.home_possession === undefined) data.home_possession = null;
  if (data.away_possession === undefined) data.away_possession = null;
  if (data.home_total_shots === undefined) data.home_total_shots = null;
  if (data.away_total_shots === undefined) data.away_total_shots = null;
  if (data.home_shots_on_target === undefined) data.home_shots_on_target = null;
  if (data.away_shots_on_target === undefined) data.away_shots_on_target = null;
  if (data.home_corners === undefined) data.home_corners = null;
  if (data.away_corners === undefined) data.away_corners = null;
  if (data.is_neutral_venue === undefined) data.is_neutral_venue = false;

  return data as Match;
}

async function fetchAdjacentMatchesFromDB(
  matchId: string,
  currentMatchDate: string
): Promise<{ previous: MatchNavSummary | null; next: MatchNavSummary | null }> {
  const [{ data: previousData, error: previousError }, { data: nextData, error: nextError }] = await Promise.all([
    buildMatchNavQuery().lt('date', currentMatchDate).order('date', { ascending: false }).limit(1).maybeSingle(),
    buildMatchNavQuery().gt('date', currentMatchDate).order('date', { ascending: true }).limit(1).maybeSingle(),
  ]);

  // No earlier/later match (the first or last on record) is null data, not an
  // error, with maybeSingle. A real error throws rather than being cached as a
  // missing prev/next link (WEB-254).
  if (previousError) {
    console.error('Error fetching previous adjacent match:', previousError);
    throw previousError;
  }
  if (nextError) {
    console.error('Error fetching next adjacent match:', nextError);
    throw nextError;
  }

  return {
    previous: previousData as MatchNavSummary | null,
    next: nextData as MatchNavSummary | null,
  };
}

export const getMatchById = createCachedFunction(fetchMatchByIdFromDB, {
  keyParts: ['match', 'id'],
  tags: [CACHE_TAGS.MATCHES],
  revalidate: CACHE_TTL.CURRENT_SEASON_MATCHES,
});

export const getAdjacentMatches = createCachedFunction(fetchAdjacentMatchesFromDB, {
  keyParts: ['match', 'adjacent'],
  tags: [CACHE_TAGS.MATCHES],
  revalidate: CACHE_TTL.CURRENT_SEASON_MATCHES,
});
