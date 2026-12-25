const {
  JOBS,
  RULES,
  ruleFor,
  jobsToRun,
  jobsToRunForPush,
} = require('../../.github/actions/detect-code-changes/rules');

const NONE = { lint: false, typecheck: false, test: false, build: false, e2e: false };
const ALL = { lint: true, typecheck: true, test: true, build: true, e2e: true };
const only = (...jobs) => ({ ...NONE, ...Object.fromEntries(jobs.map((job) => [job, true])) });

// One row per row of WEB-341's matrix.
describe('jobsToRun for a single changed file', () => {
  it.each([
    // Site code
    ['src/app/page.tsx', ALL],
    ['src/lib/data/matches.ts', ALL],
    ['src/styles/spurs-theme.css', ALL],
    ['src/test-utils/render.tsx', ALL],
    ['public/images/hero.jpg', ALL],
    ['games/bobbin/src/engine.ts', ALL],
    ['games/bobbin/scripts/calibrate.ts', ALL],
    ['games/bobbin/vite.config.ts', ALL],
    ['package.json', ALL],
    ['package-lock.json', ALL],
    ['next.config.ts', ALL],
    ['tsconfig.json', ALL],
    ['types/globals.d.ts', ALL],
    ['postcss.config.mjs', ALL],
    // CI itself
    ['.github/workflows/ci.yml', ALL],
    ['.github/actions/detect-code-changes/action.yml', ALL],
    ['.github/actions/detect-code-changes/rules.js', ALL],
    // Jest tests, including Bobbin's and *.spec.* outside tests/
    ['src/lib/__tests__/paginate.test.ts', only('lint', 'typecheck', 'test')],
    ['src/lib/trailhead/__tests__/fixtures/data.json', only('lint', 'typecheck', 'test')],
    ['src/components/Button.test.tsx', only('lint', 'typecheck', 'test')],
    ['games/bobbin/src/__tests__/engine.test.ts', only('lint', 'typecheck', 'test')],
    ['games/bobbin/src/engine.spec.ts', only('lint', 'typecheck', 'test')],
    ['scripts/__tests__/vercel-ignore-build.test.js', only('lint', 'typecheck', 'test')],
    // Jest config
    ['jest.config.js', only('lint', 'test')],
    ['jest.setup.js', only('lint', 'test')],
    // Playwright specs and config
    ['tests/home.spec.ts', only('lint', 'typecheck', 'e2e')],
    ['tests/spurs-women/matches.spec.ts', only('lint', 'typecheck', 'e2e')],
    ['tests/fixtures/helpers.ts', only('lint', 'typecheck', 'e2e')],
    ['playwright.config.ts', only('lint', 'typecheck', 'e2e')],
    // Scripts
    ['scripts/validate-manifest.js', only('lint', 'typecheck', 'test')],
    ['scripts/lib/preview-build-filter.js', only('lint', 'typecheck', 'test')],
    // Lint and format config, plus vercel.json, which only Prettier reads
    ['eslint.config.mjs', only('lint')],
    ['.prettierrc.json', only('lint')],
    ['.prettierignore', only('lint')],
    ['vercel.json', only('lint')],
    ['.stylelintrc.json', only('lint')],
    ['stylelint-rules/no-unlayered-globals.mjs', only('lint')],
    ['stryker.conf.mjs', only('lint')],
    // Not read by CI
    ['supabase/migrations/20261222_add_column.sql', NONE],
    ['supabase/config.toml', NONE],
    ['.claude/settings.json', NONE],
    ['skills-lock.json', NONE],
    // Today's exemptions
    ['README.md', NONE],
    ['CLAUDE.md', NONE],
    ['NOTES.MD', NONE],
    ['src/components/README.md', NONE],
    ['tests/README.md', NONE],
    ['.github/pull_request_template.md', NONE],
    ['reference/decisions/notes.txt', NONE],
    ['public/spurs-women/photo-gallery.manifest.json', NONE],
    ['.gitignore', NONE],
    ['.git-blame-ignore-revs', NONE],
  ])('%s', (file, expected) => {
    expect(jobsToRun([file])).toEqual(expected);
  });
});

describe('unclassified paths', () => {
  it.each(['Dockerfile', 'some-new-tool.config.js', 'docs/guide.txt', 'src.ts', 'public-old/x.png'])(
    '%s runs everything',
    (file) => {
      expect(ruleFor(file).name).toMatch(/unclassified/);
      expect(jobsToRun([file])).toEqual(ALL);
    }
  );
});

describe('jobsToRun for several files', () => {
  it('runs the union of every file’s jobs', () => {
    expect(jobsToRun(['tests/home.spec.ts', 'jest.config.js'])).toEqual(only('lint', 'typecheck', 'test', 'e2e'));
  });

  it('runs nothing for a docs and migrations PR', () => {
    expect(jobsToRun(['README.md', 'supabase/migrations/1.sql'])).toEqual(NONE);
  });

  it('runs everything when any file is site code', () => {
    expect(jobsToRun(['README.md', 'src/lib/__tests__/a.test.ts', 'src/lib/a.ts'])).toEqual(ALL);
  });

  it('runs everything for an empty list', () => {
    expect(jobsToRun([])).toEqual(ALL);
  });
});

describe('jobsToRunForPush', () => {
  it.each([
    [['README.md', 'reference/x.md'], NONE],
    [['public/spurs-women/photo-gallery.manifest.json'], NONE],
    [['.gitignore'], NONE],
    [['.git-blame-ignore-revs'], NONE],
    // Anything else runs everything, even where the PR rules would skip jobs.
    [['tests/home.spec.ts'], ALL],
    [['supabase/migrations/1.sql'], ALL],
    [['vercel.json', 'README.md'], ALL],
    [['eslint.config.mjs'], ALL],
    [['Dockerfile'], ALL],
    [[], ALL],
  ])('%j', (files, expected) => {
    expect(jobsToRunForPush(files)).toEqual(expected);
  });
});

describe('the rules table', () => {
  it('only names real jobs', () => {
    for (const rule of RULES) {
      for (const job of rule.jobs) expect(JOBS).toContain(job);
    }
  });
});
