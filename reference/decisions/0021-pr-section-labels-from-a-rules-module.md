# 0021. PR section labels come from a tested rules module, not actions/labeler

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

## Decision

The rules live in `.github/actions/pr-section-labels/rules.js`. Each changed file
belongs to one bucket (spurs-women, site-wide, neutral, or core-site by default), and
tests are classified like the file they test. That module is unit tested in
`scripts/__tests__/pr-section-labels.test.js`. `label-pr-sections.yml` runs it on
every PR and adds the labels through the REST API.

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
- Worth revisiting if the fan-site code is ever consolidated under `spurs-women/`
  folders, at which point a plain labeler config with a few globs would do.
