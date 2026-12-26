# 0021. PR labels come from a tested rules module, not actions/labeler

- **Status:** Accepted
- **Date:** 2026-12-26
- **Jira:** [WEB-356](https://eleanormatthewman.atlassian.net/browse/WEB-356)

## Context

Jira issues carry `core-site` / `spurs-women` labels for the section(s) they touch,
but GitHub PRs had none, so the PR list couldn't be filtered by section. We wanted the
same labels on PRs, applied automatically from the files a PR changes.

GitHub Projects was considered and rejected: it would be a second board next to Jira,
with a field filled in by hand.

GitHub's official [actions/labeler](https://github.com/actions/labeler) was the
obvious way to do it, and was what WEB-356 first proposed. Sorting the repo's files
showed why it doesn't fit well:

- About 210 of the roughly 410 fan-site files sit outside a `spurs-women/` folder:
  the data layer, admin and MCP code, flat `src/lib/*.ts` files, hooks, utils, types,
  scripts and tests. The Spurs list is long.
- "core-site" means "everything else", which labeler can only express by repeating
  that whole Spurs list again as negated globs, so the list would be written out twice
  and could drift.
- We wanted three kinds of shared file. Code both sections run (`Button`, the root
  layout, global CSS) touches both sections. Repo plumbing (`CLAUDE.md`,
  `package.json`, CI) shouldn't add the other section's label just because it changed
  alongside a feature. A PR that is *only* plumbing (a dependency bump) affects the whole
  site. Labeler's glob conditions can't express that cleanly.
- The type labels need more than file paths. `bug` and `enhancement` come from the
  branch name (CLAUDE.md's branch naming convention), since changed files can't tell
  a fix from a feature. `dependencies` means "an existing npm dependency was
  upgraded", which needs `package.json` from both sides of the PR: adding a new
  library for a feature changes the same files but isn't an upgrade. Labeler's
  branch matching covers the first, but nothing in it covers the second.

## Decision

The rules live in `.github/actions/pr-labels/rules.js`, unit tested in
`scripts/__tests__/pr-labels.test.js`. `label-prs.yml` runs them on every PR and adds
the labels through the REST API.

- **Section labels:** each changed file belongs to one bucket (spurs-women,
  site-wide, neutral, or core-site by default), and a test is classified like the
  file it tests.
- **Type labels:** `bug` for `bugfix/` and `hotfix/` branches, and `enhancement` for
  `feature/` branches. `documentation` only when *every* changed file is a doc, since
  most PRs update docs alongside code. `dependencies` when an existing dependency's
  version changes, an override is added, or only the lockfile changes.

GitHub's other default labels (`good first issue`, `help wanted`, `question`,
`duplicate`, `invalid`, `wontfix`) were deleted. They were never used, and Issues is
turned off.

This follows the same pattern as CI's `detect-code-changes/rules.js` (decision
[0007](./0007-ci-change-gating-at-job-and-step-level.md)): a hand-written, tested
table instead of a third-party filter's config.

It only ever **adds** labels, so a label added by hand is never removed. It isn't a
required status check, and it skips fork PRs, whose token can't write labels.

## Consequences

- A new fan-site file outside a `spurs-women/` folder is labelled `core-site` until
  someone adds it to the Spurs bucket. Putting new fan-site code under the
  `spurs-women/` folders avoids that.
- A wrong label isn't removed automatically if a later push changes what the PR
  touches. Remove it by hand.
- `bug` and `enhancement` are only as good as the branch name. A fix on a `chore/`
  branch doesn't get `bug`.
- Worth revisiting if the fan-site code is ever consolidated under `spurs-women/`
  folders, at which point a plain labeler config with a few globs would do.
