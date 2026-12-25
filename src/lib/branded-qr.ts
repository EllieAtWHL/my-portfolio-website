/**
 * Branded EllieAtWHL QR codes (WEB-306): brand-green modules on a white tile,
 * rounded finder patterns, and the EllieAtWHL logo on a green tile in the
 * middle. Used for the talk pages' QR codes (/speaking/<slug>/qr.svg and
 * qr.png) and by `npm run qr -- <url>` for any other link.
 *
 * Kept free of `@/` imports so scripts/branded-qr.mjs can import this file
 * directly with Node's type stripping.
 *
 * Scannability is the priority over style. The modules are soft-cornered
 * squares with no gaps between them: spaced-out rounded dots looked nicer but
 * failed to decode at most sizes when tested. Error correction level H (about
 * 30% recoverable) covers the modules hidden behind the logo. The tile is
 * white because slide backgrounds are often dark, and a QR code needs a light
 * quiet zone around it. __tests__/branded-qr.test.ts decodes the output at
 * several sizes, so check any style change there first.
 */
import fs from 'fs';
import path from 'path';
import QRCode from 'qrcode';

/**
 * Hex copies of brand colours from src/styles/variables.css. The SVG and PNG
 * are standalone files (put on slides), so they can't read CSS variables. A
 * test checks these still match variables.css.
 */
export const QR_COLOURS = {
  /** --brand-primary-darker */
  modules: '#1f3f1f',
  /** --brand-primary-dark: finder rings and the logo tile */
  accent: '#2d5a2d',
  background: '#ffffff',
} as const;

/** Light modules around the code, in modules. The QR spec's minimum is 4. */
const QUIET_ZONE = 4;
/** The logo tile's share of the code's width. Kept small enough for level H to recover. */
const LOGO_FRACTION = 0.26;

export interface BrandedQrOptions {
  /** Width and height of the SVG in pixels (its viewBox is in modules, so it scales cleanly). */
  size?: number;
  /** Show the logo in the middle. Defaults to true. */
  logo?: boolean;
}

let logoDataUri: string | undefined;

/** public/logo.png (white on transparent) as a data URI, so the SVG is self-contained. */
function getLogoDataUri(): string {
  logoDataUri ??= `data:image/png;base64,${fs.readFileSync(path.join(process.cwd(), 'public', 'logo.png')).toString('base64')}`;
  return logoDataUri;
}

/** A finder pattern: a rounded 7x7 ring with a rounded 3x3 centre. */
function finderPattern(x: number, y: number): string {
  const ring =
    `M${x + 1.5} ${y}h4a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-4a1.5 1.5 0 0 1-1.5-1.5v-4a1.5 1.5 0 0 1 1.5-1.5z` +
    `M${x + 1.5} ${y + 1}a0.5 0.5 0 0 0-0.5 0.5v4a0.5 0.5 0 0 0 0.5 0.5h4a0.5 0.5 0 0 0 0.5-0.5v-4a0.5 0.5 0 0 0-0.5-0.5z`;
  return (
    `<path fill-rule="evenodd" fill="${QR_COLOURS.accent}" d="${ring}"/>` +
    `<rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="0.7" fill="${QR_COLOURS.modules}"/>`
  );
}

/** The branded QR code for `url`, as a standalone SVG document. */
export function brandedQrSvg(url: string, { size = 1024, logo = true }: BrandedQrOptions = {}): string {
  const qr = QRCode.create(url, { errorCorrectionLevel: 'H' });
  const n = qr.modules.size;
  const total = n + QUIET_ZONE * 2;

  // An odd-sized, centred logo tile, with a one-module clear margin around it.
  const box = Math.round(n * LOGO_FRACTION) | 1;
  const boxStart = (n - box) / 2;
  const inLogoArea = (x: number, y: number) =>
    logo && x >= boxStart - 1 && x < boxStart + box + 1 && y >= boxStart - 1 && y < boxStart + box + 1;

  const finders: Array<[number, number]> = [
    [0, 0],
    [n - 7, 0],
    [0, n - 7],
  ];
  const inFinder = (x: number, y: number) => finders.some(([fx, fy]) => x >= fx && x < fx + 7 && y >= fy && y < fy + 7);

  const modules: string[] = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!qr.modules.get(y, x) || inFinder(x, y) || inLogoArea(x, y)) continue;
      modules.push(`<rect x="${x + QUIET_ZONE}" y="${y + QUIET_ZONE}" width="1" height="1" rx="0.2"/>`);
    }
  }

  const logoStart = boxStart + QUIET_ZONE;
  const logoTile = logo
    ? `<rect x="${logoStart}" y="${logoStart}" width="${box}" height="${box}" rx="1.2" fill="${QR_COLOURS.accent}"/>` +
      `<image x="${logoStart + box * 0.1}" y="${logoStart + box * 0.1}" width="${box * 0.8}" height="${box * 0.8}" ` +
      `preserveAspectRatio="xMidYMid meet" href="${getLogoDataUri()}"/>`
    : '';

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${size}" height="${size}" role="img">` +
    `<title>QR code</title>` +
    `<rect width="${total}" height="${total}" rx="2" fill="${QR_COLOURS.background}"/>` +
    `<g fill="${QR_COLOURS.modules}">${modules.join('')}</g>` +
    finders.map(([fx, fy]) => finderPattern(fx + QUIET_ZONE, fy + QUIET_ZONE)).join('') +
    logoTile +
    `</svg>`
  );
}

/** The branded QR code for `url` as a PNG, `size` pixels square. */
export async function brandedQrPng(url: string, options: BrandedQrOptions = {}): Promise<Buffer> {
  const { default: sharp } = await import('sharp');
  return sharp(Buffer.from(brandedQrSvg(url, { size: 2048, ...options })))
    .png()
    .toBuffer();
}
