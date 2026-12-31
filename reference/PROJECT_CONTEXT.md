# Project Overview

This project is the consolidation of two existing websites into a single, well-structured Next.js application.

## Project Nature

This is a personal, non-commercial project and an unofficial fan site.

While professional engineering standards and best practices are applied, decisions are intentionally balanced against:

  - Personal maintainability rather than team scale
  - Learning and experimentation
  - Low operational and cognitive overhead

As a result, some enterprise-grade tooling and processes are intentionally deferred unless they provide clear value.

## Copyright & Trademark Considerations

The Spurs Women section of this site is an unofficial fan project and is not affiliated with or endorsed by Tottenham Hotspur Football Club or any related entities.

Care must be taken to minimise the risk of copyright or trademark infringement, particularly with respect to:
  - Club logos, crests, and official branding
  - Commercial imagery or promotional assets
  - Kit designs and sponsor marks

Design and implementation guidelines:
  - Avoid use of official logos, crests, or trademarks as primary design elements.
  - Prefer original photography, personally taken images, or permissibly licensed assets.
  - Where club-related imagery appears incidentally (for example in photographs), it should be contextual and non-commercial in nature.
  - Avoid creating visuals that could be interpreted as official branding, merchandise, or marketing material.

These considerations may influence design, styling, and content decisions and should be taken into account when adding new features or visual elements.

## Background

  - I originally built my personal website using vanilla HTML, JavaScript, and CSS. The code for this lives in the `myPortfolioWebsite` repository.
  - I later built an unofficial Spurs Women website using Next.js and Tailwind CSS. The code for this lives in the `SpursWomenSite` repository.
  - I am now migrating both sites into a single Next.js and Tailwind CSS codebase.
  - The end goal is one website, where:
    - My personal site content forms the primary site.
    - The Spurs Women site lives under a dedicated sub-route (for example `/spurs-women`).
  - This is both a functional website and a learning exercise, with a strong emphasis on maintainable architecture and best practices.

## Current State

**Completed Infrastructure:**
  - ✅ Next.js project with App Router is set up and running
  - ✅ TypeScript configuration implemented
  - ✅ Tailwind CSS v4
  - ✅ Component architecture established with proper folder structure
  - ✅ Shared Button component with TypeScript variants and migration guide
  - ✅ Basic personal site pages migrated (about-me, experience, projects, contact-me, etc.)
  - ✅ Spurs Women section structure established under `/spurs-women` route
  - ✅ Supabase integration added for future data needs
  - ✅ RSS parser integration for content feeds

**Technical Implementation:**
  - ✅ Feature-based organization implemented
  - ✅ Server components used by default
  - ✅ Proper TypeScript typing throughout
  - ✅ Tailwind design tokens and CSS variables established
  - ✅ Component composition patterns in place
  - ✅ ESLint configuration for code quality

## Target Architecture

### Core Technology Stack

  - Framework: Next.js 16.5.3 (App Router)
  - Styling: Tailwind CSS v4
  - Language: TypeScript 5
  - Deployment: Vercel (or equivalent static-first hosting)
  - Package management: npm
  - Additional: Supabase for data, RSS Parser for content feeds

### High-Level Structure

  - A single Next.js application.
  - Feature-based organisation rather than page-based sprawl.
  - Clear separation between:
    - Shared, global components and styles.
    - Personal site features.
    - Spurs Women–specific features.

Example (conceptual) structure:

```
app/
  layout.tsx
  page.tsx
  spurs-women/
    layout.tsx
    page.tsx

components/
  ui/
  layout/
  navigation/

features/
  personal/
  spurs-women/

lib/
  constants/
  utils/

styles/
  globals.css
```

**Note:** this conceptual `features/` layout was the original target and was never built as a literal top-level `src/features/` directory - no such directory exists in the repo. What was actually implemented (see "Two sections, one app" in `CLAUDE.md`, and `reference/spurs-women/README.md` for the Spurs Women file map) groups by *type* rather than by feature: `src/app/{...,spurs-women/}` for routes, `src/components/spurs-women/` for Spurs Women–specific components alongside shared ones, `src/lib/data/` for the Spurs Women data layer, and `src/styles/spurs-theme.css` for Spurs Women theming. The "Clear separation between shared/personal/Spurs Women" goal above is still met, just via per-directory subfolders/naming conventions rather than a dedicated `features/` tree - so treat this code block as historical intent, not current structure.

## Requirements

### Functional Requirements

  - Fully responsive and mobile-friendly.
  - Clean navigation between the personal site and the Spurs Women section.
  - Spurs Women content must be clearly scoped and not leak into the personal site unintentionally.
  - Existing content from both sites must be preserved.

### Non-Functional Requirements

  - Built using Next.js and Tailwind CSS only.
  - Use TypeScript everywhere.
  - Follow modern React and Next.js best practices.
  - Avoid hacks, one-off overrides, or brittle workarounds.
  - Optimise for readability and long-term maintainability over speed of delivery.

## Design & Styling Principles

  - Tailwind CSS is the primary styling mechanism.
  - No inline styles unless absolutely unavoidable.
  - **ALWAYS use CSS variables (via Tailwind config and `:root`) for colors - never hardcode color values in CSS**
  - Use CSS variables for:
    - Colours (mandatory - no hardcoded hex values)
    - Spacing where appropriate
    - Font decisions
  - **CSS Variable Limitation**: CSS variables cannot be used with `rgba()` functions for opacity (e.g., `rgba(var(--color), 0.2)` is invalid CSS). When transparency is needed, either:
    - Use hardcoded RGB values with opacity (e.g., `rgba(120, 190, 232, 0.2)`)
    - Create separate CSS variables for transparent versions
    - Use opacity CSS properties instead of rgba values
  - Design tokens should be defined once and reused.
  - Components should be flexible and configurable rather than duplicated.

The personal site and Spurs Women section may have different visual identities, but they should still share:
  - Layout primitives
  - Typography scales
  - Spacing conventions

## Component Architecture

  - Components should be small, focused, and composable.
  - Prefer composition over inheritance.
  - Shared components live outside feature folders.
  - Feature-specific components live within their feature boundary.

Guiding principles:
  - No hard-coded text inside reusable components.
  - Props should be explicit and typed.
  - Components should not assume routing context unless they are route-level components.

## Routing & Navigation

  - Use the Next.js App Router exclusively.
  - `/` and related routes belong to the personal site.
  - `/spurs-women` and sub-routes belong to the Spurs Women site.
  - Use nested layouts to:
    - Share global navigation and metadata.
    - Allow the Spurs Women section to override layout elements if needed.
  - Navigation should feel seamless but clearly indicate which section the user is in.

## State & Data Management

  - Prefer server components by default.
  - Use client components only where interaction or browser APIs are required.
  - Avoid global state unless absolutely necessary.
  - If shared state is needed, prefer:
    - URL state
    - Props
    - Server-derived data
  - Any future data sources (for example Supabase) should be abstracted behind a small data access layer.

## Migration Strategy

**Completed Phases:**
  - ✅ New Next.js project setup with TypeScript and Tailwind CSS
  - ✅ Global styles, layout, and navigation established
  - ✅ Basic personal site pages migrated (about-me, experience, projects, contact-me, etc.)
  - ✅ Spurs Women site structure established under `/spurs-women`
  - ✅ Shared component system foundation (Button component with variants)
  - ✅ Design token system and CSS variables established

## Testing Strategy

  - Comprehensive automated testing is now standard practice.
  - Primary emphasis on:
    - Unit tests for all new components and utilities
    - Component testing with React Testing Library
    - TypeScript for compile-time correctness
    - Jest for test runner and coverage
  - **MANDATORY**: All new components and utilities must include tests
  - Coverage targets: Aim for >90% coverage on new code
  - Manual testing still important for integration flows

### Testing Requirements for New Development

**All new features MUST include:**
1. **Unit Tests** - For utility functions and pure logic
2. **Component Tests** - For React components using React Testing Library
3. **Edge Case Testing** - Error states, missing props, invalid inputs
4. **Accessibility Testing** - ARIA labels, semantic structure
5. **TypeScript Coverage** - Proper typing for all new code
6. **Mutation Testing** - Applied to new/changed tests to ensure they are robust and meaningful

**Test File Organization:**
- Place tests in `__tests__` directories alongside source code
- Follow naming convention: `ComponentName.test.tsx` or `utilityName.test.ts`
- Use descriptive test names that explain the behavior
- Group related tests with `describe` blocks

**Quality Standards:**
- Tests must pass in CI (`.github/workflows/ci.yml`) on PRs/pushes to `main`/`develop` - but this does not gate the actual Vercel deploy itself, which is a direct git-push-to-deploy from `main` with no staged/gated pipeline (see "Deployment Pipeline" below)
- New code should not reduce overall test coverage
- Tests should be maintainable and easy to understand
- Use proper assertions and avoid brittle selectors

## Performance & Optimisation

  - Prefer static rendering where possible.
  - Use Next.js image optimisation for all images.
  - Avoid unnecessary client-side JavaScript.
  - Monitor bundle size and component boundaries.
  - Performance decisions should be intentional and documented.

## Development Principles

  - Clarity over cleverness.
  - Explicit is better than implicit.
  - Prefer boring, well-understood solutions.
  - Treat this codebase as something that will be returned to in years, not weeks.

## Technical Decisions

The reasoning behind each decision lives in the [decision log](./decisions/README.md).
This section summarises what holds today and links to the entry for the why.

### Error Handling & Error Boundaries

Next.js route-level `error.tsx`/`not-found.tsx` boundaries (no bespoke
error-boundary abstraction), `trackError()` from client-rendered boundaries
only, a visible `ErrorState` for fetch failures instead of a silent empty
state, retry with backoff on external fetches, and a narrow offline fallback
rather than a full PWA (Bobbin is the deliberate exception). Why:
[0002](./decisions/0002-route-level-error-boundaries.md).

Current state:
  - `src/app/not-found.tsx` exists and is in use, for every path outside `/spurs-women`. `src/app/spurs-women/not-found.tsx` (WEB-364) is the section's own, reached by Spurs pages' `notFound()` calls and, via the `src/app/spurs-women/[...missing]` catch-all, by unknown Spurs paths. Both show the same football game, `src/components/GoalpostGame.tsx` (WEB-101), in their section's colours; its shot physics are a pure module, `src/lib/goalpost-game.ts`. Next.js 16 serves any `notFound()` render as its bare error shell (`<html id="__next_error__">`) and the client then renders the page, so `beforeInteractive` scripts like `public/theme-script.js` don't run there; `ThemeProvider` applies the theme and removes `data-theme-loading` itself for that reason. `src/app/spurs-women/error.tsx` (WEB-96) was the first `error.tsx` boundary in the codebase, sitting above every `/spurs-women` route (matches, players, teams, stadiums, seasons, admin, etc.). Since then, WEB-125 (2026-08) added `src/app/error.tsx` and `src/app/global-error.tsx` (a root boundary for core-site routes, plus the top-level fallback Next.js requires for errors thrown in the root layout itself) and `src/app/spurs-women/admin/error.tsx` (a nested boundary that now catches admin-route errors before they'd reach `spurs-women/error.tsx`, per Next.js's nested-boundary precedence). `src/components/ErrorBoundary.tsx` is also available as a reusable component-level boundary (used where a component tree needs to fail independently of a route-level boundary) with a `context` prop for `trackError()` attribution.
  - `trackError()` (WEB-97, extended by WEB-125) is called from `src/app/error.tsx`, `src/app/global-error.tsx`, `src/app/spurs-women/error.tsx`, `src/app/spurs-women/admin/error.tsx`, and `src/components/ErrorBoundary.tsx` - each client-rendered boundary where it can actually reach FullStory. It's deliberately not called from API routes or `cache-utils.ts`'s `CacheError` path, since both run server-side where `trackError()` no-ops - server-side errors are still `console.error`-only.
  - `src/components/ErrorState.tsx` (WEB-98) is the shared error-state component; `MatchesClient`, `MediaGallery`, `TeamClient`, and `StadiumClient` use it instead of silently rendering an empty/no-data state on fetch failure. `src/lib/data/client.ts` - the client-side fetcher module the original WEB-63 audit flagged - turned out to be dead code (zero callers besides its own test) once investigated, so it was deleted rather than "fixed."
  - `src/lib/retry.ts` (WEB-99) provides `retryWithBackoff()`, wrapping the outbound RSS/YouTube fetches in `src/lib/rss.ts` and the podcast RSS fetch in `src/lib/data/news.ts` - the external proxy routes (`/spurs-women/api/news`, `videos`, `podcasts`) inherit it automatically since they call these same data-layer functions rather than fetching directly. Bounded at 3 attempts with exponential backoff by default; doesn't touch `src/lib/rate-limit.ts` (inbound) at all.
  - `public/sw.js` (WEB-100) is a minimal service worker that precaches exactly one file, `public/offline.html` (a self-contained static page, no JS/CSS dependencies), and serves it only for failed navigation requests - everything else (assets, API calls) passes straight through, untouched. Its cache cleanup on `activate` only deletes caches carrying its own `site-offline-fallback-` prefix (WEB-194): Cache Storage is shared by every service worker on the origin, so a "delete everything that isn't mine" cleanup would also wipe other workers' caches (e.g. Bobbin's `/bobbin/` precache) - any future worker must follow the same own-prefix-only rule. Registered client-side by `src/components/ServiceWorkerRegistration.tsx`, production builds only (a dev-registered SW fights Next's own hot-reloading). `src/components/OfflineBanner.tsx` shows a fixed, site-wide banner via `useSyncExternalStore` subscribed to the browser's `online`/`offline` events - fixed positioning (`z-[200]`, matching `SkipLink`'s convention) is required because the core site's navbar is itself `position: fixed` (`z-index: 100` in `main-theme.css`), so a normal in-flow banner would render correctly in the DOM but sit invisibly behind it.

Bobbin's own service worker (`/bobbin/sw.js`, scoped to `/bobbin/`, `bobbin-`-prefixed caches) sits alongside the root `sw.js`; the page is served at `/bobbin/play` by a rewrite to the static build in `public/bobbin/`, and `/bobbin` redirects there (WEB-197). It can't be `/bobbin/` because Next strips trailing slashes, and a slash-less scope broke installing on Android. See `reference/bobbin/README.md` for how the two workers coexist.

### Internationalisation / Localisation (i18n)

None: the site is English-only. If ever needed, use Next.js built-in i18n
routing or a lightweight library. Why: [0003](./decisions/0003-no-internationalisation.md).

### Image Optimisation Beyond Next.js Defaults

Use `next/image` everywhere possible on its defaults, with no custom image CDN
logic beyond Vercel's. Always specify `sizes` for responsive images, prefer
static imports for local images, and optimise Spurs Women media at source where
possible. Why: [0004](./decisions/0004-next-image-defaults.md).

## Content Strategy
### CMS for Content Management

No CMS: content lives in code, or in Supabase where it's data-driven.
Blog-style content is static Markdown if needed, or Supabase/RSS for
structured feeds; prefer static generation, and no full blogging engine. Why:
[0005](./decisions/0005-no-cms.md).

### SEO Optimisation

Decision:
  - Use Next.js metadata API.
  - Manual, intentional SEO rather than automation-heavy tooling.

Scope:
  - Page-level titles and descriptions.
  - Open Graph metadata for key pages.
  - Semantic HTML.
  - Sitemap and robots.txt.

Current implementation (WEB-238 - ranking the core site for "Ellie Matthewman"):
  - `src/lib/site.ts` is the single source for the site URL, name, default
    title/description, current `JOB_TITLE`, the headline numbers
    (`SALESFORCE_YEARS`, `SALESFORCE_CERTIFICATIONS` - used by the home page
    credentials strip, About Me, the Experience subtitle and
    `SITE_DESCRIPTION`; a `CertificationsTab` test checks the count), and the
    external profiles (`PROFILES`, labelled; `PROFILE_URLS` is derived from it).
  - Root layout sets `metadataBase`, a name-first default title and the
    `%s | Ellie Matthewman` title template, so core-site pages only set their
    own short title (e.g. `'Experience'`) - don't prefix titles with
    "EllieAtWHL - " or the name. Open Graph/Twitter titles don't go through the
    template, so those spell out `'X | Ellie Matthewman'` themselves.
  - Spurs Women opts out of the template: its layout has its own `%s`
    template, and `src/lib/metadata.ts`'s helpers return `absolute` titles (a
    layout's template doesn't reach the `page.tsx` beside it).
  - Spurs Women share tags (WEB-318): `generatePageMetadata(title,
    description, path)` in `src/lib/metadata.ts` also sets the page's
    canonical, `openGraph` (url, type, `siteName` "EllieAtWHL · Spurs Women
    (Unofficial)") and a `summary_large_image` Twitter card. Pass the page's
    relative path, or `null` for a not-found result. Match, player, team and
    season pages get a description built from their data
    (`src/lib/og/card-data.ts`): for a player, her squad number, position,
    country and legacy number, and whether she's a current or former player;
    for a team, Tottenham's played/won/drawn/lost against them; for a season,
    its record so far.
    The image comes from each route's `opengraph-image.tsx`, which draws a
    text-only card with the builders in `src/lib/og/`. A page without its own
    file shows its parent section's card. Why text-only and generated:
    decision [0023](./decisions/0023-spurs-women-share-cards.md).
  - Favicons (WEB-363) are set in each layout's `metadata.icons`, never with
    an `app/favicon.ico` or `app/icon.*` file: Next.js adds those to every
    page, so the Spurs Women pages would get the main site's icon as well as
    their own. The source of each icon is an SVG of the EE mark, drawn on a
    32-unit grid: `public/icon.svg` (brand green) and
    `public/spurs-women/icons/icon.svg` (Spurs navy `#132257`). The
    `favicon.ico` beside each one (16, 32 and 48px) and the main site's
    `public/apple-touch-icon.png` (180px, full-bleed square because iOS rounds
    the corners itself) are rendered from the SVG, e.g.
    `magick -background none -density 1200 icon.svg -resize 32x32 icon-32.png`
    for each size, then `magick icon-16.png icon-32.png icon-48.png favicon.ico`.
    Re-render them if the SVG changes.
  - The home page (`src/app/page.tsx`, a server component wrapping the client
    `HomeHero`) has the page's only `<h1>` ("Ellie Matthewman"), a canonical
    URL, and schema.org `Person` + `WebSite` JSON-LD with `sameAs` links to
    `PROFILE_URLS`. Update `PROFILES` when a profile is added or removed.
  - Under the hero, a credentials strip (`HIGHLIGHTS` in `HomeHero.tsx`,
    WEB-274) links each highlight to the internal page that backs it up. The
    Experience page's tabs are linkable by hash (`/experience#awards`,
    `#certs`, `#volunteer`, `#work`) for this.
  - The Projects page (WEB-275) uses the same Experience-style tabs
    (Salesforce, Speaking & Media, Games, Volunteering), also linkable by hash
    (`/projects#games`). Both pages share `TabNavigation` and the
    `useHashTab` hook rather than copies. Projects content is data in
    `src/lib/projects.ts`: add a project there as a new entry (no `href` makes
    it a "Coming soon" card). Unlike Experience, Projects renders every panel
    and hides the inactive ones, so all project links are in the server HTML.
  - Speaking & Media (`/speaking`, WEB-271) and its talk pages
    (`/speaking/[slug]`, WEB-304) are data in `src/lib/speaking.ts`, whose
    top comment explains how to add a talk, slides and resources. A talk with
    a `slug` gets a page, plus share links and a branded QR code at
    `/speaking/<slug>/qr.svg`/`qr.png` (WEB-306), so the slug must never
    change once printed. A talk given at several events (WEB-308) keeps one
    `TALKS` entry per event, all with the same `slug`, and each keeping the
    title it was given under (WEB-310: the page is headed by the newest, and
    an event with a different title shows it in its events row).
    `talksWithPages()` groups them into one page that lists each event
    (newest first) with its co-speaker, and embeds every event's deck, each
    under the event it's from (WEB-310). Two or more decks get a tab each,
    labelled with the event and newest first, and only the selected deck's
    iframe is rendered (WEB-314, `src/components/TalkDecks.tsx`, reusing the
    shared `TabNavigation`). A user group session (`USER_GROUP_TALKS`) of a
    talk with a page takes the same `slug` (WEB-314), so the page lists it
    among its events and its `/speaking` row links there; given the same
    `slides` URL as a conference, that deck is shown once, under the newest
    event, with an "Also used at" note naming the others. `summary` and `resources` describe
    the talk, so they go on just one of its entries (a test checks this). A
    talk with a page doesn't show its events' `link` there or on `/speaking`
    (its title links to the page instead), so each event's link goes in its
    `resources` (a test checks this too). A resource's optional
    `group` (WEB-310) lists it under a subheading on the talk page, e.g. one
    per section of the talk; ungrouped resources come first. A co-speaker
    in `CO_SPEAKER_PROFILES` (WEB-311) has their name linked to their
    profile wherever it's shown (the `CoSpeaker` component), rather than
    listed as a resource.
  - WEB-269 connects the Salesforce and Basildon/Green Party identities (Google
    treated them as different people). The `Person` node adds `jobTitle`,
    `memberOf` (London Salesforce Developer Group, Green Party) and
    `homeLocation` (Basildon), and `PROFILES` includes the Who Can I Vote For
    candidate page. About Me's intro card renders the same `PROFILES` as visible `rel="me"`
    links, so crawlers can follow them, and a "Closer to Home" card covers
    the Basildon community work. The Experience page's Volunteer tab lists
    the candidacies and the treasurer role. Keep these dates and titles
    matching LinkedIn.
  - `/links` (WEB-398) replaces Ellie's Linktree: one column of buttons for
    `PROFILES`, the newest talk pages (`latestTalkPages`), the developer
    group's pages (`LONDON_DEVELOPER_GROUP_LINKS`) and a few pages of this
    site. The footer and the contact form's thank-you page link to it. It
    links the contact form rather than publishing an email address. The
    Linktree account stays open, pointing here, because old slides, QR codes
    and bios may still use its address.
  - No canonical in the root layout - it would be inherited by every page.
    Set `alternates.canonical` per page instead (or in the route's layout for
    a client-component page, e.g. `contact-me/layout.tsx`). Metadata URLs
    (`openGraph.url`, images) are relative paths resolved by `metadataBase`,
    never a typed-out `https://ellieatwhl.co.uk/...` (WEB-270).
    `src/app/__tests__/canonical.test.ts` imports each sitemap route's metadata
    and fails if its canonical doesn't match its own path, if any OpenGraph or
    Twitter URL is absolute, or if the root layout sets a canonical.
  - `src/app/robots.ts` / `src/app/sitemap.ts` serve `/robots.txt` and
    `/sitemap.xml`. The sitemap is an explicit list of core-site routes and
    Spurs Women index pages, plus each talk page and every Spurs Women match,
    player, season, stadium and team page, read from the cached data layer
    (WEB-317). Teams are only those with a match on record, like the teams
    index's default list. `src/app/__tests__/sitemap.test.ts` fails if a
    `page.tsx` in either section is neither listed nor excluded
    (`EXCLUDED_ROUTES` / `SPURS_WOMEN_EXCLUDED_ROUTES`, which hold the private
    pages `robots.ts` disallows).
  - Off-site (manual, not code): Google Search Console / Bing Webmaster Tools
    verification and sitemap submission, and keeping the `PROFILE_URLS`
    profiles linking back to the site.

Explicitly out of scope:
  - Advanced keyword tracking
  - A/B testing
  - SEO dashboards

This is appropriate for a fan site.

## Development Workflow
### Git Commands & File Handling

**Important Note for Files with Square Brackets:**
When working with Next.js dynamic routes that contain square brackets (e.g., `[matchId]`, `[seasonId]`), always wrap the file path in quotes when using git commands:

```bash
# ✅ Correct - with quotes
git add "src/app/spurs-women/matches/[matchId]/page.tsx"
git add "src/app/spurs-women/seasons/[seasonId]/page.tsx"

# ❌ Incorrect - without quotes (shell interprets brackets as pattern matching)
git add src/app/spurs-women/matches/[matchId]/page.tsx
```

This prevents the shell from interpreting the square brackets as pattern matching characters and ensures the correct files are staged.

### Automated Testing

Mandatory for new code (see "Testing Strategy" above and
`reference/testing/README.md`). This reversed the original MVP decision of no
automated testing: [0014](./decisions/0014-automated-testing-is-mandatory.md).

Current state:
  - E2E testing with Playwright is now implemented: 22 spec files under `tests/` (13 personal-site/shared specs including `tests/accessibility.spec.ts` and `tests/bobbin.spec.ts`, plus 9 under `tests/spurs-women/*`, including `tests/spurs-women/mcp.spec.ts`), run via `npx playwright test` and in CI via `.github/workflows/playwright.yml` across chromium/firefox/webkit.

### Deployment Pipeline

Direct git-push-to-deploy from `main` via Vercel. GitHub Actions CI
(`ci.yml`: lint, typecheck, Jest + coverage, production build as separate
jobs; `playwright.yml`: E2E across chromium/firefox/webkit;
`validate-manifest.yml`: photo manifest) runs on PRs and pushes but doesn't
gate the deploy. Why: [0006](./decisions/0006-direct-vercel-deploys.md); how CI
runs only the jobs a PR's changes can affect: [0007](./decisions/0007-ci-change-gating-at-job-and-step-level.md).
`label-prs.yml` labels each PR: `core-site` / `spurs-women` from the files it
changes, plus `bug`, `enhancement`, `documentation` or `dependencies` from its
branch name, files and `package.json`, using the rules in
`.github/actions/pr-labels/rules.js`. It's not a required check. Why a rules
module rather than actions/labeler: [0021](./decisions/0021-pr-labels-from-a-rules-module.md).

Previews are skipped for PRs that can't change the site (WEB-303), to keep the
free plan's single build slot free for production and to save Vercel's Function
Storage. `vercel.json` does this in two ways:

- `git.deploymentEnabled` turns off deployments for `auto/update-manifest-*`
  branches, so a photo upload's manifest PR creates no deployment at all and its
  production deploy doesn't queue behind a preview.
- `ignoreCommand` runs `scripts/vercel-ignore-build.js`, which skips the build
  when every file the branch changes compared with `main` is in
  `scripts/lib/preview-build-filter.js`: docs, `supabase/**`, `.github/**`,
  tests, local scripts, test/lint config and Claude/repo config. Production
  always builds, and so does any preview where it can't work out what changed.
  A skipped build still counts towards Vercel's deployment quota and briefly
  takes the build slot, which is why manifest PRs use the branch rule instead.

That list is deliberately separate from CI's rules in
`.github/actions/detect-code-changes/rules.js`, which must still run the jobs
that check test, workflow and config changes.

A weekly docs audit (a Claude Code cloud scheduled task, Mondays 08:00, not a
GitHub Action) checks `README.md` and `reference/` against the code and opens a
`docs-audit-<date>` PR with any fixes. It then closes, without merging, any
earlier `docs-audit-*` PR still open, since each run audits `main` from scratch.
Its session can't delete branches, so `delete-closed-docs-audit-branch.yml`
deletes every `docs-audit-*` branch whose PRs are all closed (WEB-326). It runs
when a `docs-audit-*` PR closes, but GitHub skips `pull_request` workflows for a
PR with merge conflicts, so it also runs every Monday at 09:00 UTC (and on
demand) to catch those.

### Environment Configuration

Decision:
  - Environment variables managed via:
    - .env.local for development
    - Vercel environment variables for production
  - No custom config abstraction.

Rules:
  - No secrets committed to the repo.
  - Public vs server-only variables clearly separated.

### Database Connection Pooling (WEB-61)

None, and none is needed: the app only talks to Supabase over HTTP via
PostgREST, and Supabase pools Postgres connections on its side. Why:
[0008](./decisions/0008-no-app-managed-connection-pool.md).

### Database Schema Management (WEB-135)

The Postgres schema is tracked in git as SQL migration files under
`supabase/migrations/`, applied via the Supabase CLI, and automatically on
merge to `main`. Why (including no Supabase Branching and no Docker):
[0009](./decisions/0009-schema-migrations-in-git.md).

Workflow going forward:
  - New schema change: `supabase migration new <name>` creates an empty
    timestamped file in `supabase/migrations/`; write the SQL by hand; open a
    PR as normal. Once merged to `main`, the **GitHub integration** (below)
    applies it automatically - no manual `supabase db push` needed for the
    normal case. `db push` still works directly from the CLI too (used
    throughout WEB-61/135/136 before the integration existed, and still the
    right tool for testing a migration against the linked project - currently
    the production "Spurs Women" project, there is no separate staging
    project - before it's merged).
  - This loop (`migration new` -> hand-write SQL -> merge, or `db push`) does
    **not** require Docker.
  - Make schema changes through a migration file, not the Supabase dashboard
    directly, so this stays an accurate record. If a change does happen via
    the dashboard, reconciling it back into a migration file needs
    `supabase db pull`/`db diff` (see below).

GitHub integration (WEB-137):
  - Connected via the Supabase dashboard (Project Settings -> Integrations ->
    GitHub), pointing at this repo with "Deploy to production" enabled. On
    every push/merge to `main`, Supabase runs any migrations in
    `supabase/migrations/` that haven't already been applied - the same
    effect as running `supabase db push` by hand, just automatic.
  - This is a free-tier feature. Supabase Branching (per-PR preview
    databases, Pro plan) is deliberately not enabled; only "deploy migrations
    to production on merge" is on.
  - The review gate is the PR merge itself: there's no manual step between
    merging and the migration applying to production, so merge a
    migration-containing PR as carefully as you'd run `db push` directly.
  - Code in a migration PR must work both before and after the migration
    applies. With no staging database, the PR's CI build (which prerenders
    pages against production) and its Vercel preview both run against
    production while the migration hasn't run yet, and after merge the
    deploy and the migration start from the same push. So don't filter or
    select on a new column by name until a later PR (read whole rows and
    check the value in code instead), and don't test writes that send the
    new column on the preview. Don't `db push` early to get round this: that
    applies an unreviewed change to production (WEB-117).
  - `supabase/config.toml` is deliberately trimmed to `project_id` and
    `[db.migrations]`, since this project never runs the local stack
    (`supabase start`).

Docker dependency:
  - `supabase db pull` and `supabase db diff` **do** require Docker (they run
    a temporary shadow Postgres instance to diff schemas) - this machine
    doesn't have Docker installed, and installing Docker Desktop was judged
    not worth it for a project at this scale.
  - These two commands are only needed to reconcile schema drift (a change
    made outside a migration file) or to regenerate a full baseline from
    scratch - not for the normal add-a-migration loop above.
  - Workaround used to seed the initial baseline without Docker:
    `supabase db dump --dry-run` prints the exact `pg_dump` command and
    temporary scoped credentials the CLI would otherwise run inside Docker;
    running that command directly against a locally-installed `pg_dump`
    (`brew install libpq`, keg-only - binaries are under
    `$(brew --prefix libpq)/bin`, not on `PATH` by default) produces the same
    output without Docker. The resulting file was then registered as already
    applied with `supabase migration repair --status applied <version>`
    (since it captures existing state, not a change to run).

Current state (`supabase/migrations/`, 13 files as of 2026-12 - this list will
keep growing, so treat it as a sample of the pattern rather than an
exhaustive index; re-run `ls supabase/migrations/` for the current set):
  - `20260826173645_add_matches_fk_indexes.sql` (WEB-61) - the first
    migration, adding indexes on `matches.home_team_id`,
    `matches.away_team_id`, `matches.stadium_id`.
  - `20260826175328_baseline_schema.sql` (WEB-135) - a full schema-only dump
    of every table/column/constraint/index/view in the `public` schema at
    that point, captured via the `pg_dump` workaround above. Treat this as a
    point-in-time baseline, not a live mirror - it will drift from the real
    schema as new migrations are added on top, the same way any snapshot
    does.
  - `20260826180844_drop_unused_stoarge_source_type.sql` (WEB-136) - drops
    the dead `stoarge_source` enum type (typo preserved from the original
    name), a leftover from a completed Supabase-to-GitHub image migration.
  - `20260901180607_document_is_neutral_venue_column.sql` (WEB-137) - a
    comment-only migration documenting `matches.is_neutral_venue`, also used
    to verify the Supabase GitHub integration's auto-deploy.
  - `20260902180000_add_player_legacy_number.sql` (WEB-142) - adds
    `players.legacy_number`, a permanent sequential number assigned on a
    player's competitive debut.
  - `20260914123000_player_history_loan_direction.sql` (WEB-156) - replaces
    `player_history.is_loan` with a nullable `on_loan_from_team_id` FK so
    loan direction is derivable rather than a separate stored column.
  - `20261028011415_add_stadia_spurs_women_flag.sql` (WEB-224) - adds
    `stadia.spurs_women` so Groundhopper-only grounds (WEB-222) can share the
    `stadia` table without appearing on the Spurs Women pages.
  - `20261129121500_player_stats_shots_default_null.sql` (WEB-263) - drops
    the `0` defaults on `player_stats.shots`/`shots_on_target` (a blank must
    never become `0`, the same rule match scores already followed) and
    backfills the existing rows: clears the `0`s that came from the default
    rather than from recorded data, leaving genuine zero-shot rows alone.
  - `20261222203000_add_player_retired_on.sql` (WEB-165) - adds
    `players.retired_on`, so a retired player can be told apart from one
    with no club recorded (decision 0015).
  - `20261228120000_add_match_cancelled_and_2019_22_seasons.sql` (WEB-117) -
    adds `matches.cancelled` for fixtures called off and never played, with a
    check constraint that keeps their scores, stats and attendance null,
    triggers that keep `player_stats` off them, and the WEB-224 ground
    promotion trigger changed to skip them, and adds the column to the
    `matches_with_stadium` view. Also inserts the 2019/20,
    2020/21 and 2021/22 `seasons` rows, the one migration so far that writes
    row data: nothing in the app can create a season, and the insert skips
    any season name that's already there.
  - `20261228150000_add_team_kit_pattern.sql` (WEB-378) - adds
    `teams.kit_pattern` (default `plain`, check-constrained to the values in
    `KIT_PATTERNS`, `src/lib/utils/kit-patterns.ts`), the pattern the
    `TeamShirt` icon draws in the secondary colour over the primary.
  - `20261228190000_add_more_kit_patterns.sql` (WEB-381) - widens that check
    constraint with three more patterns: `centre_band`, `centre_stripe` and
    `chest_band`.
  - `20261228200000_add_competition_type_check.sql` (WEB-375) - limits
    `competitions.type` to `league`/`cup`/`friendly` (`COMPETITION_TYPES`,
    `src/lib/utils/competition-type.ts`), since the League/Cup/Friendly
    splits now classify matches by type rather than by competition name.
  - For field-level documentation of what each table/column means (not just
    its DDL), see `reference/spurs-women/admin/ADMIN_SYSTEM_DOCUMENTATION.md`'s
    "Data Entities" section - that doc explains purpose and usage, the
    migrations are the authoritative source for exact structure.

### Database Backups (WEB-135)

Supabase free plan (no platform backups or PITR), plus a free, self-managed
weekly backup via a scheduled GitHub Action in a separate private repo,
[`spurs-women-db-backup`](https://github.com/EllieAtWHL/spurs-women-db-backup).
Why: [0010](./decisions/0010-self-managed-database-backups.md).

What it covers, and what doesn't overlap:
  - `supabase/migrations/` (this repo) - schema **structure** (tables,
    columns, constraints, indexes, views, RLS policies), applied
    automatically via the GitHub integration above. No row data, apart from
    reference rows nothing in the app can create (the 2019-22 seasons,
    WEB-117).
  - `spurs-women-db-backup` - schema **and data**, as a full point-in-time
    snapshot, on its own independent schedule. This is the actual
    data-recreatability story - if the Supabase project were lost, this repo
    has what's needed to rebuild it, migrations repo has what's needed to
    version future structural changes on top.

How the weekly backup works (full detail in that repo's own README):
  - Runs every Monday 01:00 UTC (`workflow_dispatch` also available for a
    manual run) - after the week's matches (mostly played on Sundays) and
    admin-panel updates, before the next matchday.
  - Dumps `roles.sql`, `schema.sql`, `data.sql` via the Supabase CLI (`db
    dump`) to fixed filenames, scoped to `--schema public` only (an early
    run before this was added leaked Supabase's internal `auth`/`storage`
    schema data - hashed passwords, session/refresh tokens - into a commit;
    caught during review, fixed, and the leaking commit purged from that
    repo's git history rather than just superseded).
  - Commits only if the dump actually changed since last time - git history
    *is* the retention/versioning mechanism (`git log` for the full backup
    history, `git diff` between any two backups for exactly what changed),
    rather than a pile of timestamped files needing manual cleanup.

## Performance & Monitoring
### Performance Monitoring (Core Web Vitals)

Current state (why: [0011](./decisions/0011-consent-gated-analytics-and-monitoring.md)):
  - `@vercel/analytics` (pageviews) and `@vercel/speed-insights` (Core Web
    Vitals) are both in use, consent-gated together via
    `src/components/ConsentGatedVercelScripts.tsx` - see
    `reference/COOKIE_CONSENT.md`. No CSP changes were needed: in
    production (no `dsn`/`basePath`/`scriptSrc` prop passed), Speed
    Insights requests its script from the same-origin
    `/_vercel/speed-insights/script.js`, already covered by `script-src
    'self'`, and reports vitals to a same-origin endpoint already covered
    by `connect-src 'self'`. It only falls back to
    `va.vercel-scripts.com` (already allowlisted for Analytics) in dev
    mode, per `@vercel/speed-insights`'s `getScriptSrc()`.
  - Still no bespoke dashboarding/alerting beyond what the Vercel dashboard
    provides - that remains out of scope for a solo-maintained site.

### Bundle Size Budget & Monitoring

No formal budget, manual awareness only: avoid unnecessary dependencies, prefer
native APIs and framework features, and review large imports deliberately. Why:
[0011](./decisions/0011-consent-gated-analytics-and-monitoring.md).

### Analytics & User Tracking

Current state (why, including the original MVP plan this replaced:
[0011](./decisions/0011-consent-gated-analytics-and-monitoring.md)):
  - **FullStory** (session recording) and **Vercel Analytics/Speed
    Insights** are both in use - see `reference/fullstory/README.md`.
  - **Google reCAPTCHA** on the contact form, and the **Instagram**,
    **YouTube** and **Spotify** embeds, additionally set third-party
    cookies. Bluesky and OpenStreetMap embeds were checked and don't.
  - All of these are gated behind an explicit cookie consent banner
    (WEB-102), with a separate opt-in per purpose (WEB-104): session
    recording, analytics, spam protection, embedded content. None of them
    load until a visitor allows that category. See
    `reference/COOKIE_CONSENT.md` for the full consent architecture.
  - Visitors get a plain-language explanation of all of this at
    `/privacy-policy` (WEB-103), which covers both site sections.

## Open Questions

**Resolved:**
  - ✅ Supabase integration added for future data needs
  - ✅ RSS parser integrated for content feeds
  - ✅ Component architecture established with TypeScript
  - ✅ E2E testing automation approach settled on Playwright (see "Automated Testing" above)

## Explicit Non-Goals (for Now)
The following are intentionally out of scope for MVP:
  - Multi-language support ([0003](./decisions/0003-no-internationalisation.md))
  - Enterprise-grade CI/CD pipelines: a lightweight GitHub Actions test/build check exists, but there's no staged/gated deployment pipeline ([0006](./decisions/0006-direct-vercel-deploys.md))
  - Advanced analytics or tracking ([0011](./decisions/0011-consent-gated-analytics-and-monitoring.md))
  - Full CMS integration ([0005](./decisions/0005-no-cms.md))
  - Automated testing - NOW IMPLEMENTED ([0014](./decisions/0014-automated-testing-is-mandatory.md))

These may be revisited only if the project’s scope or audience changes significantly.

---

## Photo Gallery Manifest Workflow

### Overview

The Spurs Women photo gallery uses an external repository (`spurs-women-photo-gallery`) to store images, with an automated manifest generation system to make those images available to the main website.

### Architecture

**Two-Repository System:**
1. **External Photo Repository** (`spurs-women-photo-gallery`): Contains all image files organized by match/season
2. **Main Website Repository** (`my-portfolio-website`): Contains a generated manifest file with CDN URLs

**Manifest File:** `public/spurs-women/photo-gallery.manifest.json`

### Automated Workflow

**GitHub Action (External Repo):**
- **Trigger**: When image files are pushed to `spurs-women-photo-gallery` main branch
- **Action**: `.github/workflows/update-manifest.yml`
- **Process**:
  1. Checks out both repositories
  2. Runs `npm run generate-external-manifest` in main repo
  3. Generates manifest with CDN URLs for all images
  4. Commits and pushes manifest to `my-portfolio-website` main branch

**Local Development:**
- **Commit Hook**: Automatically runs `generate-external-manifest` when committing changes
- **Purpose**: Ensures local development has latest manifest
- **Note**: This is a backup mechanism - primary updates should come from GitHub Action

### Common Scenarios & Solutions

#### Scenario 1: "Manifest shows as modified locally after adding photos"
**Cause**: GitHub Action updated manifest remotely, but local repo hasn't pulled latest changes
**Timeline**:
1. Photos added to external repo → GitHub Action triggers
2. GitHub Action generates and pushes manifest to remote main
3. Local repo still has old manifest version
4. Git shows local changes when you try to pull

**Solution**:
```bash
# Discard local changes (they're duplicates of remote changes)
git restore public/spurs-women/photo-gallery.manifest.json
# Pull latest remote changes
git pull origin main
```

#### Scenario 2: "Why does my local commit regenerate the manifest?"
**Cause**: Commit hook runs `generate-external-manifest` for any commit
**Expected Behavior**: This is normal - it's a backup mechanism
**When to Worry**: Only if the manifest content is actually different from remote

#### Scenario 3: "GitHub Action failed to update manifest"
**Troubleshooting**:
1. Check Actions tab in `spurs-women-photo-gallery` repo
2. Verify `PORTFOLIO_REPO_TOKEN` secret is configured
3. Check for API rate limits or authentication issues
4. Manual fallback: Run `npm run generate-external-manifest` locally and commit

### Best Practices

**When Adding Photos:**
1. Add images to `spurs-women-photo-gallery` repo
2. Commit and push to main branch
3. GitHub Action will automatically update manifest
4. Pull latest changes in main website repo if needed

**When Working on Main Website:**
1. Don't manually edit the manifest file
2. If Git shows manifest changes, check if GitHub Action already updated remote
3. Use `git restore` + `git pull` to sync with remote version
4. Only commit manifest changes if GitHub Action failed

**Verification:**
- Manifest should contain all folders from external repo
- Total image count should match external repo
- URLs should use CDN format: `https://cdn.jsdelivr.net/gh/EllieAtWHL/spurs-women-photo-gallery@main/...`

### File Structure

**External Repo Structure:**
```
spurs-women-photo-gallery/
├── 2023-24/
│   └── 20231216 WSL Spurs vs Arsenal/
│       ├── PXL_20231216_080505678.webp
│       └── ...
├── 2024-25/
└── 2025-26/
```

**Generated Manifest Structure:**
```json
{
  "2023-24/20231216 WSL Spurs vs Arsenal": [
    "https://cdn.jsdelivr.net/gh/EllieAtWHL/spurs-women-photo-gallery@main/2023-24/20231216 WSL Spurs vs Arsenal/PXL_20231216_080505678.webp",
    "..."
  ]
}
```

### Troubleshooting Checklist

**If manifest seems outdated:**
1. Check external repo for new images
2. Verify GitHub Action ran successfully
3. Pull latest changes in main repo
4. Run `npm run generate-external-manifest` locally if needed

**If Git conflicts occur:**
1. Check if GitHub Action already pushed updates
2. Use `git restore` to discard local duplicates
3. Pull remote changes with `git pull`

**If images don't load:**
1. Verify CDN URLs are accessible
2. Check external repo structure matches manifest keys
3. Ensure image files exist in external repo

---

## Related Documentation

This document covers architecture, technical decisions, and project boundaries.
For implementation detail on specific systems, see:

- **CSS conventions**: `reference/CSS_ARCHITECTURE.md`
- **Button component and its exceptions**: `reference/BUTTONS.md`
- **Update banner component**: `reference/UPDATE_BANNER_MANAGEMENT.md`
- **Admin related-lists config**: `reference/RELATED_LISTS_CONFIGURATION.md`
- **Testing**: `reference/testing/README.md`
- **FullStory analytics**: `reference/fullstory/README.md`
- **Photo gallery system**: `reference/photo-gallery/README.md`
- **Spurs Women site overview**: `reference/spurs-women/README.md`
- **Spurs Women caching**: `reference/spurs-women/cache/README.md`
- **Spurs Women admin system**: `reference/spurs-women/admin/ADMIN_SYSTEM_DOCUMENTATION.md`
- **Public API reference**: `reference/spurs-women/api/API_DOCUMENTATION.md` (see also `reference/spurs-women/api/openapi-spec.yaml`)

The backlog/TODO list lives in Jira, not in this repo - see the "Jira is the source of truth" section in CLAUDE.md. The `WEB` project covers both the core site (`core-site` label) and Spurs Women (`spurs-women` label); every issue (not just epics) carries the label(s) for the section(s) it touches, both where work spans the whole site. The board's quick filters are built on these labels and on epic parenting - see "Labels and board filters" in CLAUDE.md.

Known open tech debt at time of writing: cache hit-rate monitoring/
metrics collection has not been implemented (see the Technical Debt & Performance epic in Jira).

This document should be used by both humans and AI as the source of truth for architectural intent. If code and documentation disagree, the documentation should be updated deliberately rather than ignored.
