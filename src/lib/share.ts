/**
 * Share links (WEB-306). These are plain links to each service's own compose
 * page, not embedded widgets, so nothing loads from Bluesky or LinkedIn (and
 * no cookies are set) unless the visitor clicks one.
 */

/** Opens Bluesky's compose box with `text` and `url` filled in. */
export function blueskyShareUrl(text: string, url: string): string {
  return `https://bsky.app/intent/compose?text=${encodeURIComponent(`${text} ${url}`)}`;
}

/** Opens LinkedIn's share dialog for `url`. LinkedIn takes the title and image from the page's Open Graph tags. */
export function linkedInShareUrl(url: string): string {
  return `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
}
