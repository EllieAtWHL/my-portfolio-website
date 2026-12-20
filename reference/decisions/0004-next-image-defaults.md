# 0004. Images use `next/image` defaults, no custom CDN

- **Status:** Accepted
- **Date:** 2026-01-12
- **Jira:** none (predates the WEB project; recorded in the original `PROJECT_CONTEXT.md`)

## Context

Next.js and Vercel already handle formats, lazy loading and responsive sizing,
which covers about 90% of image optimisation.

## Decision

- Use `next/image` everywhere possible, relying on its defaults.
- No custom image CDN logic beyond what Vercel provides.

## Consequences

Conventions that follow from this:

- Always specify `sizes` for responsive images.
- Prefer static imports for local images.
- Optimise Spurs Women media at source where possible.

Avoids premature optimisation. Revisit if image weight shows up as a real
performance problem.
