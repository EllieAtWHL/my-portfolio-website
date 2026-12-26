# 0020. Commit the Next.js-generated `AGENTS.md` and import it from `CLAUDE.md`

- **Status:** Accepted
- **Date:** 2026-12-26
- **Jira:** [WEB-355](https://eleanormatthewman.atlassian.net/browse/WEB-355)

## Context

Since Next.js 16.5 ([WEB-352](https://eleanormatthewman.atlassian.net/browse/WEB-352)
upgraded from 16.2.6 to 16.5.3), `next dev` writes managed blocks into a
root `AGENTS.md` and puts them back if they're removed
(`node_modules/next/dist/server/lib/generate-agent-files.js`). One block points
coding agents to the Next.js docs bundled with the installed version in
`node_modules/next/dist/docs/`, because the installed version can be newer than
the model's training data. The other tells them to follow the CLI's upgrade
reminders (`experimental.agentUpgrade`). The file first showed up as an
untracked file nobody had written.

Claude Code reads `CLAUDE.md`, not `AGENTS.md`, so the file does nothing here
on its own.

## Decision

Commit `AGENTS.md` exactly as `next dev` writes it, and import it at the top of
`CLAUDE.md` with `@AGENTS.md`. Don't edit inside its managed blocks, since
Next.js rewrites them.

Not done:

- **Switching it off** (`agentRules: false` and `experimental.agentUpgrade: false`
  in `next.config.ts`). This throws away a useful pointer to the docs for the
  installed version.
- **Gitignoring it.** This hides the hint from every fresh clone and from the
  agents that would use it.

## Consequences

- `next dev` leaves the working tree clean.
- When Next.js changes the blocks in a later upgrade, the diff to `AGENTS.md`
  appears in that upgrade's PR. Commit it along with the upgrade.
- `CLAUDE.md` stays the one entry point for this repo's agent instructions.
  Project rules go there, not in `AGENTS.md`.
- Worth revisiting if Next.js stops generating the file, or if its blocks start
  conflicting with this repo's own rules.
