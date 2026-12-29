import { Metadata } from 'next';

// Spurs Women only. Titles are `absolute` so the root layout's
// "%s | Ellie Matthewman" template (WEB-238) never brands fan-site pages -
// spurs-women/layout.tsx's own template can't cover spurs-women/page.tsx,
// because a layout's template only applies to child segments.

/**
 * og:site_name for every Spurs Women page (WEB-318). Never "Ellie Matthewman",
 * and it says up front that this is an unofficial fan site.
 */
export const SPURS_WOMEN_SITE_NAME = 'EllieAtWHL · Spurs Women (Unofficial)';

/**
 * A Spurs Women page's metadata: title, description, canonical, OpenGraph and
 * Twitter card (WEB-318). `path` is the page's own path, relative (WEB-270:
 * `metadataBase` in the root layout resolves it), or null for a not-found
 * result, which gets no canonical or og:url.
 *
 * The share image isn't set here: each route's `opengraph-image.tsx` adds it,
 * and an `images` key here would override that file.
 */
export function generatePageMetadata(title: string, description: string, path: string | null): Metadata {
  return {
    title: { absolute: title },
    description,
    ...(path && { alternates: { canonical: path } }),
    openGraph: {
      title,
      description,
      ...(path && { url: path }),
      type: 'website',
      siteName: SPURS_WOMEN_SITE_NAME,
      locale: 'en_GB',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

/**
 * Helper function to generate metadata with default values
 */
export function generateDefaultMetadata(pageName: string, path: string | null): Metadata {
  return generatePageMetadata(
    `${pageName} - Tottenham Hotspur Women`,
    `Browse ${pageName.toLowerCase()} for Tottenham Hotspur Women FC`,
    path
  );
}
