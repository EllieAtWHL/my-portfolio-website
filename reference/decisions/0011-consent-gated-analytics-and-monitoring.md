# 0011. Consent-gated analytics and Vercel monitoring, no bespoke dashboards

- **Status:** Revised 2026-09
- **Date:** 2026-09-01
- **Jira:** [WEB-64](https://eleanormatthewman.atlassian.net/browse/WEB-64), [WEB-102](https://eleanormatthewman.atlassian.net/browse/WEB-102), [WEB-103](https://eleanormatthewman.atlassian.net/browse/WEB-103), [WEB-104](https://eleanormatthewman.atlassian.net/browse/WEB-104)

## Context

The site is a personal project and a fan site, and should respect visitors'
privacy. The original MVP plan was minimal or no analytics: if any were added,
privacy-conscious and lightweight, with no behavioural tracking and no
third-party ad or tracking pixels. Performance monitoring was to rely on the
Next.js build output, browser dev tools, and Vercel Analytics if enabled.

## Decision

- **Analytics and monitoring:** FullStory (session recording),
  `@vercel/analytics` (pageviews) and `@vercel/speed-insights` (Core Web
  Vitals) are in use.
- **Everything that tracks or sets third-party cookies is consent-gated**, with
  a separate opt-in per purpose (session recording, analytics, spam protection,
  embedded content). Nothing loads until a visitor allows that category. The
  privacy commitment is now honoured through consent rather than by not
  tracking at all.
- **No bespoke dashboarding or alerting** beyond what the Vercel dashboard
  provides. That stays out of scope for a solo-maintained site.
- **No formal bundle-size budget.** Manual awareness only: avoid unnecessary
  dependencies, prefer native APIs and framework features, and review large
  imports deliberately.

## Consequences

- Any new tracker, or embed that sets cookies, must join the consent system and
  the `/privacy-policy` page. See [`../COOKIE_CONSENT.md`](../COOKIE_CONSENT.md).
- Speed Insights needed no CSP changes: in production it loads its script from
  same-origin `/_vercel/speed-insights/script.js` and reports to a same-origin
  endpoint, both already covered by `'self'`.
- Revisit dashboards or a bundle budget only if performance becomes a real,
  recurring problem.

## History

- 2026-01-12: original MVP decision, minimal or no analytics and no dedicated
  performance monitoring.
- 2026-09-01: revised under WEB-64 (Speed Insights), alongside the consent
  banner (WEB-102, WEB-104) and privacy policy (WEB-103).
