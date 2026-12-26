const { execFileSync } = require('child_process');
const path = require('path');
const { CORE, SPURS, bucketFor, labelsFor } = require('../../.github/actions/pr-section-labels/rules');

const RULES = path.join(__dirname, '../../.github/actions/pr-section-labels/rules.js');
const BOTH = [CORE, SPURS];

describe('bucketFor', () => {
  it.each([
    // The fan site's own folders
    ['src/app/spurs-women/matches/[matchId]/page.tsx', 'spurs-women'],
    ['src/components/spurs-women/admin/tables/DataTable.tsx', 'spurs-women'],
    ['src/app/api/admin/matches/route.ts', 'spurs-women'],
    ['src/app/api/spurs-women-news/route.ts', 'spurs-women'],
    ['src/app/api/podcasts/route.ts', 'spurs-women'],
    ['src/app/api/cache/revalidate/route.ts', 'spurs-women'],
    ['src/lib/data/matches.ts', 'spurs-women'],
    ['src/lib/mcp/read-tools.ts', 'spurs-women'],
    ['src/lib/admin/services/matches.ts', 'spurs-women'],
    ['src/lib/supabase/middleware.ts', 'spurs-women'],
    ['src/middleware.ts', 'spurs-women'],
    ['src/hooks/admin/useMatchesAdmin.ts', 'spurs-women'],
    ['supabase/migrations/20261222203000_add_player_retired_on.sql', 'spurs-women'],
    ['public/spurs-women/photo-gallery.manifest.json', 'spurs-women'],
    ['tests/spurs-women/matches.spec.ts', 'spurs-women'],
    ['reference/spurs-women/README.md', 'spurs-women'],
    ['reference/photo-gallery/README.md', 'spurs-women'],
    ['.github/workflows/validate-manifest.yml', 'spurs-women'],
    // Fan-site files that sit in shared folders
    ['src/lib/rss.ts', 'spurs-women'],
    ['src/lib/admin-match-payload.ts', 'spurs-women'],
    ['src/lib/image-compression.worker.ts', 'spurs-women'],
    ['src/lib/metadata.ts', 'spurs-women'],
    ['src/lib/utils/paginate.ts', 'spurs-women'],
    ['src/hooks/useSearchPagination.ts', 'spurs-women'],
    ['src/components/SpursWrapper.tsx', 'spurs-women'],
    ['src/types/spurs-women-admin.ts', 'spurs-women'],
    ['src/styles/spurs-theme-layer.css', 'spurs-women'],
    ['src/styles/groundhopper.css', 'spurs-women'],
    ['scripts/import-groundhopper-stadiums.js', 'spurs-women'],
    ['scripts/lib/player-stats-validation.js', 'spurs-women'],
    // Tests are classified like the file they test
    ['src/lib/__tests__/rss-parser-categories.test.ts', 'spurs-women'],
    ['src/lib/utils/__tests__/team-colors.test.ts', 'spurs-women'],
    ['src/components/spurs-women/__tests__/MatchNavigation.test.tsx', 'spurs-women'],
    ['scripts/__tests__/groundhopper-stadium-import.test.js', 'spurs-women'],
    ['src/__tests__/middleware.test.ts', 'spurs-women'],
    ['src/components/__tests__/Button.test.tsx', 'site-wide'],
    ['src/__tests__/csp.test.ts', 'site-wide'],
    ['src/app/__tests__/page.test.tsx', 'core-site (no other bucket matched)'],
    ['scripts/__tests__/detect-code-changes.test.js', 'neutral'],
    // Code both sections run
    ['src/app/layout.tsx', 'site-wide'],
    ['src/app/globals.css', 'site-wide'],
    ['src/styles/variables.css', 'site-wide'],
    ['src/components/Button.tsx', 'site-wide'],
    ['src/components/CookieConsentBanner.tsx', 'site-wide'],
    ['src/lib/utils/date.ts', 'site-wide'],
    ['public/sw.js', 'site-wide'],
    ['tests/accessibility.spec.ts', 'site-wide'],
    // Repo plumbing
    ['CLAUDE.md', 'neutral'],
    ['README.md', 'neutral'],
    ['package.json', 'neutral'],
    ['next.config.ts', 'neutral'],
    ['.github/workflows/ci.yml', 'neutral'],
    ['.github/actions/pr-section-labels/rules.js', 'neutral'],
    ['.claude/settings.json', 'neutral'],
    ['reference/README.md', 'neutral'],
    ['reference/decisions/0007-ci-change-gating-at-job-and-step-level.md', 'neutral'],
    ['scripts/lib/preview-build-filter.js', 'neutral'],
    // The personal site
    ['src/app/about-me/page.tsx', 'core-site (no other bucket matched)'],
    ['src/components/regicide/PlayArea.tsx', 'core-site (no other bucket matched)'],
    ['src/components/Header.tsx', 'core-site (no other bucket matched)'],
    ['src/components/YouTubeEmbed.tsx', 'core-site (no other bucket matched)'],
    ['src/lib/speaking.ts', 'core-site (no other bucket matched)'],
    ['src/styles/about-me.css', 'core-site (no other bucket matched)'],
    ['games/bobbin/src/engine.ts', 'core-site (no other bucket matched)'],
    ['public/img/projects/groundhopper.webp', 'core-site (no other bucket matched)'],
    ['reference/bobbin/README.md', 'core-site (no other bucket matched)'],
    ['tests/home.spec.ts', 'core-site (no other bucket matched)'],
    ['scripts/branded-qr.mjs', 'core-site (no other bucket matched)'],
  ])('%s is %s', (file, bucket) => {
    expect(bucketFor(file).name).toBe(bucket);
  });

  it("doesn't mistake a core-site file whose name starts like a fan-site one", () => {
    // src/lib/site.ts must not match the fan-site `src/lib/(...)` names by prefix.
    expect(bucketFor('src/lib/site.ts').name).toBe('site-wide');
    expect(bucketFor('src/lib/share.ts').name).toBe('core-site (no other bucket matched)');
    expect(bucketFor('src/components/Card.tsx').name).toBe('site-wide');
  });
});

describe('labelsFor', () => {
  it('labels a fan-site-only PR spurs-women', () => {
    expect(labelsFor(['src/lib/data/matches.ts', 'src/lib/data/__tests__/matches.test.ts'])).toEqual([SPURS]);
  });

  it('labels a personal-site-only PR core-site', () => {
    expect(labelsFor(['src/app/about-me/page.tsx'])).toEqual([CORE]);
  });

  it('labels a PR touching both sections with both', () => {
    expect(labelsFor(['src/app/about-me/page.tsx', 'src/lib/data/matches.ts'])).toEqual(BOTH);
  });

  it('labels a change to code both sections run with both', () => {
    expect(labelsFor(['src/components/Button.tsx'])).toEqual(BOTH);
  });

  it("doesn't let docs and config that ride along add the other section", () => {
    expect(labelsFor(['src/lib/data/matches.ts', 'CLAUDE.md', 'package.json', 'reference/README.md'])).toEqual([SPURS]);
    expect(labelsFor(['src/app/about-me/page.tsx', 'README.md'])).toEqual([CORE]);
  });

  it('labels a PR that only changes repo plumbing with both, as its Jira issue would be', () => {
    expect(labelsFor(['package.json', 'package-lock.json'])).toEqual(BOTH);
    expect(labelsFor(['.github/workflows/ci.yml'])).toEqual(BOTH);
  });

  it('adds no labels when it can see no changed files', () => {
    expect(labelsFor([])).toEqual([]);
  });
});

describe('the CLI', () => {
  const run = (input) =>
    execFileSync('node', [RULES], { input, encoding: 'utf8', env: { ...process.env, GITHUB_OUTPUT: '' } });

  it('prints the labels for the files on stdin', () => {
    expect(run('src/lib/data/matches.ts\nsrc/app/about-me/page.tsx\n')).toContain('labels=core-site,spurs-women');
  });

  it('prints empty labels for no input', () => {
    expect(run('')).toMatch(/^labels=$/m);
  });
});
