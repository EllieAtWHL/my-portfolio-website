-- WEB-165: record when a player retired, so the site can tell "retired" apart
-- from "no club recorded". Deliberately a column on players rather than a
-- placeholder player_history row: retirement isn't a stint at a club, and a
-- placeholder row would need a fake "Retired" team in teams. See decision
-- 0015 in reference/decisions/.
ALTER TABLE "public"."players"
    ADD COLUMN "retired_on" date;

COMMENT ON COLUMN "public"."players"."retired_on" IS 'Date the player retired from playing, if she has. Shown as "Retired" once the date has passed and only while she has no current player_history stint (a current club always wins). Clear it if she comes out of retirement. Set via the admin form or the admin MCP update_player tool.';
