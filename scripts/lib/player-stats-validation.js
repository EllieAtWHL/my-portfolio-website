/**
 * Validation for scripts/apply-player-stats.js (WEB-260): checks every row
 * against the same rules as the admin player stats service, before anything
 * is written.
 *
 * The rules come from src/lib/admin/player-stats-rules.ts, the module the
 * service itself uses, not a copy. That file is TypeScript with `@/` imports,
 * so it's loaded with jiti, which compiles it on the fly.
 */
const path = require('path');

const RULES_PATH = path.join(__dirname, '../../src/lib/admin/player-stats-rules.ts');

/** Loads { playerStatsFields, playerStatsRuleErrors } from the shared rules module. */
async function loadPlayerStatsRules() {
  const { createJiti } = require('jiti');
  const jiti = createJiti(__filename, { alias: { '@': path.join(__dirname, '../../src') } });
  return jiti.import(RULES_PATH);
}

/**
 * Checks rows against the shared rules and returns
 * `{ errors, rows }`: `errors` has one readable line per problem, naming the
 * player - e.g. "Alice Smith: red_cards: must be at most 1" or
 * "Alice Smith: Minute off can't be before minute on." - and is empty if every
 * row is valid. `rows` are the validated rows as the schema outputs them (so
 * a blank string has already become null, as the admin service writes it),
 * and are what should be inserted.
 *
 * Also rejects a player appearing twice: in the file, or (pass
 * `existingPlayerIds`, for --force) already entered for the match. A plain
 * insert would otherwise fail on the (player_id, match_id) unique constraint.
 * `labelFor(row, index)` names the player in each message.
 */
function validateRows(rows, labelFor, rules, existingPlayerIds = []) {
  const errors = [];
  const validated = [];
  const seen = new Set(existingPlayerIds);
  rows.forEach((row, index) => {
    const label = labelFor(row, index);
    const parsed = rules.playerStatsFields.safeParse(row);
    if (parsed.success) {
      validated.push(parsed.data);
    } else {
      for (const issue of parsed.error.issues) {
        errors.push(`${label}: ${issue.path.length ? `${issue.path.join('.')}: ` : ''}${issue.message}`);
      }
    }
    for (const message of rules.playerStatsRuleErrors(row)) {
      errors.push(`${label}: ${message}`);
    }
    if (seen.has(row.player_id)) {
      errors.push(`${label}: already has stats for this match (listed twice, or already entered).`);
    }
    seen.add(row.player_id);
  });
  return { errors, rows: validated };
}

module.exports = { loadPlayerStatsRules, validateRows };
