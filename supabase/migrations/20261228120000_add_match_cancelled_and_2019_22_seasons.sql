-- WEB-117: groundwork for adding the 2019/20 to 2021/22 seasons' matches
-- (WEB-366, WEB-368, WEB-367).

-- cancelled: a fixture that was called off and never played, e.g. the seven
-- WSL fixtures left when 2019/20 was curtailed (COVID-19). Recorded rather
-- than left out (Ellie, 2026-12-27), and kept apart from "not played yet":
-- both have null scores, but only a cancelled one will never get one. A
-- postponed fixture that was played later isn't cancelled; it just moves to
-- the date it was played.
ALTER TABLE "public"."matches"
    ADD COLUMN "cancelled" boolean DEFAULT false NOT NULL;

-- A cancelled fixture can't have a result, match stats or a crowd. Enforced
-- here as well as in the admin match service (which gives the friendly
-- message), so no write path can store a 0-0 for one.
ALTER TABLE "public"."matches"
    ADD CONSTRAINT "matches_cancelled_has_no_result" CHECK (
        NOT "cancelled" OR (
            "spurs_score" IS NULL AND "opponent_score" IS NULL
            AND "spurs_score_aet" IS NULL AND "opponent_score_aet" IS NULL
            AND "spurs_score_pens" IS NULL AND "opponent_score_pens" IS NULL
            AND "attendance" IS NULL
            AND "home_possession" IS NULL AND "away_possession" IS NULL
            AND "home_total_shots" IS NULL AND "away_total_shots" IS NULL
            AND "home_shots_on_target" IS NULL AND "away_shots_on_target" IS NULL
            AND "home_corners" IS NULL AND "away_corners" IS NULL
        )
    );

-- Nobody played in a cancelled fixture, so it can't have player_stats rows
-- either: refuse stats for a cancelled match, and refuse to mark a match
-- cancelled while it has stats. Triggers rather than service checks so every
-- write path (admin API, MCP tools, SQL editor) is covered. Error code 23514
-- (check_violation), which the admin services turn into a 400 with this
-- message.
CREATE OR REPLACE FUNCTION "public"."reject_player_stats_for_cancelled_match"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
    if exists (select 1 from public.matches where id = new.match_id and cancelled) then
        raise exception 'A cancelled match was never played, so it can''t have player stats.'
            using errcode = '23514';
    end if;
    return new;
end;
$$;

CREATE OR REPLACE TRIGGER "player_stats_reject_cancelled_match" BEFORE INSERT OR UPDATE OF "match_id" ON "public"."player_stats" FOR EACH ROW EXECUTE FUNCTION "public"."reject_player_stats_for_cancelled_match"();

CREATE OR REPLACE FUNCTION "public"."reject_cancelling_match_with_player_stats"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
    if exists (select 1 from public.player_stats where match_id = new.id) then
        raise exception 'This match has player stats, so it was played and can''t be marked cancelled. If it really was called off, delete its player stats first.'
            using errcode = '23514';
    end if;
    return new;
end;
$$;

CREATE OR REPLACE TRIGGER "matches_reject_cancel_with_player_stats" BEFORE UPDATE OF "cancelled" ON "public"."matches" FOR EACH ROW WHEN (("new"."cancelled" AND NOT "old"."cancelled")) EXECUTE FUNCTION "public"."reject_cancelling_match_with_player_stats"();

-- A cancelled fixture doesn't mean Spurs Women played at its ground, so it
-- mustn't promote a Groundhopper-only ground to a Spurs Women one (the
-- WEB-224 trigger). The function is unchanged; the trigger now skips
-- cancelled fixtures, and also fires when a fixture is un-cancelled, so a
-- ground gets promoted if the match turns out to have been played after all.
CREATE OR REPLACE TRIGGER "matches_promote_stadium_to_spurs_women" AFTER INSERT OR UPDATE OF "stadium_id", "cancelled" ON "public"."matches" FOR EACH ROW WHEN ((("new"."stadium_id" IS NOT NULL) AND NOT "new"."cancelled")) EXECUTE FUNCTION "public"."promote_match_stadium_to_spurs_women"();

COMMENT ON COLUMN "public"."matches"."cancelled" IS 'True for a fixture that was called off and never played (e.g. the 2019/20 fixtures left when the season was curtailed). Its scores, stats and attendance stay null (check constraint matches_cancelled_has_no_result). Shown as "Cancelled" in place of the score. Set via the admin form or the admin MCP create_match/update_match tools.';

-- The view lists its columns explicitly, so a new matches column only shows
-- up once it's added here. CREATE OR REPLACE VIEW can only append columns,
-- so "cancelled" goes last; the rest is unchanged from the baseline, and the
-- existing grants and security_invoker setting carry over.
CREATE OR REPLACE VIEW "public"."matches_with_stadium" WITH ("security_invoker"='on') AS
 SELECT "m"."id",
    "m"."season_id",
    "m"."competition_id",
    "m"."date",
    "m"."kickoff_time",
    "m"."is_home_match",
    "m"."is_neutral_venue",
    "m"."spurs_score",
    "m"."opponent_score",
    "m"."attended",
    "m"."notes",
    "m"."created_at",
    "m"."attendance",
    "m"."home_team_id",
    "m"."away_team_id",
    "m"."stadium_id",
    COALESCE("sn"."name", "s"."name") AS "stadium_display_name",
    "s"."name" AS "stadium_default_name",
    "s"."slug" AS "stadium_slug",
    "s"."city" AS "stadium_city",
    "s"."country" AS "stadium_country",
    "m"."home_possession",
    "m"."away_possession",
    "m"."home_total_shots",
    "m"."away_total_shots",
    "m"."home_shots_on_target",
    "m"."away_shots_on_target",
    "m"."home_corners",
    "m"."away_corners",
    "m"."spurs_score_aet",
    "m"."opponent_score_aet",
    "m"."spurs_score_pens",
    "m"."opponent_score_pens",
    "m"."cancelled"
   FROM (("public"."matches" "m"
     LEFT JOIN "public"."stadia" "s" ON (("m"."stadium_id" = "s"."id")))
     LEFT JOIN "public"."stadium_names" "sn" ON ((("sn"."stadium_id" = "s"."id") AND ("m"."date" >= "sn"."valid_from") AND (("sn"."valid_to" IS NULL) OR ("m"."date" <= "sn"."valid_to")))));

-- Season rows. Nothing in the app creates seasons (the admin seasons route
-- only reads), so they're added here, in the same 1 Aug - 31 May shape as
-- the existing ones. seasons.name has no unique constraint, so each insert
-- skips a name that's already there, in case one was added by hand first.
INSERT INTO "public"."seasons" ("name", "start_date", "end_date")
SELECT v.name, v.start_date::date, v.end_date::date
FROM (VALUES
    ('2019/2020', '2019-08-01', '2020-05-31'),
    ('2020/2021', '2020-08-01', '2021-05-31'),
    ('2021/2022', '2021-08-01', '2022-05-31')
) AS v(name, start_date, end_date)
WHERE NOT EXISTS (SELECT 1 FROM "public"."seasons" s WHERE s.name = v.name);
