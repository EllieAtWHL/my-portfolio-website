import fs from 'node:fs';
import path from 'node:path';
import { flagIconCode, loadFlagImage } from '../flag';

describe('flagIconCode', () => {
  it('turns a regional-indicator flag into its ISO country code', () => {
    expect(flagIconCode('🇯🇵')).toBe('jp');
    expect(flagIconCode('🇺🇸')).toBe('us');
  });

  it('turns the England, Scotland and Wales tag sequences into flag-icons codes', () => {
    expect(flagIconCode('🏴󠁧󠁢󠁥󠁮󠁧󠁿')).toBe('gb-eng');
    expect(flagIconCode('🏴󠁧󠁢󠁳󠁣󠁴󠁿')).toBe('gb-sct');
    expect(flagIconCode('🏴󠁧󠁢󠁷󠁬󠁳󠁿')).toBe('gb-wls');
  });

  it('returns null for anything that is not a flag', () => {
    expect(flagIconCode('')).toBeNull();
    expect(flagIconCode('JP')).toBeNull();
    expect(flagIconCode('🏴')).toBeNull();
    expect(flagIconCode('\u2764\ufe0f')).toBeNull();
    expect(flagIconCode('🇯')).toBeNull();
  });
});

describe('loadFlagImage', () => {
  const flagFile = (code: string) =>
    fs.readFileSync(path.join(process.cwd(), 'node_modules', 'flag-icons', 'flags', '4x3', `${code}.svg`));

  it('returns the bundled flag-icons SVG as a data URI', async () => {
    expect(await loadFlagImage('🇳🇿')).toBe(`data:image/svg+xml;base64,${flagFile('nz').toString('base64')}`);
  });

  it('has the home nations', async () => {
    expect(await loadFlagImage('🏴󠁧󠁢󠁥󠁮󠁧󠁿')).toBe(`data:image/svg+xml;base64,${flagFile('gb-eng').toString('base64')}`);
    expect(await loadFlagImage('🏴󠁧󠁢󠁷󠁬󠁳󠁿')).not.toBeNull();
  });

  it('gives the same flag the second time, from memory', async () => {
    const first = await loadFlagImage('🇫🇷');
    expect(first).not.toBeNull();
    expect(await loadFlagImage('🇫🇷')).toBe(first);
  });

  it('returns null, rather than failing the card, for a flag the set lacks or a non-flag', async () => {
    // 🇦🇨 (Ascension Island) is a valid emoji with no flag-icons file.
    expect(await loadFlagImage('🇦🇨')).toBeNull();
    expect(await loadFlagImage('not a flag')).toBeNull();
  });
});
