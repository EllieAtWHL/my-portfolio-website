# 0016. Admin components live under `components/spurs-women/`, the rest of admin doesn't

- **Status:** Accepted
- **Date:** 2026-12-24
- **Jira:** [WEB-163](https://eleanormatthewman.atlassian.net/browse/WEB-163) (decision), [WEB-348](https://eleanormatthewman.atlassian.net/browse/WEB-348) (the move)

## Context

The admin panel is routed at `/spurs-women/admin` and shares the Spurs Women
layout and theme, but its components sat in a top-level `src/components/admin/`,
next to `src/components/spurs-women/` rather than inside it. The question came
up in WEB-160, when the shared `SearchInput` became the first component used on
both sides of that folder boundary.

The arguments for leaving it alone were that admin is a large, well-documented
subsystem (the WEB-70 decomposition into `tables/`, `modals/` and `panels/`), and
that admin is arguably a separate concern (data management) that only happens
to be Spurs-only today. On inspection, neither holds up well:

- The move is mechanical and small. `components/admin/` is 48 files, and the
  only importer outside it is `src/app/spurs-women/admin/page.tsx` (about 43
  `@/components/admin/` imports in total). Typecheck and Jest catch any missed
  path.
- Admin is Spurs-only by design, not by accident. It manages only Spurs Women
  data, already imports Spurs components (`SearchInput`, `FootballLoader`), and
  decision [0005](./0005-no-cms.md) (no CMS) rules out a core-site admin
  joining it.

## Decision

Move `src/components/admin/` to `src/components/spurs-women/admin/` (done in
WEB-348). `src/components/` is organised by site section (`experience/`,
`lightning-rollout/`, `microbrew/`, `regicide/`, `spurs-women/`, with
Groundhopper already nested as `spurs-women/groundhopper/`), and admin was the
one top-level folder that is really part of a section.

Deliberately **not** moved:

- `src/hooks/admin/`
- `src/lib/admin/` (its services are also used by the admin MCP write tools)
- `src/types/spurs-women-admin.ts`
- `src/app/api/admin/` (since moved to `src/app/spurs-women/api/admin/`, see
  History)

Those directories are organised by concern, not by section. Spurs-only code in
them already sits un-nested (`src/hooks/useGroundhopperGame.ts`, all of
`src/lib/data/`), so nesting admin there would start a second convention rather
than follow the existing one. Each directory follows its own existing rule:
`components/` by section, everything else by concern.

## Consequences

- Placement questions like WEB-160's are settled by folder: a component used
  only by admin goes in `components/spurs-women/admin/`; one shared by admin and
  public Spurs pages goes in `components/spurs-women/`.
- The admin code is split across `components/spurs-women/admin/` and the
  top-level `hooks/admin/`, `lib/admin/` and `api/admin/`. That split is
  intended, not a half-finished migration. Don't "finish" it by nesting those
  too unless the repo moves to section folders outside `components/` as a
  whole.
- Revisit if a non-Spurs admin ever exists, which would mean revisiting 0005
  first.

## History

- 2026-12-29: the API routes, admin ones included, moved under `src/app/spurs-women/api/`. `src/app/` is the URL tree, not a by-concern folder, so this decision's reasoning doesn't cover it. See [0025](./0025-api-routes-under-spurs-women.md) ([WEB-255](https://eleanormatthewman.atlassian.net/browse/WEB-255)).
