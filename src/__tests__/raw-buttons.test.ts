/**
 * Every button on the site goes through the shared Button component, except
 * the ones listed here. Each has a reason, and each is in reference/BUTTONS.md's
 * exceptions table. A new raw <button> or role="button" fails this test: use
 * Button, or add it here and to that table with its reason (WEB-51).
 */
import fs from 'fs';
import path from 'path';

const SRC = path.join(__dirname, '..');
const BUTTONS_DOC = path.join(__dirname, '../../reference/BUTTONS.md');

// Path (from src/) → how many raw <button> elements or role="button" it renders.
const ALLOWED: Record<string, number> = {
  'components/Button.tsx': 1, // the shared component itself
  'components/TabNavigation.tsx': 1, // shared ARIA tabs
  'components/MenuToggle.tsx': 1, // shared navbar hamburger
  'components/spurs-women/SpursTabButton.tsx': 1, // shared Spurs on/off toggle tab
  'components/regicide/IconButton.tsx': 1, // shared quiet icon trigger
  'components/spurs-women/admin/TabNav.tsx': 1, // admin ARIA tabs
  'components/spurs-women/admin/ColorPicker.tsx': 2, // colour swatches
  'components/spurs-women/admin/CollapsibleFormSection.tsx': 1, // section disclosure row
  'components/spurs-women/LightboxGallery.tsx': 1, // thumbnail tiles
  'components/spurs-women/MediaGallery.tsx': 1, // photo tiles
  'components/spurs-women/filters/CompetitionFilter.tsx': 1, // multi-select trigger
  'components/regicide/Toast.tsx': 1, // the whole toast dismisses
  'components/microbrew/Copper.tsx': 1, // hex-grid board slots
  'components/GoalpostGame.tsx': 1, // role="button" drag-to-shoot ball
};

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sourceFiles(full);
    return entry.name.endsWith('.tsx') ? [full] : [];
  });
}

function rawButtonCount(source: string): number {
  // Drop comments, so prose like "a raw <button>" doesn't count. A line
  // comment needs whitespace before it, so a URL's // is left alone.
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
  const elements = code.match(/<button[\s>]/g) ?? [];
  const roles = code.match(/role=["{']+button["}']/g) ?? [];
  return elements.length + roles.length;
}

const found = Object.fromEntries(
  sourceFiles(SRC)
    .map((file) => [path.relative(SRC, file).split(path.sep).join('/'), rawButtonCount(fs.readFileSync(file, 'utf8'))])
    .filter(([, count]) => (count as number) > 0)
) as Record<string, number>;

describe('raw buttons outside the shared Button', () => {
  it('appear only in the allowed files, as many times as allowed', () => {
    expect(found).toEqual(ALLOWED);
  });

  it('are all listed in reference/BUTTONS.md', () => {
    const doc = fs.readFileSync(BUTTONS_DOC, 'utf8');
    const missing = Object.keys(ALLOWED).filter((file) => !doc.includes(`src/${file}`));
    expect(missing).toEqual([]);
  });
});
