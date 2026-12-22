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
- A plain `<img>` is the exception and carries an
  `eslint-disable-next-line @next/next/no-img-element` with a one-line reason
  (WEB-338). The current exceptions: animated GIFs (the optimiser drops the
  animation), small static SVGs like the talk QR codes, external YouTube
  thumbnails, the Spurs Women match photo galleries (proxying every photo
  through `/_next/image` would exhaust the free-plan image optimisation quota,
  which hard-caps rather than bills), and the `next/image` Jest mock itself.

Avoids premature optimisation. Revisit if image weight shows up as a real
performance problem.
