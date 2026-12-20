# 0003. No internationalisation: English only

- **Status:** Accepted
- **Date:** 2026-01-12
- **Jira:** none (predates the WEB project; recorded in the original `PROJECT_CONTEXT.md`)

## Context

Content is personal and UK-centric, with no strong user need for other
languages. i18n adds significant complexity: routing, and content duplication.

## Decision

No internationalisation or localisation. The site is English-only.

## Consequences

- If it's ever needed, use Next.js built-in i18n routing or a lightweight
  library rather than anything bespoke.
- In the meantime, avoid hard-coding locale assumptions where that's easy to
  avoid.
- Revisit only if the site's scope or audience changes significantly.
