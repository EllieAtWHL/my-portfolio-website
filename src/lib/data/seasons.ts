import { supabase } from '@/utils/supabase';
import { createCachedFunction, CACHE_TTL, CACHE_TAGS } from './cache-utils';
import { getSeasonMatches } from './matches';
import { getFinalScore, getMatchResult } from '@/lib/utils/match-result';
import {
  fetchAllFromDB,
  fetchByIdFromDB,
  fetchWithSingleMatchCountFromDB,
  isMalformedIdError,
} from './generic-fetchers';

export interface Season {
  id: string;
  name: string;
}

export interface SeasonWithMatchCount extends Season {
  match_count?: number;
}

export interface SeasonStatsData {
  seasonId: string;
  seasonName: string;
  winPercentage: number;
  goalsPerGame: number;
  goalsConcededPerGame: number;
  attendancePercentage: number;
  averagePossession: number;
  averageTotalShots: number;
  averageShotsOnTarget: number;
  averageCorners: number;
}

export interface SeasonReview {
  id?: number;
  season_id: string;
  title: string;
  content: string;
  highlights?: string[];
  created_at?: string;
  updated_at?: string;
}

// Raw database fetch functions
async function fetchSeasonsFromDB(): Promise<Season[]> {
  return fetchAllFromDB<Season>('seasons', 'start_date');
}

async function fetchSeasonsWithMatchCountsFromDB(): Promise<SeasonWithMatchCount[]> {
  return fetchWithSingleMatchCountFromDB<Season>('seasons', 'matches', 'season_id', 'start_date');
}

async function fetchSeasonByIdFromDB(seasonId: string): Promise<Season | null> {
  return fetchByIdFromDB<Season>('seasons', seasonId);
}

// null when the season has no review (or doesn't exist, or the id is
// malformed); a failed query throws, so it can't be cached as "no review"
// for the whole TTL (WEB-254).
async function fetchSeasonReviewFromDB(seasonId: string): Promise<SeasonReview | null> {
  const { data, error } = await supabase.from('seasons').select('season_review').eq('id', seasonId).maybeSingle();

  if (error) {
    if (isMalformedIdError(error)) return null;
    console.error('Error fetching season review:', error);
    throw error;
  }

  if (data?.season_review) {
    return {
      season_id: seasonId,
      title: 'Season Review', // Default title
      content: data.season_review,
      highlights: [],
    } as SeasonReview;
  }

  return null;
}

// Cached functions
export const getSeasons = createCachedFunction(fetchSeasonsFromDB, {
  keyParts: ['seasons', 'all'],
  tags: [CACHE_TAGS.SEASONS],
  revalidate: CACHE_TTL.STATIC_CONTENT,
});

export const getSeasonsWithMatchCounts = createCachedFunction(fetchSeasonsWithMatchCountsFromDB, {
  keyParts: ['seasons', 'with-counts'],
  tags: [CACHE_TAGS.SEASONS],
  revalidate: CACHE_TTL.STATIC_CONTENT,
});

export const getSeasonById = createCachedFunction(fetchSeasonByIdFromDB, {
  keyParts: ['season', 'by-id'],
  tags: [CACHE_TAGS.SEASONS],
  revalidate: CACHE_TTL.STATIC_CONTENT,
});

export const getSeasonReview = createCachedFunction(fetchSeasonReviewFromDB, {
  keyParts: ['season', 'review'],
  tags: [CACHE_TAGS.SEASONS],
  revalidate: CACHE_TTL.STATIC_CONTENT,
});

// Helper functions for specific use cases
export async function getSeasonsList() {
  return getSeasonsWithMatchCounts();
}

export async function getSeasonDetails(seasonId: string) {
  return getSeasonById(seasonId);
}

export async function getSeasonReviewDetails(seasonId: string) {
  return getSeasonReview(seasonId);
}

async function fetchAllSeasonStatsFromDB(): Promise<SeasonStatsData[]> {
  const seasons = await fetchSeasonsFromDB();

  const statsData = await Promise.all(
    seasons.map(async (season) => {
      const matches = await getSeasonMatches(season.id.toString());

      // Filter for league matches (WSL) with scores
      const leagueMatches = matches.filter((match) => {
        const hasScore = getFinalScore(match) !== null;
        const isWSL = match.competitions?.name?.toLowerCase().includes('super league');
        return hasScore && isWSL;
      });

      // Filter for cup matches (competitive but not WSL or friendly)
      const cupMatches = matches.filter(
        (match) =>
          getFinalScore(match) !== null &&
          match.competitions?.name &&
          !match.competitions.name.toLowerCase().includes('super league') &&
          !match.competitions.name.toLowerCase().includes('friendly')
      );

      // No league results yet (a season added ahead of its matches, or one
      // that hasn't started): leave it out rather than chart a 0% season.
      if (leagueMatches.length === 0) return null;

      const totalMatches = leagueMatches.length;
      // League matches never go to extra time, but scoring uses the same helpers
      // as SeasonStats. (The league/cup split above is still a copy of
      // SeasonStats' filters, so a change to either has to be made in both.)
      const wins = leagueMatches.filter((match) => getMatchResult(match) === 'W').length;
      const winPercentage = (wins / totalMatches) * 100;

      const goalsScored = leagueMatches.reduce((sum, match) => sum + (getFinalScore(match)?.spurs ?? 0), 0);
      const goalsConceded = leagueMatches.reduce((sum, match) => sum + (getFinalScore(match)?.opponent ?? 0), 0);
      const goalsPerGame = goalsScored / totalMatches;
      const goalsConcededPerGame = goalsConceded / totalMatches;

      // Attendance calculation (all competitive matches)
      const allCompetitiveMatches = [...leagueMatches, ...cupMatches];
      const attendedMatches = allCompetitiveMatches.filter((match) => match.attended).length;
      const attendancePercentage = (attendedMatches / allCompetitiveMatches.length) * 100;

      // Calculate match stats (league only)
      const matchesWithStats = leagueMatches.filter(
        (match) => match.home_possession !== null || match.away_possession !== null
      );

      const possessionSum = matchesWithStats.reduce((sum, match) => {
        if (match.is_home_match) {
          return sum + (match.home_possession || 0);
        } else {
          return sum + (match.away_possession || 0);
        }
      }, 0);

      const totalShotsSum = matchesWithStats.reduce((sum, match) => {
        if (match.is_home_match) {
          return sum + (match.home_total_shots || 0);
        } else {
          return sum + (match.away_total_shots || 0);
        }
      }, 0);

      const shotsOnTargetSum = matchesWithStats.reduce((sum, match) => {
        if (match.is_home_match) {
          return sum + (match.home_shots_on_target || 0);
        } else {
          return sum + (match.away_shots_on_target || 0);
        }
      }, 0);

      const cornersSum = matchesWithStats.reduce((sum, match) => {
        if (match.is_home_match) {
          return sum + (match.home_corners || 0);
        } else {
          return sum + (match.away_corners || 0);
        }
      }, 0);

      const averagePossession = matchesWithStats.length > 0 ? possessionSum / matchesWithStats.length : 0;
      const averageTotalShots = matchesWithStats.length > 0 ? totalShotsSum / matchesWithStats.length : 0;
      const averageShotsOnTarget = matchesWithStats.length > 0 ? shotsOnTargetSum / matchesWithStats.length : 0;
      const averageCorners = matchesWithStats.length > 0 ? cornersSum / matchesWithStats.length : 0;

      return {
        seasonId: season.id,
        seasonName: season.name,
        winPercentage,
        goalsPerGame,
        goalsConcededPerGame,
        attendancePercentage,
        averagePossession,
        averageTotalShots,
        averageShotsOnTarget,
        averageCorners,
      };
    })
  );

  return statsData.filter((stats): stats is SeasonStatsData => stats !== null);
}

export const getAllSeasonStats = createCachedFunction(fetchAllSeasonStatsFromDB, {
  keyParts: ['seasons', 'all-stats'],
  tags: [CACHE_TAGS.SEASONS],
  revalidate: CACHE_TTL.STATIC_CONTENT,
});
