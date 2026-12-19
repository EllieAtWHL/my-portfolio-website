/**
 * @jest-environment node
 */
import { talkQrResponse, talkQrStaticParams } from '../talk-qr';
import { talksWithPages } from '../speaking';

describe('talk QR routes (WEB-306)', () => {
  it('builds a QR code for every talk with a page', () => {
    expect(talkQrStaticParams()).toEqual(talksWithPages().map(({ slug }) => ({ slug })));
  });

  it('serves the SVG with a download file name', async () => {
    const response = await talkQrResponse('feature-flags', 'svg');
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('image/svg+xml');
    expect(response.headers.get('Content-Disposition')).toBe('inline; filename="ellieatwhl-qr-feature-flags.svg"');
    expect(await response.text()).toMatch(/^<svg /);
  });

  it('serves the PNG', async () => {
    const response = await talkQrResponse('feature-flags', 'png');
    expect(response.headers.get('Content-Type')).toBe('image/png');
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect(Array.from(bytes.slice(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47]);
  });

  it('404s for a talk without a page', async () => {
    expect((await talkQrResponse('not-a-talk', 'svg')).status).toBe(404);
  });
});
