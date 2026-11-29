-- WEB-263: player_stats.shots and shots_on_target are nullable but defaulted
-- to 0 (baseline schema), unlike every other optional stat column. So any
-- insert that left them out - the admin MCP add_player_stats tool, and the
-- admin UI's player stats form, which sent a hidden 0 - stored 0 ("took no
-- shots") instead of null ("not recorded"). A blank must never become 0.

ALTER TABLE "public"."player_stats" ALTER COLUMN "shots" DROP DEFAULT;
ALTER TABLE "public"."player_stats" ALTER COLUMN "shots_on_target" DROP DEFAULT;

-- Clear the 0s that came from the default. Shots were only ever recorded for
-- some matches (the weekly research job doesn't source them), so where no row
-- for a match and team has a positive shots or shots_on_target value, nobody's
-- shots were recorded and every 0 there is the default, not data. Matches with
-- real shot data keep their 0s, which there can genuinely mean "no shots".
-- So does a side whose match-level total_shots is recorded as exactly 0: then
-- every player really did take no shots. (A positive team total next to
-- all-0 player rows is the default again: 39 of the cleared matches have one.)
-- On 2026-11-29 this cleared 1,769 rows across 92 matches and left 37 matches
-- with shot data unchanged; no side had a recorded total of 0.
UPDATE "public"."player_stats" AS ps
SET
    "shots" = NULLIF(ps."shots", 0),
    "shots_on_target" = NULLIF(ps."shots_on_target", 0)
WHERE (ps."shots" = 0 OR ps."shots_on_target" = 0)
  AND NOT EXISTS (
      SELECT 1
      FROM "public"."player_stats" AS other
      WHERE other."match_id" = ps."match_id"
        AND other."team_id" = ps."team_id"
        AND (other."shots" > 0 OR other."shots_on_target" > 0)
  )
  AND NOT EXISTS (
      SELECT 1
      FROM "public"."matches" AS m
      WHERE m."id" = ps."match_id"
        AND (
            (m."home_team_id" = ps."team_id" AND m."home_total_shots" = 0)
            OR (m."away_team_id" = ps."team_id" AND m."away_total_shots" = 0)
        )
  );

COMMENT ON COLUMN "public"."player_stats"."shots" IS 'Shots taken, or null when not recorded. No default: a blank is never 0 (WEB-263).';
COMMENT ON COLUMN "public"."player_stats"."shots_on_target" IS 'Shots on target, or null when not recorded. No default: a blank is never 0 (WEB-263).';
