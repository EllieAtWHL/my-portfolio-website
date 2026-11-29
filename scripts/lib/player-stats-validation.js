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
 * Returns one readable line per problem, e.g.
 * "Alice Smith: minute_off: Minute off can't be before minute on." - empty if
 * every row is valid. `labelFor(row, index)` names the player in the message.
 */
function validateRows(rows, labelFor, rules) {
  const errors = [];
  rows.forEach((row, index) => {
    const label = labelFor(row, index);
    const parsed = rules.playerStatsFields.safeParse(row);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push(`${label}: ${issue.path.length ? `${issue.path.join('.')}: ` : ''}${issue.message}`);
      }
    }
    for (const message of rules.playerStatsRuleErrors(row)) {
      errors.push(`${label}: ${message}`);
    }
  });
  return errors;
}

module.exports = { loadPlayerStatsRules, validateRows };
