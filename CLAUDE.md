# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

`AGENTS.md` is written by `next dev` (Next.js 16.5+) and points to the docs for the installed Next.js version. Commit Next.js's changes to it, and don't edit its managed blocks. This repo's own rules live here, not there. See decision [0020](reference/decisions/0020-commit-nextjs-agents-md.md).

## Project Nature

This is a personal, non-commercial Next.js site that consolidates Ellie's personal portfolio with an **unofficial** Spurs Women (Tottenham Hotspur Women's football) fan site into one app. It's built to professional standards but deliberately scoped for solo maintainability over enterprise process — see `reference/PROJECT_CONTEXT.md` for the full rationale and the list of explicit non-goals (no i18n, no CMS, no gated deploy pipeline, etc.).

**Read `reference/PROJECT_CONTEXT.md` first** for architecture and technical decisions — it and `reference/README.md` (the doc index) are the source of truth for this repo. If code and docs disagree, update the docs deliberately rather than leaving the mismatch. Docs describe current, living behavior; completed migration plans and one-off bug write-ups are archived to Confluence, then deleted from the repo once superseded, rather than kept around indefinitely — see "Confluence documentation" below.

The root `README.md` is the entry point for anyone cloning the repo (setup, commands, environment variables, deployment) and links into `reference/` for everything else. Keep it current in the same piece of work whenever a change adds, removes or renames an npm script, an environment variable the code reads, or a top-level section of the site. It drifted badly once already because no rule covered it (WEB-320).

Because the Spurs Women section is an unofficial fan site: avoid using official club logos/crests/branding as primary design elements, prefer original or licensed imagery, and don't create visuals that could read as official merchandise or marketing material.

## Working conventions

When reviewing or fixing something in this repo, proactively identify closely related issues you notice along the way (hardcoded colors instead of CSS variables, dead code, inline-style workarounds for cascade bugs, etc.).

If a related issue is small and naturally fits within the current piece of work, fix it as part of the same change.

If fixing it would significantly increase the scope, create (or recommend creating) a separate Jira issue with enough detail for future implementation, rather than leaving it undocumented.

Avoid unrelated refactors that make reviewing or understanding the original change more difficult.

Code is formatted by Prettier (`npm run format`; CI fails an unformatted PR). One trap it exposed: SWC drops the leading space of a JSX text run that follows an element and contains an entity like `&apos;`, so in `</Link> and it&apos;s` the space before "and" disappears. Keep an explicit `{' '}` there under `{/* prettier-ignore */}` - see decision [0018](reference/decisions/0018-prettier-for-code-formatting.md).

### Confluence documentation

Living, technical documentation (architecture, conventions, how a system works today) stays in `reference/` in the repo — that's what Claude Code and Ellie read while coding, and it needs to be a fast local read, not a network fetch. Don't move `reference/` docs to Confluence wholesale.

The [`EW` Confluence space](https://eleanormatthewman.atlassian.net/wiki/spaces/EW/overview) is for content that isn't needed day-to-day in the repo, or is also useful outside one:

- **Reference** (`Reference: Core Site` / `Reference: Spurs Women`, mirroring the repo's two sections) — mirrored *copies* of `reference/` docs that are useful outside a coding session (sharing, browsing without cloning the repo). The repo copy stays and remains the source of truth; the Confluence page is a dual-homed duplicate, not a replacement. Currently mirrored: `spurs-women/README.md`, `spurs-women/admin/ADMIN_SYSTEM_DOCUMENTATION.md`, `spurs-women/cache/README.md`, `spurs-women/api/API_DOCUMENTATION.md` + `openapi-spec.yaml`. When editing one of these repo docs, update the matching Confluence page in the same piece of work and bump its "Last synced: commit `<sha>` (`<date>`)" note - otherwise the two copies silently drift. Only add a new doc to this mirrored set deliberately (it's an ongoing maintenance commitment, not a default); most `reference/` docs should stay repo-only.
- **Archive** (`Archive > Core Site` / `Archive > Spurs Women`, same mirroring) — historical write-ups. When a `reference/*.md` doc is fully superseded (a completed migration plan or a one-off bug write-up with no open items), copy its content to the matching Archive page in Confluence *before* deleting it, then delete the file and its `reference/README.md` entry, in the same commit. Don't archive a doc that still has open next steps (e.g. a migration plan with unfinished tracks) - it stays in the repo as living documentation until it's actually done.
- Non-technical/process documentation that doesn't belong in the repo, as it comes up.

## Development workflow

### Jira is the source of truth

Unless explicitly told otherwise, all development work should originate from a Jira issue in the **`WEB`** project (https://eleanormatthewman.atlassian.net/jira/software/projects/WEB) - the single Jira project for this repo, covering both the core site and Spurs Women. There is no separate Spurs Women Jira project; the two sections are distinguished by `core-site` / `spurs-women` labels (an issue gets both labels where the work spans the whole site).

#### Labels and board filters

**Every issue - not just epics - gets the `core-site` and/or `spurs-women` label(s) for the section(s) it actually touches.** Don't rely on the parent epic's label to carry over: Jira doesn't inherit labels, and some epics mix sections (e.g. WEB-44 Technical Debt & Performance and WEB-46 Security & Compliance hold both Spurs-only and core-site-only children), so the child's own label is what says which part of the site it affects. The board's quick filters depend on this:

| Filter | JQL | Relies on |
|---|---|---|
| Spurs Women | `labels = spurs-women` | the `spurs-women` label on each issue |
| Regicide | `key = WEB-32 OR parent = WEB-32` | parenting under the Regicide epic |
| Microbrew | `key = WEB-1 OR parent = WEB-1` | parenting under the Microbrew epic |
| London 2012 | `key = WEB-2 OR parent = WEB-2` | parenting under the London 2012 Blog epic |
| Tech Debt & Quality | `key in (WEB-38, WEB-44, WEB-46) OR parent in (WEB-38, WEB-44, WEB-46)` | parenting under Component Consistency & Standardization, Technical Debt & Performance, or Security & Compliance |

So when creating or triaging an issue: label it for its section(s), and file tech-debt/refactor/performance/security work under one of those three epics rather than a "General Improvements" epic, or it won't show up in the Tech Debt & Quality filter. If a new epic is added for any of these areas, update the matching filter's JQL on the board and in this table.

When working on an existing Jira issue:

- Use the Jira issue description and acceptance criteria as the primary source of requirements.
- Do not invent or assume Jira issue keys.
- If no Jira issue key has been provided, ask for it before suggesting branch names, commits or pull requests.
- When creating a new Jira issue (e.g. for a related bug/refactor found mid-task), attach it to the most fitting existing epic and give the issue itself the correct `core-site`/`spurs-women` label(s) (see "Labels and board filters" above) rather than leaving it unparented or unlabelled - check the current epic list in Jira rather than assuming one exists.

### Branch naming

Branches should follow this convention:

feature/WEB-123-short-description
bugfix/WEB-123-short-description
hotfix/WEB-123-short-description
refactor/WEB-123-short-description
docs/WEB-123-short-description
chore/WEB-123-short-description

Where `WEB-123` is the Jira issue key.

### Commits

Every commit should reference the Jira issue key.

Preferred format:

```
feat(WEB-123): Add player profile page
```

Commit messages should be concise and describe a single logical change.

### Pull requests

Pull request titles should include the Jira issue key.

Example:

```
WEB-123 Add player profile page
```

Pull request descriptions must also include a direct, clickable link to the Jira issue (`https://eleanormatthewman.atlassian.net/browse/WEB-123`), not just the key referenced in the title - link every issue mentioned in the description, including follow-up tickets. `.github/pull_request_template.md` scaffolds this automatically (Jira link line, Summary/Test plan/Follow-up work sections) for PRs created via the GitHub web UI. That auto-population does **not** happen when creating a PR via `gh pr create --body "..."` (or `--body-file` with different content) - when creating a PR this way, base the description on the template's structure rather than writing one from scratch, so every PR gets the same shape regardless of how it was created.

When asked to prepare a pull request, always provide:

- an appropriate PR title
- a concise summary
- testing performed
- any follow-up work
- any screenshots if relevant

### Working on Jira issues

When implementing a Jira issue:

1. Understand the requirements before making changes.
2. Suggest an appropriate branch name if one does not already exist.
3. Transition the Jira issue to the appropriate status (for example, "In Progress") before beginning work, if possible.
4. Keep commits focused and logically grouped.
5. Ensure commit messages reference the Jira issue.
6. Before raising the PR, run `/code-review` against the branch diff and fix the issues it finds (or re-run with `--fix` to apply them directly). Do this once commits for the issue are settled, so the review covers the complete logical change rather than a partial diff.
7. Suggest an appropriate PR title and description when work is complete.
8. Never merge a PR without Ellie's explicit go-ahead for that PR, even when CI is green and `/code-review` is clean: say it's ready and ask. Merging to `main` deploys to production (Vercel deploys on push, and Supabase migrations apply on merge). Ellie may occasionally allow merging without asking (e.g. "merge the PRs yourself" for a piece of work). That permission lasts only for the session it was given in: don't carry it into a later session, record it as standing permission (in memory or docs), or extend it to other work.
9. Before transitioning an issue to Done (or any terminal/closing status), post a comment summarizing the actions taken and any decisions made — final state, what was and wasn't resolved, and where any follow-up is tracked. Do this even if the same detail already exists across earlier progress comments, so the closing comment stands alone as the final record. Post it before the transition, not after.
10. Transition the Jira issue to Done once its PR has merged — not before. The `WEB` project's workflow has five statuses: **To Do**, **Waiting**, **In Progress**, **Done**, **Blocked**. There is no "In Review" state, so an issue with an open PR stays in **In Progress**. **Waiting** is for an issue that isn't ready to be picked up yet because it depends on a point in time or something similar (e.g. WEB-243, which can't be done before 1 Mar 2027). Don't start a Waiting issue until whatever it's waiting for has happened. To Do and Waiting can't go straight to Done: an issue must pass through **In Progress** first, including one closed without work because it was superseded or duplicated.

Where Jira access is available, Claude should perform these updates directly. Where it is not, Claude should clearly state what actions should be taken manually.

### Scope

Only implement the work requested by the Jira issue unless:

- a closely related bug is discovered
- a small refactor significantly improves the implementation
- a clear defect should obviously be fixed alongside the requested work

Avoid introducing unrelated changes simply because they are noticed.

When scope expands under one of the exceptions above, update the Jira issue (summary, description, acceptance criteria) and the PR title/description to match the actual final scope, not just the original ask - both, not just whichever is more convenient at the time. If the PR already exists, edit its description as soon as the scope changes rather than leaving it to describe a narrower change than what's actually in the diff.

## Commands

```bash
npm run dev                    # Start dev server (localhost:3000)
npm run build                  # Production build
npm run lint                   # ESLint
npm run lint:css               # Stylelint - custom rule guarding globals.css's cascade-layer wrapping (see CI section)
npm run format                 # Prettier, write (format:check to check only; CI runs the check)
npm run typecheck              # tsc --noEmit
npm test                       # Jest, run once
npm run test:watch             # Jest watch mode
npm run test:coverage          # Jest with coverage (enforces thresholds in jest.config.js)
npx playwright test            # E2E suite (chromium/firefox/webkit; auto-starts the dev server locally, a production build in CI)
```

Bobbin (the offline puzzle game at `/bobbin` → `/bobbin/play`, a standalone Vite app in `games/bobbin/`, see `reference/bobbin/README.md`): `npm run bobbin:dev`, `npm run bobbin:build` (into gitignored `public/bobbin/`, including its service worker), `npm run bobbin:calibrate` (difficulty report). `npm run build` runs `bobbin:build` before `next build`, and Playwright's web server builds it too, so `/bobbin` exists for `tests/bobbin.spec.ts`; under a plain `npm run dev`, `/bobbin` 404s until you've run `bobbin:build` once. Its Jest tests run in the normal `npm test`, and `npm run typecheck` checks it via its own `games/bobbin/tsconfig.json`.

Run a single Jest test file: `npx jest path/to/file.test.tsx`. Run a single Playwright spec: `npx playwright test tests/home.spec.ts`.

Other scripts (see `package.json`): `generate-external-manifest[:help]`, `init-external-local`, `validate-manifest` — all photo-gallery/storage-manifest tooling, documented in `reference/photo-gallery/README.md`. `import-groundhopper-stadiums` (dry run by default, `-- --apply` writes to production) adds the current league grounds to `stadia` as Groundhopper-only grounds - re-run each season, see `reference/spurs-women/groundhopper/README.md`. `qr -- <url>` makes a branded EllieAtWHL QR code (SVG + 2048px PNG, into gitignored `qr-codes/`) for any link, checking it decodes first; talk pages already serve their own at `/speaking/<slug>/qr.svg`/`qr.png` (WEB-306, generator in `src/lib/branded-qr.ts`). (`migrate-storage[:dry-run]` was the one-time migration script this list used to include - removed from `package.json` per WEB-123, now `scripts/migrate-storage-source.js`'s "doubly-inert" leftover, see that doc's "History" section.)

**Square-bracket routes**: quote paths in git commands for dynamic route files, e.g. `git add "src/app/spurs-women/matches/[matchId]/page.tsx"` — otherwise the shell treats `[matchId]` as a glob.

## CI

`.github/workflows/ci.yml` runs lint (ESLint, CSS lint and the Prettier format check as steps in the same job, plus a non-blocking `npm audit --audit-level=high` step), typecheck, Jest+coverage, and a production build as separate jobs on PRs/pushes to `main`/`develop`. `.github/workflows/playwright.yml` runs the E2E suite. Both have a `changes` job that the other jobs `need`, which works out which jobs a PR's changes can affect from a plain `git diff --name-only` between the PR's merge-base and head. Pushes run every job (a backstop in case a file is misclassified) unless every changed file is docs, the photo manifest or `.gitignore`. The diff and the rules live in one place, the `./.github/actions/detect-code-changes` composite action, rather than being copy-pasted into both workflow files. It has one output per job (`lint`, `typecheck`, `test`, `build`, `e2e`), set from the rules table in its `rules.js`: each changed file takes the first rule that matches it (order matters), a job runs if any changed file's rule lists it, and a file matching no rule runs everything. Change the table there, with a case in `scripts/__tests__/detect-code-changes.test.js`, not in this doc - see that file for the current rules rather than trusting a copy here. Docs-only and `auto/update-manifest-*` manifest-only PRs run no jobs (`.github/workflows/validate-manifest.yml`, the check that actually validates the photo manifest's shape, still runs unconditionally regardless), and nor do migration-only PRs, since no CI job reads `supabase/**` (WEB-342 tracks a SQL check). In `ci.yml` each job is gated as a whole on its own output (`if: needs.changes.outputs.<job> == 'true'`), so a skipped `lint`/`typecheck`/`test`/`build` still reports "skipped". `playwright.yml`'s `playwright` matrix job gates each *step* on `e2e` instead, never with a job-level `if:`, so the three required `playwright (<browser>)` checks still expand and report "success". Never move this gating to the workflow-trigger level (e.g. `paths-ignore` on `on:`), and don't swap the hand-rolled `git diff` back to a third-party filter action: `main`'s required status checks would get stuck "waiting to be reported". Why, including the `dorny/paths-filter` history: decision [0007](reference/decisions/0007-ci-change-gating-at-job-and-step-level.md). `.github/workflows/validate-manifest.yml` regenerates/validates the photo manifest. `.github/workflows/delete-closed-docs-audit-branch.yml` deletes every `docs-audit-*` branch whose PRs are all closed (when one closes, plus a Monday 09:00 UTC sweep for PRs with merge conflicts, which `pull_request` workflows skip), because the weekly docs audit routine closes superseded audit PRs but can't delete branches itself (WEB-326, see `reference/PROJECT_CONTEXT.md` "Deployment Pipeline"). `.github/workflows/label-prs.yml` labels every PR (WEB-356). It adds `core-site` / `spurs-women` from the files the PR changes, matching the Jira labels. It also adds `bug` for `bugfix/`/`hotfix/` branches, `enhancement` for `feature/` branches, `documentation` when every changed file is a doc, and `dependencies` when an existing npm dependency is upgraded (adding a new library doesn't count). The rules live in `.github/actions/pr-labels/rules.js`, tested by `scripts/__tests__/pr-labels.test.js`. When you add a fan-site file outside a `spurs-women/` folder, add it to that file's Spurs bucket, or its PRs will be labelled `core-site`. It only adds labels and isn't a required check. Why not actions/labeler: decision [0021](reference/decisions/0021-pr-labels-from-a-rules-module.md). None of these gate the actual Vercel deploy (git-push-to-deploy from `main`).

CSS lint (`npm run lint:css`) runs a single custom Stylelint rule (`stylelint-rules/no-unlayered-globals.mjs`), scoped to `globals.css` only, that fails if any style rule in that file isn't nested inside an `@layer` block. It's a separate npm script (and CI step) from `npm run lint` rather than folded into ESLint because Stylelint and ESLint are different tools with different configs. It's deliberately narrow: `globals.css` is the file that does its own `@layer` wrapping (plus wrapping the page-specific CSS files it imports via `layer(base)`), so it's the one place a rule can silently regress back to unlayered. The per-page CSS files under `src/styles/` (about-me.css, spurs-theme.css, etc.) are correctly *un*-layered internally by design — they only become layered via the `@import "..." layer(base)` that pulls them in (see `src/styles/spurs-theme-layer.css` for why Spurs Women's theme needs a one-line wrapper file to do this) — so the rule isn't applied to them.

## Architecture

### Two sections, one app
- `/` and siblings (`about-me`, `experience`, `projects`, `contact-me`, `london-2012`, `regicide`, `salesforce` (Lightning Rollout, Fantasy Football Draft, Free and Trial Orgs), etc.) — the personal site.
- `/spurs-women` and everything under it — the fan site, with its own layout, theme CSS, and data layer. Every API route is Spurs Women's, so the site's whole API is under `/spurs-women/api/` (WEB-255); the core site has none. See `reference/spurs-women/README.md` for its full page/component/schema map.

Server components are the default; client components (`'use client'`) only where interaction or browser APIs are required. Nested layouts share global nav/metadata while letting `/spurs-women` override.

### Data access layer (Spurs Women)
All Supabase/RSS/YouTube fetching goes through `src/lib/data/` (re-exported via `src/lib/data/index.ts`), organized by entity: `matches.ts`, `seasons.ts`, `teams.ts`, `stadiums.ts`, `players.ts`, `news.ts`. **Pages and components never fetch data directly.** Caching lives here too (`cache-utils.ts`, `cache-server.ts`, `cache-invalidation.ts`), built on Next.js `unstable_cache` with tag-based invalidation — TTLs and cache-key conventions are in `reference/spurs-women/cache/README.md`. Cache failures fall back to a direct DB fetch and throw a descriptive `CacheError` if both fail (never silently return an empty array). Any select whose row count grows with time (a whole table, or a table filtered by something that keeps accumulating rows, like all matches or one team's `player_stats`) goes through `fetchAllPaginated` (`src/lib/utils/paginate.ts`) with a unique `id` tiebreaker in its ordering, since PostgREST silently truncates a plain select at 1000 rows rather than erroring (WEB-167/WEB-168). `generic-fetchers.ts` already does this, so callers going through it are covered. Selects bounded by a single match/player/season, or over small fixed reference tables (`seasons`, `competitions`, `stadium_names`), don't need it.

Database is Supabase/Postgres; core tables are `matches`, `teams`, `seasons`, `competitions`, `stadia`, `stadium_names`, `players`, `player_history`, `player_stats`, `media` — full field-level schema in `reference/spurs-women/admin/ADMIN_SYSTEM_DOCUMENTATION.md`.

### Admin system (`/spurs-women/admin`)
Supabase Auth, authorization restricted to a single email (`ADMIN_EMAIL` env var). Auth, the CSRF Origin check, and rate limiting for every `/spurs-women/api/admin/*` route are enforced centrally in `src/lib/supabase/middleware.ts#updateSession` (not per-route-handler — that duplication is what let two routes ship without auth checks pre-WEB-70), so a new admin route inherits protection automatically; route handlers themselves just use the shared `supabaseAdmin` client from `@/lib/admin-api` (the Supabase **service role** client, which bypasses RLS — never expose it to a code path outside `/spurs-women/api/admin/*`).

The admin page was decomposed from one ~3,100-line file into:
- `src/types/spurs-women-admin.ts` — shared entity types
- `src/hooks/useSearchPagination.ts` — generic search+pagination
- `src/hooks/admin/{useMatchesAdmin,useTeamsAdmin,usePlayersAdmin,useStadiumsAdmin,usePlayerStatsModal}.ts` — per-entity state/CRUD; `usePlayerStatsModal` is separate because that modal is opened from both the matches and players tabs (the trickiest cross-hook wiring point — see the "adds player stats to a player" test in `page.test.tsx`)
- `src/components/spurs-women/admin/tables/*` — thin per-entity wrappers around shared `DataTable.tsx`
- `src/components/spurs-women/admin/modals/*` — thin per-entity wrappers around shared `FormModal.tsx`
- `src/components/spurs-women/admin/RelatedList.tsx` — deliberately *not* merged onto `DataTable` despite similar-looking table rendering. Don't "simplify" these into one component — see decision [0013](reference/decisions/0013-relatedlist-not-merged-into-datatable.md).

Admin components live under `src/components/spurs-women/admin/` (moved in WEB-348), while `src/hooks/admin/`, `src/lib/admin/` and the admin types deliberately stay top-level: `components/` is organised by section, everything else by concern. Don't nest the rest to "finish" it - see decision [0016](reference/decisions/0016-admin-components-nested-under-spurs-women.md). The admin API is the exception because `src/app/` is the URL tree: all API routes live under `src/app/spurs-women/api/`, with old public URLs redirecting, never rewriting (decision [0025](reference/decisions/0025-api-routes-under-spurs-women.md)).

Match score/stat fields must be saved as `null` when blank, never `0` — a blank and a genuine zero are semantically different (`matches.ts` filters on `spurs_score is null` to detect unscored fixtures). Always build match payloads via `buildMatchPayload` in `src/lib/admin-match-payload.ts` rather than constructing them inline.

### Security

- **Vulnerability reports** — `SECURITY.md` asks reporters to use GitHub's private vulnerability reporting, so a report arrives as a private draft security advisory on the repo (WEB-357). This repo is public, so until the advisory is published, keep the details out of everything public: no branch name, commit message, PR or code comment that describes the problem. Develop the fix in the advisory's temporary private fork, not on a normal branch, and merge it from the advisory (that merge deploys, like any merge to `main`, so it needs Ellie's go-ahead). GitHub Actions and Vercel previews don't run in that fork, so before merging, run every CI check locally: `npm run lint`, `lint:css`, `format:check`, `typecheck`, `test:coverage`, `build` and `npx playwright test`, plus `/code-review`. If `main`'s required status checks block the merge from the advisory, ask Ellie how to proceed rather than bypassing them. Track it in Jira as a WEB issue under WEB-46 Security & Compliance, labelled for its section, with only the advisory's `GHSA-...` ID and a vague summary, never the exploit details. Publish the advisory once the fix is live.
- **Headers & CSP** — set site-wide in `next.config.ts`'s `headers()` (CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and HSTS in production only). The CSP directives are hand-scoped to the third-party hosts this app actually loads (YouTube/Spotify/OpenStreetMap embeds, Supabase, FullStory, Vercel Analytics) rather than left permissive — when adding a new external script/embed/API call from the browser, it needs a matching CSP entry or it'll be silently blocked; verify with a dev-server pass and check the browser console for CSP violations before shipping. A dev-server pass on localhost doesn't cover code that behaves differently there: the contact form skips reCAPTCHA and simulates submission on localhost, which is how a CSP that blocked both reCAPTCHA and the form's POST to Salesforce shipped unnoticed for three months (WEB-242). For anything like that, test a production build served on a non-localhost hostname (`npx next build && npx next start`, then `http://127.0.0.1:3000`; the dev server won't hydrate on 127.0.0.1). `src/__tests__/csp.test.ts` guards the entries the contact form needs. Requests to `localhost` never get `upgrade-insecure-requests`, because WebKit would upgrade the local server to https and fail (WEB-343). Every other header is identical there, and `127.0.0.1` gets exactly what production does.
- **CSRF & rate limiting on `/spurs-women/api/admin/*`** — see the Admin system section above; both are centralized in `src/lib/supabase/middleware.ts`, not per-route.
- **Rate limiting on external proxy routes** — `/spurs-women/api/news`, `/spurs-women/api/videos`, and `/spurs-women/api/podcasts` proxy to YouTube/RSS/Acast and are rate-limited (`src/lib/rate-limit.ts`, in-memory/best-effort, no Redis/KV infra here) and, more importantly, cached via the existing `src/lib/data/news.ts` wrappers (`getSpursWomenNews`/`getSpursWomenVideos`/`getPodcasts`, built on `createCachedFunction` — see `src/lib/data/cache-utils.ts`) rather than hitting the upstream feed on every request. Don't reintroduce a raw uncached fetch to these feeds in a route handler; go through the data layer.
- **MCP server (`/spurs-women/mcp`)** — public, no auth by design, read-only: it serves the same data the fan site already shows, via `src/lib/mcp/read-tools.ts` over the cached data layer. It is a route handler in the page tree (`src/app/spurs-women/mcp/route.ts`, deliberately not under `/spurs-women/api`) outside both admin middleware guards, so `read-tools.ts` and that route must never import `supabaseAdmin` or write-capable code (a Jest guard asserts every tool is `get_`/`list_`/`search_`). It's rate-limited and its list tools are page-capped because it shares the site's free-plan Vercel/Supabase quotas, which hard-cap rather than bill. See `reference/spurs-women/mcp/README.md`.
- **Admin MCP server (`/spurs-women/mcp/admin`)** — Ellie only. It sits outside **both** admin middleware guards (`/spurs-women/admin/*` would redirect token-only clients to login, and `/spurs-women/api/admin/*` is cookie/Origin-based), so it does its own bearer auth in the route: `isAuthorizedAdminRequest` (`src/lib/mcp/admin-auth.ts`) checks the `MCP_ADMIN_TOKEN` env var in constant time, and fails closed (every request gets a 401) if the env var is unset. Never add a code path in `src/app/spurs-women/mcp/admin/route.ts` that reaches the MCP handler without that check, since it guards the service role key: its write tools (`src/lib/mcp/write-tools.ts`, WEB-251) reach `supabaseAdmin` through the admin services. Only this route may import `write-tools.ts` (a Jest guard asserts the public route never loads it). Rate-limited at 120/min like `/spurs-women/api/admin/*`. Token setup, rotation and connecting: `reference/spurs-women/mcp/README.md`.
- **Input validation on admin writes** — every entity CRUD route under `/spurs-women/api/admin/*` (matches, media, teams, players, player-stats, player-history, stadia, stadium-names) has POST/PUT/DELETE as a thin `adminWriteRoute` wrapper around a service in `src/lib/admin/services/` (WEB-83), which validates the body with a zod schema (blanks become `null`, unknown keys are stripped), runs cross-field rules (including the match score rules in `src/lib/admin/match-score-rules.ts`) against the row as it will be after the write, writes with `supabaseAdmin`, and invalidates caches. Invalid input gets a 400 and writes nothing. The exceptions are `/spurs-women/api/admin/photo-upload` and `.../finalize` (hand-validated multipart/blob payloads; finalize writes its `media` row itself) and `/spurs-women/api/admin/cache/revalidate` (no body). Add new entity writes as a service, not inline in a route, so the admin MCP write tools (WEB-251) share the same checks. Rules and response shapes: `reference/spurs-women/admin/ADMIN_SYSTEM_DOCUMENTATION.md`, "Input validation".
- **No raw HTML from the database** — `competitions.icon_svg` is rendered by `CompetitionIcon` via an allowlist parser (`src/lib/utils/safe-svg.ts`), not `dangerouslySetInnerHTML`. Don't reintroduce `dangerouslySetInnerHTML` for stored content.

### Styling
Modular CSS under `src/styles/` (not one monolithic `globals.css`) — `variables.css` (CSS custom properties), `main-theme.css` (global/shared: buttons, navbar, footer, page headers — only for styles used on 3+ pages), and one file per page/section (`about-me.css`, `experience.css`, `projects.css`, `blog.css`, `salesforce.css`, `speaking.css`, `home.css`, `spurs-theme.css`, `not-found.css`). `spurs-theme.css` is imported by `src/app/spurs-women/layout.tsx` directly, not by `globals.css`, so it only loads for that route tree. Full conventions, anti-patterns, and dark-mode/responsive patterns are in `reference/CSS_ARCHITECTURE.md` — read it before adding styles.

Rules worth internalizing: colors always via CSS variables (never hardcoded hex — note `rgba()` can't consume a CSS variable, so transparent variants need their own variable or plain `opacity`), no `!important` unless unavoidable, page-specific styles never go in `main-theme.css` and vice versa.

Every button uses the shared `Button` component, apart from a short list of documented exceptions in `reference/BUTTONS.md` (tabs, image tiles, board slots and the like). `src/__tests__/raw-buttons.test.ts` fails on any other raw `<button>` or `role="button"`. Never make a clickable `<div>`; use a `<button>`.

### Testing
Jest + React Testing Library for unit/component tests (`__tests__/` directories colocated with source, `ComponentName.test.tsx` / `utilityName.test.ts`), Playwright for E2E (`tests/*.spec.ts` and `tests/spurs-women/*`). New components/utilities are expected to include tests. `jest.config.js` enforces coverage floors via `test:coverage` (not plain `npm test`) — set a bit below the current baseline so they catch real regressions without being fragile; raise them as coverage improves, never lower them to unblock a PR. API routes are not covered by Jest (Next.js App Router server-side fetch/Request mocking is impractical here) — they're exercised by the Playwright suite and manual testing instead. Full current coverage breakdown and known gaps: `reference/testing/README.md`.

### Path alias
`@/*` maps to `src/*` (see `tsconfig.json`).

## Decisions

Record architectural and technical decisions in the decision log, `reference/decisions/` (one file per decision, format and index in its `README.md`), not in `PROJECT_CONTEXT.md`, this file, feature docs or long code comments. Docs describe how things work today and link to the entry for the why. When a decision changes, revise or supersede its entry rather than deleting it. A one-line "deliberately X because Y" comment next to the code it explains can stay a comment.

## Collaboration

When making recommendations:

- Explain the reasoning behind significant architectural decisions.
- Prefer improving existing patterns over introducing new ones.
- Follow the established conventions in this repository unless there is a compelling reason not to.
- If multiple reasonable approaches exist, recommend one and briefly explain why.
- When documentation needs updating because of code changes, update it as part of the same piece of work rather than leaving it for later.