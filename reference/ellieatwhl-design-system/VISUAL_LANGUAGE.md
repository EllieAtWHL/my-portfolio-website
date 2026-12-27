# Visual Language

## Purpose

The EllieAtWHL visual language is deliberately restrained.

It is designed to create a calm, premium experience where typography, spacing and hierarchy communicate far more than colour or decoration.

Visual consistency is achieved through repeated patterns rather than visual complexity.

---

# Colour Philosophy

Colour should guide attention rather than define the interface.

Large areas of the site should rely primarily on neutral surfaces, allowing accent colours to communicate interaction, status and emphasis.

The interface should never feel saturated or visually heavy.

Colour should answer one of three questions:

* What deserves attention?
* What state is this element in?
* What information is important?

If colour is not helping answer one of these questions, it should be reconsidered.

## Dark Mode Palette

Dark mode uses deep forest-green surfaces, pale sage text, leaf-green headings and links, and one warm off-white (pearl) highlight. The variables are in `src/styles/variables.css`.

| Role | Variable | Use |
|---|---|---|
| Page | `--dark-bg-1` | Page background |
| Panel | `--dark-panel` | Cards, header, footer: visibly lighter than the page |
| Line | `--dark-line` | Decorative borders and dividers only, too faint to be the only outline of an input or button |
| Text | `--dark-text` | Headings and body text |
| Soft text | `--dark-text-soft` | Secondary text, captions, subtitles, input borders |
| Brand | `--dark-accent` (leaf) | Page titles, headings, links, text-link buttons |
| Highlight | `--dark-highlight` (pearl) | The main action, active state and focus ring. One per view. Never body text, large backgrounds or decoration |
| Text on highlight | `--dark-on-highlight` | Text on pearl fills: the page colour |
| Bright leaf | `--dark-accent-bright` | Hover state for leaf text, text on tonal (secondary) buttons |
| Alert | `--dark-alert` | Errors and alerts only |

Every text colour is at least 5:1 against both the page and the panel. Light mode doesn't use the highlight colour, because pearl would be invisible on the light background. See decision [0022](../decisions/0022-one-look-colours-differ.md).

## Light Mode Roles

Light mode has the same roles, so components never fall back to generic Tailwind greys (`text-gray-600`, `bg-white`, `border-gray-300`). Use the variable or its Tailwind name.

| Role | Variable (Tailwind name) | Use |
|---|---|---|
| Page | `--bg-light-1` | Page background |
| Panel | `--bg-white` (`light-panel`) | Cards, banners, inset boxes |
| Line | `--light-line` (`light-line`) | Decorative borders and dividers only |
| Text | `--neutral-gray` (`neutral-gray`) | Body text |
| Soft text | `--light-text-soft` (`light-text-soft`) | Secondary text, captions, dates, quiet (ghost) buttons |
| Brand | `--brand-primary-dark` (`brand-dark`) | Headings, links, the main action, focus ring |
| Field edge | `--brand-primary-light` (`brand-light`) | Input and textarea borders: 4.8:1 on white, above the 3:1 a control needs |
| Alert | `--light-alert` (`light-alert`) | Errors and alerts only |

Text colours are at least 5:1 on `--bg-white`, `--bg-light-1` and `--bg-light-2`. Warnings use the `--warning-*` variables in both modes (Tailwind `warning-bg`, `warning-text`, `warning-border`, and `warning-dark-fill`/`-line`/`-text` for dark).

**On photos**, controls and captions use `--photo-scrim` (hover `--photo-scrim-strong`) with white text, the same in both modes, because they sit on the photo, not the page. Examples are the London 2012 gallery arrows and caption, and the award modal's close button.

---

# Theme Strategy

## Main Site

The primary EllieAtWHL experience supports both Light Mode and Dark Mode.

Both themes are first-class experiences.

Neither theme should be treated as a simple inversion of the other.

Instead, each should feel intentionally designed while remaining unmistakably the same product.

Users switching between themes should recognise:

* identical hierarchy
* identical spacing
* identical typography
* identical interactions
* identical component structure

Only the visual presentation changes.

The overall experience should remain familiar.

Both themes use the same family of forest greens (hue about 152°), so they read as one product rather than two. Light mode is the lighter end of that family, dark mode the darker end. The navbar and footer are the same forest green in both, with white accents in light mode and pearl in dark mode. Pearl is a dark-mode colour only: on the light page a pearl fill is too close to the background to show where a button starts. See decision [0022](../decisions/0022-one-look-colours-differ.md).

---

## One Look Across Every Section

The main site, the Spurs Women section and every game share the same look and feel: corner sizes, surface treatment, button shapes, focus treatment and card style. **The only thing that differs between them is the colour palette.** New games and pages follow the same rule. See decision [0022](../decisions/0022-one-look-colours-differ.md).

---

## Spurs Women

The Spurs Women section is designed around a single fixed navy theme, not a light/dark toggle.

This simplifies visual consistency while allowing greater focus on football content and data presentation.

It shares the main site's shapes, flat surfaces, three button levels, tabs and focus ring, in its own colours (WEB-358). Its colour roles mirror the main site's dark-mode roles and live in `variables.css`:

| Role | Variable | Value |
|---|---|---|
| Page | `--spurs-bg` | `#081521` navy |
| Panel (cards, navbar, footer, modals) | `--spurs-panel` | `#112a40` |
| Decorative line | `--spurs-line` | `#1f4060` |
| Control edge (form fields, swatches) | `--spurs-control-edge` | `#6b89a5` (4:1 on the panel) |
| Text (including page titles) / soft text | `--spurs-text` / `--spurs-text-soft` | `#f5f7fa` / `#b8c4d0` |
| Brand: links and eyebrows | `--spurs-dark-accent` | `#78bee8` sky blue |
| Highlight: the main action, active state, focus ring | `--spurs-highlight` | `#f0d68c` butter, text on it `--spurs-on-highlight` |
| Alert / admin warning | `--spurs-alert` / `--spurs-warning` | `#ff9a8a` / `#ffb36b` |

Every text colour is at least 5:1 on the page and the panel (checked by script). Butter plays pearl's role: Ellie chose it on 2026-12-27 from marigold variations rendered on a real match page. In Spurs Women, `primary` is solid butter, `secondary` a see-through tint of the sky blue and `link` sky-blue text. Page titles are white, not sky blue: Ellie chose that on 2026-12-27 from six options rendered on the home page. The Seasons page's two charts use `--spurs-chart-series-1` (`#54a8da`, a deeper sky) and `-2` (`#ba9938`, gold), the same pair in both charts, deeper than the link and highlight colours so a line never looks like a link or button.

The section looks the same whatever the site-wide setting. Components don't use `dark:` classes (WEB-141 removed the last of them), and `spurs-theme.css` resets the main site's unscoped dark rules for bare links, bare buttons and `.button` levels inside `.spurs-wrapper`. Don't add a `dark:` class or a light/dark token pair here.

Future theme support should only be introduced if it can achieve parity with the quality of the main site's implementation.

---

# Surface Hierarchy

Rather than relying on many background colours, EllieAtWHL uses subtle differences in surface treatment to establish hierarchy.

Surfaces should generally fall into three categories:

## Primary Surface

The page background.

Large areas of calm space.

Minimal visual interruption.

---

## Secondary Surface

Cards.

Panels.

Navigation containers.

Grouped information.

These provide organisation without feeling visually heavy.

In dark mode, secondary surfaces are flat panels visibly lighter than the page, rather than gradients or glows. Depth comes from the layers themselves.

---

## Interactive Surface

Buttons.

Clickable cards.

Input controls.

Menus.

These should communicate interaction primarily through:

* contrast
* hover behaviour
* focus treatment

rather than excessive colour.

Buttons are flat. On hover only their colour changes: they don't lift, glow, shine or change size. See "Buttons" in `COMPONENT_LIBRARY.md` for the three button levels.

---

# Contrast

Contrast should always prioritise readability.

Text should comfortably exceed minimum accessibility requirements.

Interactive controls should remain clearly visible regardless of theme.

Avoid creating contrast purely for visual drama.

---

# Typography Philosophy

Typography is the primary visual hierarchy tool throughout EllieAtWHL.

It should establish structure without requiring additional decoration.

The objective is that users can understand a page simply by scanning headings before reading body content.

---

# Typography Hierarchy

Every page should consistently follow a predictable hierarchy.

## Display

Used sparingly.

Reserved for major landing pages or hero sections.

Should immediately communicate page purpose.

---

## Heading Levels

Heading levels should always reflect document structure rather than visual preference.

Never skip heading levels purely because a different font size looks preferable.

Semantic HTML should remain the priority.

---

## Section Headings

Each major content block should begin with a clear heading.

Section headings should create natural stopping points while scanning.

---

## Body Copy

Body text should prioritise readability over density.

Comfortable line lengths are preferred.

Paragraphs should remain concise.

Long uninterrupted walls of text should be avoided.

---

## Supporting Text

Metadata.

Dates.

Captions.

Labels.

Descriptions.

These should remain visually secondary without becoming difficult to read.

---

# Text Alignment

Left alignment should be considered the default.

Centred text should be reserved for:

* hero sections
* empty states
* confirmation screens
* intentional visual emphasis

Avoid justified text.

---

# Spacing Philosophy

Spacing is one of the strongest characteristics of EllieAtWHL.

Whitespace should separate ideas rather than simply fill gaps.

Every margin and padding value should contribute towards creating a calm reading experience.

---

# Vertical Rhythm

Content should naturally breathe.

Sections should never feel compressed.

Large content blocks should have noticeably more separation than closely related components.

The distance between elements should communicate their relationship.

---

# Horizontal Rhythm

Content width should maximise readability.

Very long lines of text should be avoided.

Wide screens should use whitespace intentionally rather than stretching content indefinitely.

---

# Component Spacing

Every reusable component should maintain internal consistency.

Cards should have predictable padding.

Buttons should have consistent proportions.

Lists should follow established spacing patterns.

Components should appear as members of the same family.

---

# Corners

Corners are small and consistent, which gives clean, professional edges while still avoiding harsh square boxes.

Use the corner tokens in `variables.css`, never a one-off value:

* `--corner-lg` (8px): cards and panels (`--card-radius`)
* `--corner-md` (6px): buttons (`--button-radius`), inputs, tabs, banners
* `--corner-sm` (4px): small elements such as tags, chips and nav-link hovers

Circles (avatars, icon buttons) and toggles stay fully round.

Avoid mixing many different corner radii within the same interface.

---

# Borders

Borders should be used sparingly.

Whenever possible, prefer spacing, contrast or subtle elevation to separate content.

When borders are required they should remain understated.

Borders should organise information rather than draw attention to themselves.

Don't add coloured accent strips to one edge of a card or panel (a thick left or bottom border in the brand colour). Use a 1px border on all sides, plus spacing, to separate a card from the page.

---

# Elevation

Elevation should communicate interaction rather than decoration.

Shadows should remain soft and restrained.

Hover states may increase elevation slightly, but dramatic movement should be avoided.

Users should sense interaction without becoming distracted by it.

---

# Icons

Icons should support recognition rather than replace text.

Where practical:

* labels should accompany icons
* icon styles should remain consistent
* decorative icons should be avoided

Icons should simplify interfaces rather than create visual clutter.

---

# Imagery

Photography should always support the surrounding content.

Images should feel authentic.

Avoid unnecessary stock imagery where practical.

Images should never dominate pages unless they are themselves the content.

For football-related content, imagery should complement statistics and editorial content rather than replacing them.

---

# Motion Philosophy

Animation exists to reinforce understanding.

Motion should communicate:

* state changes
* hierarchy
* continuity
* interaction

Animation should never exist purely because it is technically possible.

---

# Motion Principles

Transitions should feel smooth rather than dramatic.

Animations should generally be:

* subtle
* quick
* purposeful
* interruptible

Respect user preferences regarding reduced motion.

---

# Loading States

Loading should reassure users that progress is occurring.

Whenever practical:

* preserve layout
* minimise layout shift
* use skeleton loading rather than spinners
* avoid blank pages

Users should understand what is loading before it appears.

**Exception - action feedback within a control.** A small spinner inside a
button or similar control while an in-progress action completes (for
example, a form submission) is an accepted pattern, not a violation of this
principle. It communicates something different from content loading - "your
action is being processed" rather than "content is on its way" - and a
skeleton placeholder doesn't translate to that use case, since there is no
content shape to preview. This exception is scoped narrowly: it applies to
small, inline, control-level indicators, not to page or section content
loading, which should still prefer skeleton placeholders over spinners.

---

# Empty States

Empty states should never feel like errors.

Instead they should:

* explain why nothing is displayed
* suggest a next action where appropriate
* remain visually consistent with the rest of the interface

Every empty state should be treated as a designed experience rather than an afterthought.

---

# Visual Consistency Checklist

Every new page should feel visually compatible with the rest of EllieAtWHL.

Before implementation ask:

* Does this follow the established typography hierarchy?
* Is spacing consistent with existing pages?
* Are colours being used intentionally?
* Does this introduce unnecessary visual complexity?
* Would an existing component achieve the same goal?
* Does the interface feel calm?
* Is the content still the primary focus?
* Would this page look at home beside every other page on the site?

Consistency should always be considered a feature rather than a limitation.
