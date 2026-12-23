# 0007. CI runs only the jobs a PR's changes can affect, gated at job/step level, with a hand-rolled diff

- **Status:** Revised 2026-12
- **Date:** 2026-12-23
- **Jira:** [WEB-80](https://eleanormatthewman.atlassian.net/browse/WEB-80), [WEB-341](https://eleanormatthewman.atlassian.net/browse/WEB-341)

## Context

Doc-only PRs and the automated `auto/update-manifest-*` manifest-only PRs don't
need the lint/typecheck/test/build/E2E suite at all. Many other PRs need only
part of it: a Jest-test-only PR can't break the build or Playwright, and a
`scripts/**` change can't affect the running site. Playwright is the slow part
(about 6 minutes per browser, three browsers) and the flakiest (WEB-303's PR
was held up by two WebKit timeouts on a change that couldn't affect the site).
But `main` has required status checks for these exact job names, so however a
job is skipped, each required check must still report a status.

## Decision

- **One rules table decides which jobs each changed file can affect**:
  `.github/actions/detect-code-changes/rules.js`. Each file takes the first rule
  that matches it, and each job (`lint`, `typecheck`, `test`, `build`, `e2e`)
  runs if any changed file's rule lists it. A file that matches no rule runs
  every job, so a new kind of file is fully checked until someone classifies it.
  The table's comments say what each job reads, which is what each rule is
  based on.
- **Pushes always run every job**, whatever changed. It's a backstop in case a
  file is misclassified: it still gets checked once it merges. The repo is
  public, so Actions minutes are free, and CI doesn't gate the Vercel deploy
  ([0006](./0006-direct-vercel-deploys.md)), so nobody waits on it.
- **Skip at job/step level, never at workflow-trigger level** (e.g.
  `paths-ignore` on `on:`). A workflow that never triggers never reports a
  status for its jobs, which leaves a PR stuck with checks "waiting to be
  reported" forever.
- In `ci.yml`, each job is gated as a whole on its own output (`if:
  needs.changes.outputs.<job> == 'true'`), so a skipped `lint`/`typecheck`/
  `test`/`build` still reports "skipped".
- In `playwright.yml`, the `playwright` job is a matrix
  (`chromium`/`firefox`/`webkit`) and deliberately does **not** use a job-level
  `if:`. GitHub only expands a matrix into its per-value check names
  (`playwright (chromium)` etc.) once the job actually starts, so a job-level
  `if: false` produces a single unexpanded `playwright (${{ matrix.browser }})`
  check instead of the three required ones, leaving them stuck just like the
  trigger-level problem. Gating each *step* on the `e2e` output instead keeps
  the matrix expanding; the three named jobs report "success" with every step
  skipped.
- **Detect changes with a plain `git diff --name-only` and our own matching**,
  not a third-party action. An earlier version used `dorny/paths-filter`, which
  was dropped after its default negated-glob-list semantics turned out not to
  mean what they looked like, silently running the full suite on every PR. The
  hand-rolled diff is simpler to audit. The matching moved from a `grep`
  pattern to a small Node module in WEB-341 so that the rule order (which
  matters, e.g. a Bobbin test file must match "Jest tests" before "site code")
  is unit tested, in `scripts/__tests__/detect-code-changes.test.js`.
- The diff, the rules and the per-job outputs live in one place, the
  `.github/actions/detect-code-changes` composite action, rather than being
  copy-pasted into both workflows.
- The rules are deliberately separate from the Vercel preview list
  (`scripts/lib/preview-build-filter.js`, WEB-303). That list answers "can this
  change what a preview shows?", this one "which checks can this change break?".

## Consequences

- Change which files run which jobs in `rules.js` (its comments explain how),
  with a matching test case, not in the workflows or docs.
- Migration-only PRs (`supabase/**`) run no CI jobs, because no CI job reads
  them. A SQL check is tracked in [WEB-342](https://eleanormatthewman.atlassian.net/browse/WEB-342).
- `validate-manifest.yml` still runs unconditionally, so manifest-only PRs are
  still checked for what actually matters to them.
- Any new required check needs the same treatment: gated inside the job or its
  steps, never by not triggering. A new CI job needs its own output in the
  action and a column in the rules.
- Verify any change to this against real `gh run` output rather than assuming
  it works: three bugs shipped in a row on WEB-80 from asserting without
  checking.

## History

- **2026-08-05 (WEB-80):** first version. One `code` output, all or nothing: a
  PR that changed only exempt files (docs, `reference/**`, the photo manifest,
  `.gitignore`) skipped every job, and any other PR ran every job. Pushes were
  diffed against the previous commit the same way.
- **2026-12-23 (WEB-341):** one output per job from a rules table, so a PR runs
  only the jobs its changes can affect. Pushes now always run everything. The
  exemption list became the table's first rule, unchanged.
