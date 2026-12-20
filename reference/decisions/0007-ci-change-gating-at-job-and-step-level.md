# 0007. CI skips doc-only changes at job/step level, with a hand-rolled diff

- **Status:** Accepted
- **Date:** 2026-08-05
- **Jira:** [WEB-80](https://eleanormatthewman.atlassian.net/browse/WEB-80)

## Context

Doc-only PRs and the automated `auto/update-manifest-*` manifest-only PRs don't
need the full lint/typecheck/test/build/E2E suite. But `main` has required
status checks for these exact job names, so however the suite is skipped, each
required check must still report a status.

## Decision

- **Skip at job/step level, never at workflow-trigger level** (e.g.
  `paths-ignore` on `on:`). A workflow that never triggers never reports a
  status for its jobs, which leaves a PR stuck with checks "waiting to be
  reported" forever.
- In `ci.yml`, each job is gated as a whole (`if: needs.changes.outputs.code
  == 'true'`), so `lint`/`typecheck`/`test`/`build` still run and report
  "skipped".
- In `playwright.yml`, the `playwright` job is a matrix
  (`chromium`/`firefox`/`webkit`) and deliberately does **not** use a job-level
  `if:`. GitHub only expands a matrix into its per-value check names
  (`playwright (chromium)` etc.) once the job actually starts, so a job-level
  `if: false` produces a single unexpanded `playwright (${{ matrix.browser }})`
  check instead of the three required ones, leaving them stuck just like the
  trigger-level problem. Gating each *step* instead keeps the matrix expanding;
  the three named jobs report "success" with every step skipped.
- **Detect changes with a plain `git diff --name-only` + `grep`**, not a
  third-party action. An earlier version used `dorny/paths-filter`, which was
  dropped after its default negated-glob-list semantics turned out not to mean
  what they looked like, silently running the full suite on every PR. The
  hand-rolled diff is simpler to audit, and was verified against
  `gh pr diff`'s actual output before being trusted.
- The diff-and-filter logic and its exemption list live in one place, the
  `.github/actions/detect-code-changes` composite action, rather than being
  copy-pasted into both workflows.

## Consequences

- Change the exemption list in the composite action (its comments explain
  how), not in the workflows or docs.
- `validate-manifest.yml` still runs unconditionally, so manifest-only PRs are
  still checked for what actually matters to them.
- Any new required check needs the same treatment: gated inside the job or its
  steps, never by not triggering.
- Verify any change to this against real `gh run` output rather than assuming
  it works: three bugs shipped in a row on WEB-80 from asserting without
  checking.
