/**
 * Which changed files can't affect a Vercel preview (WEB-303).
 *
 * Used by scripts/vercel-ignore-build.js, Vercel's ignoreCommand. A PR branch whose
 * changed files ALL match one of these patterns gets its preview build skipped,
 * because nothing in it can change what the preview would show.
 *
 * Deliberately separate from the CI rules in
 * .github/actions/detect-code-changes/rules.js: CI must still run the jobs that check test,
 * workflow and config changes, which are exactly the files listed here.
 *
 * Deliberately NOT listed, because they can change the built site: src/** (other
 * than tests), public/**, the rest of games/bobbin/**, package.json,
 * package-lock.json, next.config.ts, postcss.config.mjs, tsconfig.json, types/**
 * and vercel.json. Dependency updates keep their previews.
 */

const PREVIEW_IRRELEVANT_PATTERNS = [
  // Docs
  /\.md$/i,
  /^reference\//,
  // Database migrations. Previews use the live Supabase database, so a preview
  // can't show an unmerged migration working.
  /^supabase\//,
  // GitHub workflows, actions and templates
  /^\.github\//,
  // Tests
  /^tests\//,
  /(^|\/)__tests__\//,
  /\.(test|spec)\.[^/]+$/,
  // Local scripts. Neither folder is run by `npm run build`.
  /^scripts\//,
  /^games\/bobbin\/scripts\//,
  // Test and lint config
  /^jest\.config\.js$/,
  /^jest\.setup\.js$/,
  /^playwright\.config\.ts$/,
  /^stryker\.conf\.mjs$/,
  /^eslint\.config\.mjs$/,
  /^\.stylelintrc\.json$/,
  /^stylelint-rules\//,
  // Claude and repo config
  /^\.claude\//,
  /^skills-lock\.json$/,
  /^\.gitignore$/,
];

/** True if changing this file (a repo-relative path) can't change the built site. */
function isPreviewIrrelevant(file) {
  return PREVIEW_IRRELEVANT_PATTERNS.some((pattern) => pattern.test(file));
}

/**
 * True if a preview build can be skipped for this set of changed files.
 * An empty list returns false: if we can't see what changed, build.
 */
function canSkipPreview(files) {
  return files.length > 0 && files.every(isPreviewIrrelevant);
}

module.exports = { PREVIEW_IRRELEVANT_PATTERNS, isPreviewIrrelevant, canSkipPreview };

// WEB-341 verification, do not merge
