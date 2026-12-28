-- WEB-378: the pattern of a team's kit, drawn on the TeamShirt icon in the
-- secondary colour over the primary. Existing rows read as 'plain', so every
-- shirt looks as it did until a pattern is set. The allowed values are
-- KIT_PATTERNS in src/lib/utils/kit-patterns.ts.
ALTER TABLE "public"."teams"
    ADD COLUMN "kit_pattern" text NOT NULL DEFAULT 'plain';

ALTER TABLE "public"."teams"
    ADD CONSTRAINT "teams_kit_pattern_check"
    CHECK ("kit_pattern" IN ('plain', 'stripes', 'hoops', 'halves', 'sleeves', 'sash'));

COMMENT ON COLUMN "public"."teams"."kit_pattern" IS 'Pattern of the home kit: plain, stripes, hoops, halves, sleeves (contrasting sleeves) or sash. Drawn in secondary_color over primary_color on the team shirt icon. Set via the admin form or the admin MCP create_team/update_team tools.';
