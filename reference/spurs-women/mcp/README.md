# Spurs Women MCP server

An [MCP (Model Context Protocol)](https://modelcontextprotocol.io) server that lets an AI assistant such as Claude answer questions about Tottenham Hotspur Women from this site's data: fixtures, results, line-ups, player stats, seasons, opponents and grounds. Epic: [WEB-248](https://eleanormatthewman.atlassian.net/browse/WEB-248).

| Endpoint | Who | Tools | Status |
|---|---|---|---|
| `/spurs-women/mcp` | Anyone, no auth | Read only | Live ([WEB-249](https://eleanormatthewman.atlassian.net/browse/WEB-249)) |
| `/spurs-women/mcp/admin` | Ellie only, bearer token | Read and write (no deletes) | Live ([WEB-250](https://eleanormatthewman.atlassian.net/browse/WEB-250), write tools [WEB-251](https://eleanormatthewman.atlassian.net/browse/WEB-251)) |

## Connecting

**Claude Code:**

```bash
claude mcp add --transport http spurs-women https://www.ellieatwhl.co.uk/spurs-women/mcp
```

**claude.ai:** Settings → Connectors → Add custom connector, URL `https://www.ellieatwhl.co.uk/spurs-women/mcp`.

**Locally:** run `npm run dev` and use `http://localhost:3000/spurs-women/mcp`. To browse and call tools by hand, run `npx @modelcontextprotocol/inspector`, then connect it to that URL with the "Streamable HTTP" transport.

### The admin endpoint

`/spurs-women/mcp/admin` needs the `MCP_ADMIN_TOKEN` value as a bearer token. Connect Claude Code with:

```bash
claude mcp add --transport http spurs-women-admin https://www.ellieatwhl.co.uk/spurs-women/mcp/admin \
  --header "Authorization: Bearer <MCP_ADMIN_TOKEN>"
```

Use a Vercel preview URL instead of the domain to test a branch, or `http://localhost:3000/spurs-women/mcp/admin` against `npm run dev` (with the token from `.env.local`). In the MCP Inspector, add the same `Authorization` header. claude.ai custom connectors can't send a static header, so the admin endpoint is Claude Code (or another header-capable client) only, until OAuth lands in [WEB-252](https://eleanormatthewman.atlassian.net/browse/WEB-252).

**`MCP_ADMIN_TOKEN`** is a long random secret (generate one with `openssl rand -base64 48`). The code only references the env var's *name* and reads the value from the server environment at request time. The value itself lives only in Vercel (Production and Preview, marked Sensitive) and in your gitignored `.env.local`. It's never committed. If it's unset or blank in an environment, the endpoint rejects every request there (fail closed).

**Rotating the token** (do this if it might have leaked, e.g. pasted somewhere it shouldn't be):

1. Generate a new value: `openssl rand -base64 48`.
2. Replace `MCP_ADMIN_TOKEN` in Vercel (Project → Settings → Environment Variables) for Production and Preview, and in `.env.local`.
3. Redeploy production (Deployments → latest production → Redeploy). Env var changes only apply to new deployments, so until then the old token still works.
4. Re-add the client: `claude mcp remove spurs-women-admin`, then the `claude mcp add` command above with the new token.

## How it works

- **Hosted inside the Next.js app.** It isn't a separate server. [`src/app/spurs-women/mcp/route.ts`](../../../src/app/spurs-women/mcp/route.ts) uses Vercel's [`mcp-handler`](https://www.npmjs.com/package/mcp-handler) (v2, on the official `@modelcontextprotocol/server` SDK v2). The route deploys with the rest of the site, and each request runs as an ordinary stateless Vercel function call. It serves both the current MCP spec and 2025-era Streamable HTTP clients.
- **Why `/spurs-women/mcp` rather than `/api/...`:** it's Spurs Women-specific, and it's a URL people paste into their AI client, so it sits in the section's own route tree.
  - Route handlers ignore the section layout.
  - The middleware only matches `/spurs-women/admin` and `/spurs-women/profile`, so nothing else under `/spurs-women` applies to it.
  - `robots.ts` disallows it alongside `/api/`.
  - The admin server is at `/spurs-women/mcp/admin`, *not* `/spurs-women/admin/mcp`. The middleware sends any request under `/spurs-women/admin` without a login cookie to the sign-in page, which would block MCP clients: they send a token instead. It isn't under `/api/admin` either, for the same reason: that guard is cookie- and Origin-based.
  - The site's other API routes are Spurs Women-specific too, but still under `/api/` for now. Moving them is tracked in [WEB-255](https://eleanormatthewman.atlassian.net/browse/WEB-255).
- **Why not a standalone stdio server** (a local process Claude Code launches): the data layer relies on Next's `unstable_cache`, which only works inside the Next runtime. A stdio server could only be used on Ellie's machine, and it would have to query Supabase directly, bypassing `src/lib/data/` and its cache.
- **Tools are plain data.** [`src/lib/mcp/read-tools.ts`](../../../src/lib/mcp/read-tools.ts) defines each tool as a name, description, zod input schema and handler. `registerReadTools(server)` registers them all. Keeping them as data means Jest can test them without loading the ESM-only MCP SDK: the SDK is only a type import there, plus the route.
- **Every handler reads through the cached `src/lib/data/` fetchers.** It never queries Supabase directly. Results are trimmed by [`src/lib/mcp/format.ts`](../../../src/lib/mcp/format.ts) to the facts, dropping colours, SVG icons and unused columns, to keep responses small for the model.
- **Results** come from [`src/lib/utils/match-result.ts`](../../../src/lib/utils/match-result.ts) and follow football record-keeping conventions:
  - an unscored fixture has no result (it isn't a 0-0)
  - extra time counts
  - a penalty shootout leaves the match a draw, with the shootout winner reported separately in `shootout_winner`
- **Errors:**
  - Invalid input (bad id format, limit too high) and not-found ids come back as tool errors that explain the problem, so the model can correct itself.
  - Anything unexpected is logged server-side and returned as a generic message, so database or internal details never reach a public client.

## Tools

The `search_*` and `list_*` tools exist to find the ids and slugs the `get_*` tools need. Every list tool is paginated: it returns `total`, `offset`, `limit`, `has_more` and `items`, and `limit` is capped at 50.

| Tool | Input | Returns |
|---|---|---|
| `get_upcoming_matches` | `limit` (≤20, default 5) | Next fixtures |
| `get_previous_matches` | `limit` (≤20, default 5) | Latest results |
| `get_match` | `match_id` | Score, venue, match stats, both line-ups with per-player stats, media links (each with its `id`, for `update_media`) |
| `list_seasons` | none | Season ids, names, match counts |
| `get_season` | `season_id` | W/D/L record and every match |
| `get_season_review` | `season_id` | The written season review |
| `get_season_stats` | none | League stats per season (win %, goals per game, possession…), plus `percentageOfMatchesSiteOwnerAttended` (the % of matches Ellie went to, not crowd size) |
| `search_players` | `query`, paging | Matching players with career Tottenham apps/goals/assists |
| `get_player` | `player_id` | Profile and full club history (every club, not just Tottenham). Each `club_history` entry carries its `history_id`, `team_id` and `on_loan_from_team_id`, which `update_player_history` takes. `retired_on` is set only when she has retired and has no current club |
| `get_player_history` | `player_id`, paging | Match-by-match appearances and stats |
| `get_leaderboard` | `stat` (goals, assists, appearances, yellow_cards, red_cards; default goals), optional `season_id`, `limit` (≤50, default 10) | Players ranked by that stat, all-time or for one season. Ties share a rank, ties at the cut-off are all included, and players on zero are left out. Use this, not `search_players`, for "top scorer" questions |
| `search_teams` | `query`, paging | Matching teams with ids: opponents, Tottenham, and clubs only in players' club histories (WEB-337) |
| `get_team` | `team_id` | The team, its kit (`primary_color`, `secondary_color` and `kit_pattern`, WEB-378) and the all-time head-to-head record (for Tottenham itself: `all_time_record` instead). `search_teams` leaves the kit out |
| `get_matches_v_team` | `team_id`, paging | Every match against that team |
| `search_stadiums` | `query`, paging | Matching grounds (Spurs Women grounds only) with slugs. Also matches sponsored and former names from `stadium_names`, returned as `other_names`. The admin endpoint also has `search_all_stadiums`, which includes the Groundhopper-only grounds (see "Admin-only read tools" below) |
| `get_stadium` | `slug` | Ground details and Tottenham's record there |
| `get_matches_at_stadium` | `slug`, paging | Every match at that ground |
| `get_news` | `limit` (≤10, default 5) | Latest headlines with links |

Match, player and season ids are UUIDs; team ids are integers; grounds use slugs for `get_stadium`. Match results also carry the raw `competition_id` and `stadium_id`, search results for grounds carry the ground's `id`, and `get_match` line-up entries carry `player_stats_id`. The read tools don't need these, but the admin write tools take them as input. An unknown id or slug always comes back as a not-found error, never as an empty result, so the model can tell a typo from "never played there". In match results, `attendance` is the crowd size and `attended_by_site_owner` is whether Ellie was there. `cancelled` is true for a fixture that was called off and never played, so its null score means it will never have a result, not that it's still to come.

To add a read tool, add a `defineTool({...})` entry to `readTools`, with a test in `src/lib/mcp/__tests__/read-tools.test.ts` and a row in the table above. Write the `description` for the model: it's how Claude decides when to call the tool.

## Admin-only read tools

[`src/lib/mcp/admin-read-tools.ts`](../../../src/lib/mcp/admin-read-tools.ts) holds read tools that only the admin route registers (`registerAdminReadTools`), because they read through the admin services with the service-role client rather than the public, cached data layer. The public route never loads the module (the Jest guard in `src/app/spurs-women/mcp/__tests__/routes.test.ts` checks).

| Tool | Input | Returns |
|---|---|---|
| `search_all_stadiums` | `query`, paging | Every matching ground, Spurs Women and Groundhopper-only alike ([WEB-370](https://eleanormatthewman.atlassian.net/browse/WEB-370)): `id`, `name`, `slug`, `city`, `country`, `spurs_women`, `other_names`, and `name_history` (every `stadium_names` row with its `name_id`, `valid_from`, `valid_to` and `is_primary`, which `update_stadium_name` takes), matched like `search_stadiums`. It reads uncached through `findAllStadiums` (`src/lib/admin/services/stadia.ts`), so a ground or name created earlier in the session shows up, and a session can tell a ground that's missing from one that's only Groundhopper-only before calling `create_stadium`. `get_stadium` still only works for Spurs Women grounds |

## Write tools (admin endpoint only)

[`src/lib/mcp/write-tools.ts`](../../../src/lib/mcp/write-tools.ts) defines these, and only the admin route registers them (`registerWriteTools`), alongside the read tools. They let Ellie say things like "add Saturday's result, 2-1 v Arsenal" from Claude.

| Tool | Input | Does |
|---|---|---|
| `create_match` | `season_id`, `competition_id`, `date`, `is_home_match`, `opponent_team_id`, plus optional kick-off, ground, notes, `cancelled`, scores and match stats | Adds a fixture or result. Tottenham's team id is looked up (`is_tottenham`), and home/away come from `is_home_match` via `buildMatchPayload` |
| `update_match` | `match_id` plus any match field | Changes only the fields passed (`null` clears one). Changing the opponent or home/away needs `is_home_match` and `opponent_team_id` together |
| `set_match_score` | `match_id`, `spurs_score`, `opponent_score`, optional extra-time and penalty scores | Sets all six score fields at once. Extra time or penalties left out are cleared to `null`, so a corrected score can't keep a stale shootout |
| `add_player_stats` | `player_id`, `match_id`, optional `team_id` and stats | One player's appearance in one match. For a new appearance, `team_id` defaults to Tottenham. If she already has a row for that match, it's corrected through the update service instead: only the fields passed change, and her stored team is kept unless `team_id` is given |
| `update_player_stats` | `player_stats_id` (from `get_match` line-ups) plus any stat | Changes only the fields passed |
| `create_player` / `update_player` | `last_name` (required on create) plus profile fields, including `retired_on`; `player_id` to update | Player profile. Squad numbers and club spells are player history (`add_player_history`). Setting `retired_on` while she has a spell running past it returns a warning |
| `add_player_history` | `player_id`, `team_id`, `joined_on`, optional `left_on`, `squad_number`, `on_loan_from_team_id` | One spell at a club in her club history ([WEB-337](https://eleanormatthewman.atlassian.net/browse/WEB-337)): Tottenham or any other club, before or after Spurs, or a loan (`team_id` the club she went to, `on_loan_from_team_id` her parent club). One row per spell, split where her squad number changed. An open spell (no `left_on`) becomes her current club. Refuses a spell at the same club from the same `joined_on`, naming the existing row: `findPlayerHistoryIds` reads uncached, like `findPlayerStatsId`, since `get_player` can lag behind MCP writes. Returns a warning if she has retired and the spell runs past that date. Research and date rules for club history: [`club-history-research.md`](../club-history-research.md) |
| `update_player_history` | `history_id` (from `get_player`'s `club_history`) plus any spell field | Changes only the fields passed. `null` clears `left_on`, `squad_number` or `on_loan_from_team_id`. The spell can't be moved to another player |
| `create_team` / `update_team` | `name` (required on create), optional `short_name`, colours and `kit_pattern` (`plain`, `stripes`, `hoops`, `halves`, `sleeves`, `sash`, `centre_band`, `centre_stripe` or `chest_band`, [WEB-378](https://eleanormatthewman.atlassian.net/browse/WEB-378), [WEB-381](https://eleanormatthewman.atlassian.net/browse/WEB-381)); `team_id` to update | A new opponent or a club a player has played for, or a correction to one ([WEB-339](https://eleanormatthewman.atlassian.net/browse/WEB-339)). On update only the fields passed change, and `null` clears the short name or a colour. `is_tottenham` deliberately isn't accepted by either. The service trims the names. Since a team's name and colours are embedded in match, player and ground reads, follow it with `refresh_cache` for `teams`, `matches`, `players` and `stadiums`. A team only shows on the site's Teams page once it has a match against Tottenham |
| `create_stadium` / `update_stadium` | `name` (required on create) and `slug` plus optional `city`, `country`, `address_line_1`, `postcode`, `latitude`, `longitude`, `capacity`, `opened_date`, `closed_date`, `home_team_id`, `wikidata_qid`, `spurs_women`; `stadium_id` to update | A new ground, or a correction to one (coordinates, capacity, address and so on), through `createStadium`/`updateStadium` ([WEB-370](https://eleanormatthewman.atlassian.net/browse/WEB-370)). Left out on create, the slug is made from the name by the same `slugify` as the admin form ([WEB-371](https://eleanormatthewman.atlassian.net/browse/WEB-371)); pass one when that slug is taken, which the service refuses on the unique constraint. The service checks the slug format, coordinate ranges, capacity, Q-id format and that a ground didn't close before it opened. `create_stadium` saves `spurs_women: false` unless told otherwise, and its description says to leave it: the ground stays Groundhopper-only until a match is saved there, when the WEB-224 trigger promotes it, so no ground with no matches shows on the stadium pages. On update only the fields passed change, and the service still refuses to un-tick `spurs_women` on a ground with matches, cancelled ones included. Only that change is checked, so a Groundhopper-only ground with cancelled fixtures can still be corrected. Search with `search_all_stadiums` first, add sponsor or former names afterwards with `add_stadium_name`, and follow with `refresh_cache` for `stadiums` and `matches`. Coordinates and Q-ids are the caller's research: the tools look nothing up |
| `add_stadium_name` / `update_stadium_name` | `stadium_id`, `name`, `valid_from`, optional `valid_to`, `is_primary`; `name_id` (from `search_all_stadiums`' `name_history`) to update | A new (e.g. sponsored) name for an existing ground, or a correction to one through `updateStadiumName` ([WEB-370](https://eleanormatthewman.atlassian.net/browse/WEB-370)), such as setting the old name's `valid_to` when a new one takes over. On update only the fields passed change, `null` clears `valid_to`, and the name can't be moved to another ground. The service refuses a `valid_to` before `valid_from`, and dates that overlap another name of the same ground, since `matches_with_stadium` would then list each match there twice. Both dates count as in use, so end the old name the day before the new one starts, and do that first. Follow with `refresh_cache` for `stadium-names`, `stadiums` and `matches` |
| `add_media` | `match_id`, `type` (`article`, `social media` or `video-external`), `url`, optional `title`, `caption`, `sort_order` | Links an article, social post or video to a match ([WEB-324](https://eleanormatthewman.atlassian.net/browse/WEB-324)). Refuses a url already linked to that match, naming the existing row: `findMediaIdsByUrl` reads uncached with the service-role client, like `findPlayerStatsId`. Photos and photo albums aren't accepted, since they come from the admin upload flow |
| `update_media` | `media_id` (from `get_match` media) plus any media field | Changes only the fields passed. Refuses a photo or photo album row (`findMediaRow`), and a new url or match that would duplicate another row's link |
| `refresh_cache` | optional `tags` (any of `CACHE_TAGS`); default every tag | Clears the site's cached data ([WEB-330](https://eleanormatthewman.atlassian.net/browse/WEB-330)) by posting the tags to the site's own `/api/cache/revalidate` with `CACHE_API_KEY` (`src/lib/mcp/revalidate-site.ts`), not by calling `revalidateTag` itself (see the WEB-329 note below). Production posts to `SITE_URL`, a preview to its own `VERCEL_URL` (with `VERCEL_AUTOMATION_BYPASS_SECRET` as the deployment protection bypass; it isn't enabled on this project, so on a preview the tool gets a 401 and fails), local dev to `localhost`. Redirects are refused, since one would drop the key. Call it once after a batch of writes, such as all of a research ticket's media links, so the pages show them without waiting for the cache to expire. Writes nothing to the database |

How they work:

- **Every tool calls a WEB-83 admin service** (`src/lib/admin/services/`), never Supabase directly. So an MCP write gets exactly the same zod validation and match score rules as a save from the admin UI. **Known gap:** the services' own cache invalidation has no effect when called from an MCP tool, so the site keeps serving cached data after an MCP write until the cache expires ([WEB-329](https://eleanormatthewman.atlassian.net/browse/WEB-329); reading the whole streamed reply inside the route didn't fix it). Until that's fixed, call `refresh_cache` once after a batch of writes. The tools' own input schemas only describe the shape to the model (types, field meanings); the services own the real rules, so the two can't drift apart.
- **Blank is `null`, never `0`.** A score or stat that's left out or passed as `null` is saved as `null` (`create_match` goes through `buildMatchPayload`). Leaving a stat out of `add_player_stats` doesn't send it: on a new row the database default applies (null, or 0 for the goals/assists/cards tallies), and on an existing row the stored value is kept.
- **Errors come back to the model as tool errors ending "Nothing was saved."** This covers invalid input, a broken score rule (for example extra time after a decisive 90 minutes) and an unknown id. The services validate before writing and each write is a single statement, so there are no partial writes. Non-blocking warnings (such as penalties without extra time) come back in `warnings` on success. Unexpected failures are logged and returned as a generic message.
- **Why `add_player_stats` looks the row up first.** The `player_stats` create service is an upsert on (player, match), as the admin UI needs. An upsert only checks the fields it's given, though, and the Tottenham default would move an opponent's player to Spurs. So the tool calls `findPlayerStatsId` (a service, read uncached with the service-role client so it sees a row saved moments ago) and sends an existing row through `updatePlayerStats`, which checks the merged row.
- **No delete tools.** Deletes stay in the admin UI.
- **Descriptions tell Claude to read first**: look ids up with the `search_*`/`list_*` tools, check the existing record with a `get_*` tool, and check for a duplicate before creating. The server's `instructions` also tell it to confirm with the user before writing anything they didn't ask for.
- **Annotations:** every write tool has `readOnlyHint: false`. Tools that can overwrite existing data (`update_*`, including `update_media`, `set_match_score`, `add_player_stats`) also have `destructiveHint: true`, so clients can ask for confirmation.

To add a write tool, add it to `writeTools` and have it call a service (add the service first if the table hasn't got one), with tests in `src/lib/mcp/__tests__/write-tools.test.ts` and a row in the table above.

## Security

- **The public endpoint has no auth by design.** It exposes only what the public fan site already shows. Neither the `/api/admin` nor the `/spurs-women/admin` middleware guard (`src/lib/supabase/middleware.ts`) applies to it.
- **`read-tools.ts` and `/spurs-women/mcp` must never import `supabaseAdmin` or any write-capable code.** They use the anon-key client through the data layer, so RLS applies. Write tools live in `write-tools.ts`, and admin-only read tools in `admin-read-tools.ts`; only the admin route imports either. Two Jest guards cover this. `read-tools.test.ts` asserts every read tool name starts with `get_`, `list_` or `search_`. [`src/app/spurs-women/mcp/__tests__/routes.test.ts`](../../../src/app/spurs-women/mcp/__tests__/routes.test.ts) loads both real route modules and asserts that the public one never loads `write-tools`, `admin-read-tools`, the admin services or `supabaseAdmin` (`@/lib/admin-api`), lists only read tools and doesn't offer `search_all_stadiums`, while the admin one lists the read tools plus every admin-only read tool and write tool.
- **The admin endpoint does its own auth.** [`src/app/spurs-women/mcp/admin/route.ts`](../../../src/app/spurs-women/mcp/admin/route.ts) is outside both admin middleware guards, so nothing upstream protects it. Every request goes through `isAuthorizedAdminRequest` ([`src/lib/mcp/admin-auth.ts`](../../../src/lib/mcp/admin-auth.ts)) before reaching the MCP handler:
  - The token is compared in constant time: both sides are SHA-256 hashed, then compared with `crypto.timingSafeEqual`, so neither the content nor the length leaks through timing.
  - A missing token, a wrong token and an unset env var all get the same `401 {"error":"Unauthorized"}` with a `WWW-Authenticate: Bearer` header, so a caller can't tell which.
  - It's rate-limited to 120 requests per minute per IP (`routeKey: 'mcp-admin'`, the same budget as `/api/admin/*`). The limit is checked *before* auth, so token guessing is throttled too.
  - Its write tools reach `supabaseAdmin` (the service role key, which bypasses RLS) through the admin services, so this bearer check is the only thing between the internet and that key. Its shared read tools still use the anon-key data layer; `search_all_stadiums` reads with the service-role client through `findAllStadiums`, like the write tools' uncached lookups.
- **No CSP changes are needed.** MCP calls are server-to-server, not made from a browser page.

## Protecting the free-plan quotas

Vercel Hobby and Supabase Free hard-cap usage rather than billing for overages, and `/spurs-women/mcp` shares those quotas with the whole site. A bot hammering it wouldn't cost money, but it could take the site offline until the quota resets (Vercel Hobby: up to 30 days). The defences:

1. **Caching.** Every tool reads through the data layer's `unstable_cache`, so repeat questions are served without touching Supabase.
2. **Rate limit.** 60 requests per minute per IP (`rateLimitResponse`, `routeKey: 'mcp-public'`). It's looser than the news proxies' 30/min, because one question can fan out into several tool calls. It's in-memory and per-instance, so it's best-effort only (see `src/lib/rate-limit.ts`).
3. **Bounded responses.** Page sizes are capped, news snippets are truncated, and there's no "dump the whole table" tool.
4. **Backstop, if abuse appears:** add a Vercel Firewall rate-limit rule for `/spurs-women/mcp` (Project → Firewall → Add rule; available on Hobby). It's enforced at the edge across all instances, unlike the in-memory limiter. Check Vercel → Usage and Supabase → Usage regularly after launch.

## Testing

- **Unit:** `npx jest src/lib/mcp src/app/spurs-women/mcp src/lib/utils/__tests__/match-result.test.ts` covers every read tool handler (with the data layer mocked), `search_all_stadiums` (with the admin services mocked), every write tool (with the admin services mocked, including blank-as-null and error mapping), validation, pagination, the read-only and public-route guards, and the admin bearer check (including fail-closed and the constant-time comparison).
- **E2E:** `npx playwright test tests/spurs-women/mcp.spec.ts` covers `initialize`, `tools/list` and a real tool call on the public endpoint, and the admin endpoint's 401 for a missing or wrong token. When `MCP_ADMIN_TOKEN` is set in `.env.local`, it also checks that the admin `tools/list` includes the write tools (skipped in CI, where the token isn't set). It runs in the chromium project only, because it's HTTP-only.
- **Manually:** use the MCP Inspector (see Connecting), or `claude mcp add` against a Vercel preview URL and ask real questions.
