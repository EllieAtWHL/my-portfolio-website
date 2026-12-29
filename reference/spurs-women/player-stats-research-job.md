# Weekly match research job (WEB-114)

A scheduled Claude cloud routine (via `/schedule` - see
`https://claude.ai/code/routines`) that surveys recently completed Spurs Women
matches for missing `player_stats` coverage (lineups, goals, assists, cards),
missing match stats on `matches` (possession, shots, shots on target,
corners, attendance; since WEB-262) and missing media links (articles, social
posts, videos; since WEB-324), and researches them, so newly played matches
don't join the historical backlog that WEB-113 cleared.

## Scope: research and report, not auto-insert

The original ticket described an agent that auto-inserts sourced records.
Two separate blockers ruled that out - not just a fixable technical gap, but
a mismatch between "fully unattended" and "writes to production":

1. **No way to hold a credential.** A `/schedule` cloud routine runs in an
   isolated Anthropic-cloud sandbox with no access to local files, local
   services, or local environment variables, and routine creation has no
   mechanism to inject a secret scoped to just that routine. The only way to
   get a real credential into a routine would be embedding it directly in
   the routine's prompt/config text - which sits in cleartext in a routine
   definition that can't be deleted, only disabled, once created. Not
   acceptable for `SUPABASE_SERVICE_ROLE_KEY` (bypasses RLS entirely).
2. **Even a credential-free write path hits the same wall for a deeper
   reason.** The [Kernel](https://kernel.sh) MCP connector (real headless
   browser infrastructure with stealth mode, validated below) can drive the
   actual `/spurs-women/admin` UI through a persisted, already-authenticated
   browser profile - no service-role key or password ever touches the
   routine at all. Attempting to build a test routine around this got
   blocked outright by Claude Code's auto-mode safety classifier: an
   autonomous agent writing to a live production database with nobody
   present to review the specific edit is exactly the class of action that
   layer exists to stop, regardless of which credential mechanism (or lack
   of one) is behind it. This isn't something to route around - production
   writes belong with a human in the loop, and a weekly unattended job is
   the wrong place for one by design.

So the routine:

- Only **reads** the site's data, through the public, read-only
  [Spurs Women MCP connector](mcp/README.md) (`/spurs-women/mcp`, no auth),
  to find matches needing research and to resolve each sourced player to
  their `players.id` (since WEB-261 - see "Finding matches to research"
  below). Nothing secret is in the routine.
- If nothing needs research, stops there, before opening any Kernel session,
  so a quiet week costs only a few small tool calls.
- Researches each flagged match using the Kernel browser-automation
  connector against BBC Sport / tottenhamhotspur.com, following "Data
  conventions" below.
- Opens a **new Jira issue each run** (not a comment on WEB-114, which will
  move to Done once the routine exists) containing, per match, a table of
  the sourced data (full name + `player_id`) and a ready-to-use
  `apply-player-stats` JSON block, plus any match stats with a ready-to-use
  `update_match` arguments block (WEB-262) and any media links with
  ready-to-use `add_media` arguments (WEB-324) - or a note that a match
  couldn't be confidently sourced. Genuinely ambiguous items go in a short "judgment
  calls" list at the end, not inline.
- Closes its own earlier research tickets that are still in To Do, carrying
  their unapplied findings into the new one (WEB-262, see "Earlier research
  tickets" below), so there's only ever one research ticket to work from.
- Never writes to Supabase or the admin UI. Ellie reviews each week's ticket
  and applies the inserts herself, in due course - see "Applying researched
  data" below for the lowest-friction way to do that.

## Kernel connector - validated 2026-08-25

Kernel (`https://mcp.onkernel.com/mcp`, connector name `Kernel`) is a hosted
browser-automation MCP server with stealth mode, built specifically to get
past bot detection like BBC Sport's. Two test routines confirmed it's viable
for the research step:

- **Access test:** loaded four real BBC Sport pages (fixtures list, team
  hub, scores & fixtures page, site search) with no CAPTCHA, block, or
  error. (The specific match tested - a pre-season friendly - turned out to
  have no BBC report at all, which is expected: BBC Sport generally doesn't
  publish full reports for friendlies, only competitive fixtures. That's a
  "couldn't confidently source" case the job already accounts for, not a
  Kernel failure.)
- **Extraction accuracy test:** researched a real WSL match (Tottenham 2-1
  Brighton, 16 May 2026) blind and compared the result against our own
  database. Both goalscorers, the final score, the captain, and the full
  lineup/substitution timing all matched exactly. One discrepancy: Kernel
  found a yellow card for Lize Kop that our database doesn't have recorded -
  likely a genuine gap in the existing (WEB-113-backfilled) data rather than
  a Kernel error, worth checking against the source
  (`https://www.bbc.com/sport/football/live/cj4pe57jergt`) and fixing
  manually.

Kernel's MCP connector UUID (for wiring into the routine's `mcp_connections`)
is `0c40e154-3015-4e3f-aaaa-5874f97c5a99`.

## Coverage survey script

`scripts/find-matches-missing-player-stats.js` (`npm run
find-missing-player-stats`) is the read-only survey for running locally - the
same one-off check WEB-113 ran manually. The routine applies the same rule
through the Spurs Women MCP connector instead (see "Finding matches to
research" below), because its sandbox can't reach Supabase.

- Looks at matches with `spurs_score is not null` in the last N days
  (`--since-days`, default 21).
- For each, checks `player_stats` rows for Tottenham's `team_id` (resolved
  via `teams.is_tottenham`, not a hardcoded id) against the same "core
  lineup" field list as WEB-113: `started`, `was_substitute`,
  `was_unused_substitute`, `minute_on`/`minute_off`, `minutes_played`,
  `goals`, `assists`, `yellow_cards`, `red_cards`.
- Flags `missing` (zero rows) or `partial` (rows exist but a core field is
  null for one of them); matches with full coverage are omitted from output.
- `captain` is deliberately **excluded** from the null check despite being
  part of the core-lineup definition: existing data stores "not captain" as
  either `false` or `null` depending on when the row was entered, so a null
  `captain` isn't a reliable signal of incomplete sourcing.

Two more checks were added for the WEB-325 backfill. Pick them with
`--check=` (comma-separated `player-stats`, `match-stats`, `media`, or `all`;
the default is `player-stats` alone, with the output above unchanged), and use
`--all` to survey every completed match instead of the last N days:

```bash
npm run find-missing-player-stats -- --all --check=match-stats,media
```

- **`match-stats`** flags a match where any home/away pair of possession,
  total shots, shots on target or corners is null (`missing` if all four are,
  `partial` otherwise), and, as `possession`, one whose possession isn't
  whole numbers summing to 100 (see "Match stats conventions").
- **`media`** lists which of `article`, `social media` and `video-external`
  each match has none of, with per-season tallies. It also checks every stored
  video link with YouTube's oEmbed endpoint and flags any that are dead or
  not from a channel in "Approved sources" below. Only an oEmbed 404 counts
  as dead: a 401/403 is reported as private or not embeddable, a 429 or 5xx
  as not checked (run it again later), and a link that isn't on YouTube is
  skipped. A channel URL without an `@handle` is flagged to check by hand. The script keeps its own
  copy of the approved channel handles, so update both when that list changes.
  A video Ellie has chosen to keep despite its channel goes in the script's
  `KEPT_UNAPPROVED_VIDEOS` (by media id), and is then reported as kept
  rather than as a problem.

Each extra check prints its own section and a `---JSON:<check>---` block after
the player-stats output.

## Sourcing approach

No reliable stats API exists for current-season matches. WEB-113's backfill
found API-Football's free tier only covers the 2022-2024 seasons (see
`.web113-cache/README.md`, gitignored/local-only), so it doesn't help here.
BBC Sport has no coverage for 2022/23 but does cover current competitive
fixtures. Source priority, for both the routine (via the Kernel
browser-automation connector, see above) and manual lookups:

1. **BBC Sport** - first choice, and the authority for assists (see "Data
   conventions" below).
2. **THFCDB** (see below) - the next best source: lineups, sub minutes and
   card minutes for every match, including seasons BBC doesn't cover.
3. **tottenhamhotspur.com** and other outlets (Sky, ESPN) - last resort.
   The club site is a client-rendered app that often crashes or comes back
   empty in headless browsers and plain fetches, and ESPN's pages have
   returned garbled event lists through fetch-and-summarise tools. To find
   the club's match report, use its results tab or news sitemap (see
   "Finding and checking items" under Media), not its search page.

**Match stats** (WEB-262): BBC Sport's match stats section first (the same
match page as the line-ups, so no extra page load in the usual case), with
the attendance usually listed under the line-ups. Then the competition's
official site (WSL / League Cup match centre) or the club's match report,
which carry the same Opta figures. THFCDB is a line-ups source; use it for
attendance only if its match page shows one. If none has them (common for League
Cup group ties and friendlies), leave the fields null and say so in the
ticket.

The WSL's official site (`wslfootball.com`; the old `womensleagues.co.uk`
no longer resolves) reads its match centre from a public JSON API with
the full Opta team stats, which is the quickest way to get them for any WSL
match back to 2011 (WEB-325 used it for seasons BBC doesn't cover, after
checking it against eight 2025/26 matches whose BBC figures matched exactly):

- Seasons: `https://api-sdp.wslfootball.com/v1/wpll/football/competitions/<competitionId>/seasons`
  (the competition list is `.../competitions`).
- Matches: `https://api-sdp.wslfootball.com/v1/wpll/football/seasons/<seasonId>/matches?locale=en-GB`
  (directly under `/football`, not under the competition; each has
  `matchId`, `matchDateLocal`, `home`/`away` with `shortName` "Spurs").
- Team stats: `https://api-sdp.wslfootball.com/v1/wpll/football/seasons/<seasonId>/match/<matchId>/teamstats?locale=en-GB`.
  Final scores are in each match's `homeScorePush`/`awayScorePush`.
  Use `possession-perc`, `shots` (includes blocked shots), `shots-on-goal`
  and `corners`, each as `statsValueHome`/`statsValueAway`. Its home side
  has matched the stored home team so far, but check.

**Only `FINISHED` matches have a real score.** A fixture that was never
played still comes back with `homeScorePush`/`awayScorePush` of `0` and a
status of `UNKNOWN`: the seven 2019/20 fixtures left when the season was
curtailed (COVID-19), and Spurs v Birmingham on 10 Jan 2021. Never store
that 0-0. A fixture called off for good is recorded with `cancelled: true`,
null scores and stats, and the reason in `notes` (WEB-117). A postponed match
that was played later goes in on the date it was played, which the API may
not list, so check THFCDB.

WSL season ids for the seasons added in WEB-117 (Spurs' first three WSL
seasons, before the site's records started in 2022/23):

| Season | WSL API season id |
| --- | --- |
| 2019/20 | `wpll::Football_Season::06ab9fee350845e2a3ac8489a0ad7a21` |
| 2020/21 | `wpll::Football_Season::335118bbd438469c86edc396130cf445` |
| 2021/22 | `wpll::Football_Season::0fecc6e870c94305ad23f51ff7a7455a` |

The API has no Spurs matches in its WSL 2 (Championship) seasons, so it
can't help with anything before 2019/20.

The League Cup is only there from 2025/26 (earlier League Cup seasons return
a 500 or no matches), and the Women's FA Cup isn't there at all.
API-Football has no match stats for WSL 2022/23 (its coverage flag says so)
but does for 2023/24 and 2024/25.

For cup ties and anything else the WSL API lacks, **Sofascore** is the
fallback (Ellie, WEB-325: any source that has the figures is fine for match
stats). Its figures matched the stored Opta ones exactly for three 2022/23
WSL matches. Its API refuses plain requests (403), but works from a
browser tab on `www.sofascore.com` with in-page `fetch`:

- Spurs Women are team `273547` ("Tottenham FC", gender F).
  `/api/v1/team/273547/events/last/<page>` pages back through results, page 0
  first; match on the `startTimestamp` date and check home/away and score.
- `/api/v1/event/<eventId>/statistics`: in the `ALL` period, use
  `ballPossession`, `totalShotsOnGoal` (total shots), `shotsOnGoal` (on
  target) and `cornerKicks`. A 404 means Sofascore has no stats for that
  match, which is the case for 2022/23 League Cup group ties.
- Pre-season friendlies have little or nothing: of the 2025/26 three,
  Sevilla had corners only, Arsenal a 404 and Southampton no event at all.
  Leave a friendly's stats null rather than store a partial set (Ellie,
  WEB-325).
- `ALL` covers extra time, so for a match that went to extra time the
  figures are for the full 120 minutes (as BBC's would be).

FotMob puts a "confirm you're human" check in front of its API and search,
so it can't be used.

Whatever the source, check that every event (sub, card, goal) belongs to
Tottenham before using it - we only store Spurs players' stats, and
summarised page extracts have attributed an opponent's substitution to
Spurs before (an Everton sub on the THFCDB page for 14 Dec 2022).

A general web search is not a source in its own right - use it to find a
page on one of the above, not to take a minute or a name from a search
snippet.

## THFCDB

[thfcdb.com/womens](https://thfcdb.com/womens/) is an independent fan-built
database (not affiliated with the club) - second in the source priority
above, and the main source for manual historic backfill work (WEB-113-style
gap filling).

- **Finding a match page**: match URLs live under
  `https://thfcdb.com/womens/matches/<season>/`, but the slug format isn't
  consistent between seasons - e.g.
  `2025-26/west-ham-united-1-february-2026-away` vs
  `2022-23/0-3-v-everton-fc-14-december-2022` (score included, no
  home/away) - so don't guess URLs. The season and player match lists
  (`/womens/seasons/<season>/matches`) are rendered client-side, so a plain
  fetch (or `curl`, which also hits a Cloudflare check on some pages) won't
  list their links; open the list in a real browser session (Kernel) and
  follow the link from there.

- **Coverage**: match pages give scorers/cards with minute, a full
  lineup (starting XI + bench with squad numbers, subs-on minute, manager),
  referee, attendance, venue, weather, and team-level stats (shots, shots on
  target, xG, possession). Player pages give DOB, nationality, squad number,
  and a per-competition career stats breakdown. Maps well onto our `matches`,
  `players`, and the core-lineup fields of `player_stats` (see field list in
  `reference/spurs-women/admin/ADMIN_SYSTEM_DOCUMENTATION.md`).
- **Gap**: no per-player advanced stats (passes, tackles, interceptions,
  clearances, fouls, offsides, `player_rating`) - only team-level, so it
  can't fill those `player_stats` columns.
- **Reliability caveat**: the site itself flags pre-2018 records as "not
  exhaustive... should be taken as a guide" - treat as a cross-check rather
  than a sole source for older seasons.
- **Access**: no API or bulk export - browser/manual use only. `robots.txt`
  only disallows `/cache/` and `/account/login`, and the maintainer's About
  page states data is believed "publicly available and free to reproduce,"
  but there's no formal license - it's a single-person hobby project, so a
  courtesy heads-up is worth it before any large-scale pull.

## Finding matches to research (via the Spurs Women MCP connector)

Since WEB-261, the routine's survey and player lookups go through the public
[Spurs Women MCP server](mcp/README.md), attached to the routine as the
claude.ai **Spurs Women** connector. It applies the same rule as
`scripts/find-matches-missing-player-stats.js` (which is still the way to run
the survey locally, `npm run find-missing-player-stats`):

1. `get_previous_matches` (`limit` 10), keeping completed matches from the last
   21 days.
2. `get_match` on each one. It's **missing** if there's no Tottenham Hotspur
   line-up. It's **partial** if any Tottenham player has a null `started`,
   `unused_substitute`, `minutes_played`, `goals`, `assists`, `yellow_cards`
   or `red_cards`. (`captain`, `minute_on` and `minute_off` are legitimately
   null, as in the script.)
   It's flagged for **match stats** (WEB-262) if any of the eight stats in
   `get_match`'s `stats` (possession, total shots, shots on target, corners,
   home and away) is null. Attendance doesn't flag a match by itself: away
   grounds often never publish one, and flagging on it would research the
   same match for three weeks running. It's researched whenever the match is
   flagged for anything else.
   It's flagged for **media** (WEB-324) for each of `article`,
   `video-external` and `social media` that has no row in `get_match`'s
   `media`. A type that already has at least one link isn't researched
   again: this keeps a covered match from costing research every week, and
   extra links for a covered match are WEB-325's backfill job, not this
   routine's.
3. Nothing flagged: stop. No Kernel session, no Jira issue.
4. Known gaps: before researching a match's stats or media, one Jira search
   for an earlier research issue under WEB-30 mentioning that match id. If it
   reported the match stats, or a media type, as unavailable, skip that part
   (still research the rest).
5. Player ids: the Tottenham line-up of the most recent fully-covered match
   (one `get_match` call) gives the id of nearly everyone in the squad.
   `search_players` is only for anyone not in it.

If the connector isn't attached to a run (no Spurs Women tools available),
the routine posts a comment on WEB-114 and stops. It deliberately doesn't
fall back to querying Supabase another way.

**History:** from 2026-08-31 the routine ran the survey script directly,
which always failed because the routine sandbox's network egress allowlist
doesn't include the Supabase host (`Host not in allowlist`). Adding the host
in the claude.ai environment settings never took. As a workaround, the prompt
repeated the script's Supabase REST queries (and the players lookup) through
a Kernel browser session's `browser_curl`, since Kernel's network isn't
subject to that allowlist. WEB-261 replaced that with the MCP connector:
fewer tokens, no browser session for the survey, and no Supabase key in the
prompt.

## Earlier research tickets

Since WEB-262, each run starts by finding the research tickets it created
earlier that are still open (summary starting "Player stats research:" or
"Match and player stats research:", under WEB-30; Jira's `summary ~` search
is fuzzy, so the routine checks the prefix itself).

- **To Do** tickets get folded into the new one. Their matches are checked
  again with `get_match`, even if they've aged out of the 21-day window.
  Findings for anything still null are carried over word for word (marked
  "carried over from WEB-n") rather than researched again, so an unapplied
  ticket costs no extra research tokens the next week. Anything already
  applied is left out and listed as applied. Once the new ticket exists,
  each folded ticket gets a "Relates" link to it, a closing comment saying
  what was carried over and what was already applied, and is moved to
  In Progress and then Done (Jira has no direct To Do -> Done transition).
- **In Progress**, **Blocked** or **Waiting** tickets are left for Ellie:
  the routine leaves them, and their matches, alone, and just names them in
  the new ticket. Move a ticket to In Progress before starting to
  apply it, so a Monday run can't fold it mid-apply.
- A no-op week (nothing flagged) changes nothing, including old tickets.

## Data conventions

Rules for turning a source into `player_stats` values, so research runs and
apply sessions produce the same data every time. They're written down here
rather than left to judgment because the routine runs cold each week and
can't remember how a previous run resolved the same question.

- **Assists come from BBC's structured assist box only.** If the written
  match report credits someone the box doesn't (e.g. "Gaupset's low cross"),
  the box wins. It's the formal record, and a contribution the report
  describes may deliberately not count as an official assist. Don't raise
  box-vs-report differences as judgment calls. (WEB-177 and WEB-208
  disagreed on exactly this for Aston Villa, 27 Sep 2026; the box is what's
  in the DB.)
- **Minutes** (decided by Ellie, 2026-10-05, WEB-211). One rule for every
  row, so the data is consistent rather than exact to the second:
  - **`minute_on` / `minute_off` record what actually happened**, as whole
    minutes, including stoppage time: off at 90+2 is stored as `92`, so the
    match page shows `← 92'`. Every substitution has both sides stored -
    never just a `minutes_played` total.
  - **`minutes_played` never exceeds the nominal match length**: 90, or 120
    if the match went to extra time (`matches.spurs_score_aet` set).
    Stoppage time and penalty shootouts don't extend it.
    Below, "nominal" means that 90 or 120:
    - Started and finished: nominal.
    - Started and went off: `minute_off`, capped at nominal (off at 92 in
      a 90-minute match is 90).
    - Came on: nominal − `minute_on`, floored at 0 (on at 92 is 0; on at
      103 in a 120-minute match is 17).
    - Came on and later went off: `minute_off` (capped at nominal) −
      `minute_on`. On at 60', off at 85' is 25.
    - Sent off: as if subbed off at the red-card minute - `minute_off` is
      the real minute (90+6 is 96) and `minutes_played` is capped at nominal (90). A
      red card plus a `minute_off` is what marks a sending-off; the match
      lineup shows it as `🟥 96'` instead of `← 96'`.
  - **Half-time changes are minute 45** on both sides: the player going off
    has `minute_off` 45 / `minutes_played` 45, and the player coming on has
    `minute_on` 45 / `minutes_played` 45 (75 in an extra-time match). BBC (and usually THFCDB) show a
    half-time change as 46' - convert it to 45. Some older THFCDB pages list
    it as 45' just before their HT marker; that's the same change.
  - Sources follow "Sourcing approach" above: the source decides **who**
    came on and off; a source that lists fewer changes than we have isn't
    evidence they didn't happen; and a minute or so of difference between
    sources isn't worth changing a row for.
  - Checks that should always hold: a match's `minutes_played` totals 11 ×
    the nominal length (990, or 1320 with extra time), less any minutes lost
    to an unreplaced sending-off; and every `minute_on` pairs with a
    `minute_off` at the same minute (excluding sending-offs).
  - Player goals should add up to the Spurs score (`spurs_score_aet` where
    the match went to extra time) **unless the opponent scored an own
    goal**, which belongs to no Spurs player. When they fall short, check
    the source has no Spurs scorer for the missing goal and say it's an own
    goal, rather than crediting it to anyone. (A Spurs player's own goal
    counts for the opponent and isn't recorded as a goal for her.)
- **Cards** (decided by Ellie, 2026-10-05, WEB-210):
  - Second-yellow sending-off: `yellow_cards` 2 + `red_cards` 1 (shown as
    🟨🟨🟥). An earlier caution plus a separate straight red is
    `yellow_cards` 1 + `red_cards` 1 (🟨🟥).
  - A red card shown to a player who isn't on the pitch (on the bench,
    after being subbed off, or after the final whistle): `red_cards` 1,
    with minutes and `minute_off` unchanged. Accepted limitation: a player
    subbed off and then shown a red on the bench will display as if sent
    off at their substitution minute - rare enough not to need a separate
    column.
  - Record cards as shown on the day, even if later rescinded on appeal.
    If that happens to a Spurs player, raise it with Ellie rather than
    changing the row.
- **Resolve every player to a `players.id` before reporting them.** BBC's
  line-ups give initialled names ("D. Spence"), which
  `apply-player-stats.js`'s name lookup can't resolve exactly. Its last-name
  fallback then collides on real squad pairs (Spence/Spencer, Amanda/Matilda
  Nildén), and the script stops with a list of candidates rather than
  guessing. Matching by first initial + surname against `players` and
  writing the `playerId` into each entry avoids that entirely. If initial +
  surname still matches more than one player, list it as a judgment call
  rather than picking one. Known name variants across sources:
  - BBC shows both **Amy James-Turner** (formerly Amy Turner; THFCDB still
    lists her as "Amy Turner") and **Angharad James** ("Haz", stored as
    "Angharad James") as "A. James-Turner". Decide by who started or came
    on, and check minutes. Mixing them up is why several 2023 matches were
    missing Angharad's row.
  - **Tinka Tandberg** is "Cathinka Tandberg" on THFCDB and "C. Tandberg"
    on BBC. We store her preferred name, Tinka.
  - **Jhanaie Dezire-Pierre** is "Jhanaie Pierre" on THFCDB.
- **Check `players` before flagging someone as unknown.** Youth call-ups
  and rarely-used squad players usually already exist (both "new" names in
  WEB-208 did). Only flag a player if they're genuinely absent, since they'd
  need a `players` row before their stats can be entered.

### Match stats conventions (WEB-262)

- **Home and away mean the stored teams, not Spurs and the opponent.**
  `home_*` is the match's `home_team` as `get_match` shows it, so for an
  away match Tottenham's figures go in the `away_*` fields. For a neutral
  venue, follow the stored home team too, even if the source lists the
  teams the other way round.
- **Possession** is whole-number percentages that sum to 100. If a source
  gives decimals (54.6 / 45.4), round them so they still sum to 100 (55 / 45):
  round the home figure and set away to 100 minus home. An exact half rounds
  the home figure up (45.5 / 54.5 becomes 46 / 54) (Ellie, WEB-325).
- **Total shots include shots on target** (so on target can't exceed total -
  the match service rejects it). Blocked shots count towards the total as
  the source reports them; don't recompute.
- **Attendance** is the published figure only. Never estimate, and don't take
  it from a ground's capacity. Not published means null.
- **Only fill what's null.** If a source disagrees with a value already
  stored, put it in the judgment calls rather than overwriting.

### Media (WEB-324)

Links to articles, social posts and videos about a match, stored in the
`media` table with types `article`, `social media` and `video-external`.
Photos and photo albums are out of scope: they're Ellie's own photos, added
through the admin upload flow.

#### Approved sources

**Only these sources count** (decided by Ellie, 2026-12-21). A web search can
help find an item, but the link that's stored must be on one of them. This
list is the one place they're kept: the routine prompt and the backfill
ticket ([WEB-325](https://eleanormatthewman.atlassian.net/browse/WEB-325))
both point here. To add a source, add it here.

| Type | Source | How to recognise it |
|---|---|---|
| `video-external` | Tottenham Hotspur Women | YouTube `@SpursWomen` |
| | EllieAtWHL (Ellie's own) | YouTube `@ellieatwhl4344` |
| | Sky Sports WSL | YouTube `@SkySportsWSL` |
| | Barclays Women's Super League | YouTube `@BarclaysWSL` |
| | Women's FA Cup | YouTube `@WomensFACup` |
| | TNT Sports Football | YouTube `@TNTSportsFootball` |
| `social media` | Ellie's own Bluesky | `bsky.app/profile/ellieatwhl.co.uk/post/...` |
| | Fan accounts on Bluesky | `spurswomenblog.bsky.social`, `cartilagefree.bsky.social`, `woodsie111.bsky.social`, `ryanlaurenti.bsky.social`, `speight88.bsky.social`, `thisiskatel.bsky.social` |
| `article` | BBC Sport | `bbc.co.uk/sport` (or `bbc.com/sport`) |
| | Tottenham Hotspur (club site) | `tottenhamhotspur.com` |
| | Cartilage Free Captain | `cartilagefreecaptain.sbnation.com` |
| | Sky Sports | `skysports.com` |
| | The Guardian | `theguardian.com` |
| | Spurs Women Blog | `spurswomen.uk` |
| | Spurs Across the Pond | `spurs-across-the-pond.ghost.io` |
| | WSL Full-Time | `fawslfulltime.co.uk` |
| | She Kicks | `shekicks.net` |
| | Girls on the Ball | `girlsontheball.com` |
| | Veinte Futbol | `veintefutbol.blogspot.com` |

The articles from the Spurs Women Blog down are the site's news-feed sources
(`src/lib/news-sources.ts`), along with BBC Sport, the Guardian and
Cartilage Free Captain. A source added to the news feed isn't automatically
approved here: add it to this table deliberately.

`cgstefko.bsky.social` was dropped on 2026-12-21 (WEB-330): the account
has Bluesky's no-unauthenticated label, so its posts can't be embedded and the
match page shows only a "the author has requested their posts not be
displayed" placeholder. Check a new Bluesky account for that before adding it.

Instagram isn't approved. Two one-off Instagram posts are stored, but no
account is on the list until Ellie names one.

#### Finding and checking items

Fetch through the Kernel session, not the routine sandbox's own network,
whose egress allowlist doesn't include these hosts (see "History" under
"Finding matches to research").

- **Videos**: search each channel for the opponent, e.g.
  `https://www.youtube.com/@SpursWomen/search?query=<opponent>`, and keep
  videos published on the match day or within a week after. Check every
  candidate with YouTube's oEmbed endpoint
  (`https://www.youtube.com/oembed?format=json&url=<video url>`): its
  `author_url` must be one of the channels above, and its `title` becomes the
  media title. oEmbed returns an error for a removed or private video, so
  that check also catches dead links. (A stored link to an unrelated channel
  and a dead link are what this check would have caught, WEB-325.)
- **Social posts**: Bluesky's public API needs no account, but its search
  endpoint does (it returns 403), so read each account's own feed instead:
  `https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=<handle>&filter=posts_no_replies&limit=50`,
  paging with `cursor` back to the match day. Store a post as
  `https://bsky.app/profile/<handle>/post/<rkey>`, where `rkey` is the last
  part of the post's `at://` uri. Always use the handle, never the `did:`.
- **Articles**: the BBC match report is usually the page the match stats
  came from. For the news-feed sources, read the RSS feed URLs in
  `src/lib/news-sources.ts` and keep items from the match day to a week
  after that name the opponent. For the club site, don't use its search
  page: it's client-rendered and comes back empty, which is how WEB-369
  reported no article for Ipswich (16 Dec 2026) when the club had one
  (WEB-379). Instead:
  1. **Results tab** (Ellie's method, first choice): in the Kernel browser,
     open
     `https://www.tottenhamhotspur.com/teams/womens/matches?season=<season start year>&competition=-1`
     (e.g. `season=2026` for 2026/27), select the Results tab, find the
     match and follow its match report link. It needs a real browser,
     because a plain fetch of this page gets only the navigation.
  2. **News sitemap** (fallback): `https://www.tottenhamhotspur.com/sitemap/news_1.xml`
     (listed in `/sitemap/index.xml`, with older items in `news_2.xml`
     onwards) has the newest news pages, each with `news:title` and
     `news:publication_date`. Keep items from the match day to a week
     after whose title names the opponent. In late December 2026 it went
     back to about 20 October.
  3. `https://www.tottenhamhotspur.com/rss/` has only the latest ~20 items,
     so it helps only in the few days after a match.

  Report the club site as checked only once the results tab or the
  sitemap has been read.

**Older matches (backfill, WEB-325).** Channel search and RSS feeds favour
recent items, so for past seasons go to each source's full archive instead:

- **YouTube**: list a channel's whole Videos tab rather than searching it.
  The page's `ytInitialData` holds the first 30 uploads and a continuation
  token; POST that token to `https://www.youtube.com/youtubei/v1/browse`
  (with the page's `INNERTUBE_API_KEY`, client version and `VISITOR_DATA`)
  for the next 30, and so on. Each upload's age is relative ("3 years ago"),
  so filter titles for Tottenham/Spurs, then take the exact date from the
  watch page's `"publishDate"`. Earliest uploads: Sky Sports WSL from Sept
  2022, the club channel from 2023/24, Barclays WSL and Women's FA Cup from
  2024. TNT Sports' Spurs uploads are all men's football.
- **The Guardian** blocks plain requests (403), but a browser tab on
  `www.theguardian.com` can fetch the day archives
  `/football/womens-super-league/<yyyy>/<mon>/<dd>/all` (also
  `tottenham-hotspur-women`, `womens-fa-cup`, `womens-league-cup`). An empty
  day falls back to nearby days, so keep only links dated on or just after
  the match day. Its open API's `test` key no longer works.
- **WSL Full-Time** is WordPress: search its posts API with
  `https://fawslfulltime.co.uk/wp-json/wp/v2/posts?search=tottenham&after=<iso>&before=<iso>&per_page=100&_fields=date,link,title`,
  and again with `search=spurs`. Girls on the Ball has the same API. She Kicks
  blocks it (403).
- **Cartilage Free Captain**: its monthly archive
  `https://cartilagefreecaptain.sbnation.com/archives/<yyyy>/<m>/<page>`
  lists every post (pages run out by about 20). Its women's match reports
  are titled "Tottenham Hotspur Women <score> <opponent>: ...", usually a
  day or three after the match.
- **BBC Sport** (from 2023/24): the monthly fixtures page
  `https://www.bbc.co.uk/sport/football/teams/tottenham-hotspur-women/scores-fixtures/<yyyy-mm>`
  links each match to a `/sport/football/live/<id>` page (follow redirects:
  some now live at `/sport/live/<id>`). Most 2023/24 ones are only match
  centres titled "X v Y" with no written report, so don't count them as
  articles; a page with a written report has a headline of its own
  ("Everton 2-2 Tottenham Hotspur: ..."), read from the page's `"headline"`
  JSON. From 2024/25 most WSL matches have a report; cup ties usually still
  don't.
- **Spurs Women Blog** (`spurswomen.uk`, from 2023/24) is on WordPress.com:
  `https://public-api.wordpress.com/rest/v1.1/sites/spurswomen.uk/posts?after=<iso>&before=<iso>&number=100&fields=date,URL,title`.
- **Bluesky**: `app.bsky.feed.getAuthorFeed` pages back through an account's
  whole history. The Spurs Women Blog and Cartilage Free Captain accounts
  have posts from autumn 2023, Ellie's from November 2024; filter each
  account's posts to the match day and the two days after that name the
  opponent. Ellie's own match-day posts often don't name the opponent
  ("Ready to go", "Once again, the women are saving my mood!"), so keep all
  of hers from the match day and the day after, then drop the ones about
  something else (other sports, the men's game the same day).
- **Unavailable for 2022/23**: BBC Sport (no match pages), Sky Sports (old
  results pages redirect to the current season), Spurs Women Blog, and every
  approved Bluesky account (all created after the season).
- **The club site** (`tottenhamhotspur.com`) has no searchable archive for
  2022/23 to 2024/25: its news sitemap (`/sitemap/index.xml`, about 7,000
  links) holds only a sparse selection of older pages, with no women's match
  reports from 2022/23 to 2024/25, and it rate-limits repeated requests (429). The club's YouTube highlights cover those seasons instead.

#### Media conventions

- **The item must be about that match.** Check the date and the opponent. A
  preview from the week before, a season round-up, or a post about a
  different match the same week doesn't count.
- **Articles**: the match report first (BBC Sport, then the club site), then
  at most two analysis or reaction pieces from the other sources. Up to four
  articles per match. A Guardian "as it happened" live blog counts when
  there's no Guardian report for the match. A WSL weekend round-up doesn't,
  even when it leads with the Spurs match, and nor does news that follows
  from the match, such as a manager leaving after it (Ellie, WEB-325).
- **Videos**: highlights from the club channel first. Others only if they
  add something different: the club's Extended Highlights, a Matchday Uncut
  or Matchday Moments behind-the-scenes video, a player cam, a press
  conference, the full match, or Ellie's own (Ellie, WEB-325). Sky Sports
  WSL or Barclays WSL highlights only when the club has none. Up to four
  videos per match.
- **Social posts**: Ellie's own Bluesky posts about the match first,
  including line-up, half-time, full-time and photo posts from the match
  day. Then fan posts only when they're about that match. Leave out replies,
  reposts and posts about other things on the same day (the WEB-323 week
  had a cricket post between match posts). Up to eight posts per match.
  Leave out newsletter previews, and from a run of live updates keep only
  the most interesting (a winner, a full-time post), not every goal and
  line-up (Ellie, WEB-325).
- **Titles**: an article's headline, or a video's oEmbed `title` with its
  emoji removed. For a
  social post, a short description of up to about 80 characters
  ("Full-time reaction", "Line-up announcement"), not the whole post. If a
  source's own title gets the score wrong (the club's 2 Feb 2025 highlights
  said "Spurs 1-0 Manchester United" after a 0-1 defeat), store it with the
  score corrected (Ellie, WEB-325).
- **Never repeat a stored url.** The routine only looks for types the match
  has none of, but still check each url against `get_match`'s `media`.
  `add_media` refuses a url that's already linked to the match anyway.
- **Unavailable**: if nothing is found for a type, say so in the ticket and
  name the sources checked, so a later run skips it (step 4 of "Finding
  matches to research").

## Applying researched data

Once a run's Jira ticket has sourced data for a match, get it into Supabase
with `scripts/apply-player-stats.js` (`npm run apply-player-stats`) rather
than retyping each field into the admin UI form by hand. It's a deliberately
human-run, human-reviewed step - not wired into the routine above, for the
same reason the routine itself doesn't write (see "Scope" above): a
production write needs someone present to review the specific edit.

1. Save the ticket's per-match JSON block to a file, after settling any
   items in its "judgment calls" list. (Older tickets that predate WEB-209
   only have tables; transcribe those by hand, following "Data conventions"
   above.) One object per player, e.g.:

   ```json
   {
     "matchId": "c4d95e0d-3cd7-4d40-a33d-a8509ee88b75",
     "players": [
       { "name": "Lize Kop", "playerId": "436248aa-9a17-4809-9c70-62ed1c74cc29",
         "started": true, "minutesPlayed": 90 },
       { "name": "Drew Spence", "started": true, "captain": true, "minutesPlayed": 90 },
       { "name": "Olivia Holdt", "started": true, "minutesPlayed": 74, "minuteOff": 74,
         "goals": 3, "playerOfTheMatch": true },
       { "name": "Alice Sombath", "substitute": true, "minuteOn": 75, "minutesPlayed": 15 },
       { "name": "Ella Morris", "unusedSubstitute": true }
     ]
   }
   ```

   Each player needs exactly one of `started` / `substitute` /
   `unusedSubstitute` set `true`; every other field defaults to `0`/`false`/
   `null` as appropriate, so only include what the source actually reports
   (this matches the existing convention of leaving unsourced nullable stat
   fields - `shots`, `passes`, `tackles`, `clean_sheet`, `player_rating`,
   etc. - `null` rather than guessing `0`; see the full field list in
   `reference/spurs-women/admin/ADMIN_SYSTEM_DOCUMENTATION.md`). An entry's
   `"playerId"` is used as-is, and `name` is then only a label in the
   dry-run output. Entries without one are resolved by name against
   `players.first_name || ' ' || last_name` case-insensitively, falling back
   to a unique last-name match. If a source only gives a partial name (BBC's
   "A. Sombath" line-ups panel, say) or the name is ambiguous, the script
   errors out listing candidates - add a `"playerId"` to that entry instead
   of fixing the name (see "Data conventions" above).

2. Dry-run it first (the default - nothing is written until you pass
   `--apply`):

   ```bash
   npm run apply-player-stats -- path/to/data.json
   ```

   This resolves every name to a `player_id`, prints one line per player so
   you can eyeball it against the ticket, checks every row against the same
   rules as the admin player stats service (WEB-260: the schema and
   cross-field rules in `src/lib/admin/player-stats-rules.ts`, such as minute
   off not before minute on, cards within range and no null goal tallies)
   and that no player appears twice, refusing to write anything for the
   match if any row fails and naming the player and the problem, warns if
   summed goals don't match
   `matches.spurs_score`, and refuses to run at all if `player_stats` rows
   already exist for that match (pass `--force` to add to them anyway - it
   never overwrites or dedupes, so only do this when you mean to add missing
   rows to a partially-entered match).

3. Once the dry run looks right, add `--apply` to write for real:

   ```bash
   npm run apply-player-stats -- path/to/data.json --apply
   ```

Writes go straight to the production database via
`SUPABASE_SERVICE_ROLE_KEY` (the same credential `src/lib/admin-api.ts` uses
for the admin UI's `/spurs-women/api/admin/*` routes) - not through the admin UI itself,
so its CSRF/auth/rate-limit middleware doesn't apply here. That's an
accepted trade-off for a script only Ellie runs locally with the ticket open
next to it, not a pattern to extend to anything unattended.

Bypassing the admin UI also bypasses its cache invalidation, and past-season
match data caches for 7 days (see `reference/spurs-women/cache/README.md`).
So after a successful `--apply` the script revalidates the production
site's `players` + `matches` tags itself - the same pair the admin UI's
`invalidatePlayerStatsCache` clears - using `CACHE_API_KEY` from
`.env.local` (`SITE_URL` overrides the default `https://www.ellieatwhl.co.uk`).
If the key is missing or the call fails, it warns with the manual command
rather than failing, since the insert has already happened. Any other
one-off direct correction to `player_stats` (outside this script) needs the
same manual revalidation afterwards.

### Applying match stats (WEB-262)

Each match in the ticket with match stats has an `update_match` arguments
block, holding the match id and only the fields being filled, e.g.:

```json
{ "match_id": "bf4eb036-2ead-447c-9305-0f8b7aad4e81", "attendance": 2104,
  "home_possession": 58, "away_possession": 42, "home_total_shots": 15,
  "away_total_shots": 9, "home_shots_on_target": 4, "away_shots_on_target": 5,
  "home_corners": 7, "away_corners": 2 }
```

Apply it in a Claude Code session with the admin MCP server connected
(`spurs-women-admin`, see `reference/spurs-women/mcp/README.md`): ask Claude
to call `update_match` with that block, one call per match. That goes through
the WEB-83 match service, so it validates (possession 0-100, shots on target
not above total). Once every block is applied, ask Claude to call
`refresh_cache` (no arguments clears every cache tag) so the match pages show
the new values. It's one small call per match, so it costs far fewer tokens than
retyping into the admin UI form, which is the alternative. As with player
stats, this is a supervised step; the routine never writes.

### Applying media (WEB-324)

Each match with media findings has a list of `add_media` arguments blocks,
one per link, e.g.:

```json
{ "match_id": "e80e18aa-...", "type": "video-external",
  "url": "https://www.youtube.com/watch?v=...", "title": "Highlights: Man Utd 0-1 Spurs" }
```

As with match stats, ask Claude in a session with the admin MCP server
connected to call `add_media` with each block. It goes through the WEB-83
media service (http(s) links only, so validated). It refuses a url already linked to that match and names the existing
row, so applying a block twice is harmless. `update_media` corrects a stored
link by its id (the `id` on each item in `get_match`'s `media`). Deleting a
wrong link is done in the admin UI. When every link is added, call
`refresh_cache` once (with `tags: ["media"]`, or no arguments to clear
everything) so the match pages show them.

## Cadence

Runs every Monday at 08:00 UTC. Routine:
`https://claude.ai/code/routines/trig_01PFuWYkHULYADSMTRjSQnxz` - see it
there to disable/update the schedule or prompt.

Depends on the claude.ai connectors attached to the routine: **Spurs Women**
(survey and player ids), **Kernel** (research) and **Atlassian** (v2, the
Jira issue). If the Spurs Women connector is missing, the routine posts a
comment on WEB-114 saying so and does nothing else, rather than failing
silently. Connectors are attached in the routine's settings at
`https://claude.ai/code/routines`.
