import { z } from 'zod';
import { invalidatePlayerCache } from '@/lib/data/cache-invalidation';
import { supabaseAdmin } from '@/lib/admin-api';
import { createCrudService, type CheckContext, type Row } from './crud';
import { AdminServiceError, fromDatabaseError } from './errors';
import { blankable, isoDate, optionalText, requiredText, uuid } from './schema-helpers';

export const PLAYER_POSITIONS = ['Goalkeeper', 'Defender', 'Midfielder', 'Forward'] as const;

const positiveInt = (max: number) =>
  blankable(
    z
      .int({ error: 'must be a whole number' })
      .positive({ error: 'must be more than 0' })
      .max(max, { error: `must be at most ${max}` })
  ).optional();

export const playerFields = z.object({
  first_name: optionalText(100).optional(),
  last_name: requiredText(100),
  date_of_birth: blankable(isoDate).optional(),
  nationality: optionalText(100).optional(),
  position: blankable(z.enum(PLAYER_POSITIONS, { error: `must be one of ${PLAYER_POSITIONS.join(', ')}` })).optional(),
  height_cm: positiveInt(250),
  weight_kg: positiveInt(200),
  profile_image_url: blankable(z.url({ protocol: /^https?$/, error: 'must be an http(s) URL' })).optional(),
  legacy_number: positiveInt(10_000),
  // WEB-165: when she retired, if she has. See decision 0015.
  retired_on: blankable(isoDate).optional(),
});

export const RETIRED_WITH_CURRENT_CLUB_WARNING =
  'She has a club spell with no Left On date, or one after her retirement date, so the site will keep showing that club rather than "Retired" until you set its Left On in her player history.';

async function checkPlayer(row: Row, context: CheckContext): Promise<string[]> {
  if (
    typeof row.retired_on === 'string' &&
    typeof row.date_of_birth === 'string' &&
    row.retired_on < row.date_of_birth
  ) {
    throw new AdminServiceError("Retired On can't be before Date of Birth.");
  }

  // A current club always wins over retired_on on the site, so flag the
  // likely mistake of retiring her without closing her last spell: any spell
  // that runs past her retirement date (no left_on, or a later one) would
  // still be current once that date arrives. Only on update: a brand-new
  // player has no history yet. retired_on has passed the isoDate schema, so
  // it's safe to put in the filter string.
  if (context.mode === 'update' && typeof row.retired_on === 'string') {
    const { count, error } = await supabaseAdmin
      .from('player_history')
      .select('id', { count: 'exact', head: true })
      .eq('player_id', context.id as string)
      .or(`left_on.is.null,left_on.gt.${row.retired_on}`);
    if (error) throw fromDatabaseError(error);
    if (count) return [RETIRED_WITH_CURRENT_CLUB_WARNING];
  }
  return [];
}

const playerService = createCrudService({
  table: 'players',
  label: 'Player',
  idSchema: uuid,
  fields: playerFields,
  check: checkPlayer,
  invalidate: invalidatePlayerCache,
});

export const createPlayer = playerService.create;
export const updatePlayer = playerService.update;
export const deletePlayer = playerService.remove;
