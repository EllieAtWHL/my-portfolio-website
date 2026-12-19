import { talkQrResponse, talkQrStaticParams } from '@/lib/talk-qr';

// The talk page's branded QR code as a SVG (WEB-306), built once per talk.
export const dynamic = 'force-static';
export const dynamicParams = false;
export const generateStaticParams = talkQrStaticParams;

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return talkQrResponse(slug, 'svg');
}
