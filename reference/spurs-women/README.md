# Spurs Women Site Overview

The Spurs Women section (`/spurs-women`) is an unofficial fan site covering
Tottenham Hotspur Women matches, statistics, news, videos, and podcasts. For
overall project architecture, tech stack, and design decisions shared with the
rest of the site, see `reference/PROJECT_CONTEXT.md` - this doc covers what's
specific to the Spurs Women section.

## Related Documentation

- **Admin system**: `admin/ADMIN_SYSTEM_DOCUMENTATION.md`
- **Caching**: `cache/README.md`
- **Match statistics component**: `match-stats.md`
- **Season statistics calculations**: `SEASON_STATISTICS_CALCULATIONS.md`
- **Public API reference**: `api/API_DOCUMENTATION.md` (see also `api/openapi-spec.yaml`)
- **MCP servers**: `mcp/README.md`

The backlog/TODO list lives in Jira (`WEB` project, `spurs-women` label), not in this repo - see "Jira is the source of truth" in the root `CLAUDE.md`.

## Project Structure

```
src/
├── app/spurs-women/
│   ├── layout.tsx              # Root layout for the section
│   ├── not-found.tsx, [...missing]/  # The section's 404, for notFound() and unknown paths
│   ├── page.tsx                 # Homepage with aggregated content
│   ├── matches/                 # All matches (filterable) + [matchId] detail pages
│   ├── seasons/                 # All seasons + [seasonId] detail pages
│   ├── teams/                   # All teams + [teamId] detail pages
│   ├── players/                 # All players + [playerId] detail pages
│   ├── stadiums/                # All stadiums + [stadiumSlug] detail pages
│   ├── groundhopper/            # Daily stadium map game (see groundhopper/README.md)
│   ├── admin/                   # Admin UI (see admin/ADMIN_SYSTEM_DOCUMENTATION.md)
│   ├── login/, auth/callback/, profile/, unauthorised/  # Supabase Auth sign-in flow for the admin system
│   └── mcp/, mcp/admin/         # MCP server route handlers (see mcp/README.md)
├── components/spurs-women/      # Section-specific components
├── lib/data/                    # Data access layer (see below)
└── utils/supabase.ts            # Database connection
```

## Pages and Routes

| Route | Purpose |
|-------|---------|
| `/spurs-women` | Homepage: next/previous 3 matches, latest news (6), podcasts (latest episode from each feed), YouTube videos, links to the team's official social media accounts (`SocialLinks`; links only, no embedded feeds - decision [0024](../decisions/0024-no-instagram-feed-on-spurs-women-home.md)) |
| `/spurs-women/matches` | All matches with filtering (competition, season, team, venue, date range) |
| `/spurs-women/matches/[matchId]` | Match detail: stats, lineups, media, head-to-head, prev/next navigation |
| `/spurs-women/seasons` | Grid of all seasons with match counts |
| `/spurs-women/seasons/[seasonId]` | Season detail: full match list, statistics dashboard, season review |
| `/spurs-women/teams` | Grid of teams Spurs have played, with match counts. Clubs that are only in players' club histories (WEB-337) are left off unless the "Show all teams" switch is on (WEB-383). Its state is the `?show=all` query parameter, read on the client (`useSearchParams` in `TeamsList.tsx`) so the page stays prerendered |
| `/spurs-women/teams/[teamId]` | Team detail: match history, head-to-head vs Spurs (a club Spurs haven't played says so), Current/Former player tabs. Tottenham's own tabs show career stats; any other club's show each player's Spurs spell(s) instead, plus her current club on the Former tab, since `player_stats` only counts matches against Spurs (WEB-344) |
| `/spurs-women/players` | Searchable, sortable table of every player on file (name, position, squad/legacy number, current club, career Tottenham stats: apps, starts, sub apps, minutes, goals, assists, minutes per goal, G+A per 90, POTM, cards) |
| `/spurs-women/players/[playerId]` | Player profile: club history, then stats that follow the match filters (overview, per-minute rates, League/Cup/Friendly split, team record and clean sheets when she played) and the match list, then career-wide season-by-season figures and milestones (debut, first goal, first hat-trick, every 50th appearance). See "Player stats" below |
| `/spurs-women/stadiums` | Grid of all stadiums with match counts |
| `/spurs-women/stadiums/[stadiumSlug]` | Stadium detail: historical names, match history, capacity/location |
| `/spurs-women/groundhopper` | Groundhopper, a daily map game on the `stadia` data (see `groundhopper/README.md`) |
| `/spurs-women/login` | Supabase Auth sign-in (Google OAuth) for the admin system. Takes an optional `?next=` (the page to return to after signing in) and `?error=` |
| `/spurs-women/auth/callback` | Route handler, not a page: Google OAuth returns here to swap its one-time code for a session, then redirects to `next` (see `admin/ADMIN_SYSTEM_DOCUMENTATION.md`, "Sign-in flow") |
| `/spurs-women/profile` | Signed-in user's email, role (Admin/User) + log out, and a link to the admin panel for the admin; redirects to `/spurs-women/login` if not signed in |
| `/spurs-women/unauthorised` | Shown when a signed-in user isn't the admin email; offers log out |
| Any unknown `/spurs-women/*` URL | The Spurs 404, `spurs-women/not-found.tsx`, inside the section's layout, with a 404 status. Spurs pages that call `notFound()` (an unknown match, player, team, stadium or season) show it too. Unknown paths reach it through the `[...missing]` catch-all, which only calls `notFound()`: Next.js renders a nested `not-found.tsx` only for `notFound()`, so without it an unmatched URL would get the main site's 404 (WEB-364) |
| `/spurs-women/mcp`, `/spurs-women/mcp/admin` | MCP server route handlers (public read-only, and Ellie-only read/write respectively) - not pages, see `mcp/README.md` |

## Components

Key components under `src/components/spurs-women/`:

- **Layout**: `SpursHeader`, `SpursFooter`
- **Matches**: `MatchCard`, `MatchStats` (see `match-stats.md`), `MatchFilterControls`, `SeasonStats` (see `SEASON_STATISTICS_CALCULATIONS.md`)
- **Media**: `NewsCard`, `VideoCard`, `PodcastCard`, `LightboxGallery`, `SeasonReviewCard`, `MediaGallery` (see `reference/photo-gallery/README.md`); `MediaList` (match media - social post embeds plus plain links, see "Social post embeds" under External Integrations), `BlueskyPost`, `InstagramPost`, `SocialLinks` (the home page's links to the team's official Instagram, X, Facebook, TikTok and YouTube accounts, listed in `SPURS_WOMEN_SOCIAL_ACCOUNTS`)
- **Players**: `PlayerTable` (with `PlayerRow`) - sortable by name, position, nationality, squad/legacy number, and career stats; shared between the team roster tabs and `/spurs-women/players`. Optional columns: `showCurrentClub` (the players index, and a non-Tottenham team's Former tab), `showSpursSpell` (a non-Tottenham team's tabs, from `tottenham_spells`), and `showStats={false}` to hide the stats columns (a non-Tottenham team, WEB-344). Sorting is a `Button` in each header with `aria-sort`, and the Name column stays put when the table scrolls sideways - `TeamLineup` (`MatchFilters` also exists under `src/components/spurs-women/` but is currently dead code - unimported anywhere, see `reference/TAILWIND_MIGRATION_PLAN.md`; `PlayerCard`, previously noted here in the same category, has since been deleted from the repo outright)
- **Utility**: `TeamPill` (team-colored name pill), `SpursSwitch` (on/off switch), `InteractiveMap` (stadium location)
- **Groundhopper**: `groundhopper/GroundhopperLoader`, `GroundhopperGame`, `GroundhopperMap` (see `groundhopper/README.md`)

## Data Layer

All data fetching goes through `src/lib/data/`, organized by entity - pages and
components never fetch data directly. Caching is applied here (see
`cache/README.md`).

| Module | Key functions |
|--------|---------------|
| `matches.ts` | `getUpcomingMatches`, `getPreviousMatches`, `getAllMatches`, `getSeasonMatches`, `getMatchById`, `getAdjacentMatches` |
| `seasons.ts` | `getSeasons`, `getSeasonsWithMatchCounts`, `getSeasonById`, `getSeasonReview` |
| `news.ts` | `getSpursWomenNews`, `getSpursWomenVideos`, `getPodcasts`, `getHomePageContent` |
| `stadiums.ts` | `getStadiumBySlug`, `getAllStadiums`, `getStadiumsWithMatchCounts`, `getStadiumNames`, `getAllStadiumNames` (every stadium's name history in one query, grouped by stadium - used by the Stadiums and Groundhopper pages), `getMatchesAtStadium`, `getCurrentStadiumName` - the list/slug/team fetchers (`getAllStadiums`, `getStadiumsWithMatchCounts`, `getStadiumBySlug`, `getStadiumsForTeam`) are limited to `spurs_women = true` grounds - plus `getGroundhopperStadiums` (every ground with coordinates, for Groundhopper - see `groundhopper/README.md`) |
| `players.ts` | `getPlayersByMatch`, `getTeamLineupsByMatch`, `getPlayerById`, `getPlayerMatchHistory`, `getAllPlayers` (career Tottenham totals per player), `getPlayerTotals` (per-player totals, all-time or for one season; throws on a DB error - used by the MCP leaderboard, see `mcp/README.md`) |
| `teams.ts` | `getAllTeams`, `getTeamsWithMatchCounts`, `getTeamById`, `getMatchesForTeam`, `getPlayersForTeam` (Tottenham: with career stats; any other team: no `player_stats` read, and each player's `current_club` and `tottenham_spells` resolved from her full history instead) |
| `player-history.ts` | Internal helpers over raw `player_history` rows shared by `players.ts` and `teams.ts`: `TOTTENHAM_TEAM_ID`, the history select fragment, `getCurrentClubFromHistory`, `getTottenhamSpellsFromHistory` (adjoining rows, e.g. a squad-number change, merge into one spell) |
| `media.ts` | `getMediaByMatch`, `getPhotosByMatch`, `getArticlesByMatch`, `getSocialMediaByMatch`, `getVideosByMatch` |

## Database Schema

Core tables (Supabase/PostgreSQL):

- **`matches`** - fixtures/results, scores, kickoff time, stadium, attendance, a `cancelled` flag for fixtures called off and never played (WEB-117), and match statistics (possession, shots, corners) as columns
- **`teams`** - `id` (int), `name`, `short_name`, `primary_color`, `secondary_color`, `kit_pattern`, `is_tottenham`
- **`seasons`** - `id`, `name`, `start_date`, `end_date`, `season_review`
- **`competitions`** - `id`, `name`, `type` (`league`, `cup` or `friendly`, enforced by a CHECK constraint; read it through `getCompetitionType` in `src/lib/utils/competition-type.ts`, never by matching the name), `nickname`, `icon_svg`
- **`stadia`** (plural table name) - venue details, capacity, location, `home_team_id`; `spurs_women` separates Spurs Women grounds from grounds imported only for Groundhopper (see `groundhopper/README.md`)
- **`stadium_names`** - historical name changes per stadium, with `valid_from`/`valid_to`
- **`players`** - profile fields, indexed on `last_name`
- **`player_history`** - squad membership per team (`joined_on`/`left_on`, `on_loan_from_team_id` for loan spells), indexed on `player_id`/`team_id`
- **`player_stats`** - per-match player statistics (goals, assists, cards, minutes, ratings, etc.), unique on `(player_id, match_id)`, RLS enabled with public SELECT policy
- **`media`** - photos, articles, social posts, videos linked to a match; see `reference/photo-gallery/README.md` for the `type = 'photo album'` / GitHub folder-key convention

See `admin/ADMIN_SYSTEM_DOCUMENTATION.md` for the full field-level breakdown used by the admin CRUD forms.

## Features

- **Match statistics**: possession/shots/corners visualization - `match-stats.md`
- **Season statistics**: league vs. cup performance separation, attendance, points-per-game - `SEASON_STATISTICS_CALCULATIONS.md`
- **Player stats** (WEB-375): every figure on the players list and the player page comes from the pure functions in `src/lib/utils/player-stats.ts` (`aggregatePlayerStats` in `teams.ts` uses them for the list), so the two always agree. The rules, documented at the top of that file:
  - An unused sub isn't an appearance. A sub who came on in stoppage time with `minutes_played` 0 is a sub appearance with 0 minutes.
  - An appearance with `minutes_played` missing is left out of the minute-based figures, and the player page says how many.
  - Per-90 rates and minutes per goal need at least 270 minutes (`MIN_MINUTES_FOR_RATES`), and show a dash below that or with nothing to divide by. On the list, dashes sort last both ways.
  - Clean sheets are worked out from the score (the opponent didn't score, so not while she was on the pitch either), as `player_stats.clean_sheet` is barely recorded. The stored flag only counts for a match with no score.
  - A hat-trick is an appearance with 3 or more goals (4 is still one hat-trick). The player page shows the count under Goals.
  - Full matches are starts with no `minute_off` and at least 90 minutes. A red card sets `minute_off` too, but isn't counted as being subbed off.
  - Only her Tottenham rows count. A match she played for another club against Spurs still shows in her match list.
  - League/Cup/Friendly comes from `competitions.type`.
  - Rows on a cancelled fixture are ignored.
- **Advanced filtering**: competition, season, team, venue, date range (`MatchFilterControls.tsx`)
- **RSS integration**: news aggregation from multiple sources, YouTube channel videos, podcast feeds (N17 Women, Hometown Glory, Inside N17: Spurs Women)
  - **Podcast feeds** are defined only in `PODCAST_FEEDS` in `src/lib/podcast-feeds.ts`: one entry per podcast with its `name`, `rssUrl`, show link (`latestEpisodeUrl`, used when the feed can't be fetched), optional `acastShowSlug` (episode links are built as `shows.acast.com/{slug}/episodes/...`; without one, the item's `<link>` is used), `fallbackDescription`, home page `tagline` and optional PodcastCard `logoSrc`. Adding a podcast is a single entry there; the home page shows every feed's latest episode and builds its intro text from the taglines. Like `news-sources.ts`, the file has no imports so the client-side `PodcastCard` can read it.
  - **News sources** are defined only in `spursSources` in `src/lib/news-sources.ts`: one entry per source with its feed `url`, display `name`, `include` rule and NewsCard `badgeClass`, so adding a source is a single entry there. That file has no imports so the client-side `NewsCard` can read badge colours without bundling `rss-parser`; `src/lib/rss.ts` fetches and filters from the same list. Rules: `all` (dedicated Spurs Women sources, every article), `categories` (articles tagged with one of the listed categories, case-insensitive; untagged articles still go through the keyword filter), `keywords` (Spurs keyword or squad name plus a women's keyword, minus men's-team and roundup wording) or `club` (the club's own all-teams feed at tottenhamhotspur.com/rss: articles whose link has the `spurs-women` slug, or, with no men's or academy wording, that name a current squad member in full, or by surname alongside women's wording such as "WSL" (a surname alone isn't enough: some are shared with men's players, like Spence, or are ordinary words, like Kop); CMS pages with no snippet, like "June 2026", are dropped). Squad names come from the current Tottenham squad in the players table (`getAllPlayers`, cached for `PLAYER_DATA`), plus staff from `STAFF` in `rss.ts`, so they keep up with transfers. If the players query fails, a static `FALLBACK_SQUAD` is used. Surnames are matched case-sensitively so one that's also an ordinary word (Hunt) only counts as a name, and hyphenated surnames aren't split, since a part of one (Williams) can be a men's player's name. Relative article links are made absolute against their feed's URL. News is cached for 30 minutes (`NEWS_FEEDS`), not the podcasts' 24 hours, so club team news and line-ups land before kick-off. Club articles show headline, date, snippet and link only: no club images or crests, since this is an unofficial fan site.
  - **Categories**: `rss-parser` only fills `categories` for RSS 2.0 feeds. Atom feeds (Cartilage Free Captain, Blogger) need the `categoryTags` custom field, and `normaliseCategories` turns every shape into plain strings. Before WEB-300, `categories` was read as `.term`, which no RSS feed provides, so category rules never matched; `src/lib/__tests__/rss-parser-categories.test.ts` runs the real parser to guard this.
- **Home-screen install**: `/spurs-women` is installable as a standalone PWA (Android "Add to Home Screen" / iOS "Add to Home Screen"), scoped to that section only. `public/spurs-women/manifest.webmanifest` + icons under `public/spurs-women/icons/` are linked from `src/app/spurs-women/layout.tsx`'s metadata (`manifest`, `icons`, `appleWebApp`) - not the root layout, so the core site isn't affected. The browser-tab favicon is the navy `icon.svg` and `favicon.ico` there (WEB-363). The 512px PNGs are only for the installed app. How the favicons are made: `reference/PROJECT_CONTEXT.md`, "SEO Optimisation". The auth middleware's matcher in `src/middleware.ts` only allowlists `/spurs-women/admin`, `/spurs-women/api/admin`, and `/spurs-women/profile` (see WEB-176), so fetching the manifest never triggers a Supabase session refresh. Installability's service-worker requirement is covered by the existing site-wide `public/sw.js` (WEB-100, offline-fallback only) - no PWA-specific service worker needed on top of it.

## Styling and Theming

- The main site's look (shapes, flat panels, the three button levels, tabs and the 3px focus ring) in Spurs colours: navy page, lighter navy panels, white page titles, sky-blue links, and butter (`--spurs-highlight`) for the one main action, the active state and the focus ring. The colour roles and their contrast are in `reference/ellieatwhl-design-system/VISUAL_LANGUAGE.md`, "Spurs Women", and the reasoning in decision [0022](../decisions/0022-one-look-colours-differ.md) (WEB-358)
- Buttons use the shared `Button` levels (`primary`, `secondary`, `link`, `ghost`). There's no Spurs variant: inside `.spurs-wrapper`, `spurs-theme.css` gives each level its Spurs colours. Tabs use `.spurs-tab` (`SpursTabButton` and the admin `TabNav`), on/off switches `SpursSwitch` (`.spurs-switch`: a checkbox with `role="switch"`, so not a raw button), cards `Card variant="spursAccent"` (`.spurs-accent-card`: a flat panel, and only a clickable card lifts on hover). Corners come from the tokens (`rounded-[var(--card-radius)]`, `rounded-[var(--corner-md)]`, `rounded-[var(--corner-sm)]`), and colours from `--spurs-*` variables, never Tailwind palette classes
- Utility classes: `.spurs-text`, `.spurs-wrapper`, `.spurs-accent`
- **One fixed navy theme, no dark mode**: the section looks the same whatever the site-wide light/dark setting. `.spurs-wrapper` (in `spurs-theme.css`) wraps the whole section, header included, and resets the main site's unscoped dark-mode rules inside it (bare links and buttons, the `.button` levels, the menu toggle). No component uses a `dark:` class (WEB-141): per the cascade-layers rules in `CSS_ARCHITECTURE.md`, a `dark:` utility wins over `spurs-theme.css` whatever its specificity, so one would make that element change with the setting. Don't add one, or a light/dark token pair. The section has its own 404 too (see Pages and Routes), so an unknown URL doesn't fall through to the main site's, which does follow the setting.
- Team colors are data-driven (`primary_color`/`secondary_color` columns, plus `kit_pattern` for the shirt icon) - see `TeamPill`, `TeamShirt` and `getTeamColor` in `match-stats.md`
- See `reference/CSS_ARCHITECTURE.md` for the site-wide CSS conventions this section follows

## Performance and Caching

Next.js `unstable_cache` with tag-based invalidation - see `cache/README.md`
for TTLs, cache keys, invalidation, and monitoring.

## External Integrations

- **YouTube**: video metadata via the channel's YouTube RSS/Atom feed (`rss-parser`, see `fetchSpursWomenVideos` in `src/lib/rss.ts`), thumbnails built from the video ID, publish dates from the feed
- **RSS feeds**: news and podcast aggregation, with HTML sanitization and fallback content on feed failure
- **API routes**: `/spurs-women/api/news`, `/spurs-women/api/videos` - server-side fetching, caching, and error fallback
- **Social post embeds** (WEB-147): match media with `type = 'social media'` renders as an embedded post via `MediaList.tsx`, which picks the platform from the post URL's host (`getSocialPlatform` in `src/lib/social-embed.ts`) - there's no per-platform DB field, so the admin form stays a plain "Social Media" type plus URL. A social-media URL on any other host falls back to a plain link alongside articles, rather than rendering nothing.
  - **Bluesky** (`BlueskyPost.tsx`, any public account): the post author's handle in the URL (`bsky.app/profile/{handle-or-did}/post/{id}`) is resolved to a DID via Bluesky's public, unauthenticated `com.atproto.identity.resolveHandle` endpoint (`src/lib/bluesky.ts`; a `did:` profile segment is used as-is; successful lookups are cached in memory so several posts from one account share one request) to build the `at://` URI `embed.bsky.app`'s script needs. A failed lookup (deleted/renamed account, network error) logs and renders nothing, same as an unparseable URL. Loads without cookie consent: checked in WEB-104 and it sets no cookies or storage for a logged-out visitor (see "Embedded content" in `reference/COOKIE_CONSENT.md`).
  - **Instagram** (`InstagramPost.tsx`, any public post - both `instagram.com/p/{code}/` and `instagram.com/{user}/p/{code}/` permalinks): Meta's documented `blockquote.instagram-media` + `www.instagram.com/embed.js` embed. **Gated behind cookie consent** (like the site's YouTube/Spotify embeds, unlike Bluesky and OpenStreetMap), because Meta's embed sets `instagram.com`/`facebook.com` cookies even for logged-out viewers - until the visitor allows the banner's **Embedded content** category, it renders a plain link to the post plus a note pointing at the cookie banner (see `reference/COOKIE_CONSENT.md`). Instagram refuses to render its embed iframe on `http://localhost` (it redirects the frame to `instagram.com/`, blocked by `X-Frame-Options: deny`), so verify Instagram embeds on a Vercel preview, not the local dev server.
  - Each platform's embed script is loaded at most once per page (`loadEmbedScript` in `social-embed.ts`); embeds added after it has loaded use the script's own re-scan API (`window.bluesky.scan()` / `window.instgrm.Embeds.process()`). Bluesky's `embed.js` throws if run twice, which previously left all but the first-loaded Bluesky post on a match page stuck on "Loading Bluesky post...".
