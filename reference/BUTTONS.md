# Buttons

Every button on the site, on the main site, Spurs Women and the games, uses the shared `Button` component (`src/components/Button.tsx`), except for the short list of exceptions below. `src/__tests__/raw-buttons.test.ts` enforces this. It fails on any raw `<button>` or `role="button"` in `src/` that isn't in its allowlist, or if the number of them in an allowed file changes.

How each level looks and when to use it: "Buttons" in `ellieatwhl-design-system/COMPONENT_LIBRARY.md` and `VISUAL_LANGUAGE.md`.

## Usage

```tsx
import { Button } from '@/components/Button';

<Button variant="primary">Submit</Button>
<Button variant="secondary" icon="→" iconPosition="right">Next</Button>
<Button variant="primary" loading>Saving…</Button>
<Button variant="primary" fullWidth>Send</Button>
<Button variant="ghost" aria-label="Close">×</Button>

// Styles a link (or any single child) as a button instead of rendering a <button>
<Button variant="secondary" asChild>
  <Link href="/about-me">About me</Link>
</Button>
```

### Variants

| Variant | Use for |
|---|---|
| `primary` (default) | The one main action in a view: solid fill |
| `secondary` | Other actions: tonal, a soft tinted fill |
| `link` | The least important actions, such as "previous post": text only, but keeps the button height so it's as easy to tap |
| `ghost` | Icon-only and quiet buttons (close, dismiss, the footer's cookie settings, game hints): no fill until hovered |

Spurs Women uses the same levels. `spurs-theme.css` gives them Spurs colours inside `.spurs-wrapper` (WEB-358), so there is no Spurs-specific variant.

### Sizes

`xs`, `sm`, `md` (default) and `lg`. They set padding and font size.

### Styling

The variants are styled by the `.button` rules in `main-theme.css` and `spurs-theme.css`, not by Tailwind classes in `Button.tsx`, so that dark-mode focus rings and the Spurs colours apply. A `className` passed in is merged with `tailwind-merge`. To change the padding of a single button, use an important utility (`!p-3`), because the size classes are important too.

To give one use of a variant a different fill, add a class and write its rule after that variant's rules, at the same specificity or higher. The lightbox's arrows do this: `.button.ghost.lightbox-nav-button` in `spurs-theme.css` keeps a solid pill behind them, so they stay visible over any photo.

## Exceptions

These render a native `<button>` (or `role="button"`) because they don't look like any `Button` level. Most of them are image tiles, board slots, tabs or disclosure rows. Each one is still a real, keyboard-operable button.

| File | What | Why it isn't `Button` |
|---|---|---|
| `src/components/Button.tsx` | The shared component | It is the button |
| `src/components/TabNavigation.tsx` | Main-site ARIA tabs (Experience, Projects, talk decks) | Tabs, not actions: `role="tab"` with its own `.tab-button` styling |
| `src/components/spurs-women/admin/TabNav.tsx` | Admin ARIA tabs (entity tabs, edit sub-tabs) | The Spurs counterpart of `TabNavigation` (`.spurs-tab`) |
| `src/components/spurs-women/SpursTabButton.tsx` | Spurs on/off toggle tabs (squad and line-up toggles) | Shared `.spurs-tab` toggle with `aria-pressed`, so its users don't render a raw button themselves |
| `src/components/MenuToggle.tsx` | The navbar hamburger, in both headers | Three animated bars, drawn by `.toggle-button` in `globals.css` |
| `src/components/regicide/IconButton.tsx` | Regicide's stats and rules triggers | Deliberately quiet icon-only triggers, like the original game's, rather than a filled or labelled button |
| `src/components/spurs-women/admin/ColorPicker.tsx` | Colour swatches | The fill is the colour being picked |
| `src/components/spurs-women/admin/CollapsibleFormSection.tsx` | Match form section headers | A full-width disclosure row (`aria-expanded`), not an action |
| `src/components/spurs-women/LightboxGallery.tsx` | Thumbnail strip | Photo tiles with a selected border (`aria-current`). Its previous, next and close controls do use `Button` |
| `src/components/spurs-women/MediaGallery.tsx` | Photo grid tiles | Photo tiles that open the lightbox |
| `src/components/spurs-women/filters/CompetitionFilter.tsx` | The competition multi-select trigger | Styled as a form input, like the other filters' `SpursSelect`s |
| `src/components/regicide/Toast.tsx` | Regicide toasts | The whole toast is the click target that dismisses it |
| `src/components/microbrew/Copper.tsx` | Microbrew's hex-grid board slots | Transparent slots positioned over the board |
| `src/components/GoalpostGame.tsx` | The Goalpost ball (`role="button"`) | A pointer-drag target (pull back and release to shoot), which a native `<button>` can't capture well. It has its own keyboard controls |

To add an exception, add the file to `ALLOWED` in `src/__tests__/raw-buttons.test.ts` and to this table, with its reason. A clickable `<div>` or `<span>` is never an exception. Make it a `<button>`.

Bobbin (`games/bobbin/`) is a separate Vite app without React, so its buttons are plain HTML styled to the same look (WEB-359), and it is outside this rule.
