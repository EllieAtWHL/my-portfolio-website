# Cookie Consent

Site-wide cookie consent gate (WEB-102, split from WEB-71 "GDPR compliance").
Nothing that sets a non-essential cookie loads until the visitor actively
allows it, with a separate choice per purpose (WEB-104):

| Category (`ConsentCategory`) | Banner label | Gates |
|---|---|---|
| `sessionRecording` | Session recording | **FullStory** |
| `analytics` | Analytics | **Vercel Analytics** and **Vercel Speed Insights** (WEB-64) |
| `spamProtection` | Spam protection | Google **reCAPTCHA** on the contact form |
| `embeds` | Embedded content | **Instagram post embeds** on Spurs Women match pages (WEB-147), **YouTube** videos (Lightning Rollout parts 1 and 2), the **Spotify** track on London 2012's "My First Audition" (WEB-104), and **Google Slides** decks on talk pages, `/speaking/[slug]` (WEB-304) |

See `fullstory/README.md` for FullStory's own integration details -
this doc covers the consent layer that gates it (and the other trackers)
rather than duplicating that content.

## Architecture

| File | Role |
|------|------|
| `src/components/CookieConsentProvider.tsx` | React Context holding per-category consent state, backed by `localStorage`. Exports `useCookieConsent()`, `CONSENT_CATEGORIES` and the `ConsentCategory`/`ConsentChoices` types. |
| `src/components/CookieConsentBanner.tsx` | The visible banner: Reject all / Manage choices / Accept all, plus the per-category checkboxes. Holds each category's label and description copy. |
| `src/components/FullStoryLoader.tsx` | Loads `/public/fullstory-init.js` only once `hasConsent('sessionRecording')`. |
| `src/components/ConsentGatedVercelScripts.tsx` | Renders `@vercel/analytics/next`'s `<Analytics />` and `@vercel/speed-insights/next`'s `<SpeedInsights />` only once `hasConsent('analytics')`. |
| `src/app/contact-me/page.tsx` | Gates the Google reCAPTCHA script on `hasConsent('spamProtection')` (see "reCAPTCHA" below). |
| `src/components/ConsentGatedEmbed.tsx` | `ConsentGatedEmbed` renders its children (an iframe) only once `hasConsent('embeds')`, otherwise `EmbedConsentFallback`: a link to the content on the service, a note, and a "Cookie preferences" button. Used for YouTube, Spotify and Google Slides (see "Embedded content" below). |
| `src/components/spurs-women/InstagramPost.tsx` | Gates Meta's Instagram embed script on `hasConsent('embeds')`, using the same `EmbedConsentFallback` (see "Embedded content" below). |
| `src/components/Footer.tsx` / `src/components/spurs-women/SpursFooter.tsx` | Render a "Cookie preferences" icon control that reopens the banner. |
| `src/components/CookieIcon.tsx` | The icon used by that control. |

All of it is wired into the root layout (`src/app/layout.tsx`):

```tsx
<ThemeProvider>
  <CookieConsentProvider>
    <OfflineBanner />
    <CookieConsentBanner />   {/* before {children} - see "Tab order" below */}
    {children}
    <FullStoryLoader />
    <ConsentGatedVercelScripts />
  </CookieConsentProvider>
</ThemeProvider>
```

`CookieConsentProvider` wraps the whole app once at the root - not per
section - because the consent choice must be shared between the main site
and Spurs Women, not re-asked when navigating between them.

## Consent state and storage

`useCookieConsent()` returns:

```ts
{
  choices: ConsentChoices | null;  // null = no choice made yet
  hasConsent: (category: ConsentCategory) => boolean;  // false while choices is null
  isConsentKnown: boolean;  // false until the stored choice has been read client-side
  isBannerOpen: boolean;
  shouldFocusBanner: boolean;  // true only when openPreferences() opened it
  acceptAll: () => void;
  rejectAll: () => void;
  saveChoices: (choices: ConsentChoices) => void;
  openPreferences: () => void;  // reopens the banner
}
```

Gated components only ever call `hasConsent('<category>')` for their own
category - nothing checks "has the visitor accepted everything", so a
tracker can't accidentally load on another category's consent.

Stored in `localStorage` under `cookie-consent` as `{ choices, version }`:

```json
{
  "choices": { "sessionRecording": false, "analytics": true, "spamProtection": true, "embeds": false },
  "version": 4
}
```

A stored value is only used if every category in `CONSENT_CATEGORIES` is
present as a boolean; anything else counts as no stored consent. So adding
a new category is itself a shape change that re-prompts everyone, even
without remembering to bump the version (though do bump it).

**Versioning**: `CONSENT_VERSION` in `CookieConsentProvider.tsx` must be
bumped whenever what a category actually covers changes (e.g. a new tracker
is added to one) or the stored shape changes. A stored value
whose `version` doesn't match the current `CONSENT_VERSION` - including the
pre-versioning bare `"accepted"`/`"rejected"` string format this replaced, and
any malformed JSON - is treated as no consent at all, and the banner reopens.
This is deliberate: a visitor who already chose under an old meaning of
"accept" gets re-prompted rather than silently having their stale choice
carried forward to cover something new they never agreed to. `CONSENT_VERSION`
was bumped from 1 to 2 in WEB-64 when Vercel Speed Insights was added to the
gate - a worked example of this rule, not just a hypothetical - from 2
to 3 in WEB-147 when Instagram embeds were added, and from 3 to 4 in
WEB-104 when the single `{ status: 'accepted' | 'rejected' }` choice became
per-category `choices`. An old "accepted" isn't migrated to all-true: the
visitor agreed to one bundle, not to each category separately, so they're
asked again.

`acceptAll()`/`rejectAll()`/`saveChoices()` persist the choice and close the
banner. `openPreferences()` (wired to the footer's "Cookie preferences"
control) reopens it without clearing the stored choice, so the current
choices stay in effect until the visitor saves new ones.

Multiple open tabs are kept in sync via a `storage` event listener. A
choice made in one tab applies its new choices in every other open tab
(including the FullStory stop/restart below), and closes a *first-visit*
banner there. A banner the visitor deliberately reopened in another tab
stays open, so their unsaved ticks aren't thrown away mid-edit.

## The banner

- **First visit** (no stored choice): a short summary plus **Reject all**,
  **Manage choices** and **Accept all**. Manage choices reveals one checkbox
  per category, each with a one-line description, all unticked, and swaps
  that button for **Save choices**.
- **Reopened via "Cookie preferences"** (a choice already exists): opens
  straight on the checkboxes, pre-filled with the current choices, since
  someone reopening it has come to change something.
- **Reject all** and **Accept all** stay the same size and visible in both
  views, so declining is never more work than accepting (ICO guidance).
- The banner's content is only mounted while it's open, so unsaved checkbox
  edits and the summary/detail view reset each time it's reopened.
- The summary view sits on one row from `sm` up (text beside the buttons),
  like the original single-choice banner, so a first-visit banner stays
  short: 93px at 1280x720, the same as before WEB-104. Only the detail view
  stacks. Reject all / Accept all are `w-28`; the middle button (Manage /
  Save choices) is `w-36`, the narrowest that fits "Manage choices" on one
  line. At phone width they wrap onto two rows.
- The banner is capped at `max-h-[85vh]` with `overflow-y-auto`, so the
  expanded list stays scrollable on short phone screens instead of pushing
  the buttons off-screen.

### Not hiding page content

The banner is fixed over the bottom of the viewport, so on its own it would
cover the last ~100px of every page until the visitor answered it. At
1280x720 that included half of the home page's "Contact Me" button, a
pre-existing problem that WEB-104's first, taller banner made bad enough to
fail Playwright (`home.spec.ts`, `spurs-women/matches.spec.ts`).

While it's open, `CookieConsentBanner` publishes its own height as
`--cookie-banner-height` on `<html>`, using a `ResizeObserver` so the value
follows the detail view and window resizes. It removes the variable when
the banner closes. `--spacing-footer-clearance` (globals.css `@theme`) is
`calc(6rem + var(--cookie-banner-height, 0px))`. That's the one token both
site sections already use for fixed-footer clearance (`.content-with-footer`
on the main site, `pb-footer-clearance` on every Spurs Women `<main>`), so
every page gets enough extra bottom padding to scroll its last content up
from behind the banner, with no per-page changes.

The Playwright suite deliberately runs as a first-time visitor (no stored
consent), with the banner open, so it keeps checking that the site works for
someone who hasn't answered the banner yet. Pre-seeding a consent choice was
considered and rejected: it would have hidden exactly this kind of
regression.

### Withdrawing consent

Whenever a choice with `sessionRecording: false` is applied - `rejectAll()`,
`saveChoices()` with it unticked, or the same arriving from another tab - the
provider also calls `window.FS.consent(false)` and `window.FS.shutdown()` (if
FullStory is loaded) as a best-effort stop, since it may already be recording
by that point. If session recording is then turned back on in the same page
session, the provider calls `window.FS.consent(true)` and
`window.FS.restart()`. It has to: `FullStoryLoader`'s `<Script>` won't re-run
an already-loaded `src`, so re-rendering it alone wouldn't resume recording.
A ref tracks whether the provider stopped FullStory, so `restart()` is only
called after its own `shutdown()`. This can't undo
anything already captured before the call - there's no way to un-capture data
already sent - but it does stop further capture within the current session
without needing a page reload. Vercel Analytics, Vercel Speed Insights, and
reCAPTCHA don't have an equivalent runtime "stop" API;
`ConsentGatedVercelScripts`/the reCAPTCHA effect simply won't inject any of
these scripts on a future render once their category is turned off.

## Per-section theming

`CookieConsentBanner` is rendered once at the root layout, so it sits outside
the per-route `<SpursWrapper>` that normally scopes Spurs Women's
`spurs-button`/navy-gradient CSS (`spurs-theme.css`). It uses
`usePathname()` to detect `/spurs-women/*` routes and switches both the
container styling and the `Button` `variant` prop accordingly:

- **Main site**: `variant="secondary"`/`"primary"`, background/border/text
  colors pulled from the same `--dark-bg-1`/`--dark-accent`/`--dark-text`
  CSS variables `main-theme.css` uses for other dark-mode surfaces (not
  Tailwind's generic `gray-900`, which reads with a blue cast against this
  site's green dark theme).
- **Spurs Women**: `variant="spurs"` for both buttons (there's no separate
  "spurs secondary" style in the codebase - `FormModal.tsx`'s
  Cancel/Delete/Submit buttons follow the same one-variant-for-everything
  pattern), and the container reuses the `spurs-wrapper` CSS class directly
  (with its `padding-top: var(--navbar-height)` reset to `pt-4` for this bottom-fixed
  context) rather than duplicating spurs-theme.css's navy gradient.

Every banner button is pinned to an explicit `w-36 min-w-36` because
`main-theme.css`'s `.button.secondary` carries an explicit `min-width: 150px`
that `.button.primary` doesn't - without the override they'd render at
different widths on the main site (the spurs variant doesn't have this
problem since all its buttons already share one CSS class there). Reject
all, Manage choices and Save choices use `secondary`; Accept all uses
`primary`. The checkboxes are native inputs tinted with `accent-color`:
`--brand-primary-light` (`--dark-accent` in dark mode) on the main site,
`--accent-spurs` on Spurs Women. No
`!important`/Tailwind `!` prefix is needed anywhere in this component:
`main-theme.css`/`spurs-theme.css` are imported `layer(base)` in
`globals.css`, and Tailwind's own utilities layer already comes after `base`,
so plain utility classes win without a specificity fight.

## reCAPTCHA

The contact form's Google reCAPTCHA loading effect (`src/app/contact-me/page.tsx`)
checks `hasConsent('spamProtection')` and simply doesn't inject the
reCAPTCHA `<script>` otherwise.

**The form can't send without it.** Salesforce Web-to-Lead in the org the
form posts to has **"Require reCAPTCHA Verification"** switched on, so
Salesforce *silently discards* any submission without a valid reCAPTCHA
response. The visitor would still land on the thank-you page, but the
message would never arrive. So outside localhost (WEB-242):

- **Spam protection not allowed:** Send is disabled (`aria-describedby`
  points at the explanation), and the form explains that it needs reCAPTCHA
  and offers an **Allow spam protection** button. That button calls
  `saveChoices()` with only `spamProtection` turned on, keeping the
  visitor's other choices (all off if they hadn't answered the banner). It's
  a specific, user-initiated consent for exactly what's needed.
- **"I'm not a robot" not ticked:** `handleSubmit` blocks the submit and
  shows an inline `role="alert"` error, instead of posting an empty
  response.
- **Before the stored choice is read** (`isConsentKnown` false): neither
  state renders and Send stays disabled, so nothing flashes.

On localhost reCAPTCHA is skipped and submission is simulated, which is why
none of this, nor the CSP problem below, could show up in dev or Playwright.

**What the receiving org needs.** Since WEB-279 the form posts to the
Salesforce org `00DgK0000005Xeg` (`SALESFORCE_ORG_ID` in
`src/app/contact-me/page.tsx`; before that, the old `ellieAtWHL` org
`00D58000000YxlM`). For a submission to become a Lead, that org needs:

- Web-to-Lead turned on, with "Require reCAPTCHA Verification" on
- a reCAPTCHA API key pair whose nickname matches `captcha_settings`'
  `keyname` (`EllieAtWHL`), holding the **same** Google site key as the
  widget's `data-sitekey` plus its secret key (the secret lives only in
  Google's reCAPTCHA admin console and in Salesforce, never in this repo)
- **EllieAtWHL website** as an active Lead Source picklist value, matching
  the form's hidden `lead_source` field

Get any of these wrong and Salesforce drops the submission while the visitor
still sees the thank-you page. Moving to another org means changing
`SALESFORCE_ORG_ID` and repeating this setup there.

**CSP.** reCAPTCHA needs `script-src https://www.google.com/recaptcha/
https://www.gstatic.com/recaptcha/` and `frame-src
https://www.google.com/recaptcha/ https://recaptcha.google.com/recaptcha/`
(Google's documented values), and the form's POST needs `form-action 'self'
https://webto.salesforce.com`. All three were missing from WEB-70's CSP, so
from 5 August 2026 until WEB-242 no contact form message reached Salesforce:
the browser blocked the POST, and the button stuck on "Sending...".
`src/__tests__/csp.test.ts` now guards these entries. Verify any CSP change
against a production build served on a non-localhost hostname (`next build
&& next start`, then http://127.0.0.1:3000), since the dev server won't
hydrate on 127.0.0.1.

## Embedded content

Third-party embeds that set cookies for a logged-out visitor wait for the
`embeds` category. Until it's allowed, each one renders `EmbedConsentFallback`
instead of rendering nothing: a plain link to the content on the service
(opens in a new tab), a note naming the service that sets the cookies, and a
"Cookie preferences" button that reopens the banner. The button doesn't opt
the visitor in by itself, so every consent choice still goes through the
banner. `theme="spurs"` switches the link and button to Spurs Women styling.

### YouTube, Spotify and Google Slides (`ConsentGatedEmbed`)

The Lightning Rollout YouTube videos (`LightningRolloutPart1.tsx`,
`LightningRolloutPart2.tsx`) use `<YouTubeEmbed videoId />`
(`src/components/YouTubeEmbed.tsx`). It wraps the iframe in
`ConsentGatedEmbed` and builds both the embed URL and the fallback's watch
link from the one ID, so the two can't drift apart. The London 2012
Spotify track (`src/app/london-2012/my-first-audition/page.tsx`) wraps its
iframe in `<ConsentGatedEmbed service href linkLabel>` directly, and so do
talk pages for their Google Slides decks (`src/components/TalkDecks.tsx`,
used by `src/app/speaking/[slug]/page.tsx`), with each deck's published `/pub`
page as the fallback link. The iframe isn't
rendered at all until `embeds` is allowed, so nothing is requested from
YouTube, Spotify or Google before then. Like `InstagramPost`, it renders nothing while
`isConsentKnown` is false.

To gate a new iframe embed, wrap it the same way. `ConsentGatedEmbed` is a
client component, but it can be used from a server component page (London
2012's is one).

### Instagram

`InstagramPost.tsx` (Spurs Women match media - see "Social post embeds" in
`spurs-women/README.md`) only injects Meta's `embed.js` once
`hasConsent('embeds')`, because Meta's embed sets `instagram.com`/
`facebook.com` cookies even for logged-out viewers. It can't just use
`ConsentGatedEmbed`, because it builds its embed imperatively in an effect,
but it renders the same `EmbedConsentFallback` (`theme="spurs"`). It renders nothing
at all while `isConsentKnown` is still false (`choices` is `null` both before
the stored choice is read and when no choice exists), so a returning visitor
who already accepted isn't briefly told to accept cookies. The fallback and
embed elements are keyed apart so withdrawing consent replaces the element
outright - otherwise React would reuse the container `div` and leave the
iframe Meta's script injected into it alive.

### What was checked, and what stays ungated

Checked on 2026-11-10 (WEB-226's audit, done as part of WEB-104): each
embed loaded in a fresh, logged-out Playwright Chromium profile with
cookies cleared, scrolled into view, without pressing play.

| Embed | Cookies set on load | Decision |
|---|---|---|
| YouTube (`www.youtube.com/embed`) | `VISITOR_INFO1_LIVE`, `VISITOR_PRIVACY_METADATA`, `__Secure-YNID`, `__Secure-ROLLOUT_TOKEN` (180 days), `YSC` | Gated |
| Spotify (`open.spotify.com/embed`) | `sp_t` (365 days), `sp_landing` | Gated |
| Google Slides (`docs.google.com/presentation/.../pubembed`, checked 2026-12-19 for WEB-304) | `NID` on `.google.com` (~6 months), plus `punchv-*` localStorage | Gated |
| Bluesky (`embed.bsky.app`) | None, and no iframe storage | Ungated |
| OpenStreetMap (`openstreetmap.org/export/embed.html`) | None, and no iframe storage | Ungated |
| YouTube thumbnails (`img.youtube.com`, Spurs Women home video grid) | None | Ungated |

Spurs Women match videos (`video-external` media) are plain links, not
embeds, so there's nothing to gate.

If Bluesky or OpenStreetMap start setting cookies, or a new embed is added,
re-run the same check and gate it under `embeds` rather than adding a new
category. Switching YouTube to `youtube-nocookie.com` was considered. It's
documented as setting no cookies until playback, but it hasn't been checked
here, and gating covers it either way.

## Reopening the banner ("Cookie preferences")

Both footers render a small icon-only button (`CookieIcon`, no visible text,
`aria-label="Cookie preferences"`) that calls `openPreferences()`:

- **Main site** (`Footer.tsx`): next to the dark-mode toggle, styled to
  inherit the footer's `--bg-light-1` text color like the neighbouring
  sun/moon icons - the shared `Button` `ghost` variant's default
  `text-gray-*` classes assume a plain page background, not the footer's
  always-colored one.
- **Spurs Women** (`SpursFooter.tsx`): next to the Bluesky link, using
  `variant="spurs"` (it's rendered inside `<SpursWrapper>`, so the
  `spurs-button` styling applies normally here, unlike the banner above).

While building this, `Button`'s `ghost` variant turned out to have never
actually been exercised in production before (only in an unused
`ButtonExamples.tsx` demo) - it rendered with a solid background instead of
being text-only, because the shared `button` class in `Button.tsx`'s
`baseClasses` also picks up `main-theme.css`'s gradient `.button` background,
and in dark mode a separate global `.dark button, .dark .button` rule, with
nothing in the `ghost` variant to beat either. Fixed at the source
(`bg-transparent dark:bg-transparent` added to `ghost`) so any future use of
that variant gets a real transparent background, not just this button.

## Accessibility

- The banner is rendered *before* `{children}` in `layout.tsx`, not after -
  its `fixed` positioning keeps it visually pinned to the bottom of the
  viewport regardless of DOM order, but DOM order still determines tab
  order. Keyboard users reach the banner's buttons (and checkboxes) as the
  very first focusable elements on the page, instead of only after tabbing through the entire
  page (nav, content, footer).
- The banner is a `role="region" aria-label="Cookie consent"`, and only its
  summary sentence is `aria-live="polite"`. That announces the banner when it
  appears, without forcibly moving focus into it on a first visit: it isn't
  a modal dialog, and the rest of the page stays usable while it's open.
  Before WEB-104 the whole region was the live region (with
  `aria-atomic="true"`). With a checkbox list inside, that would have read
  every category description out the moment Manage choices was pressed.
- When the visitor opens the banner on purpose, through either a footer
  "Cookie preferences" control or the button under a blocked embed,
  `openPreferences()` sets `shouldFocusBanner` and the banner focuses its
  region (`tabIndex={-1}`). Without that, a keyboard user pressing the
  button mid-article would get no feedback, and the controls could be a
  long way off in tab order. The next Tab reaches the first checkbox.
- The checkboxes sit in a `<fieldset>` with a visually hidden `<legend>`;
  each has a real `<label>` (the category name) and its description wired up
  via `aria-describedby`. When Manage choices is swapped for Save choices,
  React reuses the same `<button>` element, so keyboard focus stays in place
  instead of falling back to the top of the page.

## Testing

- `src/components/__tests__/CookieConsentProvider.test.tsx` - storage
  read/write for accept all / reject all / mixed choices,
  versioning/migration behavior (every older version including v3's single
  status, missing or non-boolean categories, pre-versioning bare string,
  malformed JSON all treated as no consent), multi-tab sync (first-visit
  banner closes, a reopened one stays open), the FullStory shutdown whenever
  session recording ends up off and restart when it's turned back on, and
  `shouldFocusBanner` only being set by `openPreferences()`.
- `tests/cookie-consent.spec.ts` (Playwright) - first visit shows the
  banner and Reject all persists across reload; Manage choices → Save
  choices → reopened from the footer with focus moved and the choices
  pre-filled; axe checks on both views; a YouTube embed staying behind its
  fallback until Embedded content is allowed.
- `src/components/__tests__/CookieConsentBanner.test.tsx` - open/closed
  rendering, summary vs. detail view, Save choices passing exactly the
  ticked categories, pre-filled choices on reopen, focus only when asked
  for, the checkbox list staying outside the live region,
  `--cookie-banner-height` set while open and removed on close, per-section
  (`usePathname`) theming.
- `src/app/privacy-policy/__tests__/page.test.tsx` - the policy has a
  section per consent category, its links, and its Cookie preferences
  button; `tests/privacy-policy.spec.ts` (Playwright) - reachable from the
  banner as a new visitor and from both footers, plus an axe check.
- `src/components/__tests__/FullStoryLoader.test.tsx` /
  `ConsentGatedVercelScripts.test.tsx` - each loads only for its own
  category (including staying off when every *other* category is allowed).
  The contact page and Instagram tests below follow the same pattern.
- `src/app/contact-me/__tests__/page.test.tsx` /
  `page.localhost.test.tsx` - reCAPTCHA gating and the localhost skip path
  (jsdom's `window.location` isn't reassignable at runtime in this jsdom
  version, so the non-localhost case is covered via a
  `@jest-environment-options` URL docblock instead, matching
  `src/lib/__tests__/fullstory.non-localhost.test.ts`'s existing pattern).
- `src/components/__tests__/YouTubeEmbed.test.tsx` - embed URL and fallback
  link both derived from the video ID.
- `src/components/__tests__/ConsentGatedEmbed.test.tsx` - the iframe gate
  (nothing until consent is known, fallback until `embeds` is allowed, even
  when everything else is) and the fallback's link, button and theming.
- `src/components/spurs-women/__tests__/InstagramPost.test.tsx` - the
  Instagram embed's gating and fallback link.
- `src/components/__tests__/LightningRolloutPart1.test.tsx` / `Part2` -
  render inside a real `CookieConsentProvider`, since their videos are
  gated.
- `src/components/__tests__/Footer.test.tsx` /
  `src/components/spurs-women/__tests__/SpursFooter.test.tsx` - the
  "Cookie preferences" control reopens the banner.

## Privacy policy

`/privacy-policy` (`src/app/privacy-policy/page.tsx`, WEB-103) is the
plain-language, visitor-facing description of everything in this doc. It
covers both site sections, and is linked from:
- the banner's summary sentence ("More in the privacy policy")
- both footers (`Footer.tsx`, `SpursFooter.tsx`)
- the sitemap

It also has its own "Cookie preferences" button (`CookiePreferencesButton`)
that reopens the banner.

**Keep it in step with this doc.** When consent behaviour changes (a new
tracker, a new category, a changed retention period), update the policy in
the same piece of work and bump its `LAST_UPDATED` constant. Its Jest test
enforces part of this: it fails if a category in `CONSENT_CATEGORIES` has no
matching heading on the page.

Facts the policy states that live outside this repo (re-check them if they
might have changed):
- **FullStory:** recordings are kept for 12 months (the account's retention
  setting), and the account is on the North America region.
- **Contact form:** posts to Ellie's personal Salesforce Developer Edition
  org. Ellie is the controller and Salesforce is the processor, so privacy
  requests go to Ellie, not Salesforce. Messages are kept until she deletes
  them.
- **Privacy requests:** visitors are pointed at the contact form, as there's
  no dedicated privacy email address. If one is set up (e.g. a
  `privacy@ellieatwhl.co.uk` forwarding alias), add it to the "Your rights"
  section.
- **Spurs Women sign-in:** `/spurs-women/login` (Google OAuth) is unlinked,
  but anyone who finds it can sign in, creating a Supabase user (email, name,
  avatar). The policy says so rather than claiming the only login is Ellie's.
- **Content that loads without consent:** besides Bluesky and OpenStreetMap,
  this includes Groundhopper's Esri map tiles (`server.arcgisonline.com`),
  Spurs Women photos from jsDelivr, and the Spurs Women `VideoGrid`'s
  browser-side `fetch`es to `youtube.com/oembed` and `noembed.com` plus its
  `img.youtube.com` thumbnails. None of them set cookies (checked on
  production with every category declined, 2026-11-29), but the visitor's IP
  reaches them, so the policy lists them. Re-check if a new third-party
  image, tile or API host is added.

The contact `<form>` itself carries FullStory's `fs-exclude` class (FullStory
excludes every descendant), so the policy's promise that form contents
aren't recorded holds for any field, present or future, whatever the
FullStory account's own privacy settings are (see `fullstory/README.md`).

## Known follow-ups

None currently.
