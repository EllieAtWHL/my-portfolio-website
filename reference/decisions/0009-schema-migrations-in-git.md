# 0009. Schema tracked as migrations in git, applied on merge

- **Status:** Accepted
- **Date:** 2026-08-26
- **Jira:** [WEB-135](https://eleanormatthewman.atlassian.net/browse/WEB-135), [WEB-137](https://eleanormatthewman.atlassian.net/browse/WEB-137)

## Context

The Postgres schema was managed entirely via the Supabase dashboard, with no
record of it anywhere in the repo. The WEB-61 database investigation raised
recreatability (rebuilding the schema from the repo alone, without depending on
Supabase's dashboard or backups) as a cheap, code-only complement to a real
data backup ([0010](./0010-self-managed-database-backups.md)).

## Decision

- **Track the schema in git** as SQL migration files under
  `supabase/migrations/`, applied via the Supabase CLI. Schema changes go
  through a migration file, not the dashboard. A real migrations workflow is a
  bigger commitment than a one-off fix, but was judged worth it for a project
  with zero prior schema history: the alternative was staying at zero
  indefinitely.
- **Apply migrations automatically on merge to `main`** via Supabase's GitHub
  integration (WEB-137), with "Deploy to production" enabled. This is a
  free-tier feature.
- **Don't enable Supabase Branching** (ephemeral per-PR preview databases). It
  needs the Pro plan plus metered per-branch-hour cost, which isn't worth it at
  this project's scale. Only the "deploy migrations to production on merge"
  half of the integration is on.
- **Don't install Docker.** The normal loop (`supabase migration new`,
  hand-written SQL, merge or `db push`) doesn't need it. Only `supabase db
  pull`/`db diff` (reconciling drift, or regenerating a baseline) do, and
  installing Docker Desktop for those was judged not worth it at this scale.
  The initial baseline was seeded with a local `pg_dump` workaround instead.
- **Keep `supabase/config.toml` trimmed** to `project_id` and
  `[db.migrations]`. `supabase init`'s ~385-line default scaffolds local-stack
  settings for `supabase start`, which this project never runs.

## Consequences

- Auto-apply removes the manual confirmation step that used to sit between "PR
  merged" and "migration applied to production" (a separate `db push` needing
  explicit approval). The review gate is now the PR merge itself: merge a
  migration-containing PR as carefully as you'd run `db push`, since it applies
  within moments of landing on `main`.
- There's no staging database. Testing a migration before merge means
  `db push` against the linked production project.
- A dashboard-made change needs reconciling back into a migration, which needs
  Docker (or the same `pg_dump` workaround).
- The workflow, the Docker workaround and the current migration list are in
  `PROJECT_CONTEXT.md`'s "Database Schema Management" section.
