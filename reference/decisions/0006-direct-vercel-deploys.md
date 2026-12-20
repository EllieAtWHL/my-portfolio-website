# 0006. Direct Vercel deploys from `main`, CI doesn't gate them

- **Status:** Accepted
- **Date:** 2026-01-12
- **Jira:** none (predates the WEB project; recorded in the original `PROJECT_CONTEXT.md`)

## Context

Solo developer, low-risk changes, and easy rollback via Vercel. An
enterprise-grade staged pipeline would be process for its own sake here.

## Decision

- Deploy directly via Vercel's git integration: every push to `main` deploys to
  production.
- A lightweight GitHub Actions CI (lint, typecheck, Jest + coverage, build,
  Playwright, photo-manifest validation) runs on PRs and pushes, but none of it
  gates the Vercel deploy itself. There's no staged or gated deployment
  pipeline.

## Consequences

- The review gate is the PR merge. Merging to `main` is a production deploy
  (and, since [0009](./0009-schema-migrations-in-git.md), a production
  migration), which is why `CLAUDE.md` requires Ellie's explicit go-ahead before
  any PR is merged.
- Rollback is a Vercel redeploy of an earlier build, not a pipeline step.
- Revisit only if the project's scope or audience changes significantly.

## History

- 2026-07-31: the CI workflows were added on top of this decision without
  changing it: they inform the merge decision but don't block the deploy.
