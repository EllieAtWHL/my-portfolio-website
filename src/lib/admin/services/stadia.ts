import { z } from 'zod';
import { supabaseAdmin } from '@/lib/admin-api';
import { fetchAllPaginated } from '@/lib/utils/paginate';
import { invalidateStadiumCache } from '@/lib/data/cache-invalidation';
import { createCrudService, type CheckContext, type Row } from './crud';
import { AdminServiceError, fromDatabaseError } from './errors';
import { blankable, isoDate, optionalText, requiredText, teamId, uuid } from './schema-helpers';

const coordinate = (limit: number) =>
  blankable(
    z
      .number({ error: 'must be a number' })
      .min(-limit, { error: `must be between -${limit} and ${limit}` })
      .max(limit, { error: `must be between -${limit} and ${limit}` })
  ).optional();

export const stadiumFields = z.object({
  name: requiredText(200),
  slug: requiredText(200).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, {
    error: 'must be lowercase letters, numbers and single hyphens',
  }),
  city: optionalText(100).optional(),
  country: optionalText(100).optional(),
  address_line_1: optionalText(200).optional(),
  postcode: optionalText(20).optional(),
  latitude: coordinate(90),
  longitude: coordinate(180),
  capacity: blankable(
    z
      .int({ error: 'must be a whole number' })
      .positive({ error: 'must be more than 0' })
      .max(200_000, { error: 'must be at most 200000' })
  ).optional(),
  opened_date: blankable(isoDate).optional(),
  closed_date: blankable(isoDate).optional(),
  home_team_id: blankable(teamId).optional(),
  spurs_women: z.boolean({ error: 'must be true or false' }).optional(),
  wikidata_qid: blankable(
    z.string().regex(/^Q[1-9][0-9]*$/, { error: 'must be a Wikidata id like Q19542' })
  ).optional(),
});

async function checkStadium(row: Row, context: CheckContext): Promise<string[]> {
  if (typeof row.opened_date === 'string' && typeof row.closed_date === 'string' && row.closed_date < row.opened_date) {
    throw new AdminServiceError("The closed date can't be before the opened date.");
  }

  // Every match's ground has to be a Spurs Women ground (the WEB-224 trigger
  // promotes one when a match is saved there), so un-ticking "Spurs Women
  // ground" is refused while any match is still linked to it - cancelled ones
  // too, since their pages link to the ground's page as well. Only a change
  // from true to false is checked: the trigger doesn't promote a ground for a
  // cancelled fixture (WEB-117), so a Groundhopper-only ground can have them,
  // and checking every edit would refuse even a coordinate fix there (WEB-370).
  if (context.mode === 'update' && context.existing?.spurs_women === true && row.spurs_women === false) {
    const { count: matchCount, error } = await supabaseAdmin
      .from('matches')
      .select('id', { count: 'exact', head: true })
      .eq('stadium_id', context.id as string);
    if (error) throw fromDatabaseError(error);
    if (matchCount) {
      throw new AdminServiceError(
        `This ground has ${matchCount} match${matchCount === 1 ? '' : 'es'}, so it has to stay a Spurs Women ground.`
      );
    }
  }
  return [];
}

const stadiumService = createCrudService({
  table: 'stadia',
  label: 'Stadium',
  idSchema: uuid,
  fields: stadiumFields,
  check: checkStadium,
  invalidate: invalidateStadiumCache,
});

export const createStadium = stadiumService.create;
export const updateStadium = stadiumService.update;
export const deleteStadium = stadiumService.remove;

/** One stadium_names row, as the admin MCP lookup returns it (WEB-370). */
export interface AdminStadiumName {
  /** The stadium_names row's id, which update_stadium_name takes. */
  name_id: string;
  name: string;
  valid_from: string | null;
  valid_to: string | null;
  is_primary: boolean | null;
}

export interface AdminStadiumSummary {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  country: string | null;
  spurs_women: boolean;
  /** Sponsor and former names from stadium_names, other than the current name. */
  other_names: string[];
  /** Every stadium_names row for the ground, most recent valid_from first. */
  name_history: AdminStadiumName[];
}

/**
 * Every ground, Spurs Women and Groundhopper-only alike, with its name
 * history, for the admin MCP lookup (WEB-370). Read uncached with the
 * service-role client, unlike the data layer's getAllStadiums (Spurs Women
 * grounds only, cached), so a ground or name added earlier in the same
 * session is found too and isn't added twice. Both tables grow every season,
 * so both are paginated.
 */
export async function findAllStadiums(): Promise<AdminStadiumSummary[]> {
  type StadiumRow = Omit<AdminStadiumSummary, 'other_names' | 'name_history'>;
  type NameRow = Omit<AdminStadiumName, 'name_id'> & { id: string; stadium_id: string };
  const [stadia, names] = await Promise.all([
    fetchAllPaginated<StadiumRow>((from, to) =>
      supabaseAdmin
        .from('stadia')
        .select('id, name, slug, city, country, spurs_women')
        .order('name')
        .order('id', { ascending: true })
        .range(from, to)
    ),
    fetchAllPaginated<NameRow>((from, to) =>
      supabaseAdmin
        .from('stadium_names')
        .select('id, stadium_id, name, valid_from, valid_to, is_primary')
        .order('valid_from', { ascending: false })
        .order('id', { ascending: true })
        .range(from, to)
    ),
  ]);
  if (stadia.error) throw fromDatabaseError(stadia.error);
  if (names.error) throw fromDatabaseError(names.error);

  const namesByStadium = new Map<string, AdminStadiumName[]>();
  for (const { id, stadium_id, name, valid_from, valid_to, is_primary } of names.data) {
    if (!namesByStadium.has(stadium_id)) namesByStadium.set(stadium_id, []);
    namesByStadium.get(stadium_id)!.push({ name_id: id, name, valid_from, valid_to, is_primary });
  }
  return stadia.data.map((stadium) => {
    const nameHistory = namesByStadium.get(stadium.id) ?? [];
    return {
      ...stadium,
      other_names: [...new Set(nameHistory.map((row) => row.name))].filter((name) => name !== stadium.name),
      name_history: nameHistory,
    };
  });
}
