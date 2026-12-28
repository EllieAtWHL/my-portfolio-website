import { supabase } from '@/utils/supabase';
import { createCachedFunction, CACHE_TAGS, CACHE_TTL } from './cache-utils';
import { fetchAllFromDB, fetchWithSingleMatchCountFromDB, isMalformedIdError } from './generic-fetchers';
import { fetchAllPaginated } from '@/lib/utils/paginate';
import type { KitPattern } from '@/lib/utils/kit-patterns';

export interface Team {
  id: number;
  name: string;
  short_name: string;
  primary_color: string | null;
  secondary_color: string | null;
  // WEB-378: drawn on TeamShirt. Only the full team reads (select '*') carry it.
  kit_pattern: KitPattern;
  is_tottenham: boolean;
}

export interface Stadium {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  country: string | null;
  capacity: number | null;
  opened_date: string | null;
  address_line_1: string | null;
  postcode: string | null;
  latitude: number | null;
  longitude: number | null;
  home_team_id: number | null;
  // WEB-224: see the column comments in its migration.
  spurs_women: boolean;
  wikidata_qid: string | null;
  home_team?: {
    id: number;
    name: string;
    short_name: string;
    primary_color: string | null;
    secondary_color: string | null;
    is_tottenham: boolean;
  } | null;
}

export interface StadiumWithMatchCount extends Stadium {
  match_count?: number;
}

export interface StadiumName {
  id: string;
  stadium_id: string;
  name: string;
  valid_from: string | null;
  valid_to: string | null;
}

// stadia holds both the Spurs Women grounds and grounds imported only for the
// Groundhopper game (WEB-222). Every fetcher that feeds a Spurs Women page
// filters to spurs_women = true; only getGroundhopperStadiums reads the lot.
const SPURS_WOMEN_ONLY = { spurs_women: true };

// Raw database fetch functions
async function fetchStadiumBySlugFromDB(slug: string): Promise<Stadium | null> {
  const { data, error } = await supabase
    .from('stadia')
    .select(
      `
      *,
      home_team:home_team_id(id, name, short_name, primary_color, secondary_color, is_tottenham)
    `
    )
    .eq('slug', slug)
    .eq('spurs_women', true)
    .maybeSingle();

  // null only for a genuine not-found; a failed query throws, so it can't be
  // cached as "no such stadium" (WEB-254).
  if (error) {
    console.error('Error fetching stadium:', error.message || JSON.stringify(error));
    throw error;
  }

  return (data as Stadium | null) ?? null;
}

async function fetchStadiumNamesFromDB(stadiumId: string): Promise<StadiumName[]> {
  const { data, error } = await supabase
    .from('stadium_names')
    .select('*')
    .eq('stadium_id', stadiumId)
    .order('valid_from', { ascending: false });

  if (error) {
    throw error;
  }

  return data as StadiumName[];
}

// Every stadium's name history in one read, so the list pages don't need a
// stadium_names round trip per stadium (WEB-221). Paginated so it can't be
// silently cut off at PostgREST's row cap (see fetchAllPaginated), with id as
// a unique tiebreaker to keep page boundaries and same-date names stable.
async function fetchAllStadiumNamesFromDB(): Promise<Record<string, StadiumName[]>> {
  const { data, error } = await fetchAllPaginated<StadiumName>((from, to) =>
    supabase
      .from('stadium_names')
      .select('*')
      .order('valid_from', { ascending: false })
      .order('id', { ascending: true })
      .range(from, to)
  );

  if (error) {
    throw error;
  }

  return groupStadiumNamesByStadium(data);
}

async function fetchAllStadiumsFromDB(): Promise<Stadium[]> {
  return fetchAllFromDB<Stadium>('stadia', 'name', true, SPURS_WOMEN_ONLY);
}

async function fetchStadiumsWithMatchCountsFromDB(): Promise<StadiumWithMatchCount[]> {
  return fetchWithSingleMatchCountFromDB<Stadium>('stadia', 'matches', 'stadium_id', 'name', SPURS_WOMEN_ONLY);
}

// A team can have more than one stadium on record (e.g. a bigger venue used for select
// fixtures alongside a regular home ground - Arsenal have both Emirates Stadium and
// Meadow Park), so this returns all of them rather than assuming a single home stadium.
async function fetchStadiumsForTeamFromDB(teamId: string): Promise<Stadium[]> {
  const { data, error } = await supabase
    .from('stadia')
    .select('*')
    .eq('home_team_id', teamId)
    .eq('spurs_women', true)
    .order('name');

  if (error) {
    // A malformed team id (a bad URL) has no stadiums; the team page 404s on it.
    // Anything else throws, so a failure can't be cached as "no home ground" (WEB-254).
    if (isMalformedIdError(error)) return [];
    console.error('Error fetching stadiums for team:', error.message || JSON.stringify(error));
    throw error;
  }

  return (data as Stadium[]) || [];
}

// Every ground with coordinates, Spurs Women or not - the Groundhopper pool.
// Grows each season as import-groundhopper-stadiums adds league grounds, so
// paginated (WEB-168) rather than risking a silent cut-off at PostgREST's row cap.
async function fetchGroundhopperStadiumsFromDB(): Promise<Stadium[]> {
  const { data, error } = await fetchAllPaginated<Stadium>((from, to) =>
    supabase
      .from('stadia')
      .select('*')
      .not('latitude', 'is', null)
      .not('longitude', 'is', null)
      .order('name')
      .order('id', { ascending: true })
      .range(from, to)
  );

  if (error) {
    throw error;
  }

  return data;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function fetchMatchesAtStadiumFromDB(stadiumSlug: string): Promise<any[]> {
  // Paginated (WEB-168) - a home ground's match list keeps growing every season.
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
      .eq('stadium_slug', stadiumSlug)
      .order('date', { ascending: false })
      .order('id', { ascending: true })
      .range(from, to)
  );

  if (error) {
    console.error('Error fetching matches at stadium:', error.message || JSON.stringify(error));
    // Throws rather than returning [], which would show (and cache) "no
    // matches played here" (WEB-254).
    throw error;
  }

  return data;
}

// Cached functions for stadium data
export const getStadiumBySlug = createCachedFunction(fetchStadiumBySlugFromDB, {
  keyParts: ['stadium', 'by-slug'],
  tags: [CACHE_TAGS.STADIUMS],
  revalidate: CACHE_TTL.STADIUM_DATA,
});

export const getStadiumsForTeam = createCachedFunction(fetchStadiumsForTeamFromDB, {
  keyParts: ['stadiums', 'for-team'],
  tags: [CACHE_TAGS.STADIUMS],
  revalidate: CACHE_TTL.STADIUM_DATA,
});

export const getAllStadiums = createCachedFunction(fetchAllStadiumsFromDB, {
  keyParts: ['stadiums', 'all'],
  tags: [CACHE_TAGS.STADIUMS],
  revalidate: CACHE_TTL.STADIUM_DATA,
});

export const getGroundhopperStadiums = createCachedFunction(fetchGroundhopperStadiumsFromDB, {
  keyParts: ['stadiums', 'groundhopper'],
  tags: [CACHE_TAGS.STADIUMS],
  revalidate: CACHE_TTL.STADIUM_DATA,
});

export const getStadiumsWithMatchCounts = createCachedFunction(fetchStadiumsWithMatchCountsFromDB, {
  keyParts: ['stadiums', 'with-counts'],
  tags: [CACHE_TAGS.STADIUMS],
  revalidate: CACHE_TTL.STADIUM_DATA,
});

export const getStadiumNames = createCachedFunction(fetchStadiumNamesFromDB, {
  keyParts: ['stadium-names', 'by-stadium-id'],
  tags: [CACHE_TAGS.STADIUM_NAMES],
  revalidate: CACHE_TTL.STADIUM_DATA,
});

export const getAllStadiumNames = createCachedFunction(fetchAllStadiumNamesFromDB, {
  keyParts: ['stadium-names', 'all'],
  tags: [CACHE_TAGS.STADIUM_NAMES],
  revalidate: CACHE_TTL.STADIUM_DATA,
});

export const getMatchesAtStadium = createCachedFunction(fetchMatchesAtStadiumFromDB, {
  keyParts: ['matches', 'at-stadium'],
  tags: [CACHE_TAGS.MATCHES],
  revalidate: CACHE_TTL.CURRENT_SEASON_MATCHES,
});

// A plain object rather than a Map, since unstable_cache stores results as JSON.
// Keeps each stadium's names in the order given, which getCurrentStadiumName
// relies on (most recent valid_from first).
export function groupStadiumNamesByStadium(stadiumNames: StadiumName[]): Record<string, StadiumName[]> {
  const grouped: Record<string, StadiumName[]> = {};
  for (const name of stadiumNames) {
    (grouped[name.stadium_id] ??= []).push(name);
  }
  return grouped;
}

export function getCurrentStadiumName(stadiumNames: StadiumName[], date?: Date): string | null {
  if (!stadiumNames || stadiumNames.length === 0) {
    return null;
  }

  const targetDate = date || new Date();

  // Find a name that's valid for the target date
  const validName = stadiumNames.find((name) => {
    const validFrom = name.valid_from ? new Date(name.valid_from) : null;
    const validTo = name.valid_to ? new Date(name.valid_to) : null;

    if (validFrom && targetDate < validFrom) {
      return false;
    }
    if (validTo && targetDate > validTo) {
      return false;
    }
    return true;
  });

  if (validName) {
    return validName.name;
  }

  // If no currently valid name, return the most recent one (the first one since they're ordered by valid_from desc)
  return stadiumNames[0].name;
}
