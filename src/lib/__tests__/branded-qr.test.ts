/**
 * @jest-environment node
 */
import fs from 'fs';
import path from 'path';
import jsQR from 'jsqr';
import sharp from 'sharp';
import { QR_COLOURS, brandedQrPng, brandedQrSvg } from '../branded-qr';

const TALK_URL = 'https://ellieatwhl.co.uk/speaking/feature-flags';
// Long enough for a version 7+ code, which has an alignment pattern in the middle, under the logo.
const LONG_URL =
  'https://www.devopsdreamin.com/london-2027/agenda/sessions/deploy-today-release-tomorrow-feature-flags-in-salesforce?utm_source=slides';
const SIZES = [150, 300, 600, 1200, 2400];

async function decode(svg: string, size: number): Promise<string | undefined> {
  const { data, info } = await sharp(Buffer.from(svg), { density: 72 })
    .resize(size, size)
    .flatten({ background: '#ffffff' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data;
}

describe('brandedQrSvg (WEB-306)', () => {
  it.each(SIZES)('decodes back to the URL at %ipx', async (size) => {
    expect(await decode(brandedQrSvg(TALK_URL), size)).toBe(TALK_URL);
  });

  it.each([300, 1200])('decodes a long URL at %ipx, despite the logo', async (size) => {
    expect(await decode(brandedQrSvg(LONG_URL), size)).toBe(LONG_URL);
  });

  it('decodes without the logo too', async () => {
    const svg = brandedQrSvg(TALK_URL, { logo: false });
    expect(svg).not.toContain('<image');
    expect(await decode(svg, 600)).toBe(TALK_URL);
  });

  it('is a self-contained SVG with the logo embedded', () => {
    const svg = brandedQrSvg(TALK_URL, { size: 512 });
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    expect(svg).toContain('width="512" height="512"');
    const logo = fs.readFileSync(path.join(process.cwd(), 'public', 'logo.png')).toString('base64');
    expect(svg).toContain(`href="data:image/png;base64,${logo}"`);
    expect(svg).not.toMatch(/href="(?!data:)/);
  });

  it('uses the brand colours from variables.css', () => {
    const css = fs.readFileSync(path.join(process.cwd(), 'src', 'styles', 'variables.css'), 'utf8');
    const variable = (name: string) => css.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1]?.toLowerCase();
    expect(QR_COLOURS.modules).toBe(variable('--brand-primary-darker'));
    expect(QR_COLOURS.accent).toBe(variable('--brand-primary-dark'));
    expect(QR_COLOURS.background).toBe(variable('--bg-white'));
  });
});

describe('brandedQrPng (WEB-306)', () => {
  it('renders a 2048px PNG by default, or the size asked for', async () => {
    expect(await sharp(await brandedQrPng(TALK_URL)).metadata()).toMatchObject({
      format: 'png',
      width: 2048,
      height: 2048,
    });
    expect(await sharp(await brandedQrPng(TALK_URL, { size: 512 })).metadata()).toMatchObject({ width: 512 });
  });
});
