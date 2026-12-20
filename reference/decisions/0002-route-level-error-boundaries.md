# 0002. Route-level error boundaries, client-only error tracking, narrow offline scope

- **Status:** Revised 2026-08
- **Date:** 2026-08-08
- **Jira:** [WEB-63](https://eleanormatthewman.atlassian.net/browse/WEB-63), [WEB-44](https://eleanormatthewman.atlassian.net/browse/WEB-44) (epic), [WEB-96](https://eleanormatthewman.atlassian.net/browse/WEB-96), [WEB-97](https://eleanormatthewman.atlassian.net/browse/WEB-97), [WEB-98](https://eleanormatthewman.atlassian.net/browse/WEB-98), [WEB-99](https://eleanormatthewman.atlassian.net/browse/WEB-99), [WEB-100](https://eleanormatthewman.atlassian.net/browse/WEB-100), [WEB-125](https://eleanormatthewman.atlassian.net/browse/WEB-125), [WEB-192](https://eleanormatthewman.atlassian.net/browse/WEB-192), [WEB-194](https://eleanormatthewman.atlassian.net/browse/WEB-194), [WEB-197](https://eleanormatthewman.atlassian.net/browse/WEB-197)

## Context

The MVP stance was to keep error handling minimal and lean on Next.js
primitives. The WEB-63 audit found that undersold the problem: many routes
(especially under `/spurs-women`) fetch from Supabase, YouTube or RSS and can
fail, and several client components caught a failed fetch, logged it, and
rendered the same empty state as genuine no-data.

## Decision

- **Boundaries:** use Next.js route-level `error.tsx` and `not-found.tsx` as
  the primary mechanism, with an `error.tsx` per route group that has real data
  dependencies rather than only "where needed" ad hoc. Still no bespoke React
  error-boundary abstraction layered on top of Next's own. (A small reusable
  `ErrorBoundary` component is fine where a component tree needs to fail
  independently of its route.)
- Errors fail loudly in development and degrade gracefully in production.
- Centralised error logging, user-facing error messaging, retry for flaky
  external fetches, and basic offline awareness are in scope (previously
  deferred), tracked as separately-sized issues under WEB-44 rather than one
  large ticket, so each can be reviewed and shipped independently.
- **Error tracking is client-only.** `trackError()` in `src/lib/fullstory.ts`
  is called from client-rendered boundaries. FullStory here is a browser-only
  session-recording snippet (`window.FS`, no server SDK or API key), so
  `trackError()` is a guaranteed no-op server-side (API route handlers,
  `cache-utils.ts`). It's deliberately *not* called there, to avoid shipping
  dead code that looks like it tracks errors while doing nothing. Server-side
  errors stay `console.error`-only; real server-side error tracking would be
  separate, larger scope. No new infrastructure or CSP changes were needed,
  since FullStory's hosts were already allowlisted.
- **A fetch failure must look different from "no data exists"**: replace
  silent-failure patterns with a visible, reusable `ErrorState` component.
- **Retry with backoff** on the outbound fetches most likely to hit transient
  failures: the external proxy routes (`spurs-women-news`,
  `spurs-women-videos`, `podcasts`) and their underlying `src/lib/data/*.ts`
  fetchers.
- **Offline scope is narrow**: a service worker sufficient for basic offline
  awareness (a cached fallback page, `navigator.onLine`-driven messaging), not
  full PWA installability or asset precaching. This is a personal site, not an
  app users expect to work offline-first.
- Avoid try/catch in components unless handling a known failure case; prefer
  clear error states over silent fallbacks.

### Exception: Bobbin

The Bobbin puzzle game (`/bobbin`, epic WEB-192) is a self-contained static app
with its own service worker that precaches the whole game for offline play:
it's a game meant to be installed on a phone, not a content page. It sits
alongside the root `sw.js` rather than replacing it, scoped to `/bobbin/` with
`bobbin-`-prefixed caches. See [`../bobbin/README.md`](../bobbin/README.md) for
how the two workers coexist.

## Consequences

- Next.js primitives remain the foundation; this adds a logging/UX/resilience
  layer on top rather than replacing them.
- Splitting the work into smaller issues kept each change reviewable, even
  though the combined scope was larger than the original "keep complexity low"
  stance assumed.
- Still deliberately excludes a custom error-boundary abstraction and full
  offline-first/installable PWA behaviour (Bobbin aside): out of proportion for
  a personal site without SLAs.
- Any service worker on the origin must only clean up its own prefixed caches,
  since Cache Storage is shared (WEB-194).
- What's actually implemented is described in `PROJECT_CONTEXT.md`'s "Error
  Handling" section.

## History

- 2026-01-12: original MVP decision, minimal error handling on Next.js
  primitives, with logging, retry and offline deferred.
- 2026-08-08: revised under WEB-63/WEB-44 to the decision above.
