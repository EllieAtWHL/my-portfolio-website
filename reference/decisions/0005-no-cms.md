# 0005. No CMS: content in code or Supabase

- **Status:** Accepted
- **Date:** 2026-01-12
- **Jira:** none (predates the WEB project; recorded in the original `PROJECT_CONTEXT.md`)

## Context

This is a personal site and a fan site with one maintainer. A CMS's overhead
outweighs its benefits at this content volume.

## Decision

- No CMS. Content is managed in code, or in Supabase where it's data-driven
  (matches, players, results).
- Git-based content is acceptable and transparent.
- Blog-style content is static Markdown if needed, or Supabase-backed (or RSS)
  for structured feeds. Prefer static generation, and don't build a full
  blogging engine unless genuinely required.

## Consequences

- Content changes go through the normal PR workflow.
- A headless CMS (Sanity, Contentful) is an explicitly optional future step,
  only if content volume grows significantly.
