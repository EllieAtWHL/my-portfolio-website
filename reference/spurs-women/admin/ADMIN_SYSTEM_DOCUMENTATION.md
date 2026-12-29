# Admin System Documentation

## Overview

The admin system provides a web-based interface for managing Spurs Women's football data in the Supabase database. It includes a React-based UI at `/spurs-women/admin` and a set of API routes for CRUD operations on various data entities.

## Architecture

### Components

1. **Admin UI** (`src/app/spurs-women/admin/page.tsx`)
   - Tabbed single-page interface; `page.tsx` itself is a composition root (402 lines as of WEB-149) that wires hooks to components, not where the logic lives — it was cut further, from ~870 lines, by WEB-127's extraction of the per-tab panels below
   - Per-tab JSX lives in `src/components/spurs-women/admin/panels/{MatchesTabPanel,TeamsTabPanel,PlayersTabPanel,StadiumsTabPanel}.tsx` (WEB-127), each composing that tab's table, related-record modals, and form modal
   - Per-entity state and CRUD logic live in hooks under `src/hooks/admin/` (`useMatchesAdmin`, `useTeamsAdmin`, `usePlayersAdmin`, `useStadiumsAdmin`, plus `usePlayerStatsModal` for the player-stats modal shared between the matches and players tabs, and `usePhotoUploadModal` for the mobile photo-album upload flow added in WEB-149)
   - Presentational pieces live under `src/components/spurs-women/admin/`: `TabNav`, `Pagination`, entity tables in `tables/` (built on a shared `DataTable`), and related-record modals in `modals/` (built on a shared `FormModal`, including `PhotoUploadModal` — see `reference/photo-gallery/README.md`) — see "Frontend Component Architecture" below
   - Authentication via Supabase Auth
   - Pagination for data tables, via the generic `useSearchPagination` hook

2. **API Routes** (`src/app/spurs-women/api/admin/*/route.ts`)
   - Next.js API routes for server-side operations
   - Authentication and authorization checks
   - Supabase service role client for admin operations (bypasses RLS)
   - In the entity routes, every `POST`/`PUT`/`DELETE` is a one-line wrapper (`adminWriteRoute`) around an admin write service; only the `GET`s query Supabase in the route itself. The photo-upload routes validate their own payloads by hand (see "Photo Upload API"), and the cache route takes no body

3. **Admin write services** (`src/lib/admin/services/`, WEB-83)
   - One validated code path per entity for create/update/delete, shared by the API routes and the admin MCP write tools (WEB-251) - see "Input validation" below

4. **Utilities**
   - `src/lib/admin-api.ts` - Supabase admin client and error handling
   - `src/lib/api-client.ts` - Generic API call functions

### Frontend Component Architecture

`page.tsx` was originally a single ~3,100-line file (types, all state, all CRUD handlers, and all JSX in one component). It was decomposed into:

- **Types** — `src/types/spurs-women-admin.ts` (shared entity interfaces)
- **Generic hooks** — `src/hooks/useSearchPagination.ts` (search + pagination over any list)
- **Per-entity hooks** — `src/hooks/admin/{useMatchesAdmin,useTeamsAdmin,usePlayersAdmin,useStadiumsAdmin}.ts`, each owning that entity's list state, edit-mode state, and CRUD handlers. `usePlayerStatsModal.ts` is a separate hook because the player-stats modal is opened from *both* the matches and players tabs — it's wired with setters from both `useMatchesAdmin` and `usePlayersAdmin`, which is the trickiest piece of cross-hook wiring on the page (see the "adds player stats to a player" test in `page.test.tsx`, which specifically exercises this wiring). `usePhotoUploadModal.ts` (WEB-149) similarly owns the mobile photo-album upload modal's state, used from the matches tab.
- **Per-tab panels** — `src/components/spurs-women/admin/panels/{MatchesTabPanel,TeamsTabPanel,PlayersTabPanel,StadiumsTabPanel}.tsx` (WEB-127), each composing that tab's table/modals from the props `page.tsx` passes down, so `page.tsx` itself only wires hooks to panels rather than rendering tab JSX directly.
- **Entity tables** — `src/components/spurs-women/admin/tables/{MatchesTable,TeamsTable,PlayersTable,StadiumsTable}.tsx`, each a thin column-definition wrapper around a shared `DataTable.tsx`.
- **Related-record modals** — `src/components/spurs-women/admin/modals/{MediaModal,PlayerStatsModal,PlayerHistoryModal,StadiumNameModal,PhotoUploadModal}.tsx`, each a thin fields-only wrapper around a shared `FormModal.tsx` (handles the overlay/card/title/error-banner/footer-buttons chrome), except `PhotoUploadModal` (WEB-149) which has its own upload-progress UI.
- **Nav/pagination** — `TabNav.tsx`, `Pagination.tsx`.

**`RelatedList.tsx` is deliberately *not* built on `DataTable`**: it renders the Media/Player Stats/Player History/Stadium Name lists inside a match/player/stadium's "Related Records" tab, needs an optional `render` with a `record[key] ?? '-'` fallback that `DataTable` intentionally doesn't support, and has its own header and empty-state chrome. Don't merge the two. Full reasoning: decision [0013](https://github.com/EllieAtWHL/my-portfolio-website/blob/main/reference/decisions/0013-relatedlist-not-merged-into-datatable.md). It has its own test file (`__tests__/RelatedList.test.tsx`, WEB-169) on top of the indirect coverage via `page.test.tsx`.


## Authentication & Authorization

### Authentication
- Uses Supabase Auth for user authentication (Google OAuth)
- User must be logged in to access admin features
- Session managed via cookies

### Sign-in flow
Signing in brings you back to the page you were trying to reach (WEB-322):

1. A signed-out request to `/spurs-women/admin/*` or `/spurs-women/profile/*` is redirected by `updateSession` to `/spurs-women/login?next=<original path and query>`. `next` is left off when it would just be the profile, which is the default.
2. The login page passes `next` to Google OAuth through the `redirectTo` URL, `/spurs-women/auth/callback?next=…`.
3. That route handler (`src/app/spurs-women/auth/callback/route.ts`) exchanges the OAuth `code` for a session on the server, which sets the auth cookies, then redirects to `next`. If there's no code or the exchange fails, it goes back to the login page with `?error=auth_callback_failed`, keeping `next`.

`next` is user-controlled, so every step runs it through `safeNextPath` (`src/lib/supabase/auth-redirect.ts`): anything that isn't a path on this site (`//host`, `/\host`, `https://…`), or that points back into the login flow, becomes `/spurs-women/profile`. The callback also sends a relative `Location`, because under `next start` `request.url` carries the server's listening hostname rather than the `Host` the browser used.

**Supabase dashboard:** the callback URL must be in Authentication → URL Configuration → Redirect URLs for every host sign-in is used on (production, Vercel previews, localhost). If it isn't, Supabase silently sends people to the project's Site URL instead.

### Authorization
- Admin access restricted to a single email address
- Configured via `ADMIN_EMAIL` environment variable. It's server-only (no `NEXT_PUBLIC_` prefix), so any check against it must run on the server: the profile page is a server component for that reason
- Enforced centrally for every `/spurs-women/api/admin/*` request in `src/lib/supabase/middleware.ts#updateSession` - not per-route-handler. Individual route handlers under `src/app/spurs-women/api/admin/*/route.ts` don't check auth themselves; they can assume the request already passed the check below and just call the shared `supabaseAdmin` client from `@/lib/admin-api`. This was previously duplicated in every route handler (~30+ copies of the same block), which is exactly how two routes shipped without it before WEB-70 - centralizing it means a new admin route can't ship unprotected by omission.

```typescript
if (!user) {
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
}

const adminEmail = process.env.ADMIN_EMAIL;
if (!adminEmail || user.email !== adminEmail) {
  return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
}
```

### CSRF protection

Also enforced in `updateSession` for the same `/spurs-women/api/admin/*` requests: non-GET/HEAD requests are rejected unless their `Origin` header matches the app's own origin. These routes authenticate via cookies, which browsers attach automatically even to cross-site requests, so this Origin check is what actually blocks cross-site form/fetch forgery - the `ADMIN_EMAIL` check alone doesn't, since a forged request would carry the legitimate admin's cookies.

### Rate limiting

`/spurs-women/api/admin/*` requests are also capped (120 requests/minute per IP, see `src/lib/rate-limit.ts`) purely to stop a runaway script or buggy client-side loop from hammering the database - generous enough not to affect normal single-admin usage. It's an in-memory, per-instance, best-effort limiter (no Redis/KV in this app's infra), so it resets on cold start rather than being globally consistent.

## Data Entities

The admin system manages the following entities (field lists below cover what
the admin UI reads/writes; for the full authoritative schema - every column,
constraint, and index, not just the ones the admin UI touches - see
`supabase/migrations/`, in particular the `baseline_schema` migration):

### Match
- **Table**: `matches`
- **Fields**:
  - `id` (string, UUID)
  - `season_id` (string, UUID)
  - `competition_id` (string, UUID)
  - `date` (string, date)
  - `kickoff_time` (string, time)
  - `is_home_match` (boolean)
  - `spurs_score` (number, nullable)
  - `opponent_score` (number, nullable)
  - `spurs_score_aet` (number, nullable)
  - `opponent_score_aet` (number, nullable)
  - `spurs_score_pens` (number, nullable)
  - `opponent_score_pens` (number, nullable)
  - `stadium_id` (string, UUID)
  - `stadium_display_name` (string, nullable)
  - `attended` (boolean)
  - `cancelled` (boolean, default `false`): called off and never played (WEB-117)
  - `attendance` (number, nullable)
  - `notes` (string, nullable)
  - `home_team_id` (number)
  - `away_team_id` (number)
  - `home_possession` / `away_possession` (number, nullable)
  - `home_total_shots` / `away_total_shots` (number, nullable)
  - `home_shots_on_target` / `away_shots_on_target` (number, nullable)
  - `home_corners` / `away_corners` (number, nullable)

  Blank score/stat fields must be saved as `null`, not `0` (a blank field and a genuine 0 mean different things — e.g. `matches.ts` uses `spurs_score is null` to detect upcoming/unscored fixtures). The admin match form builds its API payload with `buildMatchPayload` in `src/lib/admin-match-payload.ts` (reuse it rather than constructing the payload inline), and since WEB-83 the match service also stores any blank value as `null` server-side, whoever sends it (see "Input validation").

  A **cancelled** fixture (`cancelled = true`, e.g. the 2019/20 fixtures left when the season was curtailed) also has null scores, but unlike an unplayed one it will never get any. Its scores, match stats and attendance must stay null: the match service refuses anything else, and the `matches_cancelled_has_no_result` check constraint enforces the same in the database. Match cards and the match header show "v" with a "Cancelled" label in place of the score (`getScoreline` in `src/lib/utils/match-result.ts`). Nobody played in one, so it can't have `player_stats` rows either, and a match that has them can't be marked cancelled (two database triggers, so every write path is covered). The reason goes in `notes`. Cancelled fixtures don't count towards a season's, team's or ground's match count (`fetchColumnCounts` in `generic-fetchers.ts`) and don't make a Groundhopper-only ground a Spurs Women one (the WEB-224 trigger skips them). The upcoming-matches widget leaves them out (`getUpcomingMatches`, filtered after the query), and results, season stats and the research jobs skip them like any match with no score. A postponed match that was played later isn't cancelled: record it on the date it was played.

### Media
- **Table**: `media`
- **Fields**:
  - `id` (string, UUID)
  - `match_id` (string, UUID)
  - `type` (enum: 'photo' | 'photo album' | 'article' | 'social media' | 'video-external')
  - `title` (string, nullable)
  - `url` (string)
  - `caption` (string, nullable)
  - `sort_order` (number)

### Team
- **Table**: `teams`
- **Fields**:
  - `id` (number)
  - `name` (string)
  - `short_name` (string)
  - `is_tottenham` (boolean)
  - `primary_color` (string, nullable)
  - `secondary_color` (string, nullable)
  - `kit_pattern` (string, default `plain`): one of `plain`, `stripes`, `hoops`, `halves`, `sleeves` (contrasting sleeves), `sash`, `centre_band` (one broad vertical panel), `centre_stripe` (one narrow vertical stripe) or `chest_band` (one horizontal band across the chest), enforced by the `teams_kit_pattern_check` constraint. Drawn on the team's shirt icon in the secondary colour over the primary ([WEB-378](https://eleanormatthewman.atlassian.net/browse/WEB-378), [WEB-381](https://eleanormatthewman.atlassian.net/browse/WEB-381)). Set in the admin Team form's Kit Pattern select or with the admin MCP `create_team`/`update_team`; the teams service refuses any other value with a 400. The allowed list lives in `src/lib/utils/kit-patterns.ts`
- **Choosing a team's colours and kit** ([WEB-69](https://eleanormatthewman.atlassian.net/browse/WEB-69)):
  - Describe the club's current **home** kit. The site has no away kits, and no crests either: club badges are official branding, which this unofficial fan site doesn't use.
  - `primary_color` is the shirt's main colour, filling the shirt icon, the team pill and the match stat bars. `secondary_color` is its main contrasting colour (stripes, sleeves, trim), used for the kit pattern, the pill text and the second half of the Teams page side stripe.
  - Pick values from the admin colour picker (a Tailwind name like `red-600`, or `white`/`black`). Anything else isn't in `getTeamColor`'s map (`src/lib/utils/team-colors.ts`) and quietly draws the default grey. The one deliberate exception is `gray` / `white`, the marker for "colours not found yet": leave a team on it rather than guess, so it's easy to spot and revisit (Linderud-Grei, Shanghai Shengli and Union TSV Kirchberg, as of WEB-69). For a club's red, `red-600` is the usual choice, and `red-700` for a darker one. For navy, use `blue-900`.
  - Set `kit_pattern` only when the pattern is what people recognise the kit by (Sunderland's stripes, Arsenal's white sleeves). Otherwise leave it `plain`.
  - You don't need to check contrast by hand. A team pill falls back to white or black text when the secondary colour doesn't reach 4.5:1 on the primary (`teamPillTextColor`). When both teams' primaries clash in the match stat bars (e.g. both in white), the away team's bar switches to its secondary colour (`matchBarColors`).

### Player
- **Table**: `players`
- **Fields**:
  - `id` (string, UUID)
  - `first_name` (string)
  - `last_name` (string)
  - `date_of_birth` (string, nullable)
  - `nationality` (string, nullable)
  - `position` (string, nullable)
  - `height_cm` (number, nullable)
  - `weight_kg` (number, nullable)
  - `profile_image_url` (string, nullable)
  - `legacy_number` (number, nullable, unique) - permanent number assigned by the club to every player on their competitive debut; distinct from `squad_number` below, and unlike it lives directly on this table since it never changes and isn't tied to a team stint. Populated manually via the admin form (see `WEB-144` in Jira) - not derived from other data.
  - `retired_on` (string, date, nullable) - the date she retired from playing (`WEB-165`). The site shows "Retired" (instead of "No club found" or a dash) once the date has passed, but only while she has no current club: a current club from `player_history` always wins (`isRetired` in `src/lib/utils/player-status.ts`). So close her last spell's `left_on` when you set this, and clear it if she comes out of retirement. Why a column and not a history row: decision [0015](../../decisions/0015-player-retirement-as-a-players-column.md).
  - `created_at` (string, timestamp)
  - `updated_at` (string, timestamp)
  - Note: `squad_number` is **not** a column here - it lives on `player_history` (per team_id stint, since it can change) and is resolved via the `getSquadNumberFromHistory` helper in `src/lib/data/players.ts`. The `Player`/`PlayerWithStats` TypeScript types include `squad_number` because it's merged on after the fetch, not because the underlying table has it.
  - Note: there is no `active` column on this table (investigated as part of `WEB-156`) - "is this player on Tottenham's current squad" is entirely derived from `player_history.left_on` via `getCurrentClubFromHistory`/`getSquadNumberFromHistory`/`fetchPlayersForTeamFromDB`, the same way `squad_number` is.

### Player Stats
- **Table**: `player_stats`
- **Fields**:
  - `id` (string, UUID)
  - `player_id` (string, UUID)
  - `match_id` (string, UUID)
  - `team_id` (number)
  - `started` (boolean)
  - `captain` (boolean)
  - `was_substitute` (boolean)
  - `was_unused_substitute` (boolean)
  - `minute_on` (number, nullable)
  - `minute_off` (number, nullable)
  - `minutes_played` (number)
  - `goals` (number)
  - `assists` (number)
  - `yellow_cards` (number)
  - `red_cards` (number)
  - `clean_sheet` (boolean, nullable)
  - `saves` (number, nullable)
  - `shots` (number, nullable)
  - `shots_on_target` (number, nullable)
  - `passes_completed` (number, nullable)
  - `passes_attempted` (number, nullable)
  - `tackles` (number, nullable)
  - `interceptions` (number, nullable)
  - `clearances` (number, nullable)
  - `fouls_committed` (number, nullable)
  - `fouls_won` (number, nullable)
  - `offsides` (number, nullable)
  - `player_rating` (number, nullable)
  - `player_of_the_match` (boolean)

### Player History
- **Table**: `player_history`
- **Fields**:
  - `id` (string, UUID)
  - `player_id` (string, UUID)
  - `team_id` (number)
  - `joined_on` (string, nullable)
  - `left_on` (string, nullable)
  - `squad_number` (number, nullable)
  - `on_loan_from_team_id` (number, nullable) - the parent club this stint was loaned from, if any (`WEB-156`). A row is a loan iff this is non-null; loan direction relative to Tottenham is derived from this plus `team_id` rather than stored as a separate column (`team_id` = Tottenham → inbound loan to Spurs; `on_loan_from_team_id` = Tottenham with a different `team_id` → outbound loan from Spurs). Replaces the previous plain `is_loan` boolean, which had no direction info.
  - A row can be for any club, not just Tottenham: her whole senior career is recorded, before and after Spurs (`WEB-337`). The player page lists every row as her club history, and her current club is the most recently joined row with no `left_on` (`getCurrentClubFromHistory`), so earlier spells with a `left_on` don't change it. One row per spell, and a new row when her squad number changes within a spell (`WEB-335`).
  - Clubs that are only here, with no match against Tottenham, stay off the `/spurs-women/teams` grid (it lists teams with at least one match). Their own team page still works, linked from the player page, and says Tottenham haven't played them. No `teams` column marks them; the match count is the test. The admin team dropdowns and the MCP `search_teams` list every team.
  - The admin MCP can add and correct rows with `add_player_history` / `update_player_history`, through the same player-history service as the admin UI (see `reference/spurs-women/mcp/README.md`).

### Stadium
- **Table**: `stadia` (note: plural table name)
- **Fields**:
  - `id` (string, UUID)
  - `name` (string)
  - `slug` (string, unique, lowercase letters, numbers and single hyphens) - the `/spurs-women/stadiums/[stadiumSlug]` URL, so it never changes once set: a renamed or sponsored ground gets a `stadium_names` row instead. Made from the name by `slugify` (`src/lib/utils/slug.ts`), which the admin form (filling it in while a new ground is added, until it's edited by hand) and the Groundhopper import share (`WEB-371`)
  - `city` (string, nullable)
  - `country` (string, nullable)
  - `capacity` (number, nullable)
  - `opened_date` (string, nullable)
  - `address_line_1` (string, nullable)
  - `postcode` (string, nullable)
  - `latitude` (number, nullable)
  - `longitude` (number, nullable)
  - `home_team_id` (number, nullable)
  - `spurs_women` (boolean, default `true`) - whether the ground belongs on the Spurs Women pages (stadiums list, detail pages, team grounds). `false` for grounds imported only for the Groundhopper game (WEB-222). A database trigger on `matches` (`matches_promote_stadium_to_spurs_women`) flips it to `true` whenever a match is saved at that ground, however the match is written. Added in WEB-224
  - `wikidata_qid` (string, nullable, unique when set, bare `Q123` form enforced by a check constraint) - the Wikidata item the row was imported from or matched to by the Groundhopper stadium import, so re-running the import never duplicates. Added in WEB-224

### Stadium Name
- **Table**: `stadium_names`
- **Fields**:
  - `id` (string, UUID)
  - `stadium_id` (string, UUID)
  - `name` (string)
  - `valid_from` (string, nullable)
  - `valid_to` (string, nullable)

## API Routes

The centralized middleware described above protects every `/spurs-women/api/admin/*` route for every method, including `GET` - there are no unauthenticated admin endpoints. (An earlier version of this doc described several `GET` routes, e.g. teams/players/stadiums, as not requiring authentication because they're used to populate dropdowns; that stopped being true once auth was centralized in `updateSession` - it now runs before any route handler, regardless of method.)

All entity routes below also implement `PUT` (update by `id`) and `DELETE` (delete by `id`), both requiring authentication and admin authorization, except Seasons/Competitions (read-only, see bottom).

### Filtering a related-records GET

The `GET`s behind a record's "Related Records" tab take an optional id filter, so opening a stadium, player or match fetches only that record's rows rather than the whole table (WEB-380):

| Endpoint | Filter parameters |
| --- | --- |
| `/spurs-women/api/admin/stadium-names` | `stadium_id` |
| `/spurs-women/api/admin/player-stats` | `player_id`, `match_id` |
| `/spurs-women/api/admin/player-history` | `player_id` |
| `/spurs-women/api/admin/media` | `match_id` |

- Without a filter parameter the `GET` returns the whole table, as before. The page's initial load still needs the whole of `stadium-names` to resolve match stadium names.
- Each filter must be a single uuid. A blank, malformed or repeated one gets a 400 `{ error: '<param> must be a single valid id', code: 'VALIDATION_ERROR' }` instead of the whole table. Other query parameters are ignored.
- The filters are applied with `.match(...)` before the ordering, and the filtered `player_stats` / `player_history` / `media` selects still go through `fetchAllPaginated` with the `id` tiebreaker, because one player's career stats keep growing too (WEB-167/168).
- `parseIdFilters` in `src/lib/admin/services/route-handler.ts` reads and validates them. The hooks pass them through `callAdminApi`'s `query` argument (see "Utility Functions"), and don't filter in the browser.

### Input validation

Since WEB-83, every `POST`/`PUT`/`DELETE` body is validated before anything is written. The route handlers are thin wrappers (`adminWriteRoute` in `src/lib/admin/services/route-handler.ts`) around service functions in `src/lib/admin/services/` - `createMatch`, `updateMatch`, `deleteMatch`, and the same three for players, teams, stadia, stadium names, media, player history and player stats (plus uncached lookups for the MCP tools: `findPlayerStatsId`, a player's stats row for a match, used by `add_player_stats`; and, since WEB-324, `findMediaIdsByUrl` and `findMediaRow`, which `add_media` and `update_media` use to refuse a duplicate link and to leave photos alone; and, since WEB-337, `findPlayerHistoryIds`, which `add_player_history` uses to refuse a duplicate spell; and, since WEB-370, `findAllStadiums`, every ground including the Groundhopper-only ones with its name history, which the admin MCP's `search_all_stadiums` uses so a session can find a ground's or name's id and not add one twice). The admin MCP write tools (WEB-251, `src/lib/mcp/write-tools.ts`) call the same services, so both share one validated code path (see `reference/spurs-women/mcp/README.md`, "Write tools").

Each service (built by `createCrudService` in `crud.ts`):

1. **Validates the body with a zod schema** of the table's writable columns (`matchFields`, `playerFields`, ...): required fields, types, formats (uuid ids, integer team ids, `YYYY-MM-DD` dates, `HH:MM` kickoff, slug and Wikidata id patterns, http(s) links) and sane ranges (scores 0-99, possession 0-100, ratings 0-10, and so on). Blank inputs (`''`, whitespace) become `null`, never `''` or `0`. Unknown keys (`id`, `created_at`, a view-only column like `stadium_display_name`) are stripped, not written. An update takes the same fields, all optional, plus `id`.
2. **Runs cross-field rules** on the row as it will be after the write. For an update, that's the stored row merged with the changes, so a partial update can't sidestep a rule.
3. **Writes** with the service-role client (player stats create is an upsert on `player_id, match_id`).
4. **Invalidates the right caches** via `src/lib/data/cache-invalidation.ts`.

Responses:

| Outcome | Status | Body |
|---|---|---|
| Saved | 200 | `{ data, message, success: true, warnings }` |
| Invalid input (schema, a rule, a database constraint) - nothing written | 400 | `{ error, code: 'VALIDATION_ERROR' }`, `error` naming the field(s), e.g. `date: must be a date (YYYY-MM-DD)` |
| No row with that `id` | 404 | `{ error, code: 'NOT_FOUND' }` |
| Anything unexpected | 500 | `{ error, code }` |

Cross-field rules:

- **Match scores** (`src/lib/admin/match-score-rules.ts`, shared with the admin form so it can show the same messages live). `spurs_score`/`opponent_score` are the 90-minute score, `_aet` the score after extra time, `_pens` the shootout. Errors: each pair (90-minute, extra-time, penalties) is both-or-neither; extra time needs a level 90-minute score; extra-time goals can't go down; penalties need a level deciding score (after extra time if entered, else 90 minutes); a shootout can't end level. **Warning only:** penalties with no extra-time score ("Did this match go to extra time?"), since some competitions go straight to penalties (every League Cup shootout on record) but FA Cup ties have been entered without their AET score by mistake. The form shows it and the save goes ahead; the API returns it in `warnings`. There are deliberately no competition-specific rules.
- **Match:** home and away teams differ; shots on target ≤ total shots per side; a `cancelled` match has no score, match stats or attendance, and can't be marked cancelled while it has player stats (a database trigger, WEB-117).
- **Stadium:** closed date not before opened date. Un-ticking `spurs_women` (changing it from true to false) is refused while any match, cancelled ones included, is linked to the ground, since every match page links to its ground's page. Only that change is checked, so a Groundhopper-only ground with cancelled fixtures (which don't promote a ground, WEB-117) can still be edited (WEB-370).
- **Stadium name:** `valid_to` not before `valid_from`, and its dates can't overlap another name of the same ground (WEB-370). Both dates count as in use, so end the old name the day before the new one's `valid_from`, and do that before adding the new name. `matches_with_stadium` joins every name covering a match's date, so an overlap would list each match there twice. A name with no `valid_from` never matches and isn't checked, and nor is an update that leaves the dates and ground unchanged (such as a spelling fix), so older rows that already overlap can still be corrected.
- **Media:** `url` must be an http(s) link, except for a `photo album`, whose url is a gallery folder key.
- **Player:** `retired_on` not before `date_of_birth`. **Warning only:** saving a `retired_on` while she has a `player_history` spell that runs past it (no `left_on`, or a `left_on` after `retired_on`), since that club will keep showing as her current club.
- **Player history:** `left_on` not before `joined_on`; `on_loan_from_team_id` isn't the same team. **Warning only:** saving a spell for a retired player with no `left_on`, or a `left_on` after her `retired_on`, since that club would show as her current club again (`WEB-337`, the other side of the player warning above).
- **Player stats:** minute off not before minute on; shots on target ≤ shots; passes completed ≤ attempted; none for a `cancelled` match (a database trigger, WEB-117).

Every stored row passed all of these when they were introduced (checked against the full database on 2026-11-27), so none blocks editing existing data.

### Matches API
**Endpoint**: `/spurs-women/api/admin/matches`
**Methods**: GET, POST, PUT, DELETE

**POST** - Create a new match
- Requires authentication
- Requires admin authorization
- Takes `home_team_id`/`away_team_id` directly; the admin form works them out from the `is_home_match` flag and the opponent (`buildMatchPayload`, `src/lib/admin-match-payload.ts`)
- Enforces the match score rules (see "Input validation") and returns any warnings
- Returns created match data

**GET** - Fetch all matches
- Requires authentication
- Requires admin authorization
- Returns matches ordered by date (descending)

**PUT** / **DELETE** - Update / delete a match by `id`
- Requires authentication and admin authorization

### Media API
**Endpoint**: `/spurs-women/api/admin/media`
**Methods**: GET, POST, PUT, DELETE

**POST** - Create a new media entry
- Requires authentication
- Requires admin authorization
- Returns created media data

**GET** - Fetch all media, or one match's with `?match_id=` (see "Filtering a related-records GET")
- Requires authentication
- Requires admin authorization
- Returns media ordered by `created_at` (descending)

**PUT** / **DELETE** - Update / delete a media entry by `id`
- Requires authentication and admin authorization

### Teams API
**Endpoint**: `/spurs-women/api/admin/teams`
**Methods**: GET, POST, PUT, DELETE

**POST** - Create a new team
- Requires authentication
- Requires admin authorization
- Returns created team data

**GET** - Fetch all teams
- Requires authentication and admin authorization (used for dropdowns in the admin UI, but still gated like every other `/spurs-women/api/admin/*` route)
- Returns teams ordered by name

**PUT** / **DELETE** - Update / delete a team by `id`
- Requires authentication and admin authorization

### Players API
**Endpoint**: `/spurs-women/api/admin/players`
**Methods**: GET, POST, PUT, DELETE

**POST** - Create a new player
- Requires authentication
- Requires admin authorization
- Returns created player data

**GET** - Fetch all players
- Requires authentication and admin authorization (used for dropdowns in the admin UI, but still gated like every other `/spurs-women/api/admin/*` route)
- Returns players ordered by last name

**PUT** / **DELETE** - Update / delete a player by `id`
- Requires authentication and admin authorization

### Player Stats API
**Endpoint**: `/spurs-women/api/admin/player-stats`
**Methods**: GET, POST, PUT, DELETE

**POST** - Create or update player stats
- Requires authentication
- Requires admin authorization
- Uses `upsert` with conflict resolution on `player_id, match_id`
- Returns created/updated stats data

**GET** - Fetch all player stats, or one player's or match's with `?player_id=` / `?match_id=` (see "Filtering a related-records GET")
- Requires authentication and admin authorization
- Returns stats ordered by `created_at` (descending)

**PUT** / **DELETE** - Update / delete a player stats record by `id`
- Requires authentication and admin authorization

### Player History API
**Endpoint**: `/spurs-women/api/admin/player-history`
**Methods**: GET, POST, PUT, DELETE

**POST** - Create a new player history entry
- Requires authentication
- Requires admin authorization
- Returns created history data

**GET** - Fetch all player history, or one player's with `?player_id=` (see "Filtering a related-records GET")
- Requires authentication and admin authorization
- Returns history ordered by `created_at` (descending)

**PUT** / **DELETE** - Update / delete a player history entry by `id`
- Requires authentication and admin authorization

### Stadiums API
**Endpoint**: `/spurs-women/api/admin/stadia`
**Methods**: GET, POST, PUT, DELETE

**POST** - Create a new stadium
- Requires authentication
- Requires admin authorization
- Returns created stadium data

**GET** - Fetch all stadiums
- Requires authentication and admin authorization (used for dropdowns in the admin UI, but still gated like every other `/spurs-women/api/admin/*` route)
- Returns stadiums ordered by name

**PUT** / **DELETE** - Update / delete a stadium by `id`
- Requires authentication and admin authorization
- `PUT` refuses to set `spurs_women` to false on a ground with matches, with an error the admin form shows

### Stadium Names API
**Endpoint**: `/spurs-women/api/admin/stadium-names`
**Methods**: GET, POST, PUT, DELETE

**POST** - Create a new stadium name entry
- Requires authentication
- Requires admin authorization
- Returns created stadium name data

**GET** - Fetch all stadium names, or one stadium's with `?stadium_id=` (see "Filtering a related-records GET")
- Requires authentication and admin authorization

**PUT** / **DELETE** - Update / delete a stadium name entry by `id`
- Requires authentication and admin authorization
- `PUT` was missing until WEB-83, so editing a stadium name in the admin UI always failed

### Seasons API
**Endpoint**: `/spurs-women/api/admin/seasons`
**Methods**: GET only

**GET** - Fetch all seasons (used for dropdowns)
- Requires authentication and admin authorization

### Competitions API
**Endpoint**: `/spurs-women/api/admin/competitions`
**Methods**: GET only

**GET** - Fetch all competitions (used for dropdowns)
- Requires authentication and admin authorization

### Cache API
**Endpoint**: `/spurs-women/api/admin/cache/revalidate`
**Methods**: POST

**POST** - Invalidate all data-layer cache tags via `revalidateAllCache()` (WEB-132's "Invalidate Cache" admin button)
- Requires authentication and admin authorization
- Returns the list of revalidated tags

### Photo Upload API
**Endpoints**: `/spurs-women/api/admin/photo-upload`, `/spurs-women/api/admin/photo-upload/finalize`
**Methods**: POST

The mobile photo-album upload flow added in WEB-149 (built on the WEB-148 spike) - see "Adding photos from a phone" in `reference/photo-gallery/README.md` for the full picture. `/spurs-women/api/admin/photo-upload` resizes/compresses one photo and creates a git blob for it (one photo per request by design, to stay clear of serverless duration limits and isolate per-photo failures); `/spurs-women/api/admin/photo-upload/finalize` is the single point where a whole batch is pushed to the gallery repo and the match's `media` row is upserted, so an N-photo album triggers the gallery repo's manifest-regeneration webhook once, not N times.
- Both require authentication and admin authorization (via the same centralized `/spurs-women/api/admin/*` middleware)
- Node.js runtime (not Edge) - `sharp`'s native bindings require it

## Admin UI Features

### Tabbed Interface
The admin page has four top-level tabs - Matches, Teams, Players, Stadiums - each with its own paginated table and full add/edit/delete form. The create form is hidden by default; a "+ New" button reveals it (and toggles to "Cancel" to hide it again), while clicking an existing record in the table opens the same form already populated for editing. Media, Player Stats, Player History, and Stadium Name aren't separate tabs; they're related-record lists (unpaginated) shown inside a Match/Player/Stadium's edit view, each with its own add/edit/delete modal. All eight entity types now support add/edit/delete:
- **Match** - Add/edit/delete match records
- **Media** - Add/edit/delete media entries (grouped by media type, as related records under a match)
- **Team** - Add/edit/delete teams
- **Player** - Add/edit/delete players
- **Player Stats** - Add/edit/delete player stats (related list under a match)
- **Player History** - Add/edit/delete player history (related list under a player)
- **Stadium** - Add/edit/delete stadiums
- **Stadium Name** - Add/edit/delete stadium name history (related list under a stadium)

### Match Form
The match form includes:
- Season dropdown (populated from seasons table)
- Competition dropdown (populated from competitions table)
- Date picker
- Kickoff time picker
- Home/Away match toggle
- Opponent team dropdown (excludes Tottenham)
- Stadium dropdown
- Score inputs (Spurs and opponent)
- Attended checkbox
- Notes textarea

### Media Form
The media form includes:
- Match ID dropdown
- Media type selector (photo, photo album, article, social media, video-external)
- Title input
- URL input
- Caption textarea
- Sort order input

### Data Tables
Each of the four top-level tabs (Match, Team, Player, Stadium) displays a paginated table of records, filtered/paginated client-side over the full dataset already loaded for that tab:
- 20 records per page
- Displays relevant fields for each entity type

Related-record lists (Media, Player Stats, Player History, Stadium Name) render in full, unpaginated, inside their parent record's edit view - they show related data such as player names in the player stats list, and the match opponent (derived from the match's home/away teams relative to the stat's `team_id`) in a player's Player Stats list. The one exception is a player's career-long Player Stats list, which opts into `RelatedList`'s search/pagination (10 per page, search by match date or opponent) via its `search` prop (`WEB-169`) - the only related list unbounded enough to need it; see `RelatedList.tsx`'s doc comment on that prop.

### Pagination
- Each top-level tab tracks its own current page/total pages, independently of the others
- Page navigation controls (Previous/Next) per tab
- Resets to page 1 when switching tabs or when filtering/search changes the result count

## Utility Functions

### `callAdminApi`
Generic function for making API calls to admin endpoints. `query` becomes the URL's query string, e.g. `callAdminApi('player-stats', 'GET', undefined, { player_id })`, so callers never build URLs inline.

```typescript
async function callAdminApi(
  endpoint: string,
  method: 'POST' | 'GET' | 'PUT' | 'DELETE' = 'POST',
  payload?: unknown,
  query?: Record<string, string>
): Promise<ApiResponse>
```

### `createEntityAndReload`
Helper function to create an entity and reload data.

```typescript
async function createEntityAndReload<T>(
  endpoint: string,
  payload: any,
  reloadEndpoint: string,
  setData: (data: T[]) => void
): Promise<void>
```

### `handleApiError`
Standardized error handling for API responses.

```typescript
function handleApiError(error: any, defaultMessage: string = 'Operation failed')
```

### `handleApiSuccess`
Standardized success response formatting.

```typescript
function handleApiSuccess(data: any, message: string = 'Operation successful')
```

## Environment Variables

Required environment variables:
- `NEXT_PUBLIC_SUPABASE_URL` - Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Supabase anonymous key
- `SUPABASE_SERVICE_ROLE_KEY` - Supabase service role key (for admin operations)
- `ADMIN_EMAIL` - Email address authorized for admin access
- `MCP_ADMIN_TOKEN` - Bearer token for the admin MCP server at `/spurs-women/mcp/admin`. That route sits outside the admin middleware and checks this token itself, rejecting every request if it's unset. See `reference/spurs-women/mcp/README.md` for setup and rotation.

## Security Considerations

1. **Service Role Key**: The admin system uses the Supabase service role key, which bypasses Row Level Security (RLS). This key must be kept secure and never exposed to the client.

2. **Authorization**: API routes check that the authenticated user's email matches the `ADMIN_EMAIL` environment variable before allowing operations.

3. **Authentication**: All admin operations require user authentication via Supabase Auth.

4. **Server-Side Operations**: Sensitive operations are performed server-side via API routes, not directly from the client.

5. **Input Validation**: Every admin write is validated server-side before it reaches the database (see "Input validation" above).

6. **Competition icons**: `competitions.icon_svg` (edited in Supabase directly; there's no admin route for competitions) is never rendered as raw HTML. `CompetitionIcon` parses it against an allowlist of SVG elements and presentation attributes (`src/lib/utils/safe-svg.ts`) and renders React elements; anything else (scripts, event handlers, links, styles, text) makes it fall back to a generic icon.

## Database Schema Notes

1. **Stadium Table Name**: The stadium table is named `stadia` (plural) in the database. The code queries `stadia` consistently (`src/lib/data/stadiums.ts`, `src/lib/data/query-builders.ts`, `src/app/spurs-women/api/admin/stadia/route.ts`) - there's no fallback to `stadiums`/`stadium` table names.

2. **ID Types**: Every entity uses UUID string IDs except teams, which use serial integer IDs.

3. **Player Stats Upsert**: Player stats use `upsert` with conflict resolution on `player_id, match_id` to allow updating existing stats.

4. **Foreign Keys**: The admin UI handles type conversions between string UUIDs and integer IDs when displaying related data (e.g., player names in stats tables).

## Future Enhancements

Potential improvements to the admin system:
- Add bulk import/export capabilities
- Add audit logging for admin operations
- Implement role-based access control for multiple admin users
- ~~Add file upload for media instead of URL input~~ - partially done: WEB-149 added a mobile photo-album upload flow (see "Photo Upload API" above); the Media form's URL input (for single photos/articles/social/video links) is unchanged
