#!/usr/bin/env node

/**
 * Vercel ignoreCommand (WEB-303): skip a preview build when nothing in the branch
 * can change the site.
 *
 * Exit codes are Vercel's: 0 SKIPS the build, 1 BUILDS. Anything unexpected
 * (a git failure, a missing env var, an uncaught error) builds, so a mistake
 * here costs a preview, never a missing one.
 *
 * It compares the whole branch with main (from their merge-base), not just the
 * latest commit, so a docs-only commit on top of code changes still builds.
 * Vercel clones with --depth=10 and no other branches, so main is fetched from
 * the public GitHub repo at a deeper depth first, along with the deployed commit.
 *
 * Runs before `npm install`, so it uses only Node built-ins.
 * The file list itself is in scripts/lib/preview-build-filter.js.
 * Manifest PRs (auto/update-manifest-*) never reach this: vercel.json's
 * git.deploymentEnabled stops them creating a deployment at all.
 */

const { execFileSync } = require('child_process');
const { canSkipPreview, isPreviewIrrelevant } = require('./lib/preview-build-filter');

const BUILD = 1;
const SKIP = 0;
const FETCH_DEPTH = 200;
const BASE_REF = 'refs/remotes/ignore-step/main';

function runGit(args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

/**
 * Decide whether to build. `git` runs a git command and returns its stdout,
 * throwing on failure; injected so the tests don't need a real repo.
 */
function decide(env, git, log = console.log) {
  if (env.VERCEL_ENV === 'production') {
    log('Production deployment: building.');
    return BUILD;
  }

  const sha = env.VERCEL_GIT_COMMIT_SHA;
  const owner = env.VERCEL_GIT_REPO_OWNER;
  const slug = env.VERCEL_GIT_REPO_SLUG;
  if (!sha || !owner || !slug) {
    log('Missing VERCEL_GIT_COMMIT_SHA / VERCEL_GIT_REPO_OWNER / VERCEL_GIT_REPO_SLUG: building to be safe.');
    return BUILD;
  }

  let files;
  try {
    const url = `https://github.com/${owner}/${slug}.git`;
    git(['fetch', '--quiet', '--no-tags', `--depth=${FETCH_DEPTH}`, url, `+refs/heads/main:${BASE_REF}`, sha]);
    const mergeBase = git(['merge-base', BASE_REF, sha]);
    files = git(['diff', '--name-only', '--no-renames', mergeBase, sha])
      .split('\n')
      .filter(Boolean);
  } catch (error) {
    log(`Couldn't work out what changed (${error.message.split('\n')[0]}): building to be safe.`);
    return BUILD;
  }

  log(`Changed files compared with main (${files.length}):`);
  for (const file of files) log(`  ${isPreviewIrrelevant(file) ? 'skip ' : 'BUILD'} ${file}`);

  if (canSkipPreview(files)) {
    log('Nothing here can change the site: skipping the preview build.');
    return SKIP;
  }
  log(files.length === 0 ? 'No changed files found: building to be safe.' : 'Site files changed: building.');
  return BUILD;
}

if (require.main === module) {
  let code = BUILD;
  try {
    code = decide(process.env, runGit);
  } catch (error) {
    console.log(`Unexpected error (${error.message}): building to be safe.`);
  }
  process.exit(code);
}

module.exports = { decide, BUILD, SKIP };
