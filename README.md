# My Portfolio Website

A [Next.js](https://nextjs.org) (App Router, TypeScript, Tailwind) app that combines two sites:

- **The personal site:** `/` and its siblings (about me, experience, projects, speaking, blogs, Salesforce tools, and games such as Regicide, Bobbin and Microbrew).
- **An unofficial Spurs Women fan site:** `/spurs-women` and everything under it. This covers fixtures, results, players, stats, grounds, the Groundhopper game, an admin system for the data, and MCP servers that let AI assistants query it. It's a fan project with no connection to Tottenham Hotspur.

## Documentation

This README covers getting started. Everything else is in [`reference/`](./reference/README.md):

- [`reference/README.md`](./reference/README.md) is the index of every doc.
- [`reference/PROJECT_CONTEXT.md`](./reference/PROJECT_CONTEXT.md) covers architecture, the tech stack and project boundaries.
- [`reference/decisions/`](./reference/decisions/README.md) is the decision log: why things are the way they are.
- [`CLAUDE.md`](./CLAUDE.md) covers working conventions (Jira, branches, commits, PRs) and a condensed architecture overview.
- [`SECURITY.md`](./SECURITY.md) explains how to report a security vulnerability privately.

## Getting started

You need Node.js 20 (the version CI uses) and npm. The repo uses `package-lock.json`, so use npm rather than yarn, pnpm or bun.

```bash
npm install
npm run dev        # http://localhost:3000
```

So `git blame` skips the one-off Prettier reformat, run once: `git config blame.ignoreRevsFile .git-blame-ignore-revs`.

Create a `.env.local` with at least the required variables under [Environment variables](#environment-variables). Without the Supabase ones, the Spurs Women pages can't load data.

`/bobbin` returns a 404 under `npm run dev` until you've run `npm run bobbin:build` once. Bobbin is a separate Vite app in `games/bobbin/`, built into the gitignored `public/bobbin/`. `npm run build` and the Playwright web server both build it automatically.

## Commands

| Command | What it does |
|---------|--------------|
| `npm run dev` | Start the dev server |
| `npm run dev:live` | Start the dev server with `.env.local` exported into the shell environment (for local tooling that reads `process.env` outside Next's own `.env` loading) |
| `npm run build` | Production build (builds Bobbin first) |
| `npm run lint` | ESLint |
| `npm run lint:css` | Stylelint rule keeping `globals.css` inside cascade layers |
| `npm run format` / `format:check` | Format the code with Prettier, or check it's formatted (CI runs the check) |
| `npm run typecheck` | `tsc` for the app and for Bobbin |
| `npm test` | Jest, once |
| `npm run test:coverage` | Jest with the coverage floors CI enforces |
| `npx playwright test` | E2E suite in chromium, firefox and webkit (starts its own dev server; in CI, with `CI` set, it builds and serves production instead) |
| `npm run bobbin:dev` / `bobbin:build` | Run or build Bobbin on its own |

Photo-gallery, QR-code and data-import scripts are listed in `package.json` and documented in the docs linked from `CLAUDE.md`'s "Commands" section.

## Environment variables

Set these in `.env.local` for development and in Vercel's environment settings for production. `.env.local` is gitignored; never commit secrets.

| Variable | Needed for | Required? | Docs |
|----------|-----------|-----------|------|
| `NEXT_PUBLIC_SUPABASE_URL` | All Spurs Women data | Yes | [Spurs Women](./reference/spurs-women/README.md) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | All Spurs Women data | Yes | [Spurs Women](./reference/spurs-women/README.md) |
| `SUPABASE_SERVICE_ROLE_KEY` | Admin writes (bypasses RLS: server-only, never expose it to the browser) | For admin | [Admin system](./reference/spurs-women/admin/ADMIN_SYSTEM_DOCUMENTATION.md) |
| `ADMIN_EMAIL` | The one account allowed into `/spurs-women/admin` | For admin | [Admin system](./reference/spurs-women/admin/ADMIN_SYSTEM_DOCUMENTATION.md) |
| `MCP_ADMIN_TOKEN` | Bearer token for `/spurs-women/mcp/admin`. If unset, every request is rejected. | For the admin MCP server | [MCP servers](./reference/spurs-women/mcp/README.md) |
| `CACHE_API_KEY` | Bearer token for `/spurs-women/api/cache/revalidate` and `/spurs-women/api/cache/revalidate-all`, and for scripts that clear the cache | For cache revalidation | [Cache](./reference/spurs-women/cache/README.md) |
| `GITHUB_TOKEN` | Photo uploads to the external photo-gallery repo, and the manifest scripts | For photo uploads | [Photo gallery](./reference/photo-gallery/README.md) |
| `EXTERNAL_REPO_OWNER`, `EXTERNAL_REPO_NAME`, `EXTERNAL_REPO_BRANCH` | Which repo holds the photo gallery | No: defaults to `EllieAtWHL/spurs-women-photo-gallery` on `main` | [Photo gallery](./reference/photo-gallery/README.md) |
| `CDN_PROVIDER`, `CDN_BASE_URL` | CDN for photo-gallery images | No: defaults to jsDelivr | [Photo gallery](./reference/photo-gallery/README.md) |
| `SPURS_IMAGES_BASE_PATH` | Local folder of match photos, for the photo-publishing scripts | For those scripts | [Photo gallery](./reference/photo-gallery/README.md) |
| `MICROBREW_ENABLED` | Set to `true` to launch Microbrew in production. It's always on outside production. | No | [Microbrew](./reference/microbrew/README.md) |
| `SITE_URL` | Base URL for the data-import scripts' cache calls | No: defaults to the live site | [Player stats research job](./reference/spurs-women/player-stats-research-job.md) |

FullStory, Vercel Analytics and Speed Insights need no environment variables. All three load only after a visitor consents; see [Cookie consent](./reference/COOKIE_CONSENT.md) and [FullStory](./reference/fullstory/README.md).

## Deployment

Vercel deploys every push to `main` straight to production. A PR gets a preview deployment unless nothing in it can change the site: automated photo-manifest PRs never create one, and `vercel.json`'s ignore step skips the build for PRs that only change docs, migrations, tests, workflows, local scripts or test/lint config (see `reference/PROJECT_CONTEXT.md`, "Deployment Pipeline"). Supabase migrations in `supabase/migrations/` apply automatically when they merge to `main`. GitHub Actions runs lint, typecheck, tests, the build and Playwright on PRs (only the ones a PR's changes can affect, see decision [0007](./reference/decisions/0007-ci-change-gating-at-job-and-step-level.md)), but it doesn't block the deploy, so the PR merge is the review gate. Why it works this way: decisions [0006](./reference/decisions/0006-direct-vercel-deploys.md) and [0009](./reference/decisions/0009-schema-migrations-in-git.md).
