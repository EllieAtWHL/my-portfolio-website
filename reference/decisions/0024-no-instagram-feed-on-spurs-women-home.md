# 0024. No Instagram feed on the Spurs Women home page, just links to the official accounts

- **Status:** Accepted
- **Date:** 2026-12-29
- **Jira:** [WEB-389](https://eleanormatthewman.atlassian.net/browse/WEB-389)

## Context

The Spurs Women home page already shows the latest news, podcast episodes and
videos from the official YouTube channel. We considered also embedding the
latest six posts from the official @spurswomen Instagram account.

Showing an Instagram post is already solved. `InstagramPost.tsx` (WEB-147)
renders Meta's embed behind cookie consent, and the CSP already allows
`www.instagram.com`. The problem is finding out which posts are the latest.
The other home-page sections read public RSS/Atom feeds. Instagram has no public
feed, and Meta's only official way to read another account's recent posts is
the Business Discovery API. As of December 2026, Meta's developer docs say it
needs:

- an Instagram professional (Business or Creator) account of our own to make
  the request, so Ellie's personal account would have to be converted;
- a Meta business portfolio and a Business-type developer app owned by it;
- Facebook Login for Business, which needs the professional account linked to
  a **Facebook Page**. That's also the only route where post captions are
  documented as available. The newer Unified Login drops the Page requirement,
  but Meta's own pages disagree on whether it supports Business Discovery;
- the `instagram_basic`, `instagram_manage_insights` and `pages_read_engagement`
  permissions;
- possibly **App Review and Business Verification**. Meta says Standard Access
  covers accounts you own or manage, and reading accounts you don't own needs
  Advanced Access, which needs both. The docs don't say which of these applies
  to Business Discovery against an account you don't own. Business
  Verification expects business documents, which a private individual doesn't
  have;
- an access token kept in Vercel's env vars. A user token expires every 60 days.
  A business portfolio system-user token can be set not to expire, but breaks
  if the app or account moves portfolio.

The alternatives were worse. Scraping Instagram is against its terms and gets
blocked. Third-party widgets mostly need you to connect an account you own,
with limited free tiers or their own branding, plus another third-party
script for the CSP and consent banner. Hand-picking six post URLs is never
really "latest".

Even if all that worked, six Instagram iframes plus Meta's script is heavy for
the home page. Visitors who haven't allowed embedded content would only see
six "view on Instagram" links.

## Decision

Don't embed an Instagram feed on the Spurs Women home page. Link to the
team's official social media accounts instead (Instagram, X, Facebook and
YouTube, which the club's help page lists as official), styled like the
existing "Visit Spurs Women YouTube" link (WEB-389). The same reasoning applies
to feeds from the other platforms: plain links, not embedded feeds.

Individual Instagram posts can still be attached to a match as media, which
`InstagramPost.tsx` already renders.

## Consequences

- No Meta accounts, app, Facebook Page or token to set up or maintain, and no
  added page weight, consent gating or CSP change on the home page.
- Visitors have to go to Instagram to see the posts.
- Worth revisiting only if Meta adds a way to read a public account's recent
  posts without your own professional account, app and review: a public feed,
  or Business Discovery confirmed to work in Standard Access with no Facebook
  Page. Or if Ellie ends up with an Instagram professional account and Meta
  developer app for some other reason.
