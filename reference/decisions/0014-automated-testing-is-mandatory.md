# 0014. Automated testing is mandatory for new code

- **Status:** Accepted
- **Date:** 2026-03-15
- **Jira:** none (commit `c138450`)

## Context

The original MVP decision (2026-01-12) was no automated testing, relying on
TypeScript and manual testing, and listed automated testing as an explicit
non-goal. That stance was reversed on 2026-03-15, when the project's standards
were updated to make comprehensive automated testing standard practice.

## Decision

- Jest + React Testing Library for unit and component tests, Playwright for
  E2E across chromium, firefox and webkit.
- Every new component and utility must include tests.
- Coverage floors are enforced by `npm run test:coverage`, set a little below
  the current baseline. They're raised as coverage improves, never lowered to
  unblock a PR.
- API routes aren't covered by Jest (mocking Next.js App Router server-side
  fetch/Request is impractical here). The Playwright suite and manual testing
  cover them instead.

## Consequences

- Testing requirements, patterns and current coverage are in
  [`../testing/README.md`](../testing/README.md) and `PROJECT_CONTEXT.md`'s
  "Testing Strategy" section.
- CI runs the suites on every PR, but doesn't gate the deploy
  ([0006](./0006-direct-vercel-deploys.md)).

## History

- 2026-01-12: original decision, no automated testing at MVP.
- 2026-03-15: reversed. Automated testing became standard practice and
  mandatory for new code.
