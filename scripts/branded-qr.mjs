#!/usr/bin/env node
/**
 * Make a branded EllieAtWHL QR code for any URL (WEB-306), using the same
 * generator as the talk pages' QR codes (src/lib/branded-qr.ts).
 *
 *   npm run qr -- <url> [--name <file-name>] [--out <dir>] [--no-logo]
 *
 * Writes <name>.svg and <name>.png (2048px) to qr-codes/ (gitignored) by
 * default. <name> defaults to ellieatwhl-qr-<last part of the URL's path>.
 * Before writing, it decodes the PNG at several sizes and stops if any of them
 * don't read back as the URL. Very long URLs make denser codes, so shorten
 * those first.
 *
 * Talk pages don't need this: each one already serves its own QR code at
 * /speaking/<slug>/qr.svg and qr.png.
 *
 * Needs Node 22.18+ (imports the TypeScript generator via type stripping).
 */
import fs from 'fs';
import path from 'path';
import jsQR from 'jsqr';
import sharp from 'sharp';
import { brandedQrPng, brandedQrSvg } from '../src/lib/branded-qr.ts';

const DECODE_SIZES = [150, 300, 600, 1200, 2400];

function parseArgs(argv) {
  const args = { url: undefined, name: undefined, out: 'qr-codes', logo: true };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--name') args.name = argv[++i];
    else if (arg === '--out') args.out = argv[++i];
    else if (arg === '--no-logo') args.logo = false;
    else if (arg === '--help' || arg === '-h') args.help = true;
    else if (!args.url) args.url = arg;
    else throw new Error(`Unexpected argument: ${arg}`);
  }
  return args;
}

function defaultName(url) {
  const last = new URL(url).pathname.split('/').filter(Boolean).pop();
  const slug = (last ?? new URL(url).hostname)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `ellieatwhl-qr-${slug || 'link'}`;
}

async function decodesAt(svg, size) {
  const { data, info } = await sharp(Buffer.from(svg), { density: 72 })
    .resize(size, size)
    .flatten({ background: '#ffffff' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.url) {
    console.log('Usage: npm run qr -- <url> [--name <file-name>] [--out <dir>] [--no-logo]');
    process.exit(args.help ? 0 : 1);
  }
  try {
    new URL(args.url);
  } catch {
    throw new Error(`Not a valid URL: ${args.url} (include the https://)`);
  }

  const svg = brandedQrSvg(args.url, { logo: args.logo });
  const failed = [];
  for (const size of DECODE_SIZES) {
    if ((await decodesAt(svg, size)) !== args.url) failed.push(size);
  }
  if (failed.length) {
    throw new Error(`The QR code didn't decode at ${failed.join(', ')}px, so nothing was written. Try a shorter URL.`);
  }

  const name = args.name ?? defaultName(args.url);
  fs.mkdirSync(args.out, { recursive: true });
  const svgPath = path.join(args.out, `${name}.svg`);
  const pngPath = path.join(args.out, `${name}.png`);
  fs.writeFileSync(svgPath, svg);
  fs.writeFileSync(pngPath, await brandedQrPng(args.url, { logo: args.logo }));
  console.log(`Decoded at ${DECODE_SIZES.join(', ')}px. Wrote:\n  ${svgPath}\n  ${pngPath}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
