import { z } from 'zod';
import { invalidatePlayerStatsCache } from '@/lib/data/cache-invalidation';
import { supabaseAdmin } from '@/lib/admin-api';
import { playerStatsFields, playerStatsRuleErrors } from '@/lib/admin/player-stats-rules';
import { createCrudService, parseInput, type Row } from './crud';
import { AdminServiceError, fromDatabaseError } from './errors';
import { uuid } from './schema-helpers';

// The schema and cross-field rules live in player-stats-rules.ts, so the
// apply-player-stats script checks rows the same way (WEB-260).
export { playerStatsFields };

function checkPlayerStats(row: Row): string[] {
  const errors = playerStatsRuleErrors(row);
  if (errors.length > 0) throw new AdminServiceError(errors.join(' '));
  return [];
}

const playerStatsService = createCrudService({
  table: 'player_stats',
  label: 'Player stats',
  idSchema: uuid,
  fields: playerStatsFields,
  check: checkPlayerStats,
  invalidate: invalidatePlayerStatsCache,
  // One row per player per match: saving stats for a pair that already has
  // a row updates it instead of failing on the unique constraint.
  upsertOnConflict: 'player_id, match_id',
});

/**
 * The id of a player's stats row for a match, or null if she has none yet.
 * Read uncached with the service-role client, so it sees a row saved moments
 * ago. The admin MCP add_player_stats tool uses it to send a correction
 * through updatePlayerStats (which checks the merged row and keeps the stored
 * team) instead of the create upsert.
 */
export async function findPlayerStatsId(input: unknown): Promise<string | null> {
  const { player_id, match_id } = parseInput(z.object({ player_id: uuid, match_id: uuid }), input);
  const { data, error } = await supabaseAdmin
    .from('player_stats')
    .select('id')
    .eq('player_id', player_id)
    .eq('match_id', match_id)
    .maybeSingle();
  if (error) throw fromDatabaseError(error);
  return (data as { id: string } | null)?.id ?? null;
}

export const createPlayerStats = playerStatsService.create;
export const updatePlayerStats = playerStatsService.update;
export const deletePlayerStats = playerStatsService.remove;
