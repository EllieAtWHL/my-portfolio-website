/**
 * Which CI jobs a PR's changed files can affect (WEB-341).
 *
 * Used by action.yml in this folder, which ci.yml and playwright.yml both call. Each
 * job (lint, typecheck, test, build, e2e) runs if ANY changed file's rule lists it,
 * and is skipped otherwise. Skipped jobs still report a status, so main's required
 * checks are satisfied: see
 * reference/decisions/0007-ci-change-gating-at-job-and-step-level.md.
 *
 * Pushes don't use the per-job rules: see jobsToRunForPush.
 *
 * HOW MATCHING WORKS
 *   Each changed file (repo-relative path) takes the FIRST rule in RULES with a
 *   pattern that matches it, so order matters: put a narrower rule above a broader
 *   one it overlaps. A file that matches no rule runs every job, so a new kind of
 *   file is checked by everything until someone adds it here.
 *
 * WHAT EACH JOB READS (why the rules say what they say)
 *   lint       ESLint over every JS/TS file (scripts/** and tests/** included),
 *              Stylelint over src/app/globals.css, and Prettier's format check over
 *              every file it formats (see .prettierignore; vercel.json included).
 *   typecheck  tsc over every .ts/.tsx outside games/ (tests/** and
 *              playwright.config.ts included), plus Bobbin via games/bobbin/tsconfig.json.
 *   test       Jest: everything except tests/ (testPathIgnorePatterns).
 *   build      npm run build: the site and Bobbin.
 *   e2e        Playwright: the running site, tests/** and playwright.config.ts.
 *   Nothing in CI reads supabase/**, and only the lint job's format check reads
 *   vercel.json.
 *
 * TO CHANGE IT
 *   Add a pattern to the right rule (or a new rule in the right place), and a case
 *   to scripts/__tests__/detect-code-changes.test.js. Check a path locally with:
 *
 *     echo "path/to/file" | node .github/actions/detect-code-changes/rules.js
 *
 * Deliberately separate from the Vercel preview list in
 * scripts/lib/preview-build-filter.js (WEB-303): that one answers "can this change
 * what a preview shows?", this one "which checks can this change break?".
 */

const JOBS = ['lint', 'typecheck', 'test', 'build', 'e2e'];

const RULES = [
  {
    // Today's exemption list, unchanged from before WEB-341. The photo manifest is
    // still validated on every PR, unconditionally, by validate-manifest.yml.
    name: 'docs, photo manifest, .gitignore, .git-blame-ignore-revs',
    patterns: [
      /\.md$/,
      /\.MD$/,
      /^reference\//,
      /^public\/spurs-women\/photo-gallery\.manifest\.json$/,
      // .gitignore can't affect files that are already tracked.
      /^\.gitignore$/,
      // Only read by `git blame`.
      /^\.git-blame-ignore-revs$/,
    ],
    jobs: [],
  },
  {
    // Above the Jest rule: tests/*.spec.ts would otherwise match its *.spec.* pattern.
    name: 'Playwright specs and config',
    patterns: [/^tests\//, /^playwright\.config\.ts$/],
    jobs: ['lint', 'typecheck', 'e2e'],
  },
  {
    // Above the site-code rule, so a test-only change to Bobbin (games/bobbin/src/__tests__/)
    // or src/ doesn't run build and Playwright. *.spec.* outside tests/ is a Jest test:
    // Jest's default testMatch picks those up too (none exist as of WEB-341).
    name: 'Jest tests',
    patterns: [/(^|\/)__tests__\//, /\.(test|spec)\.[^/]+$/],
    jobs: ['lint', 'typecheck', 'test'],
  },
  {
    name: 'Jest config',
    patterns: [/^jest\.config\.js$/, /^jest\.setup\.js$/],
    jobs: ['lint', 'test'],
  },
  {
    // Local Node scripts: linted, typechecked (allowJs), and unit tested from
    // scripts/__tests__/. Not run by `npm run build`. games/bobbin/scripts/ isn't
    // matched here: it falls through to the site-code rule.
    name: 'scripts',
    patterns: [/^scripts\//],
    jobs: ['lint', 'typecheck', 'test'],
  },
  {
    // vercel.json is here, not under 'not read by CI', because Prettier checks it.
    name: 'lint, format and mutation-test config',
    patterns: [
      /^eslint\.config\.mjs$/,
      /^\.prettierrc\.json$/,
      /^\.prettierignore$/,
      /^vercel\.json$/,
      /^\.stylelintrc\.json$/,
      /^stylelint-rules\//,
      /^stryker\.conf\.mjs$/,
    ],
    jobs: ['lint'],
  },
  {
    // Nothing in CI reads these. Migrations have no CI check yet (WEB-342).
    // .claude/ and skills-lock.json are in .prettierignore.
    name: 'not read by CI',
    patterns: [/^supabase\//, /^\.claude\//, /^skills-lock\.json$/],
    jobs: [],
  },
  {
    // Listed explicitly (rather than left to the unclassified fallback, which does
    // the same) so the log shows these were classified on purpose. .github/ runs
    // everything because a workflow or this file can change any job.
    name: 'site code, dependencies, build config, CI',
    patterns: [
      /^src\//,
      /^public\//,
      /^games\/bobbin\//,
      /^package\.json$/,
      /^package-lock\.json$/,
      /^next\.config\.ts$/,
      /^tsconfig\.json$/,
      /^types\//,
      /^postcss\.config\.mjs$/,
      /^\.github\//,
    ],
    jobs: JOBS,
  },
];

// The first rule: files that run no jobs on a push either (see jobsToRunForPush).
const EXEMPT = RULES[0];

const UNCLASSIFIED = { name: 'unclassified (runs everything)', patterns: [], jobs: JOBS };

/** The rule that decides which jobs this file (a repo-relative path) runs. */
function ruleFor(file) {
  return RULES.find((rule) => rule.patterns.some((pattern) => pattern.test(file))) ?? UNCLASSIFIED;
}

/**
 * { lint, typecheck, test, build, e2e } booleans for a set of changed files.
 * An empty list runs everything: if we can't see what changed, check it all.
 */
function jobsToRun(files) {
  if (files.length === 0) return Object.fromEntries(JOBS.map((job) => [job, true]));
  const run = Object.fromEntries(JOBS.map((job) => [job, false]));
  for (const file of files) {
    for (const job of ruleFor(file).jobs) run[job] = true;
  }
  return run;
}

/**
 * The same booleans for a push (to main or develop). A push runs every job unless every
 * changed file is in the first rule (docs, the photo manifest, .gitignore), as it did
 * before WEB-341. Running everything else is the backstop for the per-job rules above:
 * a file a rule gets wrong is skipped on its PR, but still checked once it merges.
 * An empty list runs everything.
 */
function jobsToRunForPush(files) {
  const exempt = files.length > 0 && files.every((file) => ruleFor(file) === EXEMPT);
  return Object.fromEntries(JOBS.map((job) => [job, !exempt]));
}

module.exports = { JOBS, RULES, ruleFor, jobsToRun, jobsToRunForPush };

// CLI: changed files on stdin, one per line. Logs each file's rule, then writes
// `<job>=true|false` lines to $GITHUB_OUTPUT (or stdout when run locally).
// `--push` applies the push rule (jobsToRunForPush) instead of the PR rules.
// `--all` skips classification and runs every job.
if (require.main === module) {
  const fs = require('fs');
  const all = process.argv.includes('--all');
  const push = process.argv.includes('--push');
  const files = all
    ? []
    : fs
        .readFileSync(0, 'utf8')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

  if (!all) {
    console.log('Changed files and the rule each one matched:');
    for (const file of files) console.log(`  ${file}  ->  ${ruleFor(file).name}`);
    if (files.length === 0) console.log('  (none: running everything)');
  }

  const run = push ? jobsToRunForPush(files) : jobsToRun(files);
  const lines = JOBS.map((job) => `${job}=${run[job]}`);
  console.log('Jobs:');
  for (const line of lines) console.log(`  ${line}`);
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `${lines.join('\n')}\n`);
  }
}
