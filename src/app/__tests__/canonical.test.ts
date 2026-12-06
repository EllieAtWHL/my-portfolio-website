import fs from 'fs';
import path from 'path';
import { CORE_SITE_ROUTES } from '../sitemap';

const APP_DIR = path.join(__dirname, '..');

/**
 * The source holding a route's metadata: its page.tsx, or its layout.tsx when
 * the page is a client component (e.g. contact-me).
 */
function metadataSource(route: string): string {
  const dir = path.join(APP_DIR, route === '/' ? '' : route);
  const sources = ['page.tsx', 'layout.tsx']
    .map((file) => path.join(dir, file))
    .filter((file) => fs.existsSync(file))
    .map((file) => fs.readFileSync(file, 'utf8'));
  // Only the metadata part of a page - body copy can mention the domain.
  return sources.map((src) => src.split('export default')[0]).join('\n');
}

// WEB-270: canonicals are set per page (a root-layout canonical would be
// inherited by every page), and URLs are relative so metadataBase resolves
// them. Reads source rather than importing pages, like sitemap.test.ts.
describe('core-site page metadata', () => {
  it.each(CORE_SITE_ROUTES.map((r) => r.path))('%s has a canonical matching its own path', (route) => {
    expect(metadataSource(route)).toContain(`canonical: '${route}'`);
  });

  it.each(CORE_SITE_ROUTES.map((r) => r.path))('%s has no hardcoded site domain in its metadata', (route) => {
    expect(metadataSource(route)).not.toMatch(/['"`]https:\/\/ellieatwhl\.co\.uk/);
  });
});
