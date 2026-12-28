-- WEB-375: the site now classifies matches as League / Cup / Friendly from
-- competitions.type (src/lib/utils/competition-type.ts) instead of by name.
-- Limit the column to the values that code knows, so a typo ("League",
-- "leauge") is rejected when the competition is saved rather than quietly
-- dropping its matches out of every League/Cup/Friendly figure.
-- Every existing row already holds one of these values.
ALTER TABLE "public"."competitions"
    ADD CONSTRAINT "competitions_type_check"
    CHECK ("type" IN ('league', 'cup', 'friendly'));

COMMENT ON COLUMN "public"."competitions"."type" IS 'Kind of competition: league, cup or friendly. Drives the League/Cup/Friendly splits on the season and player pages. The allowed values are COMPETITION_TYPES in src/lib/utils/competition-type.ts.';
