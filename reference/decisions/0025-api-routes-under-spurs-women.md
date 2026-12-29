# 0025. The API lives under /spurs-women/api, and old URLs redirect rather than rewrite

- **Status:** Accepted
- **Date:** 2026-12-29
- **Jira:** [WEB-255](https://eleanormatthewman.atlassian.net/browse/WEB-255)

## Context

Every route under `src/app/api/` was Spurs Women's. The core site has none.
The MCP servers already sat in the section's own tree (`/spurs-women/mcp`,
WEB-249), so the rest of the API was the odd one out.

Two constraints shaped the move:

- The admin API is protected by path prefix. `src/middleware.ts`'s matcher
  and `updateSession` in `src/lib/supabase/middleware.ts` apply login, the
  CSRF Origin check and rate limiting to everything under the prefix (WEB-70).
  Moving the routes means moving the prefix, without leaving any admin route
  unguarded.
- The public routes are published in the API docs and OpenAPI spec, and two
  scripts POST to the cache-revalidate route. Their old URLs need to keep
  working.

## Decision

- Every API route lives under `src/app/spurs-women/api/`:
  - `/spurs-women/api/news` and `/spurs-women/api/videos` (were
    `/api/spurs-women-news` and `/api/spurs-women-videos`; the prefix is
    redundant inside the section)
  - `/spurs-women/api/podcasts`, `/spurs-women/api/seasons`
  - `/spurs-women/api/cache/*`
  - `/spurs-women/api/admin/*`, guarded by the middleware.
- The admin API prefix is `/spurs-women/api/admin`, deliberately not under
  `/spurs-women/admin`. That page guard redirects to the login page, where an
  API call needs a 401.
- The old public and cache URLs permanently redirect (308) in `next.config.ts`.
  308 keeps the method and body, so a POST to the old revalidate URL still
  works.
- **Redirects, never rewrites.** Next runs middleware before rewrites, so the
  middleware sees the original path. A rewrite from `/api/admin/*` would reach
  the admin handlers without the guard. A redirect is a new request for the new
  path, so the guard runs on it.
- The old `/api/admin/*` URLs get no redirect and 404. Only the site's own
  admin page called them.
- The MCP servers stay at `/spurs-women/mcp` and `/spurs-women/mcp/admin`. They
  have short URLs that people paste into an AI client, and the admin one does
  its own bearer auth outside the middleware.

## Consequences

- A new admin route is protected by its path alone. Jest checks that every
  `route.ts` under `src/app/spurs-women/api/admin/` gets a 401 when signed out,
  and that no route handler with `admin` in its path exists outside the guarded
  prefixes.
- If the admin prefix ever changes again, the matcher, `updateSession`, those
  tests and the `outputFileTracingIncludes` key for photo upload in
  `next.config.ts` all have to move together.
- The `/api/*` redirects can be dropped once nothing calls the old URLs. Since
  they may be published, there's no hurry to.
- Supersedes the part of [0016](./0016-admin-components-nested-under-spurs-women.md)
  that kept `src/app/api/admin/` top-level. `src/app/` is the URL tree, not a
  by-concern folder, so 0016's reasoning about `hooks/` and `lib/` doesn't
  apply to it.
