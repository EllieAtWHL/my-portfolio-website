# Decision Log

Architectural and technical decisions for this repo, one file per decision
(lightweight [ADRs](https://adr.github.io/)). Other docs and code comments
link to the relevant entry rather than re-explaining why something was done.

## When to add an entry

Add one when you make a choice someone could reasonably undo later without
knowing why it was made: picking one approach over a plausible alternative,
deliberately *not* doing something, or keeping two things separate that look
like they should be merged.

Not everything needs one:

- A one-line "deliberately X because Y" comment next to the code it explains
  can stay as a comment. Move it here once it grows past a few lines or
  applies beyond that one spot.
- How something works today (setup steps, workflows, file maps) stays in its
  normal `reference/` doc. The decision entry says *why*; the doc says *how*.

## Format

Copy [`TEMPLATE.md`](./TEMPLATE.md) to `NNNN-short-slug.md`, using the next
number in the index below, and add a row to the index.

- **Status** is one of `Accepted`, `Superseded by [NNNN](...)`, or
  `Revised YYYY-MM` (for an entry updated in place because the decision
  changed but its subject didn't).
- **Date** is when the decision was made (or last revised), not when the
  entry was written.
- **Jira** links every issue the decision came from.
- When a decision changes, either revise the entry and add a line to its
  **History** section, or (for a real reversal) mark it superseded and write a
  new entry. Don't delete entries: an overturned decision is still the answer
  to "why did we used to do it that way?"

## Index

| # | Decision | Status |
|---|----------|--------|
| [0001](./0001-record-decisions-in-a-decision-log.md) | Record decisions in a decision log | Accepted |
| [0002](./0002-route-level-error-boundaries.md) | Route-level error boundaries, client-only error tracking, narrow offline scope | Revised 2026-08 |
| [0003](./0003-no-internationalisation.md) | No internationalisation: English only | Accepted |
| [0004](./0004-next-image-defaults.md) | Images use `next/image` defaults, no custom CDN | Accepted |
| [0005](./0005-no-cms.md) | No CMS: content in code or Supabase | Accepted |
| [0006](./0006-direct-vercel-deploys.md) | Direct Vercel deploys from `main`, CI doesn't gate them | Accepted |
| [0007](./0007-ci-change-gating-at-job-and-step-level.md) | CI runs only the jobs a PR's changes can affect, gated at job/step level, with a hand-rolled diff | Revised 2026-12 |
| [0008](./0008-no-app-managed-connection-pool.md) | No app-managed Postgres connection pool | Accepted |
| [0009](./0009-schema-migrations-in-git.md) | Schema tracked as migrations in git, applied on merge | Accepted |
| [0010](./0010-self-managed-database-backups.md) | Free plan with a self-managed weekly database backup | Accepted |
| [0011](./0011-consent-gated-analytics-and-monitoring.md) | Consent-gated analytics and Vercel monitoring, no bespoke dashboards | Revised 2026-09 |
| [0012](./0012-hand-written-css-in-layer-base.md) | All hand-written CSS lives in `@layer base` | Accepted |
| [0013](./0013-relatedlist-not-merged-into-datatable.md) | `RelatedList` stays separate from `DataTable` | Accepted |
| [0014](./0014-automated-testing-is-mandatory.md) | Automated testing is mandatory for new code | Accepted |
| [0015](./0015-player-retirement-as-a-players-column.md) | Player retirement is a `players.retired_on` column, not a history row | Accepted |
| [0016](./0016-admin-components-nested-under-spurs-women.md) | Admin components live under `components/spurs-women/`; admin hooks, lib and types stay top-level | Accepted (API routes part superseded by 0025) |
| [0017](./0017-single-destination-cards-are-one-link.md) | A card with one destination is one link across the whole card | Accepted |
| [0018](./0018-prettier-for-code-formatting.md) | Prettier formats the code, and CI checks it | Accepted |
| [0019](./0019-jsdom-override-for-jest.md) | Jest's jsdom is overridden to 29.1.1 until jest-environment-jsdom ships a patched one | Accepted |
| [0020](./0020-commit-nextjs-agents-md.md) | The Next.js-generated `AGENTS.md` is committed and imported from `CLAUDE.md` | Accepted |
| [0021](./0021-pr-labels-from-a-rules-module.md) | PR labels come from a tested rules module, not actions/labeler | Accepted |
| [0022](./0022-one-look-colours-differ.md) | One look across the site, Spurs Women and the games, with only colours differing; flat three-level buttons, one forest green in both modes, slim navbar | Accepted |
| [0023](./0023-spurs-women-share-cards.md) | Spurs Women share cards are generated, text-only images | Accepted |
| [0024](./0024-no-instagram-feed-on-spurs-women-home.md) | No Instagram feed on the Spurs Women home page, just links to the official accounts | Accepted |
| [0025](./0025-api-routes-under-spurs-women.md) | The API lives under `/spurs-women/api`, and old URLs redirect rather than rewrite | Accepted |
