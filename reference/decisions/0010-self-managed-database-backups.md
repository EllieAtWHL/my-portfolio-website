# 0010. Free plan with a self-managed weekly database backup

- **Status:** Accepted
- **Date:** 2026-09-01
- **Jira:** [WEB-135](https://eleanormatthewman.atlassian.net/browse/WEB-135)

## Context

The Supabase free plan has no platform-managed backups and no point-in-time
recovery (PITR). Pro is $25/mo for 7 days of rolling daily backups; PITR is a
further $100/mo add-on on top of Pro, metered separately from Pro's compute
credit. The data is hand-entered match and player data for a personal,
non-commercial fan site, not high-value transactional records.

## Decision

- Stay on the Supabase **free plan**.
- Instead, run a **free, self-managed weekly backup**: a scheduled GitHub
  Action in a separate private repo,
  [`spurs-women-db-backup`](https://github.com/EllieAtWHL/spurs-women-db-backup),
  dumping schema and data every Monday (after the weekend's matches, before the
  next matchday), scoped to the `public` schema only.
- Use git history as the retention mechanism: commit only when the dump
  changed, so `git log` is the backup history and `git diff` shows exactly what
  changed between any two backups.

## Consequences

- A scheduled `pg_dump` covers the real disaster-recovery need (rebuilding both
  schema and data from scratch) for $0, with better auditability (reviewable
  diffs) than Supabase's opaque platform snapshots would give even on Pro.
- Up to a week of changes can be lost. That's acceptable: PITR's minute-level
  restore solves a problem this app doesn't have, since data changes through
  occasional admin-panel entries rather than continuous writes.
- Dumps must stay scoped to `public`. An early run without that leaked
  Supabase's internal `auth`/`storage` data (hashed passwords, session tokens)
  into a commit, which had to be purged from that repo's history.
- How the backup works, and how it complements `supabase/migrations/`, is in
  `PROJECT_CONTEXT.md`'s "Database Backups" section and that repo's README.
