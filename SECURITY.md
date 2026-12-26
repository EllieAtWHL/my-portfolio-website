# Security policy

Thank you for taking the time to report a security problem. This is a personal, non-commercial site run by one person, so please read the expectations below before you report.

## Reporting a vulnerability

Please report it privately through GitHub: on this repository's **Security** tab, choose **Report a vulnerability**, or go straight to the [new advisory form](https://github.com/EllieAtWHL/my-portfolio-website/security/advisories/new). You need a GitHub account. Only you and the repository owner can see the report.

Please **don't** report a vulnerability through:

- the site's contact form
- a public pull request, discussion or social media post
- anywhere else public

Those aren't private, and a public report puts the site at risk before it can be fixed.

A useful report says:

- what the problem is and which page, route or file it affects
- the steps to reproduce it, or a proof of concept
- what an attacker could do with it

Please don't access, change or delete data that isn't yours, run denial-of-service or automated load tests, or try social engineering. The site runs on free-plan hosting with hard usage caps, so heavy testing can take it offline.

## Scope

In scope:

- the live site at [ellieatwhl.co.uk](https://ellieatwhl.co.uk), including the Spurs Women fan site, its admin system and API routes (`/api/admin/*`), and both MCP servers (`/spurs-women/mcp` and `/spurs-women/mcp/admin`)
- the code in this repository

Out of scope, and best reported to their own owners:

- the third-party services the site uses, such as Supabase, Vercel, GitHub, YouTube, Spotify and FullStory
- problems that need a compromised device or browser, or physical access
- missing best-practice headers or settings without a demonstrated way to exploit them

## Supported versions

Only the current production deployment, built from the `main` branch, is supported. There are no older releases to patch.

## What to expect

This is maintained by one person in their spare time, so responses are best-effort:

- There's no guaranteed response time, though reports are taken seriously and acknowledged as soon as possible.
- There's no bug bounty or payment for reports.
- You'll be kept informed through the private advisory while the problem is fixed, and credited in the published advisory if you'd like to be.

Please give a reasonable amount of time for a fix before disclosing the problem publicly.
