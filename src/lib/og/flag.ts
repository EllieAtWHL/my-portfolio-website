import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

// Flags on the player share card (WEB-318, WEB-387). next/og can't draw a
// flag emoji: its fonts have no flag glyphs and it can't read colour emoji
// fonts. So the card shows the flag as an image, from the MIT-licensed
// flag-icons package, read from disk: no network fetch and no attribution
// on the site needed (Twemoji's CC-BY graphics would need one).

// Written out with only the file name variable, so the build traces just
// this folder (a fully variable path traces the whole project).
const FLAGS_DIR = join(process.cwd(), 'node_modules', 'flag-icons', 'flags', '4x3');

const REGIONAL_INDICATOR_A = 0x1f1e6;
const TAG_A = 0xe0061;
const BLACK_FLAG = 0x1f3f4;
const CANCEL_TAG = 0xe007f;

/**
 * flag-icons' file name for a flag emoji: the ISO country code for a
 * two-letter flag ("🇯🇵" → "jp"), or e.g. "gb-eng" for the England, Scotland
 * and Wales tag sequences. Null for anything that isn't a flag.
 */
export function flagIconCode(emoji: string): string | null {
  const codePoints = Array.from(emoji, (char) => char.codePointAt(0)!);
  const letter = (codePoint: number, base: number) => String.fromCharCode(0x61 + codePoint - base);

  if (
    codePoints.length === 2 &&
    codePoints.every((cp) => cp >= REGIONAL_INDICATOR_A && cp < REGIONAL_INDICATOR_A + 26)
  ) {
    return codePoints.map((cp) => letter(cp, REGIONAL_INDICATOR_A)).join('');
  }

  // 🏴 + tag letters + cancel tag, e.g. 🏴 g b e n g ␡ for England.
  const tags = codePoints.slice(1, -1);
  if (
    codePoints[0] === BLACK_FLAG &&
    codePoints.at(-1) === CANCEL_TAG &&
    tags.length === 5 &&
    tags.every((cp) => cp >= TAG_A && cp < TAG_A + 26)
  ) {
    const region = tags.map((cp) => letter(cp, TAG_A)).join('');
    return `${region.slice(0, 2)}-${region.slice(2)}`;
  }
  return null;
}

const flagCache = new Map<string, string>();

/** The flag as an SVG data URI for an <img>, or null if there's no such flag. */
export async function loadFlagImage(flag: string): Promise<string | null> {
  const code = flagIconCode(flag);
  if (!code) return null;
  const cached = flagCache.get(code);
  if (cached) return cached;
  try {
    const svg = await readFile(join(FLAGS_DIR, `${code}.svg`));
    const dataUri = `data:image/svg+xml;base64,${svg.toString('base64')}`;
    flagCache.set(code, dataUri);
    return dataUri;
  } catch {
    return null;
  }
}
