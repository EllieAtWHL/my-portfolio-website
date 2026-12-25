import { z } from 'zod';
import { supabaseAdmin } from '@/lib/admin-api';
import { invalidatePlayerHistoryCache } from '@/lib/data/cache-invalidation';
import { createCrudService, parseInput, type Row } from './crud';
import { AdminServiceError, fromDatabaseError } from './errors';
import { blankable, count, isoDate, teamId, uuid } from './schema-helpers';

export const playerHistoryFields = z.object({
  player_id: uuid,
  team_id: teamId,
  squad_number: count(99).optional(),
  joined_on: isoDate,
  left_on: blankable(isoDate).optional(),
  // Non-null means the stint is a loan from this parent club (WEB-156).
  on_loan_from_team_id: blankable(teamId).optional(),
});

export const SPELL_AFTER_RETIREMENT_WARNING =
  'She has retired, but this spell has no Left On date, or one after her retirement date, so the site will show this club as her current club rather than "Retired".';

async function checkPlayerHistory(row: Row): Promise<string[]> {
  const errors: string[] = [];
  if (typeof row.left_on === 'string' && typeof row.joined_on === 'string' && row.left_on < row.joined_on) {
    errors.push("Left On can't be before Joined On.");
  }
  if (
    row.on_loan_from_team_id !== null &&
    row.on_loan_from_team_id !== undefined &&
    row.on_loan_from_team_id === row.team_id
  ) {
    errors.push("A player can't be on loan from the team she's playing for.");
  }
  if (errors.length > 0) throw new AdminServiceError(errors.join(' '));

  // The same likely mistake the player service warns about (WEB-165), from
  // the other side: a spell running past her retirement date would make that
  // club current again, since a current club wins over retired_on.
  const runsPastRetirement = (retiredOn: string) => typeof row.left_on !== 'string' || row.left_on > retiredOn;
  const { data, error } = await supabaseAdmin
    .from('players')
    .select('retired_on')
    .eq('id', row.player_id)
    .maybeSingle();
  if (error) throw fromDatabaseError(error);
  const retiredOn = (data as { retired_on?: string | null } | null)?.retired_on;
  return typeof retiredOn === 'string' && runsPastRetirement(retiredOn) ? [SPELL_AFTER_RETIREMENT_WARNING] : [];
}

const playerHistoryService = createCrudService({
  table: 'player_history',
  label: 'Player history',
  idSchema: uuid,
  fields: playerHistoryFields,
  check: checkPlayerHistory,
  invalidate: invalidatePlayerHistoryCache,
});

export const createPlayerHistory = playerHistoryService.create;
export const updatePlayerHistory = playerHistoryService.update;
export const deletePlayerHistory = playerHistoryService.remove;

/**
 * Ids of a player's spells at a club that started on a date, read uncached
 * with the service-role client so add_player_history (WEB-337) sees a spell
 * saved moments ago and can refuse a duplicate.
 */
export async function findPlayerHistoryIds(input: unknown): Promise<string[]> {
  const { player_id, team_id, joined_on } = parseInput(
    z.object({ player_id: uuid, team_id: teamId, joined_on: isoDate }),
    input
  );
  const { data, error } = await supabaseAdmin
    .from('player_history')
    .select('id')
    .eq('player_id', player_id)
    .eq('team_id', team_id)
    .eq('joined_on', joined_on);
  if (error) throw fromDatabaseError(error);
  return ((data ?? []) as { id: string }[]).map((row) => row.id);
}
