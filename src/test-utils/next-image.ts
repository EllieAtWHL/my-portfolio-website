/**
 * The original source of an image rendered by `next/image`, for component tests.
 *
 * `next/image` rewrites an optimised image's `src` through its proxy
 * (`/_next/image?url=...&w=...&q=...`), so asserting on the raw `src` attribute
 * breaks. This returns the proxied `url` param, or the `src` as-is for an
 * unoptimised image (SVGs, or `unoptimized` ones such as animated GIFs).
 */
export function imageSrc(image: HTMLElement): string | null {
  const src = image.getAttribute('src');
  if (!src?.startsWith('/_next/image')) return src;
  return new URL(src, 'http://localhost').searchParams.get('url');
}
