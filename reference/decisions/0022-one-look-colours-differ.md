# 0022. One look across the site, with only colours differing; amber highlight in dark mode

- **Status:** Accepted
- **Date:** 2026-12-26
- **Jira:** [WEB-354](https://eleanormatthewman.atlassian.net/browse/WEB-354), [WEB-358](https://eleanormatthewman.atlassian.net/browse/WEB-358), [WEB-359](https://eleanormatthewman.atlassian.net/browse/WEB-359)

## Context

Ellie wanted a cleaner, more professional look: "slightly less curvy", with
cleaner edges, and without the coloured left-edge strips on cards, which read
as a cliché of AI-generated pages. The main site, Spurs Women and the games had
drifted into different shapes: Tailwind `rounded-xl`/`2xl` alongside 8-16px
hand-written radii, gradients on most surfaces and buttons, and accent strips
on cards.

Ellie also supplied a dark-mode palette: deep forest-green surfaces, pale sage
text, the existing mint as the brand colour, and one warm amber accent.

## Decision

- **One look, different colours.** The main site, Spurs Women and every game
  (including future ones) share the same shapes, surfaces, buttons, focus
  treatment and card style. Each section may differ only in its colour
  palette. Don't keep a section's rounder or more decorative styling to
  preserve its look.
- **Small corners from tokens.** `--corner-sm`/`-md`/`-lg` (4/6/8px) in
  `variables.css`. Cards use `--card-radius` and buttons use `--button-radius`.
  They aren't named `--radius-*` because Tailwind v4 owns that namespace.
- **No coloured edge strips on cards.** Separate cards with a 1px border and
  spacing.
- **Dark mode is built from flat layers.** The page is `--dark-bg-1`; panels
  (cards, header, footer) are the visibly lighter `--dark-panel`, with
  `--dark-line` borders and no gradients or glows.
- **Amber (`--dark-highlight`) is scarce.** It marks the one main action, the
  active state and the focus ring (3px, 3px offset) per view. Text on it is
  `--dark-on-highlight`, never white. Secondary actions are a leaf-green
  outline.
- Light mode keeps its colours. Amber on the light background is only 1.9:1,
  so the highlight colour is dark mode only.

## Consequences

- Restyling a shape or surface happens once, in the shared tokens, `.button`
  and `Card`, and reaches every section. Spurs Women and the games still carry
  their own Tailwind `rounded-*` and palette classes until WEB-358 and WEB-359
  move them onto the tokens.
- Each section needs the same set of colour roles (background, panel, line,
  text, soft text, highlight, alert), each with at least 5:1 text contrast on
  its background and panel. Spurs Women's highlight colour is still to be
  chosen (WEB-358).
- A page with two equal actions shows only one as primary. The other is
  secondary.
- Worth revisiting if a section's content genuinely needs a different shape
  language. That's a new decision, not a quiet exception.
