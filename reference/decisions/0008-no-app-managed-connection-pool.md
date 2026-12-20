# 0008. No app-managed Postgres connection pool

- **Status:** Accepted
- **Date:** 2026-08-26
- **Jira:** [WEB-61](https://eleanormatthewman.atlassian.net/browse/WEB-61)

## Context

The WEB-61 "database optimization" ticket included "add database connection
pooling". The investigation found that item didn't map onto this
architecture.

## Decision

No app-managed Postgres connection pool, because none is needed:

- All database access goes through `@supabase/supabase-js` and `@supabase/ssr`
  (see `src/lib/supabase/`), which talk to Supabase's PostgREST API over HTTP.
  The app never opens a raw Postgres connection to pool in the first place.
- Supabase's own infrastructure (Supavisor) already pools connections between
  PostgREST and Postgres on Supabase's side, confirmed by the `pooler-url`
  entry the Supabase CLI caches for the linked project.

## Consequences

- Recorded so it isn't re-investigated as an open question later.
- Revisit only if the app starts opening direct Postgres connections (e.g. an
  ORM or `pg` client in a server route), which would bypass PostgREST.
