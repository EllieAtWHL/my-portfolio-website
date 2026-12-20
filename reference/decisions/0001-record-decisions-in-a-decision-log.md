# 0001. Record decisions in a decision log

- **Status:** Accepted
- **Date:** 2026-12-20
- **Jira:** [WEB-256](https://eleanormatthewman.atlassian.net/browse/WEB-256)

## Context

Decisions were recorded wherever they came up: `reference/PROJECT_CONTEXT.md`'s
"Technical Decisions" section, paragraphs in `CLAUDE.md`, feature docs, and
long code comments. That cluttered the docs with history and made it hard to
find the reasoning for a decision in one place.

## Decision

- Decisions live in `reference/decisions/`, in the repo rather than the `EW`
  Confluence space, because Claude Code and Ellie read them while coding (the
  same reason `CLAUDE.md` keeps living technical docs in `reference/`). They
  aren't mirrored to Confluence.
- One file per decision (`NNNN-short-slug.md`) plus an index in
  [`README.md`](./README.md). A single file is easier to link to from a code
  comment than a heading in a long running log, and each decision gets its own
  git history.
- Only long "why" explanations move here. A one-line "deliberately X because Y"
  comment next to the code it explains stays where it is.
- Other docs keep the *how* (current state, setup, workflows) and link here for
  the *why*.

## Consequences

- New decisions go in the log (`CLAUDE.md` says so), so the docs stay
  descriptions of what exists today.
- An entry is never deleted when its decision is overturned; it's marked
  superseded, so "why did it used to work that way?" still has an answer.
- Phase 1 (WEB-256) moved the cross-cutting decisions from `PROJECT_CONTEXT.md`,
  `CLAUDE.md`, `CSS_ARCHITECTURE.md` and the admin docs. Feature-local decisions
  in the Bobbin, Regicide and design-system docs, and long code comments, were
  left for a later pass.
