# 0013. `RelatedList` stays separate from `DataTable`

- **Status:** Accepted
- **Date:** 2026-07-31
- **Jira:** none for the decision itself (commit `aceb7fd`, recorded during the admin page decomposition); test coverage added in [WEB-169](https://eleanormatthewman.atlassian.net/browse/WEB-169)

## Context

When the ~3,100-line admin page was decomposed, the four entity tables became
thin wrappers around a shared `DataTable.tsx`. `RelatedList.tsx` renders the
Media, Player Stats, Player History and Stadium Name lists inside a match,
player or stadium's "Related Records" tab, and looks superficially like the
same table-rendering job.

## Decision

Leave `RelatedList` as its own component rather than rebuilding it on
`DataTable`, because:

1. `DataTable`'s `render` is mandatory by design, so it never needs to touch a
   record field via an unsafe cast. `RelatedList` relies on an *optional*
   `render` with a `record[key] ?? '-'` fallback (used by roughly a dozen column
   definitions in `page.tsx`). Supporting that would reintroduce the unsafe cast
   into `DataTable`, moving complexity into the component that's currently
   simplest.
2. `RelatedList` renders its own title, count and "New" button header, and
   hides the table entirely (not just the rows) when there are no records:
   different chrome from the bare entity tables.
3. `RelatedList` is wired into the riskiest part of the page, the shared
   player-stats modal (`usePlayerStatsModal`), where a regression is less likely
   to be caught immediately than in the entity tables.

The two serve different-enough call shapes that forcing them through one
interface would grow `DataTable`'s prop surface to satisfy a union of needs no
single caller has. That isn't a simplification.

## Consequences

- Don't "simplify" these into one component.
- `RelatedList` has its own test file (`__tests__/RelatedList.test.tsx`, added
  in WEB-169 alongside its opt-in search and pagination), on top of indirect
  coverage via `page.test.tsx`.
- Revisit if `RelatedList`'s duplication becomes a real problem. When this was
  decided it was ~35 lines of overlap against a component with a materially
  different contract.
