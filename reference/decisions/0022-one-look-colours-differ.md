# 0022. One look across the site, with only colours differing; flat buttons, one forest green, slim navbar

- **Status:** Accepted
- **Date:** 2026-12-26
- **Jira:** [WEB-354](https://eleanormatthewman.atlassian.net/browse/WEB-354), [WEB-358](https://eleanormatthewman.atlassian.net/browse/WEB-358), [WEB-141](https://eleanormatthewman.atlassian.net/browse/WEB-141), [WEB-359](https://eleanormatthewman.atlassian.net/browse/WEB-359)

## Context

Ellie wanted a cleaner, more professional look: "slightly less curvy", with
cleaner edges, and without the coloured left-edge strips on cards, which read
as a cliché of AI-generated pages. The main site, Spurs Women and the games had
drifted into different shapes: Tailwind `rounded-xl`/`2xl` alongside 8-16px
hand-written radii, gradients on most surfaces and buttons, and accent strips
on cards.

Ellie also supplied a dark-mode palette: deep forest-green surfaces, pale sage
text, the existing mint as the brand colour, and one warm amber accent. Seeing
it on the site, she didn't like the mint or the amber, and chose from
side-by-side options: leaf green (`#6fcf8e`) for headings and links, and a
warm off-white, pearl (`#f2ebdb`), for the highlight. Pure white was too stark
and the cream tried first was too dark.

She also found the buttons looked odd without knowing why. The causes were a
gradient with a green glow, a 3px jump and a shine sweep on hover, a drop
shadow on the outline button, different font weights on the two buttons of a
pair (600 and 500), and a 150px minimum width on the outline button.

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
- **Pearl (`--dark-highlight`) is scarce.** It marks the one main action, the
  active state and the focus ring (3px, 3px offset) per view. Text on it is
  `--dark-on-highlight`, the page colour. Leaf (`--dark-accent`) is the brand
  colour for headings and links.
- **Buttons are flat, with three levels.** `primary` is solid (pearl in dark
  mode, the brand green in light mode) for the main action. `secondary` is
  tonal: a soft see-through tint of the brand colour with no border, for other
  actions; being see-through, one style works on the page and on cards.
  `link` is text with no box, underlined on hover, for the least important
  actions such as "previous post". It keeps the button's height so it is as
  easy to tap. All three use one font weight and size. Nothing moves, glows or
  shines on hover: only the colour changes. Ellie chose this mix over
  outlined secondaries (option A), and over text links for every secondary
  action, which read as links rather than controls in game toolbars and
  forms.
- **Light mode uses the same forest greens as dark mode.** Its greens were a
  pure grass green (hue 120°) while dark mode's surfaces are a blue-leaning
  forest green (about 155°), so the two modes read as different families.
  Every light-mode green was turned to 152°, keeping its lightness and
  saturation, so contrast is unchanged (light text on the brand green stays
  7.4:1). Ellie chose this over meeting in the middle (which would have shifted
  the approved dark palette) and over adding pearl to light mode.
- **Pearl stays dark mode only.** A pearl fill on the light page is 1.1:1
  against it, so a pearl button's shape would almost disappear (WCAG 1.4.11
  asks for 3:1). A pearl button with a green edge passes, but makes the main
  action quieter than the solid green one, and Ellie preferred the solid
  green.
- **One slim navbar and footer, the same forest green in both modes.** The
  navbar is 60px (56px on phones), was 80px. Links are plain text with a 2px
  underline under the current page (`aria-current`) and a fainter one on
  hover, with no shine, jump or box. Contact Me is a small solid button at
  the end of the bar. In light mode the accents are white, in dark mode the
  underline and Contact Me are pearl. Spurs Women's navbar shares the shapes
  in its own colours.
- **Spurs Women's highlight is butter (`#f0d68c`), on a `#112a40` panel**
  (WEB-358, Ellie, 2026-12-27). It plays pearl's role on the navy page, and
  had to differ from the sky-blue brand colour (`#78bee8`) and avoid anything
  that reads as official club branding. Ellie chose from options rendered on
  a real match page: first marigold, coral, lilac and seafoam, then four
  marigold variations (marigold, butter, honey, apricot), choosing the softest.
  Butter is 12.9:1 on the page and 10.3:1 on the panel. She chose the subtler
  of three panel shades (1.25:1 against the page, over 1.40:1 and 1.57:1).
  Page titles are white (`--spurs-text`), not sky blue: she chose that on
  2026-12-27 over ice blue, silver, periwinkle, seafoam and cream, rendered
  on the home page. Sky blue stays for links.
- **The Seasons chart is two charts with two shared colours** (WEB-358,
  Ellie, 2026-12-27). The old single chart put percentages and goals on two
  y-scales with four pale blues that failed a colour-blind check. It's now
  "Goals per game" (scored, conceded) and "Win % and games I attended", each
  with one scale, both in a deeper sky (`#54a8da`) and gold (`#ba9938`). Ellie
  chose that pair over the exact link and butter colours, so chart lines don't
  read as links or buttons. "Attendance %" became "Games I attended": it's
  the share of matches Ellie went to, not the crowd.
- **Spurs Women uses the shared button levels, with no variant of its own.**
  Its `spurs` variant was removed. `primary`/`secondary`/`link`/`ghost` take
  Spurs colours inside `.spurs-wrapper`, so a shared component such as the
  cookie banner needs no Spurs-specific prop. Spurs cards are flat panels
  like the main site's, and, as on the main site, only a clickable card lifts
  on hover.

## Consequences

- Restyling a shape or surface happens once, in the shared tokens, `.button`
  and `Card`, and reaches every section. Spurs Women was moved onto the
  tokens in WEB-358, and Microbrew, Bobbin and Regicide in WEB-359.
- A game's own art (Regicide's card faces and medals, Microbrew's malt
  and hop tokens) is content, not interface, so it keeps its colours. They
  live in named `--regicide-*`/`--microbrew-*` variables in `variables.css`
  rather than Tailwind palette classes, the same in both modes unless a
  colour would vanish on the dark panel. Regicide's card backs are the
  exception: they follow the site's theme, like the navbar (WEB-359).
- Each section needs the same set of colour roles (background, panel, line,
  text, soft text, highlight, alert), each with at least 5:1 text contrast on
  its background and panel. Spurs Women's are in `VISUAL_LANGUAGE.md`,
  "Spurs Women".
- A page with two equal actions shows only one as primary. The other is
  secondary.
- Worth revisiting if a section's content genuinely needs a different shape
  language. That's a new decision, not a quiet exception.
