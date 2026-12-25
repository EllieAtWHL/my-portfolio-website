# 0018. Prettier formats the code, and CI checks it

- **Status:** Accepted
- **Date:** 2026-12-25
- **Jira:** [WEB-351](https://eleanormatthewman.atlassian.net/browse/WEB-351)

## Context

The repo had no formatter. ESLint (`next/core-web-vitals` + TypeScript) checks
correctness, not layout, so formatting drifted between files and between
sessions, and scripted edits (such as wrapping JSX in a new element during
WEB-350) left indentation to be fixed by hand.

## Decision

[Prettier](https://prettier.io) 3 formats the code. `npm run format` writes,
`npm run format:check` checks, and the CI `lint` job runs the check, so an
unformatted change fails the PR. `eslint-config-prettier` is the last entry in
`eslint.config.mjs`, turning off any ESLint rule that would argue with Prettier.
Both packages are pinned to exact versions, because a Prettier upgrade can
reformat files and should be its own deliberate change.

The settings (`.prettierrc.json`) were picked by measuring how many lines each
option would change across the existing 633 JS/TS files, and keeping the
closest fit to how the code was already written:

| Option | Chosen | Lines changed | Alternative |
|---|---|---|---|
| `printWidth` | 120 | 7,780 | 100: 8,052; 80: 10,583 |
| quotes (JS/TS) | single | 7,780 | double: 20,814 |
| `semi` | true | 7,780 | false: 27,625 |
| `trailingComma` | `es5` | 7,780 | `all`: 8,410; `none`: 9,134 |
| `arrowParens` | `always` | 7,780 | `avoid`: 8,491 |
| quotes (CSS) | double | 755 | single: 861 |

**Not formatted** (`.prettierignore`; Prettier also skips everything in
`.gitignore`):

- **Markdown, and all of `reference/`.** Prettier would change 1,238 lines
  across 42 of the 52 docs, mostly table padding and list markers, for no gain
  in readability, and would fight the docs audit routine's edits. That also
  leaves `reference/openapi-spec.yaml` alone, which is mirrored to Confluence.
- **Generated or tool-owned files:** `package-lock.json`, `skills-lock.json`,
  the photo-gallery manifest (written by its generator and a CI workflow),
  `.claude/`.
- **`public/`** (copied assets) and **test fixtures** (`**/__tests__/fixtures/`),
  whose exact bytes can matter to the test.

GitHub workflow YAML and Bobbin's `index.html` are formatted; Bobbin shares
the root config.

The one-off reformat is a single commit listed in `.git-blame-ignore-revs`.
GitHub's blame view reads that file automatically; locally, run
`git config blame.ignoreRevsFile .git-blame-ignore-revs` once. Its SHA survives
the merge because PRs here are merged with merge commits, not squashed.

## The SWC whitespace bug

The reformat turned up a compiler bug: SWC (Next's compiler, used by both the
build and Jest) drops the leading space of a JSX text run that follows an
element **and** contains an HTML entity such as `&apos;`. So
`</Link> and say it&apos;s` renders as "contact formand say". An explicit
`{' '}` avoids it, which is why the privacy page used one (seen in WEB-103,
cause not known then). Prettier rewrites a mid-line `{' '}` as a plain space,
so that paragraph is marked `{/* prettier-ignore */}`.

To check nothing else was hit, every changed `.tsx` file was compiled with
Next's SWC before and after the reformat, and the string literals compared in
order: the privacy paragraph was the only real text change. If a future
reformat or edit trips over this, keep `{' '}` in place with `prettier-ignore`,
or swap the entity for its character where lint allows it.

## Consequences

- Formatting is no longer a judgement call or a review comment; run
  `npm run format` before committing (or set the editor to format on save
  with the repo's Prettier).
- Open branches from before the reformat would conflict with it on nearly every
  line they touch. To update one: merge `main` as far as the commit just before
  the reformat (`git merge <sha>^`, using the SHA in `.git-blame-ignore-revs`),
  run `npm run format` and commit, then merge `main`. Git merges identical
  changes on both sides cleanly, so only real conflicts remain.
- `vercel.json` is now read by CI (the format check), so it triggers the `lint`
  job (see `rules.js` in `.github/actions/detect-code-changes/`).
