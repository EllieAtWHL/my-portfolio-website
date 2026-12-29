// Flags on the player share card (WEB-318) are Twemoji images. next/og can
// fetch emoji itself, but a failed fetch there throws and the whole card
// becomes a 500, so the card fetches its flag here instead: with a timeout,
// cached, and leaving the flag off if it can't be had.

// The Twemoji version next/og itself uses.
const TWEMOJI_BASE = 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/';
const FETCH_TIMEOUT_MS = 3000;
// Flags don't change: keep each in the data cache for 30 days.
const REVALIDATE_SECONDS = 30 * 24 * 60 * 60;

/** Twemoji's file name for an emoji: its code points in hex, joined by "-", without FE0F. */
export function twemojiCode(emoji: string): string {
  return Array.from(emoji)
    .map((char) => char.codePointAt(0)!)
    .filter((codePoint) => codePoint !== 0xfe0f)
    .map((codePoint) => codePoint.toString(16))
    .join('-');
}

const flagCache = new Map<string, string>();

/** The flag as an SVG data URI for an <img>, or null if it can't be fetched. */
export async function loadFlagImage(flag: string): Promise<string | null> {
  const cached = flagCache.get(flag);
  if (cached) return cached;
  try {
    const response = await fetch(`${TWEMOJI_BASE}${twemojiCode(flag)}.svg`, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      next: { revalidate: REVALIDATE_SECONDS },
    });
    const svg = response.ok ? await response.text() : '';
    if (!svg.trimStart().startsWith('<svg')) return null;
    const dataUri = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
    flagCache.set(flag, dataUri);
    return dataUri;
  } catch {
    return null;
  }
}
