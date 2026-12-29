import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ReactElement } from 'react';
import { ImageResponse } from 'next/og';
import { CARD_FONT_FAMILY, CARD_SIZE, TitleCard, type TitleCardData } from './cards';

// Shared by every Spurs Women opengraph-image.tsx (WEB-318).

export const CARD_CONTENT_TYPE = 'image/png';

// The site's own font, from the @fontsource/nokora package Bobbin already
// uses: ImageResponse can't read woff2, so the woff files. Nokora's Latin
// subset has no Latin Extended letters (the ō in Tōko Koga), so next/og's
// own Geist comes last as a per-letter fallback. Each path is written out in
// full so the build traces just these files: a path built from a variable
// makes it trace (and deploy) the whole project.
type CardFont = { name: string; data: Buffer; weight: 400 | 700 | 900; style: 'normal' };

let fontsPromise: Promise<CardFont[]> | null = null;

function loadFonts(): Promise<CardFont[]> {
  fontsPromise ??= Promise.all([
    readFile(join(process.cwd(), 'node_modules/@fontsource/nokora/files/nokora-latin-400-normal.woff')),
    readFile(join(process.cwd(), 'node_modules/@fontsource/nokora/files/nokora-latin-700-normal.woff')),
    readFile(join(process.cwd(), 'node_modules/@fontsource/nokora/files/nokora-latin-900-normal.woff')),
    readFile(join(process.cwd(), 'node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf')),
  ]).then(
    ([regular, bold, black, fallback]): CardFont[] => [
      { name: CARD_FONT_FAMILY, data: regular, weight: 400, style: 'normal' },
      { name: CARD_FONT_FAMILY, data: bold, weight: 700, style: 'normal' },
      { name: CARD_FONT_FAMILY, data: black, weight: 900, style: 'normal' },
      { name: 'Geist', data: fallback, weight: 400, style: 'normal' },
    ],
    (error) => {
      // Don't cache a failed read: the next request tries again.
      fontsPromise = null;
      throw error;
    }
  );
  return fontsPromise;
}

export async function renderCard(card: ReactElement): Promise<ImageResponse> {
  return new ImageResponse(card, { ...CARD_SIZE, fonts: await loadFonts() });
}

export function renderTitleCard(card: TitleCardData): Promise<ImageResponse> {
  return renderCard(<TitleCard card={card} />);
}
