# Photo Gallery System

Match photo galleries are hosted in an external GitHub repository and served
via CDN, rather than through Supabase Storage. This keeps image hosting at
zero ongoing cost with no storage limits, while Supabase remains the source of
truth for gallery metadata.

## Architecture

- **External repository**: [`spurs-women-photo-gallery`](https://github.com/EllieAtWHL/spurs-women-photo-gallery) - contains all image files, organized by season/match
- **CDN**: jsDelivr (configurable) - serves images directly from the GitHub repo
- **Manifest**: `public/spurs-women/photo-gallery.manifest.json` - maps folder keys to arrays of CDN image URLs, generated from the external repo
- **Loader**: `src/lib/external-photo-loader.ts` - GitHub-only photo loading logic
- **Component**: `src/components/spurs-women/MediaGallery.tsx` - renders the gallery
- **Manifest generation script**: `scripts/generate-external-manifest.js` (top-level, not under `src/`)

### Repository structure

```
spurs-women-photo-gallery/
├── 2023-24/
│   └── 20231216 WSL Spurs vs Arsenal/
│       ├── PXL_20231216_080505678.webp
│       └── ...
├── 2024-25/
└── 2025-26/
```

Folder naming convention: `SEASON/YYYYMMDD Competition Team1 vs Team2/`, e.g.
`2023-24/20231008 WSL Spurs vs Bristol City/`.

### Manifest format

```json
{
  "2023-24/20231008 WSL Spurs vs Bristol City": [
    "https://cdn.jsdelivr.net/gh/EllieAtWHL/spurs-women-photo-gallery@main/2023-24/20231008 WSL Spurs vs Bristol City/001.webp",
    "https://cdn.jsdelivr.net/gh/EllieAtWHL/spurs-women-photo-gallery@main/2023-24/20231008 WSL Spurs vs Bristol City/002.webp"
  ]
}
```

### Database

Photo albums use the `media` table with `type = 'photo album'` (note: a space,
not a hyphen). The `url` field stores the GitHub folder key (not a full URL)
- the app looks this up in the manifest at render time.

```sql
UPDATE media
SET url = '2025-26/20260208 WSL Spurs vs Chelsea'
WHERE match_id = 'your-match-id'
  AND type = 'photo album';
```

**Note**: `media` has no `storage_source` column. It never did, in fact - a
TypeScript `storage_source?: 'github' | null` field on `Media`/`PhotoMedia`
in `src/lib/data/media.ts` and `MediaGallery.tsx` once shadowed a column that
didn't exist; that field, the one-time `migrate-storage-source.js` script
that backfilled it, and the dead `stoarge_source` enum type the column was
meant to use have all since been removed (per WEB-123 and the later
`20260826180844_drop_unused_stoarge_source_type.sql` migration) - see
"History" below.
Confirmed against the live PostgREST schema
(`GET {SUPABASE_URL}/rest/v1/` → `definitions.media`) while debugging a
`publish-match-photos.js` failure - `storage_source` is never actually read
to branch on anything (every `photo album` is already resolved via the
manifest regardless of its value), so this is dead type/doc drift rather
than a functional bug. Tracked for cleanup in WEB-123.

## Adding a New Photo Gallery

### Automated (recommended): one command

```bash
./scripts/navigate-to-images-and-optimise.bash "<local folder name under SPURS_IMAGES_BASE_PATH>"
```

This does the whole pipeline in one go:

1. **Optimises** the photos (see settings below), same as always
2. Once optimisation finishes, prompts you to review the new `optimised/`
   folder and remove anything you don't want to publish
3. On confirmation (default: yes — press Enter), hands off to
   `scripts/publish-match-photos.js`, which resolves the match from the
   folder's `YYYYMMDD` date prefix (local folder names are inconsistent -
   dashes, mixed capitalisation, full competition names - so it doesn't try
   to parse team/competition out of them), builds the canonical destination
   folder name from the match record itself, copies the optimised photos
   into `spurs-women-photo-gallery`, commits + pushes, and upserts the
   `media` "photo album" row (steps 2-3 below)

Say no at the prompt to stop after optimising (e.g. to curate photos over
several sittings), then run the publish step yourself later:

```bash
npm run publish-match-photos -- "<same folder name>"
```

Pass `--match-id=<uuid>` to either command to skip the date lookup if it's
ambiguous (e.g. two matches on the same day) or fails:

```bash
./scripts/navigate-to-images-and-optimise.bash "<folder name>" --match-id=<uuid>
```

The manual steps below are what the automated pipeline does under the hood,
and remain the fallback for anything it can't resolve automatically.

### 1. Optimize photos with ImageMagick (manual)

```bash
# Install (macOS)
brew install imagemagick

# Batch optimize all JPGs in the current directory
mkdir optimised
magick mogrify \
  -path ./optimised \
  -resize 2000x2000\> \
  -strip \
  -quality 82 \
  -format webp \
  *.jpg
```

Recommended settings: WebP format, 82% quality, max 2000px width, target
<500KB per photo, `-strip` to remove metadata.

### 2. Upload to the external repository (manual)

```bash
git clone https://github.com/EllieAtWHL/spurs-women-photo-gallery.git
cd spurs-women-photo-gallery
mkdir -p "2025-26/20260208 WSL Spurs vs Chelsea"
cp /path/to/optimized/photos/*.webp "2025-26/20260208 WSL Spurs vs Chelsea/"
git add "2025-26/20260208 WSL Spurs vs Chelsea/"
git commit -m "Add Chelsea vs Spurs photos"
git push origin main
```

### 3. Update the database (manual)

Insert (or update) the media record with the folder key as `url` (see SQL
above). Find the match ID first:

```sql
SELECT id, date, opponent, competition FROM matches ORDER BY date DESC;
```

### 4. Regenerate and validate the manifest

```bash
npm run generate-external-manifest
npm run validate-manifest
```

There is **no** `predev`/`prebuild` hook - manifest generation is a separate,
explicit step, not automatically triggered by `npm run dev` or `npm run
build`. In CI, `.github/workflows/validate-manifest.yml` runs
`generate-external-manifest` then `validate-manifest` and uploads the
manifest as an artifact - it does **not** run `npm run build` itself (that's
a separate job in `.github/workflows/ci.yml`). It triggers on push to
main/develop and PRs to main, but only when the change touches the manifest
script, validator, or manifest file itself (path-filtered, not every push/PR).

**In practice this step happens automatically** for match photos: pushing
image files to `spurs-women-photo-gallery`'s `main` branch triggers that
repo's own `.github/workflows/update-manifest.yml`, which checks out this
repo, runs `generate-external-manifest` + `validate-manifest`, and lands the
regenerated manifest here. Because this repo's `main` is protected with
required status checks (and `enforce_admins`), the Action can't push directly
to `main` - a commit that doesn't exist on the remote yet can never have
already-passed checks, so a plain `git push` is rejected outright. Instead it
commits to a throwaway `auto/update-manifest-<sha>` branch, opens a PR via
`gh pr create`, and enables auto-merge (`gh pr merge --auto --merge
--delete-branch`, a regular merge commit matching this repo's convention) -
the PR merges itself once all 7 required checks pass, no manual step needed.
Since a manifest-only diff can't affect lint/typecheck/test/build/e2e
outcomes, `ci.yml`/`playwright.yml`'s `changes` job treats a PR that only
touches the manifest file the same as a doc-only PR (see "CI" above) - those
`lint`/`typecheck`/`test`/`build`/`playwright (chromium/firefox/webkit)`
checks report "skipped" rather than actually running, so the PR reaches
green (and auto-merges) faster. Only `validate-manifest.yml` runs for real.
`vercel.json` also turns off Vercel deployments for `auto/update-manifest-*`
branches (WEB-303), so the PR doesn't build a preview, and the production deploy
for its merge starts straight away instead of queueing behind one.
`player-photos/` (WEB-29) is excluded from this pipeline at two independent
layers, since those photos are referenced via a direct CDN URL pasted into a
player's `profile_image_url`, not the manifest:

- The trigger's `paths:` filter excludes `player-photos/**`, so a push that
  *only* touches that folder never starts the Action at all.
- `generate-external-manifest.js` skips `player-photos` explicitly (see
  `NON_GALLERY_FOLDERS`) when it walks the repo's top-level folders. This
  matters independently of the trigger filter above: `generate-external-manifest`
  regenerates the *entire* manifest from the repo's current state on every
  run, so a run triggered by an unrelated match-photo push (or a manual
  `workflow_dispatch`) would otherwise still walk `player-photos/` and add it
  as a bogus gallery entry - the script treats every top-level folder with
  images directly inside it as its own gallery, with no knowledge of what
  triggered the run.

Manual regeneration (steps 1-4 above) is still the right approach for local
development/testing.

### 5. Test locally, then deploy

```bash
npm run dev
# Visit match pages to verify photos load
npm run build
```

## Environment Variables

```bash
GITHUB_TOKEN=ghp_your_github_token          # required for private repos / higher rate limits
EXTERNAL_REPO_OWNER=EllieAtWHL
EXTERNAL_REPO_NAME=spurs-women-photo-gallery
EXTERNAL_REPO_BRANCH=main                    # optional, defaults to main
CDN_PROVIDER=jsdelivr                        # optional
CDN_BASE_URL=https://cdn.jsdelivr.net        # optional, this is the default (see scripts/generate-external-manifest.js)
```

Other CDN providers: `unpkg` (https://unpkg.com), `statically`
(https://cdn.statically.io), or `github` (bypasses the CDN entirely and emits
raw `raw.githubusercontent.com` URLs - also the fallback for any unrecognized
`CDN_PROVIDER` value).

## Pre-Deployment Checklist

- [ ] Photos optimized with ImageMagick (WebP, <500KB, ≤2000px)
- [ ] Photos pushed to the external repository
- [ ] Database updated with the correct folder key
- [ ] Manifest generated: `npm run generate-external-manifest`
- [ ] Manifest validated: `npm run validate-manifest`
- [ ] Verified locally with `npm run dev`
- [ ] Build succeeds: `npm run build`

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Manifest generation fails | Check `GITHUB_TOKEN` in `.env.local`; verify repo access; check internet connectivity |
| Photos not loading on site | Run `npm run validate-manifest`; verify folder key in DB matches a manifest key exactly; check browser console for 404s |
| Wrong photos showing | Regenerate the manifest; double-check the DB `url` field points to the correct folder key |
| Build fails | Run `npm run validate-manifest`; ensure all env vars are set; check for TypeScript errors |

Debug commands:

```bash
# Check manifest content
cat public/spurs-women/photo-gallery.manifest.json

# Test GitHub API access
curl -H "Authorization: token $GITHUB_TOKEN" \
     https://api.github.com/repos/EllieAtWHL/spurs-women-photo-gallery

# Test a CDN URL directly
curl -I "https://cdn.jsdelivr.net/gh/EllieAtWHL/spurs-women-photo-gallery@main/2025-26/folder/001.webp"
```

## Adding photos from a phone (mobile upload)

From the admin panel, open the match, go to its **Related Records** tab, and
use **Upload Photos** on the "Photo Album" row (this works whether or not an
album already exists for that match - there's at most one photo-album row
per match, so both "+ New" and clicking the existing row open the same
upload flow). Pick one or more photos from the camera roll; each is
uploaded, resized, and committed automatically:

0. As soon as the photos are picked, the browser copies each one's bytes
   into a browser-owned file ("Reading from device..." in the list), before
   compressing or uploading any of them
   (`src/lib/photo-file-snapshot.ts`). On Android, a picked file is only a
   reference to the photo, and the OS can withdraw the page's access to it
   partway through a long batch. Before this copy step, a 19-photo batch
   uploaded 10 photos and then every later photo failed with "The requested
   file could not be read" (`NotReadableError`), both when compressing and
   when sending uncompressed, and Retry failed the same way (WEB-244). The
   copy holds the photo's encoded bytes, not a decoded bitmap, so it doesn't
   bring back the WEB-173 memory problem below, and it's dropped as soon as
   that photo has uploaded. The screen wake lock covers the reads as well as
   the uploads. Photos picked while a batch is still uploading are read
   before the batch is published, so they go in the same single push. A
   photo that's already unreadable when picked fails straight away with a
   "choose it again" message, and Retry tries reading it once more.
1. The browser compresses the photo client-side (capped at 2000px, JPEG)
   before sending it, to keep the upload itself fast on a mobile connection
   and under Vercel's ~4.5MB request-body limit. Each photo is decoded in
   its own short-lived Web Worker, and JPEGs are decoded straight to about
   half size via `ImageDecoder` rather than at full resolution
   (`src/lib/image-compression.worker.ts`). Full-resolution decodes (~48MB
   each for a 12MP photo) built up in Android Chrome's memory across a
   batch until every later decode failed, and Retry couldn't recover
   without a page reload (WEB-173); terminating the worker alone didn't
   release that memory. The main-thread decode is kept only as a fallback.

   **Browser support:** the reduced-size decode needs `ImageDecoder` (plus
   Worker/OffscreenCanvas). It's verified in Chromium-based browsers
   (Chrome, Edge, etc., including Chrome on Android, where it was
   device-tested). Safari has no `ImageDecoder`; it still uploads fine, but
   decodes each photo at full size inside the worker, so a large batch on a
   phone can still run out of memory partway through. Firefox is untested.
   The Upload Photos modal checks for these capabilities itself (not the
   browser name) and, when they're missing, shows a warning to upload
   around 5 photos at a time or switch to Chrome (making non-Chromium
   uploads reliable is tracked in WEB-225). Uploading from a computer is
   fine in any browser. JPEGs are recognised by their bytes, not the
   file's declared type, and one ImageDecoder can't handle (e.g. CMYK)
   falls back to the full-size decode.
2. `POST /spurs-women/api/admin/photo-upload` (one request per photo - keeps each
   request well clear of serverless duration limits and isolates a failure
   to one photo) resizes/compresses it server-side with `sharp` (WebP, 82%
   quality, ≤2000px - the same settings as the desktop ImageMagick step)
   and creates a git **blob** for it via the GitHub Git Data API - this is
   a pure data write, not a commit, so it doesn't touch `main` or trigger
   anything yet.
3. Once every picked photo has settled (uploaded or given up after a
   retry), the browser sends the accumulated blobs to
   `POST /spurs-women/api/admin/photo-upload/finalize` in a single request, which
   builds one tree, one commit, and moves `spurs-women-photo-gallery`'s
   `main` **once** - regardless of how many photos are in the album - then
   creates/updates the match's `media` "photo album" row with the folder
   key.
4. The existing `update-manifest.yml` webhook fires off that one push
   exactly as it does for desktop-published photos - no separate mobile
   manifest step.

**Testing uploads on a preview.** Uploading through a PR's preview writes
to the live database and the live gallery repo, but two things there won't
look right:

- The preview's own photo manifest is the one built into it, so it never shows
  albums uploaded after the preview was built. Check the photos on production
  once the manifest PR has merged and deployed.
- The preview's cache invalidation only clears the preview's cache, so
  production keeps serving its cached (empty) media list for that match for up
  to 6 hours. Press **Invalidate Cache** in the production admin afterwards. See
  "Preview and production caches are separate" in
  `reference/spurs-women/cache/README.md`.

**Why not commit each photo straight to `main`?** An earlier version of
this feature did exactly that (one Contents API commit per photo), and a
real ~14-photo test batch pushed 14 separate commits to the gallery repo's
`main` - since `update-manifest.yml` fires on every push, that meant 14
workflow runs each opening their own auto-merging PR against this repo,
several of which piled up as near-duplicates and congested CI/Vercel badly
enough to need manual cleanup. Splitting "process this photo" (blob-only,
side-effect-free, safe to retry) from "publish the whole batch" (the one
place that actually pushes) fixes this at the source rather than trying to
throttle/serialize the webhook after the fact.

**Retrying is safe at both levels.** A blob is content-addressed, so
retrying a single photo's upload is a cheap no-op if it already succeeded.
`finalize` is idempotent too: if the resulting tree wouldn't actually
change (e.g. a retried finalize call for a batch that already published),
it skips creating a commit rather than pushing an empty one and
re-triggering the webhook for nothing.

The folder-naming/competition-abbreviation logic
(`src/lib/photo-gallery-folder.ts`) mirrors `scripts/publish-match-photos.js`
below - both need the match's competition to be in their (separately
maintained) abbreviation map, so add a new competition to both if one is
ever missing. No new environment variables are needed beyond the ones this
file already documents.

Full background on why the upload is structured this way (per-photo
requests, client-side pre-compression, the single-push batching, the
`sharp`/Vercel config in `next.config.ts`): WEB-148 and WEB-149 on Jira.

## History

This system replaced an earlier Supabase Storage-based approach (hitting
Supabase's free-tier storage limits). The migration is complete: every photo
album now resolves via the GitHub-backed manifest, there's no remaining
Supabase Storage dependency for images, and images were never copied into
`public/spurs-women/photo-gallery/` in this repo - they live solely in the
external repository and are served via CDN (`public/spurs-women/photo-gallery/`
is only ever created empty, on demand, as a local dev stub by `npm run
init-external-local`).

The one-time `scripts/migrate-storage-source.js` script that performed this
migration (backfilling a `storage_source` field on `media` rows) has been
removed, along with the matching dead `storage_source` TypeScript
field/passthrough in `src/lib/data/media.ts` and `MediaGallery.tsx` -
`storage_source` was never a real column on `media` in the live schema (see
the Database section above), so both were pure dead weight (WEB-123).
