/**
 * Which labels a PR gets (WEB-356): section labels from the files it changes, and type
 * labels from its branch name, its files and its package.json.
 *
 * Used by action.yml in this folder, which label-prs.yml calls. Why a rules module
 * rather than actions/labeler: see reference/decisions/0021-pr-labels-from-a-rules-module.md.
 *
 * SECTION LABELS (core-site, spurs-women), matching the Jira labels: an issue (and now
 * its PR) gets the label of each section it touches.
 *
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
 * TYPE LABELS
 *   bug           the branch is bugfix/... or hotfix/... (branch names come from the Jira
 *                 issue, see CLAUDE.md "Branch naming"; changed files can't tell a fix).
 *   enhancement   the branch is feature/...
 *   documentation every changed file is a doc. Most PRs update docs alongside code, so a
 *                 PR that merely touches one doesn't get it.
 *   dependencies  an npm dependency was upgraded: an existing entry's version changed in
 *                 package.json's dependencies, devDependencies or overrides, an override
 *                 was added (a security pin), or package-lock.json changed without any
 *                 of those sections changing (npm audit fix, a transitive bump). Adding a
 *                 new library for a feature isn't an upgrade, so it doesn't get it.
 *
 * TO CHANGE IT
 *   Add a pattern to the right bucket (or a rule below), and a case to
 *   scripts/__tests__/pr-labels.test.js. Check files locally with:
 *
 *     echo "path/to/file" | node .github/actions/pr-labels/rules.js --branch=feature/WEB-1-x
 *
 * Deliberately separate from detect-code-changes/rules.js: that answers "which checks
 * can this change break?", this one "what is this PR, and which part of the site?".
 */

const CORE = 'core-site';
const SPURS = 'spurs-women';
const LABELS = [CORE, SPURS];

const BUG = 'bug';
const ENHANCEMENT = 'enhancement';
const DOCUMENTATION = 'documentation';
const DEPENDENCIES = 'dependencies';

const BRANCH_TYPES = [
  { pattern: /^(bugfix|hotfix)\//, label: BUG },
  { pattern: /^feature\//, label: ENHANCEMENT },
];

const DOC_PATTERNS = [/\.md$/i, /^reference\//];

// package.json sections whose entries are npm packages and their versions.
const DEPENDENCY_SECTIONS = ['dependencies', 'devDependencies', 'overrides'];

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
      /^src\/components\/(Button|Card|ChevronIcon|ConsentGatedEmbed|ConsentGatedVercelScripts|CookieConsentBanner|CookieConsentProvider|CookieIcon|CookiePreferencesButton|ErrorBoundary|FullStoryLoader|OfflineBanner|ServiceWorkerRegistration|SkipLink|ThemeProvider)\./,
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
      /^scripts\/(vercel-ignore-build|detect-code-changes|pr-labels)\./,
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

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Whether a PR upgrades an npm dependency, from package.json before and after (parsed
 * objects; {} if the file didn't exist) and its changed files. See TYPE LABELS above.
 */
function isDependencyUpgrade(files, before, after) {
  const changedSections = DEPENDENCY_SECTIONS.filter((section) => !same(before[section], after[section]));
  for (const section of changedSections) {
    const old = before[section] ?? {};
    const now = after[section] ?? {};
    for (const name of Object.keys(now)) {
      if (name in old ? !same(old[name], now[name]) : section === 'overrides') return true;
    }
  }
  return files.includes('package-lock.json') && changedSections.length === 0;
}

/** The type labels (bug, enhancement, documentation, dependencies) for a PR. */
function typeLabelsFor({ files, branch = '', packageBefore = {}, packageAfter = {} }) {
  const labels = BRANCH_TYPES.filter(({ pattern }) => pattern.test(branch)).map(({ label }) => label);
  if (files.length > 0 && files.every((file) => DOC_PATTERNS.some((pattern) => pattern.test(file)))) {
    labels.push(DOCUMENTATION);
  }
  if (isDependencyUpgrade(files, packageBefore, packageAfter)) labels.push(DEPENDENCIES);
  return labels;
}

/** Every label for a PR: its section labels, then its type labels. */
function allLabelsFor(pr) {
  return [...labelsFor(pr.files), ...typeLabelsFor(pr)];
}

module.exports = {
  CORE,
  SPURS,
  LABELS,
  BUG,
  ENHANCEMENT,
  DOCUMENTATION,
  DEPENDENCIES,
  BUCKETS,
  bucketFor,
  labelsFor,
  isDependencyUpgrade,
  typeLabelsFor,
  allLabelsFor,
};

// CLI: changed files on stdin, one per line. Options:
//   --branch=<name>                 the PR's head branch
//   --package-before=<path>         package.json at the PR's merge base
//   --package-after=<path>          package.json at the PR's head
// A missing or empty package file counts as {}. Logs each file's bucket, then writes
// `labels=<comma-separated>` to $GITHUB_OUTPUT (or stdout when run locally).
if (require.main === module) {
  const fs = require('fs');
  const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? '';
  const readPackage = (file) => {
    if (!file || !fs.existsSync(file)) return {};
    const text = fs.readFileSync(file, 'utf8').trim();
    return text ? JSON.parse(text) : {};
  };
  const files = fs
    .readFileSync(0, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const branch = option('branch');

  console.log('Changed files and the bucket each one matched:');
  for (const file of files) console.log(`  ${file}  ->  ${bucketFor(file).name}`);
  if (files.length === 0) console.log('  (none)');
  console.log(`Branch: ${branch || '(not given)'}`);

  const labels = allLabelsFor({
    files,
    branch,
    packageBefore: readPackage(option('package-before')),
    packageAfter: readPackage(option('package-after')),
  });
  const line = `labels=${labels.join(',')}`;
  console.log(line);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `${line}\n`);
}
