-- WEB-381: three more kit patterns for TeamShirt, for kits none of WEB-378's
-- six could draw: centre_band (a broad vertical panel, e.g. Ajax),
-- centre_stripe (a narrow vertical stripe, e.g. PSG) and chest_band (one
-- horizontal band across the chest, e.g. Motherwell). Existing rows are
-- unchanged. The allowed values are KIT_PATTERNS in src/lib/utils/kit-patterns.ts.
ALTER TABLE "public"."teams"
    DROP CONSTRAINT "teams_kit_pattern_check";

ALTER TABLE "public"."teams"
    ADD CONSTRAINT "teams_kit_pattern_check"
    CHECK ("kit_pattern" IN ('plain', 'stripes', 'hoops', 'halves', 'sleeves', 'sash', 'centre_band', 'centre_stripe', 'chest_band'));

COMMENT ON COLUMN "public"."teams"."kit_pattern" IS 'Pattern of the home kit: plain, stripes, hoops, halves, sleeves (contrasting sleeves), sash, centre_band (broad vertical panel), centre_stripe (narrow vertical stripe) or chest_band (one horizontal band). Drawn in secondary_color over primary_color on the team shirt icon. Set via the admin form or the admin MCP create_team/update_team tools.';
