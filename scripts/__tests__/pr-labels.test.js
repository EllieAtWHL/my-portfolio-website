const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {
  CORE,
  SPURS,
  BUG,
  ENHANCEMENT,
  DOCUMENTATION,
  DEPENDENCIES,
  bucketFor,
  labelsFor,
  isDependencyUpgrade,
  typeLabelsFor,
  allLabelsFor,
} = require('../../.github/actions/pr-labels/rules');

const RULES = path.join(__dirname, '../../.github/actions/pr-labels/rules.js');
const BOTH = [CORE, SPURS];

describe('bucketFor', () => {
  it.each([
    // The fan site's own folders
    ['src/app/spurs-women/matches/[matchId]/page.tsx', 'spurs-women'],
    ['src/components/spurs-women/admin/tables/DataTable.tsx', 'spurs-women'],
    ['src/app/spurs-women/api/admin/matches/route.ts', 'spurs-women'],
    ['src/app/spurs-women/api/news/route.ts', 'spurs-women'],
    ['src/app/spurs-women/api/podcasts/route.ts', 'spurs-women'],
    ['src/app/spurs-women/api/cache/revalidate/route.ts', 'spurs-women'],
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
    ['src/components/ChevronIcon.tsx', 'site-wide'],
    ['src/components/__tests__/ChevronIcon.test.tsx', 'site-wide'],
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
    ['.github/actions/pr-labels/rules.js', 'neutral'],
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

describe('typeLabelsFor: branch names', () => {
  it.each([
    ['bugfix/WEB-1-broken-thing', [BUG]],
    ['hotfix/WEB-1-urgent', [BUG]],
    ['feature/WEB-1-new-page', [ENHANCEMENT]],
    ['refactor/WEB-1-tidy', []],
    ['chore/WEB-1-config', []],
    ['docs-audit-2026-12-28', []],
    // Only a prefix counts, not the word anywhere in the name.
    ['chore/WEB-1-feature-flags', []],
  ])('%s gets %j', (branch, labels) => {
    expect(typeLabelsFor({ files: ['src/app/about-me/page.tsx'], branch })).toEqual(labels);
  });
});

describe('typeLabelsFor: documentation', () => {
  it('labels a PR that only changes docs', () => {
    expect(typeLabelsFor({ files: ['reference/bobbin/README.md', 'CLAUDE.md'] })).toEqual([DOCUMENTATION]);
    expect(typeLabelsFor({ files: ['reference/regicide/RegicideRulesA4.pdf'] })).toEqual([DOCUMENTATION]);
  });

  it("doesn't label a PR that updates docs alongside code", () => {
    expect(typeLabelsFor({ files: ['reference/bobbin/README.md', 'games/bobbin/src/engine.ts'] })).toEqual([]);
  });

  it('adds no labels for no changed files', () => {
    expect(typeLabelsFor({ files: [] })).toEqual([]);
  });
});

describe('isDependencyUpgrade', () => {
  const pkg = (sections) => ({ name: 'site', scripts: { dev: 'next dev' }, ...sections });
  const BEFORE = pkg({
    dependencies: { next: '16.5.0', react: '19.2.0' },
    devDependencies: { jest: '30.0.0' },
    overrides: { jsdom: '29.1.1' },
  });
  const both = ['package.json', 'package-lock.json'];

  it('is an upgrade when an existing dependency changes version', () => {
    const after = pkg({ ...BEFORE, dependencies: { next: '16.6.0', react: '19.2.0' } });
    expect(isDependencyUpgrade(both, BEFORE, after)).toBe(true);
  });

  it('is an upgrade when an existing devDependency changes version', () => {
    const after = pkg({ ...BEFORE, devDependencies: { jest: '30.1.0' } });
    expect(isDependencyUpgrade(both, BEFORE, after)).toBe(true);
  });

  it('is an upgrade when an override is added or changed (a security pin)', () => {
    expect(isDependencyUpgrade(both, BEFORE, { ...BEFORE, overrides: { jsdom: '29.1.1', glob: '11.0.0' } })).toBe(true);
    expect(isDependencyUpgrade(both, BEFORE, { ...BEFORE, overrides: { jsdom: '29.2.0' } })).toBe(true);
  });

  it('is an upgrade when only the lockfile changes (npm audit fix, a transitive bump)', () => {
    expect(isDependencyUpgrade(['package-lock.json'], BEFORE, BEFORE)).toBe(true);
  });

  it('is an upgrade when the lockfile changes alongside a scripts-only package.json change', () => {
    expect(isDependencyUpgrade(both, BEFORE, { ...BEFORE, scripts: { dev: 'next dev --turbo' } })).toBe(true);
  });

  it("isn't an upgrade when a new library is added for a feature", () => {
    const after = { ...BEFORE, dependencies: { ...BEFORE.dependencies, zod: '4.0.0' } };
    expect(isDependencyUpgrade(both, BEFORE, after)).toBe(false);
  });

  it("isn't an upgrade when a library is removed", () => {
    const after = { ...BEFORE, devDependencies: {} };
    expect(isDependencyUpgrade(both, BEFORE, after)).toBe(false);
  });

  it("isn't an upgrade when only scripts change", () => {
    expect(isDependencyUpgrade(['package.json'], BEFORE, { ...BEFORE, scripts: { test: 'jest' } })).toBe(false);
  });

  it("isn't an upgrade when neither file changed", () => {
    expect(isDependencyUpgrade(['src/app/page.tsx'], BEFORE, BEFORE)).toBe(false);
  });

  it('labels the PR dependencies through typeLabelsFor', () => {
    const after = { ...BEFORE, dependencies: { next: '16.6.0', react: '19.2.0' } };
    expect(typeLabelsFor({ files: both, packageBefore: BEFORE, packageAfter: after })).toEqual([DEPENDENCIES]);
  });
});

describe('allLabelsFor', () => {
  it('puts the section labels first, then the type labels', () => {
    expect(allLabelsFor({ files: ['src/lib/data/matches.ts'], branch: 'bugfix/WEB-1-x' })).toEqual([SPURS, BUG]);
  });

  it('labels a docs-only Spurs PR with its section and documentation', () => {
    expect(allLabelsFor({ files: ['reference/spurs-women/README.md'], branch: 'docs/WEB-1-x' })).toEqual([
      SPURS,
      DOCUMENTATION,
    ]);
  });

  it('labels a lockfile-only audit fix as both sections plus dependencies', () => {
    expect(allLabelsFor({ files: ['package-lock.json'], branch: 'chore/WEB-1-audit' })).toEqual([
      CORE,
      SPURS,
      DEPENDENCIES,
    ]);
  });
});

describe('the CLI', () => {
  const run = (input, args = []) =>
    execFileSync('node', [RULES, ...args], { input, encoding: 'utf8', env: { ...process.env, GITHUB_OUTPUT: '' } });

  it('prints the labels for the files on stdin', () => {
    expect(run('src/lib/data/matches.ts\nsrc/app/about-me/page.tsx\n')).toContain('labels=core-site,spurs-women');
  });

  it('prints empty labels for no input', () => {
    expect(run('')).toMatch(/^labels=$/m);
  });

  it('uses the branch and both package.json files', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-labels-'));
    const before = path.join(dir, 'before.json');
    const after = path.join(dir, 'after.json');
    fs.writeFileSync(before, JSON.stringify({ dependencies: { next: '16.5.0' } }));
    fs.writeFileSync(after, JSON.stringify({ dependencies: { next: '16.6.0' } }));
    try {
      const output = run('package.json\npackage-lock.json\n', [
        '--branch=bugfix/WEB-1-x',
        `--package-before=${before}`,
        `--package-after=${after}`,
      ]);
      expect(output).toContain('labels=core-site,spurs-women,bug,dependencies');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('treats a missing or empty package file as no dependencies', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-labels-'));
    const empty = path.join(dir, 'empty.json');
    fs.writeFileSync(empty, '');
    try {
      const output = run('src/app/about-me/page.tsx\n', [`--package-before=${empty}`, '--package-after=/nope.json']);
      expect(output).toMatch(/^labels=core-site$/m);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
