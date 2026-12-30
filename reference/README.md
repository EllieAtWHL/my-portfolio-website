# Reference Documentation

This is the index for all project documentation. Start with
[`PROJECT_CONTEXT.md`](./PROJECT_CONTEXT.md) - it's the source of truth for
architecture and project boundaries, with the reasoning behind each decision in
the [decision log](./decisions/README.md), for both humans and
AI agents working in this codebase.

## Site-Wide

| Doc | Covers |
|-----|--------|
| [`PROJECT_CONTEXT.md`](./PROJECT_CONTEXT.md) | Architecture, tech stack, decisions, rules for coding agents |
| [`decisions/README.md`](./decisions/README.md) | Decision log: one entry per architectural/technical decision, with its context, reasoning and Jira links |
| [`ellieatwhl-design-system/README.md`](./ellieatwhl-design-system/README.md) | Design philosophy, visual language, and component library conventions |
| [`CSS_ARCHITECTURE.md`](./CSS_ARCHITECTURE.md) | Modular CSS file structure and conventions |
| [`TAILWIND_MIGRATION_PLAN.md`](./TAILWIND_MIGRATION_PLAN.md) | Tailwind/hand-written-CSS coexistence, cascade-layers fix, open next steps |
| [`BUTTONS.md`](./BUTTONS.md) | Shared `Button` component usage, and the documented exceptions to it |
| [`UPDATE_BANNER_MANAGEMENT.md`](./UPDATE_BANNER_MANAGEMENT.md) | The reusable `UpdateBanner` notification component |
| [`RELATED_LISTS_CONFIGURATION.md`](./RELATED_LISTS_CONFIGURATION.md) | Configuring related-record tables in the admin UI |
| [`testing/README.md`](./testing/README.md) | Testing requirements, patterns, and current coverage |
| [`COOKIE_CONSENT.md`](./COOKIE_CONSENT.md) | Cookie consent banner - per-category choices and what each gates (FullStory, Vercel Analytics/Speed Insights, reCAPTCHA, Instagram/YouTube/Spotify embeds), which embeds were checked and left ungated, and how the `/privacy-policy` page is kept in step with it, storage/versioning, per-section theming |
| [`fullstory/README.md`](./fullstory/README.md) | FullStory analytics integration |
| [`photo-gallery/README.md`](./photo-gallery/README.md) | GitHub-hosted photo gallery system, including the mobile upload flow (WEB-149) |
| [`regicide/README.md`](./regicide/README.md) | Regicide card game: engine, solo rules reference, component map, card face/toast systems, known gaps |
| [`microbrew/README.md`](./microbrew/README.md) | Microbrew board game port: status, the rulebook PDF (`microbrew/MicrobrewRules.pdf`), every rules interpretation, file map, game state, each phase's rules, phones/touch and keyboard support, static-data notes, attribution requirements |
| [`trick-or-trailhead/Trick-or-Trailhead-Badge-Checker-Requirements-Plan.md`](./trick-or-trailhead/Trick-or-Trailhead-Badge-Checker-Requirements-Plan.md) | Trick or Trailhead badge checker (WEB-228): requirements, live Trailhead API findings, catalogue, delivery plan |
| [`bobbin/README.md`](./bobbin/README.md) | Bobbin conveyor puzzle game (offline PWA at `/bobbin/`): rules, procedural generation, puzzle codes, difficulty calibration, hosting alongside the site's service worker |

## Spurs Women Section

| Doc | Covers |
|-----|--------|
| [`spurs-women/README.md`](./spurs-women/README.md) | Section overview: pages, components, data layer, DB schema (mirrored to Confluence) |
| [`spurs-women/admin/ADMIN_SYSTEM_DOCUMENTATION.md`](./spurs-women/admin/ADMIN_SYSTEM_DOCUMENTATION.md) | Admin UI and API routes (mirrored to Confluence) |
| [`spurs-women/cache/README.md`](./spurs-women/cache/README.md) | Caching strategy, TTLs, invalidation, deployment (mirrored to Confluence) |
| [`spurs-women/match-stats.md`](./spurs-women/match-stats.md) | `MatchStats`/`TeamPill`/`TeamShirt` components, the Teams page colour stripe and team-color utility |
| [`spurs-women/SEASON_STATISTICS_CALCULATIONS.md`](./spurs-women/SEASON_STATISTICS_CALCULATIONS.md) | How `SeasonStats` figures are calculated |
| [`spurs-women/api/API_DOCUMENTATION.md`](./spurs-women/api/API_DOCUMENTATION.md) | Public API endpoints (see also `openapi-spec.yaml` in the same folder; both mirrored to Confluence) |
| [`spurs-women/mcp/README.md`](./spurs-women/mcp/README.md) | MCP servers that let AI assistants like Claude query the Spurs Women data: the public `/spurs-women/mcp` and the private bearer-token `/spurs-women/mcp/admin`. Covers tools, connecting, admin token setup and rotation, security, quota protection |
| [`spurs-women/groundhopper/README.md`](./spurs-women/groundhopper/README.md) | Groundhopper daily stadium map game: rules, scoring, data source, map tiles/zoom choices |
| [`spurs-women/player-stats-research-job.md`](./spurs-women/player-stats-research-job.md) | Weekly scheduled routine that surveys and researches missing `player_stats` coverage (WEB-114), match stats (WEB-262) and media links from approved sources (WEB-324), plus the data conventions research and applying follow, the approved media source list, and how to apply the sourced data once researched |
| [`spurs-women/club-history-research.md`](./spurs-women/club-history-research.md) | Researching and recording players' club history (`player_history`, WEB-337/WEB-345): batch-and-approve process, date and loan rules, sources and their quirks (Soccerdonna IDs, placeholder dates, blocked sites), identity checks, known club renames, writing and verifying rows |

## Conventions

- Each subfolder's entry point is `README.md` where one exists.
- Docs describe *current, living* behavior. One-off historical bug write-ups
  and completed migration plans are archived to the
  [`EW` Confluence space](https://eleanormatthewman.atlassian.net/wiki/spaces/EW/overview)
  (`Archive > Core Site` / `Archive > Spurs Women`) and then deleted from here
  once superseded, rather than kept around indefinitely - git history remains
  the record of *why* a change happened, Confluence keeps the write-up itself
  browsable. A doc with open next steps (e.g. an in-progress migration plan)
  stays here as living documentation until it's actually done.
- A few docs marked "mirrored to Confluence" above are dual-homed: this repo
  copy is still the source of truth, but a duplicate also lives under
  `Reference: Core Site` / `Reference: Spurs Women` in the `EW` space for
  browsing without cloning the repo. When you edit one of these, update the
  matching Confluence page in the same piece of work (see "Confluence
  documentation" in the root `CLAUDE.md`) - don't let the mirror silently go
  stale.
- If code and docs disagree, update the docs deliberately rather than leaving
  the mismatch.
- The root [`README.md`](../README.md) is the getting-started entry point
  (setup, commands, environment variables, deployment). Update it whenever an
  npm script, an environment variable or a top-level section changes, and keep
  detail here rather than repeating it there.
