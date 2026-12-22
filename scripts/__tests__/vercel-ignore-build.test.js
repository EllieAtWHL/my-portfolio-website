const { isPreviewIrrelevant, canSkipPreview } = require('../lib/preview-build-filter');
const { decide, BUILD, SKIP } = require('../vercel-ignore-build');

describe('isPreviewIrrelevant', () => {
  it.each([
    'README.md',
    'CLAUDE.md',
    '.claude/skills/css-styling/SKILL.md',
    'reference/spurs-women/cache/README.md',
    'reference/decisions/notes.txt',
    'supabase/migrations/20261222_add_column.sql',
    '.github/workflows/ci.yml',
    '.github/pull_request_template.md',
    'tests/home.spec.ts',
    'tests/spurs-women/matches.spec.ts',
    'src/lib/__tests__/paginate.test.ts',
    'src/lib/trailhead/__tests__/fixtures/data.json',
    'src/components/Button.test.tsx',
    'games/bobbin/src/engine.spec.ts',
    'scripts/validate-manifest.js',
    'scripts/lib/preview-build-filter.js',
    'games/bobbin/scripts/calibrate.ts',
    'jest.config.js',
    'jest.setup.js',
    'playwright.config.ts',
    'stryker.conf.mjs',
    'eslint.config.mjs',
    '.stylelintrc.json',
    'stylelint-rules/no-unlayered-globals.mjs',
    '.claude/settings.json',
    'skills-lock.json',
    '.gitignore',
  ])('treats %s as unable to change the site', (file) => {
    expect(isPreviewIrrelevant(file)).toBe(true);
  });

  it.each([
    'src/app/page.tsx',
    'src/lib/data/matches.ts',
    'src/styles/home.css',
    'public/spurs-women/photo-gallery.manifest.json',
    'public/images/logo.png',
    'games/bobbin/src/main.ts',
    'games/bobbin/vite.config.ts',
    'package.json',
    'package-lock.json',
    'next.config.ts',
    'postcss.config.mjs',
    'tsconfig.json',
    'types/global.d.ts',
    'vercel.json',
    // Near misses for the anchored patterns
    'src/scripts/helper.ts',
    'src/reference/thing.ts',
    'src/tests/helper.ts',
    'src/supabase/client.ts',
    'src/lib/testing.ts',
  ])('treats %s as able to change the site', (file) => {
    expect(isPreviewIrrelevant(file)).toBe(false);
  });
});

describe('canSkipPreview', () => {
  it('skips a mix of irrelevant types', () => {
    expect(canSkipPreview(['README.md', 'supabase/migrations/x.sql', '.github/workflows/ci.yml'])).toBe(true);
  });

  it('builds when any file can change the site', () => {
    expect(canSkipPreview(['supabase/migrations/x.sql', 'src/lib/data/matches.ts'])).toBe(false);
  });

  it('builds when there are no changed files', () => {
    expect(canSkipPreview([])).toBe(false);
  });
});

describe('decide', () => {
  const previewEnv = {
    VERCEL_ENV: 'preview',
    VERCEL_GIT_COMMIT_SHA: 'abc123',
    VERCEL_GIT_REPO_OWNER: 'owner',
    VERCEL_GIT_REPO_SLUG: 'repo',
  };
  const quiet = () => {};

  function fakeGit(changedFiles) {
    return jest.fn((args) => {
      if (args[0] === 'merge-base') return 'base456';
      if (args[0] === 'diff') return changedFiles.join('\n');
      return '';
    });
  }

  it('always builds production without touching git', () => {
    const git = fakeGit(['README.md']);
    expect(decide({ ...previewEnv, VERCEL_ENV: 'production' }, git, quiet)).toBe(BUILD);
    expect(git).not.toHaveBeenCalled();
  });

  it('skips a docs-only branch', () => {
    expect(decide(previewEnv, fakeGit(['README.md', 'reference/x.md']), quiet)).toBe(SKIP);
  });

  it('builds a branch with code changes, whatever its latest commit', () => {
    expect(decide(previewEnv, fakeGit(['src/app/page.tsx', 'README.md']), quiet)).toBe(BUILD);
  });

  it('diffs the whole branch from its merge-base with main, not just the last commit', () => {
    const git = fakeGit(['README.md']);
    decide(previewEnv, git, quiet);
    expect(git).toHaveBeenCalledWith(expect.arrayContaining(['fetch', 'https://github.com/owner/repo.git', 'abc123']));
    expect(git).toHaveBeenCalledWith(['merge-base', 'refs/remotes/ignore-step/main', 'abc123']);
    expect(git).toHaveBeenCalledWith(['diff', '--name-only', '--no-renames', 'base456', 'abc123']);
  });

  it('builds when git fails (e.g. no merge-base within the fetched history)', () => {
    const git = jest.fn((args) => {
      if (args[0] === 'merge-base') throw new Error('fatal: no merge base');
      return '';
    });
    expect(decide(previewEnv, git, quiet)).toBe(BUILD);
  });

  it('builds when the diff is empty', () => {
    expect(decide(previewEnv, fakeGit([]), quiet)).toBe(BUILD);
  });

  it('builds when the Vercel git env vars are missing', () => {
    const git = fakeGit(['README.md']);
    expect(decide({ VERCEL_ENV: 'preview' }, git, quiet)).toBe(BUILD);
    expect(git).not.toHaveBeenCalled();
  });
});
