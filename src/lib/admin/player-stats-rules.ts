// The validation rules for a player_stats row: the zod schema of its writable
// columns and the cross-field checks. Shared by the admin player stats
// service (src/lib/admin/services/player-stats.ts, used by /spurs-women/api/admin/* and
// the admin MCP tools) and scripts/apply-player-stats.js (WEB-260), so every
// way a player_stats row is written applies the same rules.
//
// Deliberately free of anything but zod: no Supabase client, no Next.js cache,
// so a plain Node script can load it (through jiti) without pulling in the
// app's runtime.
import { z } from 'zod';
import { blankable, count, nonNegativeInt, teamId, uuid } from './services/schema-helpers';

const bool = z.boolean({ error: 'must be true or false' });
// NOT NULL columns with a 0 default: a missing value takes the default, but
// an explicit null is rejected here rather than by the database.
const tally = (max: number) => nonNegativeInt.max(max, { error: `must be at most ${max}` }).optional();
const minute = count(150).optional();
const stat = count(500).optional();

export const playerStatsFields = z.object({
  player_id: uuid,
  match_id: uuid,
  team_id: teamId,
  started: bool.optional(),
  captain: bool.nullable().optional(),
  was_substitute: bool.optional(),
  was_unused_substitute: bool.optional(),
  minute_on: minute,
  minute_off: minute,
  minutes_played: minute,
  goals: tally(20),
  assists: tally(20),
  yellow_cards: tally(2),
  red_cards: tally(1),
  clean_sheet: bool.nullable().optional(),
  saves: stat,
  shots: stat,
  shots_on_target: stat,
  passes_completed: stat,
  passes_attempted: stat,
  tackles: stat,
  interceptions: stat,
  clearances: stat,
  fouls_committed: stat,
  fouls_won: stat,
  offsides: stat,
  player_rating: blankable(
    z.number({ error: 'must be a number' }).min(0, { error: 'must be 0-10' }).max(10, { error: 'must be 0-10' })
  ).optional(),
  player_of_the_match: bool.optional(),
});

const num = (value: unknown) => (typeof value === 'number' ? value : null);

/**
 * The cross-field rules for a whole player_stats row (for an update, the
 * stored row merged with the changes). Returns one message per broken rule;
 * empty means the row is fine.
 */
export function playerStatsRuleErrors(row: Record<string, unknown>): string[] {
  const errors: string[] = [];
  const pairs: [string, string, string][] = [
    ['minute_on', 'minute_off', "Minute off can't be before minute on."],
    ['shots_on_target', 'shots', "Shots on target can't be more than shots."],
    ['passes_completed', 'passes_attempted', "Passes completed can't be more than passes attempted."],
  ];
  for (const [lower, upper, message] of pairs) {
    const low = num(row[lower]);
    const high = num(row[upper]);
    if (low !== null && high !== null && low > high) errors.push(message);
  }
  return errors;
}
