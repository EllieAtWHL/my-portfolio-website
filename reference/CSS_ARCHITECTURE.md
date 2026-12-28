# CSS Architecture

## Overview

The site's CSS is organized into a modular structure - separate files for global
theme, variables, and per-page styles - rather than one monolithic `globals.css`.
This guide should be referenced when adding new styles or modifying existing ones.

## Structure

```
src/styles/
├── variables.css          # CSS variables (colors, fonts, etc.)
├── main-theme.css         # Global theme styles (buttons, navbar, footer, global classes)
├── about-me.css          # About-me page specific styles
├── experience.css        # Experience page specific styles
├── projects.css          # Projects page specific styles
├── blog.css              # Blog/Lightning Rollout page specific styles
├── salesforce.css        # Salesforce section landing page (/salesforce)
├── speaking.css          # Speaking & Media page (/speaking)
├── home.css              # Home page (/) strapline and credentials strip
├── spurs-theme.css       # Spurs Women section theme styles
├── spurs-theme-layer.css # One-line wrapper that gets spurs-theme.css into @layer base - see below
├── groundhopper.css      # Groundhopper game (/spurs-women/groundhopper)
├── groundhopper-layer.css # Layer wrapper for groundhopper.css + Leaflet's CSS, imported by that page only
└── not-found.css         # Both 404 pages and their football game
```

## Cascade Layers

Every hand-written CSS rule in this codebase lives inside a Tailwind `@layer`
(almost always `@layer base`) - this is not optional, and it's the single
most important rule in this document.

**Why:** unlayered CSS always beats layered CSS regardless of specificity, so
an unlayered hand-written rule silently overrides any Tailwind utility on the
same element. The full reasoning, including why the layer is `base` and not
`components`, is in decision
[0012](./decisions/0012-hand-written-css-in-layer-base.md).

**How each file gets layered:**
- `globals.css` wraps its own rules directly in `@layer base { ... }` blocks.
- The other `src/styles/*.css` files (`main-theme.css`, `about-me.css`,
  `experience.css`, `projects.css`, `blog.css`, `salesforce.css`, `speaking.css`, `home.css`, `not-found.css`) do **not**
  wrap their own content in `@layer` - they're plain CSS. They only become
  layered because `globals.css` imports each one with `@import "../styles/X.css" layer(base);`.
  This means these files must only ever be imported that way; a stray direct
  `.css` import from a `.tsx` file would land that file's rules unlayered.
- `spurs-theme.css` follows the same "plain CSS, layered at the import site"
  pattern, but with a wrinkle: it's loaded from `src/app/spurs-women/layout.tsx`,
  a `.tsx` file, and Next.js CSS imports from `.tsx` files can't attach
  `layer(...)` directly (`import "./spurs-theme.css" layer(base)` isn't valid
  JS-import syntax). `spurs-theme-layer.css` exists purely to do the
  `@import "./spurs-theme.css" layer(base);` at the CSS level, so
  `layout.tsx` imports that one-line wrapper instead. **Never import
  `spurs-theme.css` directly from a `.tsx` file** - always through the
  wrapper, or its rules land unlayered again.
- `groundhopper.css` uses the same wrapper trick (`groundhopper-layer.css`,
  imported only by `src/app/spurs-women/groundhopper/page.tsx`). The wrapper
  also pulls in Leaflet's stylesheet (`leaflet/dist/leaflet.css`) with
  `layer(base)`, so third-party CSS follows the rule too. Never import
  `leaflet.css` straight from a `.tsx` file.

**Layer ordering:** a plain Tailwind utility always beats anything in
`@layer base` on layer order alone, so per-element overrides need no
`!important`. Use `@layer base`, never `@layer components`, for hand-written
CSS (see [0012](./decisions/0012-hand-written-css-in-layer-base.md)).

**Enforcement:** `npm run lint:css` runs a custom Stylelint rule
(`stylelint-rules/no-unlayered-globals.mjs`) that fails if any style rule in
`globals.css` isn't nested inside an `@layer` block. It's scoped to
`globals.css` only, since that's the one file that does its own layer
wrapping (and so is the one place a rule can silently regress back to
unlayered) - the per-page CSS files are correctly unlayered internally by
design, so applying the same rule to them would be a false positive.

## File Structure and Responsibilities

### `variables.css`
- **Purpose:** Centralized CSS custom properties
- **Contains:** Color variables, background variables, font sizes, spacing values, and the corner radius tokens (`--corner-sm`/`-md`/`-lg`, with `--button-radius` and `--card-radius` built on them). The dark-mode palette roles (`--dark-panel`, `--dark-line`, `--dark-text-soft`, `--dark-highlight` and friends) are described in `reference/ellieatwhl-design-system/VISUAL_LANGUAGE.md`, "Dark Mode Palette"
- **Usage:** All other files import this first
- **Spurs Women component colours:** built from the Spurs colour roles (`--spurs-bg`, `--spurs-panel`, `--spurs-line`, `--spurs-control-edge`, `--spurs-text`/`-soft`, `--spurs-highlight`, `--spurs-alert`, `--spurs-warning`; see `VISUAL_LANGUAGE.md`, "Spurs Women"). Spurs Women has one fixed theme, so none has a light/dark pair and none is used with a `dark:` class (WEB-358, WEB-141). Current sets: form inputs (`--spurs-input-*`, `--spurs-field-bg`); match results (`--spurs-result-win`/`-draw`/`-loss`); card text and dividers (`--spurs-text-body`/`-muted`/`-subtle`, `--spurs-divider`); table borders and row hover (`--spurs-table-border`, `--spurs-table-row-border`, `--spurs-row-hover-bg`); the match badge (`--spurs-badge-bg`/`-text`); placeholders and skeletons (`--spurs-placeholder-bg`/`-subtle`, `--spurs-surface-dark`/`-raised`); chart grid lines (`--spurs-chart-grid`); and the season charts' line colours (`--spurs-chart-series-1` and `-2`, WEB-336, WEB-358). No Spurs Women component uses a Tailwind palette class (WEB-358). Reuse these before adding a new colour
- **Rule:** Never add component-specific variables here - only truly global values

### `main-theme.css`
- **Purpose:** Global theme styles used across the entire site
- **Contains:**
  - Button styles (`.button`, `.button.primary`, `.button.secondary`)
  - Navbar styles (`.navbar`, `.navbar-links`, `.navbar-cta`). The bar is `--navbar-height` tall (60px, 56px on phones, in `variables.css`); anything that clears the fixed navbar (`.content`, `.content-with-footer`, `.spurs-wrapper`, the London 2012 sidebar, the Speaking anchors) uses that token rather than a copy of the number. The current page is marked with `aria-current="page"` (set by `isCurrentPage` in `src/lib/utils/current-page.ts`) and styled from that attribute. Spurs Women's `SpursHeader` shares the shapes and sets only its colours in `spurs-theme.css`
  - Footer styles (`.footer`)
  - Global page header classes (`.page-container`, `.page-header`, `.page-title`, `.page-subtitle`). `.page-container` is the page body's width and padding, shared by Experience, Projects and Contact Me so their headers start at the same height
  - Form label styles (`.form-label`)
  - Highlighted inline link (`.highlight-link`), used on About Me, Speaking & Media, Experience and Projects
  - Breadcrumb trail (`.breadcrumbs`, `.breadcrumbs-separator`, `.breadcrumbs-chevron`), rendered by the shared `Breadcrumbs` component, first used on talk pages (WEB-306). Under 768px the current page (the last step) is visually hidden, since it repeats the page heading, but stays readable by screen readers. In this file because any page can use the component, like `TabNavigation` below
  - Tab buttons (`.tab-navigation`, `.tab-button`, `.active`), rendered by the shared `TabNavigation` component on Experience and Projects. Only two pages, but shared by a component rather than copied, so they live here instead of in either page's file
  - Card focus rings (`.card-focusable` for a `Card` with an `onClick`; `.card-link-target` for a link-wrapped `Card` with `clickable` and no `onClick`, which shows the surrounding link's focus ring on the card, or the focus ring of a `.stretched-link` title stretched over the card with `::after`). `spurs-theme.css` recolours the link-wrapped ring for Spurs cards. See decision [0017](./decisions/0017-single-destination-cards-are-one-link.md)
  - Modals (`.modal-overlay`, `.modal-content`, and `.modal-close`, the round close button over the award photo), rendered by the shared `ModalShell` component (WEB-112) for the Experience award modal and Regicide's game-over, rules and stats dialogs. Kept after the dark ghost-button rules, which `.dark .modal-overlay .button.modal-close` ties with on specificity
  - Dark mode variants for all global styles
- **Rule:** Only add styles that are used on 3+ pages

### `about-me.css`
- **Purpose:** About-me page specific styles
- **Contains:**
  - `.about-container`, `.intro`, `.profile`, `.profile-badge`
  - `.highlight`, `.intro-section`, `.accent-card`
  - `.cta-section`
  - Dark mode variants
  - Responsive breakpoints
- **Rule:** Only styles used exclusively on the about-me page

### `experience.css`
- **Purpose:** Experience page specific styles
- **Contains:**
  - `.experience-container`, `.tab-content`, `.experience-grid`
  - Inner layout for the shared `Card` component: `.card-header`, `.company-logo` (plus `.photo-thumbnail` for photo crops), `.company-name`, `.role-*`
  - Dark mode variants
  - Responsive breakpoints
- **Rule:** Only styles used exclusively on the experience page

### `projects.css`
- **Purpose:** Projects page specific styles
- **Contains:**
  - `.projects-panel-intro`, `.projects-more-link` (the page width and padding come from the shared `.page-container`)
  - `.projects-grid` and the project cards: `.project-card` (a link, or a flatter dashed `.coming-soon` card with no link), `.project-card-media`, `.project-card-body`, `.project-tag`, `.coming-soon-tag`, `.project-card-title`, `.project-card-description`
  - Tabs reuse the shared `.tab-navigation` from `main-theme.css`
  - Dark mode variants
  - Responsive breakpoints
- **Rule:** Only styles used exclusively on the projects page

### `blog.css`
- **Purpose:** Blog/Lightning Rollout page specific styles
- **Contains:**
  - `.lightning-rollout-container`, `.blog-intro`, `.blog-posts-grid`
  - `.blog-post-card`, `.blog-article`, `.blog-content`
  - `.post-link` (the post card's title link, a `.stretched-link`; its colour only), `.read-more-link` (the card's call to action, plain text since WEB-350)
  - `.topic-block`, `.question`, `.blog-navigation`
  - Dark mode variants
  - Responsive breakpoints
- **Rule:** Only styles used exclusively on blog pages

### `salesforce.css`
- **Purpose:** Salesforce section landing page (`/salesforce`) styles
- **Contains:**
  - `.salesforce-container`, `.salesforce-projects-grid`, `.salesforce-project-card`
  - `.salesforce-project-image`, `.salesforce-project-link` (a `.stretched-link`; its colour only), `.salesforce-project-cta`
  - Dark mode variants
  - Responsive breakpoints
- **Rule:** Only styles used on the `/salesforce` landing page. The pages under it keep their own files (`blog.css` for Lightning Rollout)

### `spurs-theme.css`
- **Purpose:** Spurs Women section theme styles
- **Contains:**
  - `.spurs-wrapper` and other Spurs Women-specific theme classes
  - `.team-card` (WEB-377): the Teams page cards' two-tone left stripe, a `::before` coloured from the `--team-stripe-top`/`-bottom` custom properties the page sets from `getTeamColor`
  - `.football-loader` (WEB-346): the bouncing-ball page loading state rendered by `FootballLoader` via `AsyncPageShell`. Pure CSS keyframes, tuned through the `--football-loader-*` custom properties on `.football-loader`, and held still under `prefers-reduced-motion`. It has no dark-mode variant because the Spurs Women wrapper is dark in both themes
  - Imported by `src/app/spurs-women/layout.tsx` via `spurs-theme-layer.css` (not `globals.css`, and not directly - see "Cascade Layers" below for why the extra file exists), so it only loads for the `/spurs-women` route tree
- **Rule:** Only styles used exclusively within the Spurs Women section. Never import this file directly from a `.tsx` file - always go through `spurs-theme-layer.css`.

### `speaking.css`
- **Purpose:** Speaking & Media page (`/speaking`, WEB-271) and the per-talk pages (`/speaking/[slug]`, WEB-304)
- **Contains:**
  - `.speaking-container`, `.speaking-heading`, and the dated `.speaking-list`/`.speaking-item` rows used for talks and media
  - Talk pages: `.talk-slides` (the Google Slides iframe wrapper, sized with percentage padding to a 16:9 slide plus Google's 36px control bar), `.talk-summary`, `.talk-slides-link` and the `.talk-resource` rows
  - Share card (WEB-306): `.share-links-list`/`.share-links-status` for `ShareLinks`, and `.talk-qr` for the collapsible QR code. The QR image keeps a `--bg-white` background in dark mode so it stays scannable
  - Dark mode variants
  - A single-column layout under 600px
- **Rule:** Only styles used on the Speaking & Media page and talk pages. Cards come from the shared `Card` (`.accent-card`) and links reuse the shared `.highlight-link` from `main-theme.css`.

### `home.css`
- **Purpose:** Home page (`/`): the strapline under the hero tagline (WEB-276) and the credentials strip under it (WEB-274)
- **Contains:**
  - `.home-strapline` (the LinkedIn line under the tagline)
  - `.home-highlights` (the strip, fading in after the Contact Me button) and `.home-highlight` items with `-title`/`-detail` lines
  - Dark mode variants
  - A stacked single-column layout under 600px, and no animation under `prefers-reduced-motion`
- **Rule:** Only styles used on the home page. The hero's headings and animations still live in `globals.css`.

### `not-found.css`
- **Purpose:** Both 404 pages (the main site's and Spurs Women's) and the football game they share, `GoalpostGame` (WEB-101)
- **Contains:**
  - `.not-found-page` and its text/actions layout
  - The `.goalpost-game__*` classes. The pitch, goal and ball are an SVG drawn in stage units, so the game scales without breakpoints
  - Every game colour as a `--game-*` variable, set three times: main site light, main site dark (`.dark`), and Spurs Women (`.spurs-wrapper`, the same in both modes). A new section's palette is one more block of those variables, never new shapes (decision [0022](decisions/0022-one-look-colours-differ.md))
- **Rule:** Only styles used on the 404 pages

### Outside `src/styles/`: Bobbin (`games/bobbin/src/styles.css`)
- **Purpose:** Styles for the Bobbin puzzle game, a standalone Vite app at `/bobbin/` that can't use the site's React components or Tailwind build (see `reference/bobbin/README.md`)
- **Shares, doesn't copy, the tokens:** it `@import`s this folder's `variables.css` directly, so palette changes reach Bobbin automatically
- **Mirrors some site rules:** its `.btn-primary`/`.btn-secondary` mirror `main-theme.css`'s `.button.primary`/`.button.secondary` (as the shared `Button` renders them at size `sm`); its panels and dialog mirror the `Card` component's flat surface (a 1px line, no shadow or accent strip); its focus ring mirrors `main-theme.css`'s (2px brand green, 3px pearl with a 3px gap in dark mode); its page background is the site's flat `--bg-light-1`/`--dark-bg-1`. Corners use the shared `--corner-*`, `--card-radius` and `--button-radius` tokens from the imported `variables.css`, so they need no mirroring. Brought in line with WEB-354's look in [WEB-359](https://eleanormatthewman.atlassian.net/browse/WEB-359)
- **Rule:** if you change one of those mirrored site rules, update Bobbin's copy in the same piece of work - nothing else will flag the drift

### `globals.css`
- **Purpose:** Entry point for CSS imports and truly global utilities
- **Contains:**
  - Tailwind imports
  - The `@theme` block: CSS custom properties exposed to Tailwind as utility tokens (`--color-brand-dark`, `--spacing-footer-clearance`, etc.), sourced from `variables.css` so there's one place each value is actually defined
  - CSS file imports: `variables.css` is imported plain (no `layer()`) since it only declares `:root` custom properties, not style rules that could lose a cascade fight; `main-theme.css` and the page-specific files are each imported wrapped `layer(base)` - see "Cascade Layers" below
  - The shared `.heading-1`–`.heading-4` classes (replacing bare `h1`–`h4` element selectors)
  - Theme loading prevention styles
  - Global dark mode overrides (`.dark body`, `.dark a`)
  - `.content-with-footer` (shared layout class)
  - Form input styles (`.form-input-tall`, `.form-textarea`)
  - Outdated banner styles
  - Organizations table styles
  - Universal mobile responsiveness rules
- **Rule:** Only add styles that cannot be categorized into a specific file. Every style rule in this file must live inside an `@layer` block - `npm run lint:css` enforces this (see "Cascade Layers" below).

## Global Classes

To avoid duplication, several global classes were created in `main-theme.css`:

### Headings
- `.heading-1` / `.heading-2` / `.heading-3` / `.heading-4` (defined in `globals.css`, `@layer base`) - the shared typography system for the main site's `h1`–`h4` elements. These replaced bare `h1`–`h4` element selectors, which used to style every heading unconditionally; headings now opt in explicitly. Apply the class matching the heading's semantic level - there is no bare-element fallback any more, so a heading with no `.heading-*` class and no other styling gets only the browser default.
- Not applied to Spurs Women pages - that section has its own color system (`.spurs-text`, defined in `spurs-theme.css`) and uses Tailwind's own text-size utilities directly (`text-lg`, `text-2xl`, etc.) rather than `.heading-*`.
- Deliberately in `@layer base`, not `@layer components`: several pages have their own more-specific container-scoped heading overrides (e.g. `.accent-card h3` in `about-me.css`) that need to keep winning via normal CSS specificity - `@layer components` would always beat `@layer base` regardless of specificity and silently break those overrides (see "Cascade Layers" below for why layer order matters here).

### Page Headers
- `.page-header` - Container for page headers (centered, margin-bottom)
- `.page-title` - The one page title style: solid brand green (`--brand-primary-dark`) in light mode, leaf green (`--dark-accent`) in dark mode, no gradient or shadow. Every main-site page uses it, so titles match in size and position (WEB-354; `.page-title-solid` was merged into it)
- `.page-subtitle` - Subtitle (soft text in dark mode)

**Usage:**
```tsx
<div className="page-header">
  <h1 className="page-title">Page Title</h1>
  <div className="page-subtitle">Subtitle text</div>
</div>
```

### Form Labels
- `.form-label` - Consistent styling for form labels with dark mode support

**Usage:**
```tsx
<label className="form-label">Label Text</label>
```

## Adding New Styles

### When to Add to `main-theme.css`
Add to `main-theme.css` when:
- The style is used on 3+ pages
- The style is a component (button, navbar, footer)
- The style is a utility that could be reused

### When to Create a New Page-Specific File
Create a new page-specific CSS file when:
- Adding a new page section (e.g., `/contact-me` if it has unique styles)
- The styles are only used on one page
- The styles are complex (50+ lines)

### When to Add to `globals.css`
Add to `globals.css` only when:
- The style is truly global (affects the entire site)
- The style is a utility that doesn't fit in any other category
- The style is a dark mode override for a global element

## Dark Mode Guidelines

### Where to Define Dark Mode Styles
- **Global styles:** Define in the same file as the light mode style (e.g., `main-theme.css`)
- **Page-specific styles:** Define in the page-specific CSS file
- **Global overrides:** Define in `globals.css` (e.g., `.dark body`, `.dark a`)

### Pattern
```css
/* Light mode */
.component {
  color: var(--brand-primary-dark);
}

/* Dark mode */
.dark .component {
  color: var(--dark-accent);
}
```

## Responsive Design Guidelines

### Where to Define Responsive Breakpoints
- **Global styles:** Define in the same file as the base style
- **Page-specific styles:** Define in the page-specific CSS file
- **Universal rules:** Define in `globals.css` (e.g., forcing all cards to be mobile responsive)

### Pattern
```css
.component {
  /* Base styles */
}

@media (max-width: 768px) {
  .component {
    /* Mobile styles */
  }
}

@media (max-width: 480px) {
  .component {
    /* Small mobile styles */
  }
}
```

## Anti-Patterns to Avoid

### ❌ Don't add page-specific styles to `main-theme.css`
```css
/* BAD - page-specific in main-theme */
.about-container {
  max-width: 1000px;
}
```

### ❌ Don't add global styles to page-specific files
```css
/* BAD - global in about-me.css */
.button {
  padding: 0.75rem 1.5rem;
}
```

### ❌ Don't use `!important` unless absolutely necessary
```css
/* BAD - avoid !important */
.component {
  color: var(--brand-primary-dark) !important;
}
```
Before reaching for `!important` to win a cascade fight against a Tailwind
utility, check whether matching Tailwind's own utility-generation order
avoids it instead: Tailwind generates more specific/compound utilities
*after* shorthand ones in its own stylesheet (e.g. `pb-24` is generated after
`p-8`), so on an equal-specificity tie within the same layer, the more
specific utility wins with no `!important` needed - verify this by grepping
the compiled bundle for both class names and comparing string position, not
by assuming. `.spurs-wrapper main`'s footer-clearance rule and every Spurs
Women `<main>`'s `pb-footer-clearance` class use exactly this technique.

### ❌ Don't duplicate styles across files
```css
/* BAD - duplicated in multiple files */
.card-header {
  display: flex;
  gap: 1rem;
}
```

Instead, extract to a global class in `main-theme.css`.

## Best Practices

### 1. Use CSS Variables
Always use CSS variables from `variables.css` instead of hardcoding values:
```css
/* GOOD */
color: var(--brand-primary-dark);

/* BAD */
color: #2d5a2d;
```

### 2. Group Related Styles
Keep related styles together in the file:
```css
/* Component styles */
.component { }
.component-header { }
.component-body { }

/* Dark mode */
.dark .component { }
.dark .component-header { }

/* Responsive */
@media (max-width: 768px) {
  .component { }
}
```

### 3. Use Descriptive Class Names
```css
/* GOOD */
.project-card-expand-icon

/* BAD */
.pc-ei
```

### 4. Comment Complex Styles
```css
/* Mobile scrollable links container with custom scrollbar */
@media (max-width: 768px) {
  .links-container.expanded {
    max-height: 400px;
    overflow-y: auto;
  }
}
```

### 5. Test in Both Light and Dark Modes
Always verify styles work correctly in both themes before committing.

## Future Considerations

### Potential Further Improvements
1. **Component-specific CSS files:** Consider creating files for reusable components (e.g., `card.css`)
2. **Utility CSS file:** Extract utility classes to a separate `utilities.css` file
3. **CSS Modules:** Consider using CSS Modules for component-scoped styles
4. **CSS-in-JS:** Evaluate if a CSS-in-JS solution would be beneficial for the project

### When to Re-evaluate
- If `globals.css` grows beyond 500 lines again
- If duplicate styles start appearing across multiple page files
- If dark mode overrides become difficult to manage
- If responsive breakpoints become inconsistent

## Troubleshooting

### Style Not Applying
1. Check if the CSS file is imported in `globals.css`
2. Verify the class name matches exactly (case-sensitive)
3. Check which `@layer` each competing rule is in - layer order decides the winner *before* specificity is even considered (see "Cascade Layers" above). A plain Tailwind utility (`@layer utilities`) always beats a hand-written `@layer base` rule, no matter how specific the latter is.
4. Only if both rules are in the *same* layer (or both unlayered): normal CSS specificity applies as usual, and import/declaration order only matters as the final tie-breaker between equal-specificity rules in the same layer
5. If a hand-written rule seems to be winning over Tailwind unconditionally, check whether that rule is actually inside an `@layer` at all - unlayered CSS always beats every layered rule regardless of specificity, which is the single most common cause of this class of bug in this codebase

### Dark Mode Not Working
1. Verify the dark mode selector is `.dark .class` (not `.dark.class`)
2. Check if the CSS variable exists in `variables.css`
3. Verify the dark mode class is applied to the HTML element
4. Check if a more specific selector is overriding the dark mode style

### Responsive Styles Not Working
1. Verify the media query syntax is correct
2. Check if the breakpoint values are appropriate
3. Verify the selector matches the element in the mobile view
4. Check if a universal mobile rule in `globals.css` is overriding

## Contact

For questions about this CSS structure or guidance on adding new styles, refer to this guide first. If unsure, err on the side of creating a new page-specific file rather than adding to an existing one.
