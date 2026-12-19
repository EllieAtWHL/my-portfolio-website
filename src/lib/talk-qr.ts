import { brandedQrPng, brandedQrSvg } from '@/lib/branded-qr';
import { getTalkBySlug, talkQrFileName, talkUrl, talksWithPages } from '@/lib/speaking';

/**
 * Shared by the /speaking/<slug>/qr.svg and qr.png route handlers (WEB-306):
 * each talk page's branded QR code, generated once at build time.
 */

export function talkQrStaticParams(): Array<{ slug: string }> {
  return talksWithPages().map(({ slug }) => ({ slug }));
}

const CONTENT_TYPES = { svg: 'image/svg+xml', png: 'image/png' } as const;

export async function talkQrResponse(slug: string, format: 'svg' | 'png'): Promise<Response> {
  if (!getTalkBySlug(slug)) return new Response('Not found', { status: 404 });

  const url = talkUrl(slug);
  const body = format === 'svg' ? brandedQrSvg(url) : new Uint8Array(await brandedQrPng(url));
  return new Response(body, {
    headers: {
      'Content-Type': CONTENT_TYPES[format],
      // inline so it still shows in an <img>; the filename is used if it's saved.
      'Content-Disposition': `inline; filename="${talkQrFileName(slug, format)}"`,
    },
  });
}
