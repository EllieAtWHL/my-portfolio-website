import fs from 'fs';
import path from 'path';
import type { Metadata } from 'next';
import { CORE_SITE_ROUTES } from '../sitemap';

const APP_DIR = path.join(__dirname, '..');

/**
 * A route's exported metadata: from its page.tsx, or its own layout.tsx when
 * the page is a client component and can't export metadata (e.g. contact-me).
 * Imports the real modules, so a commented-out or mis-nested canonical fails.
 */
function routeMetadata(route: string): Metadata {
  const dir = path.join(APP_DIR, route === '/' ? '' : route);
  const page = jest.requireActual(path.join(dir, 'page.tsx')) as { metadata?: Metadata };
  if (page.metadata) return page.metadata;
  // Never the root layout: its metadata is inherited by every page.
  const layoutFile = path.join(dir, 'layout.tsx');
  if (route !== '/' && fs.existsSync(layoutFile)) {
    return (jest.requireActual(layoutFile) as { metadata: Metadata }).metadata;
  }
  throw new Error(`No metadata export found for ${route}`);
}

function metadataUrls(metadata: Metadata): string[] {
  const og = metadata.openGraph as { url?: unknown; images?: unknown } | undefined;
  const twitter = metadata.twitter as { images?: unknown } | undefined;
  const images = [og?.images, twitter?.images].flat().filter(Boolean);
  return [og?.url, ...images.map((image) => (typeof image === 'object' ? (image as { url: unknown }).url : image))]
    .filter((url) => url !== undefined)
    .map(String);
}

const ROUTES = CORE_SITE_ROUTES.map((r) => r.path);

// WEB-270: canonicals are set per page, and metadata URLs are relative so
// `metadataBase` (root layout) resolves them against SITE_URL.
describe('core-site page metadata', () => {
  it.each(ROUTES)('%s has a canonical matching its own path', (route) => {
    expect(routeMetadata(route).alternates?.canonical).toBe(route);
  });

  it.each(ROUTES)('%s uses relative metadata URLs, not the full site domain', (route) => {
    const absolute = metadataUrls(routeMetadata(route)).filter((url) => /^https?:\/\//.test(url));
    expect(absolute).toEqual([]);
  });

  // A root-layout canonical would be inherited by every page that doesn't set
  // its own, pointing them all at the home page.
  // Read as source: the root layout pulls in next/font, which Jest can't load.
  it('root layout sets no canonical', () => {
    const source = fs.readFileSync(path.join(APP_DIR, 'layout.tsx'), 'utf8');
    expect(source).not.toMatch(/canonical\s*:/);
  });
});
