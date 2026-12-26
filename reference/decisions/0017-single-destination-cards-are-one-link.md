# 0017. A card with one destination is one link across the whole card

- **Status:** Accepted
- **Date:** 2026-12-25
- **Jira:** [WEB-350](https://eleanormatthewman.atlassian.net/browse/WEB-350)

## Context

Cards that each lead to one place had been built three different ways:

- **Article, video, match, season, stadium and team cards** wrapped the shared
  `Card` in a link and passed `clickable` for the hover lift. `clickable` also
  made the card a `role="button"` with `tabIndex=0` and no `onClick`, so each
  card was two tab stops: the link, then a dead "button" inside it.
- **News and podcast cards** linked only part of the card. News linked the
  title and a separate "Read more" (two links to the same place); podcasts
  linked only "Listen Now". Clicking anywhere else on the card did nothing.
- **Salesforce project cards** stretched the title link over the card with
  `::after`. Lightning Rollout post cards linked the title and a "Read Part N"
  to the same post.

Ellie set the rule explicitly: anything with a single link should be clickable
across the whole card, not only on the part that is the link.

## Decision

A card that goes to one place is clickable across its whole area, and is a
**single link**, so it's one tab stop and one item for screen readers. A call
to action inside it ("Read more", "Listen Now", "Read Part N") is text, not a
second link.

Either of two existing patterns is fine:

1. **Wrap `Card` in the link** and pass `clickable` without `onClick`. This is
   the Spurs Women pattern. `Card` treats `clickable` as visual only (hover lift,
   pointer, and the `card-link-target` class that puts the link's focus ring on
   the rounded card). Only an `onClick` makes the card itself a focusable
   button.
2. **Stretch the title link** over the card: give the title link the shared
   `.stretched-link` class (main-theme.css) and pass `clickable` to `Card`
   (the Lightning Rollout series and Salesforce project cards). This keeps the
   link's accessible name to the title rather than the whole card's text, which
   suits cards with longer descriptions. `clickable` gives the same hover lift
   as pattern 1; without it, the accent card's `no-hover` rule cancelled the
   lift, and the title showed the text-link underline, so only the title looked
   like a link (WEB-362). `.stretched-link` drops that underline and moves the
   focus ring onto the card.

The two were deliberately not unified. Both meet the rule, both were already in
use, and rewriting every card to one pattern would be churn with no behaviour
change.

Not covered: a card holding several unrelated links (player details, club
history, home stadiums, match info) has no single destination, so it keeps its
individual links. Table rows (e.g. a player's match list, where only the
opponent cell links) are a separate pattern and aren't covered here.

## Consequences

- A new single-destination card should use one of the two patterns above,
  never a link on the title alone, and never a `Card clickable` inside a link
  that also has an `onClick`.
- `Card`'s `clickable` without `onClick` no longer makes the card focusable.
  A future caller that wants a clickable card that is *not* inside a link must
  pass `onClick`.
- Revisit if whole-row clickable table rows are wanted. That needs its own
  approach, since `position: relative` on a `<tr>` (which the stretched-link
  pattern relies on) isn't reliable across browsers.
