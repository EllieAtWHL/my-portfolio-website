# 0019. Jest's jsdom is overridden to 29.1.1 until jest-environment-jsdom ships a patched one

- **Status:** Accepted
- **Date:** 2026-12-25
- **Jira:** [WEB-352](https://eleanormatthewman.atlassian.net/browse/WEB-352)

## Context

`npm audit` flagged a high-severity denial-of-service advisory in `parse5`
7.x (fixed in 8.1.1). The only thing that pulls `parse5` in is Jest's test
environment: `jest-environment-jsdom@30.5.2` (the latest) depends on
`jsdom@^26.1.0`, which uses `parse5@^7`. `npm audit fix --force` offered
`jest-environment-jsdom@28.1.3`, a two-major downgrade, which isn't a fix.

`jsdom` 27.0.1 and later use `parse5@^8`. The newest of those, jsdom 30 and
31, need Node `^22.22.2 || ^24.15.0`, and CI runs Node 20. jsdom 29.1.1 is the
newest that supports Node 20 (`^20.19.0`).

## Decision

`package.json` `overrides` pins `jsdom` to `29.1.1` and gives `@types/jsdom`
`parse5@^8.1.1`. `@jest/environment-jsdom-abstract` declares `jsdom: "*"` as a
peer, so a newer jsdom is a supported combination, not a hack. The full Jest
suite passes on it unchanged.

This is dev/test tooling only: jsdom never ships to the browser or runs on
Vercel.

## Consequences

- Remove the override once `jest-environment-jsdom` depends on a jsdom with
  `parse5@^8` itself (check with `npm view jest-environment-jsdom dependencies`).
- Moving CI to Node 22.22+ or 24.15+ would allow jsdom 30/31; bump the override
  then if it's still needed.
