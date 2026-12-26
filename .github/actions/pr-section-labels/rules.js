/**
 * Which section labels (core-site, spurs-women) a PR gets from the files it changes (WEB-356).
 *
 * Used by action.yml in this folder, which label-pr-sections.yml calls. The labels match
 * the Jira ones: an issue (and now its PR) gets the label of each section it touches.
 * Why a rules module rather than actions/labeler: see
 * reference/decisions/0021-pr-section-labels-from-a-rules-module.md.
 *
 * HOW MATCHING WORKS
 *   Each changed file (repo-relative path) belongs to the FIRST bucket below with a
 *   pattern that matches it; a file matching none is core-site. Before matching, any
 *   `__tests__/` folder is dropped from the path, so a test is classified like the file
 *   it tests: src/lib/__tests__/rss.test.ts is matched as src/lib/rss.test.ts.
 *
 *   spurs-women  only exists for the fan site.
 *   site-wide    code both sections run (shared components, the root layout, global CSS):
 *                a change to it touches both sections, so it adds both labels.
 *   neutral      repo plumbing that rides along with work in either section (docs index,
 *                CLAUDE.md, package.json, CI, tooling config): adds no label by itself.
 *   core-site    everything else: the personal site's pages, games and assets.
 *
 *   A PR gets spurs-women if any file is spurs-women or site-wide, and core-site if any
 *   file is core-site or site-wide. A PR whose files are ALL neutral (a dependency bump,
 *   a CI change) affects the whole site, so it gets both, as its Jira issue would.
 *
 * TO CHANGE IT
 *   Add a pattern to the right bucket, and a case to
 *   scripts/__tests__/pr-section-labels.test.js. Check a path locally with:
 *
 *     echo "path/to/file" | node .github/actions/pr-section-labels/rules.js
 *
 * Deliberately separate from detect-code-changes/rules.js: that answers "which checks
 * can this change break?", this one "which part of the site is this PR about?".
 */

const CORE = 'core-site';
const SPURS = 'spurs-women';
const LABELS = [CORE, SPURS];

const BUCKETS = [
  {
    name: 'spurs-women',
    labels: [SPURS],
    patterns: [
      // Pages, components, API routes
      /^src\/app\/spurs-women\//,
      /^src\/components\/spurs-women\//,
      /^src\/components\/(SpursWrapper|ErrorState)\./,
      /^src\/app\/api\/(admin|cache|podcasts|seasons|spurs-women-[^/]+)\//,
      /^src\/middleware\./,
      // Data layer, admin, MCP, auth
      /^src\/lib\/(data|admin|mcp|supabase)\//,
      /^src\/utils\/supabase\./,
      /^src\/hooks\/admin\//,
      /^src\/hooks\/(useFilteredMatches|useGroundhopperGame|useSearchPagination|useRetryableAsync)\./,
      /^src\/lib\/(admin-[^/.]+|api-client|article-metadata|bluesky|create-compression-worker|external-photo-loader|groundhopper|image-compression|jpeg-dimensions|metadata|news-sources|photo-file-snapshot|photo-gallery-folder|photo-gallery-github|photo-manifest|podcast-feeds|rate-limit|retry|rss|social-embed|youtube)[.-]/,
      /^src\/lib\/utils\/(match-result|paginate|player-position|player-status|safe-svg|sort|team-colors|team-display|tottenham-spells)\./,
      /^src\/types\/(spurs-women-admin|media|photo-manifest|podcast)\./,
      /^src\/test-utils\/(match-fixture|supabase-query-mock)\./,
      /^src\/styles\/(spurs-theme|groundhopper)[.-]/,
      // Assets, database, E2E, scripts, docs
      /^public\/spurs-women\//,
      /^supabase\//,
      /^tests\/spurs-women\//,
      /^scripts\/(lib\/)?(apply-player-stats|find-matches-missing-player-stats|generate-external-manifest|groundhopper-stadium-import|import-groundhopper-stadiums|monitor-cache|navigate-to-images-and-optimise|player-photo-optimiser|player-stats-validation|publish-match-photos|validate-manifest)\./,
      /^reference\/(spurs-women|photo-gallery)\//,
      /^reference\/RELATED_LISTS_CONFIGURATION\.md$/,
      /^\.github\/workflows\/validate-manifest\.yml$/,
    ],
  },
  {
    name: 'site-wide',
    labels: [CORE, SPURS],
    patterns: [
      /^src\/app\/(layout|globals|error|global-error|not-found|robots|sitemap|canonical)\./,
      /^src\/app\/favicon\.ico$/,
      /^src\/csp\./,
      /^src\/styles\/(variables|main-theme|not-found)\.css$/,
      /^src\/components\/(Button|Card|ConsentGatedEmbed|ConsentGatedVercelScripts|CookieConsentBanner|CookieConsentProvider|CookieIcon|CookiePreferencesButton|ErrorBoundary|FullStoryLoader|OfflineBanner|ServiceWorkerRegistration|SkipLink|ThemeProvider)\./,
      /^src\/hooks\/(useFocusTrap|useFullStory)\./,
      /^src\/lib\/(fullstory|site|utils)\./,
      /^src\/lib\/utils\/date\./,
      /^public\/(sw\.js|offline\.html|theme-script\.js|fullstory-init\.js|favicon\.ico)$/,
      /^tests\/(accessibility|cookie-consent)\.spec\.ts$/,
    ],
  },
  {
    name: 'neutral',
    labels: [],
    patterns: [
      // Anything at the repo root: README.md, CLAUDE.md, package.json, configs, ...
      /^[^/]+$/,
      /^\.github\//,
      /^\.claude\//,
      /^types\//,
      /^stylelint-rules\//,
      /^src\/test-utils\//,
      /^scripts\/(vercel-ignore-build|detect-code-changes|pr-section-labels)\./,
      /^scripts\/lib\/preview-build-filter\./,
      // Docs about the whole repo
      /^reference\/(README|PROJECT_CONTEXT|CSS_ARCHITECTURE|BUTTON_MIGRATION|COOKIE_CONSENT|TAILWIND_MIGRATION_PLAN)\.md$/,
      /^reference\/(decisions|testing|ellieatwhl-design-system|fullstory)\//,
    ],
  },
];

const DEFAULT = { name: 'core-site (no other bucket matched)', labels: [CORE], patterns: [] };

/** The bucket a file (a repo-relative path) belongs to. */
function bucketFor(file) {
  const normalised = file.replace(/(^|\/)__tests__\//g, '$1');
  return BUCKETS.find((bucket) => bucket.patterns.some((pattern) => pattern.test(normalised))) ?? DEFAULT;
}

/**
 * The section labels for a set of changed files, in LABELS order. No files, no labels:
 * if we can't see what changed, don't guess.
 */
function labelsFor(files) {
  if (files.length === 0) return [];
  const labels = new Set(files.flatMap((file) => bucketFor(file).labels));
  if (labels.size === 0) return [...LABELS];
  return LABELS.filter((label) => labels.has(label));
}

module.exports = { CORE, SPURS, LABELS, BUCKETS, bucketFor, labelsFor };

// CLI: changed files on stdin, one per line. Logs each file's bucket, then writes
// `labels=<comma-separated>` to $GITHUB_OUTPUT (or stdout when run locally).
if (require.main === module) {
  const fs = require('fs');
  const files = fs
    .readFileSync(0, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  console.log('Changed files and the bucket each one matched:');
  for (const file of files) console.log(`  ${file}  ->  ${bucketFor(file).name}`);
  if (files.length === 0) console.log('  (none)');

  const line = `labels=${labelsFor(files).join(',')}`;
  console.log(line);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `${line}\n`);
}
