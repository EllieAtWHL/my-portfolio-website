import { blueskyShareUrl, linkedInShareUrl } from '../share';

describe('share links (WEB-306)', () => {
  const url = 'https://ellieatwhl.co.uk/speaking/feature-flags';

  it('fills in a Bluesky post with the text and URL', () => {
    const href = new URL(blueskyShareUrl('Deploy Today, Release Tomorrow & more', url));
    expect(href.origin + href.pathname).toBe('https://bsky.app/intent/compose');
    expect(href.searchParams.get('text')).toBe(`Deploy Today, Release Tomorrow & more ${url}`);
  });

  it("opens LinkedIn's share dialog for the URL", () => {
    const href = new URL(linkedInShareUrl(url));
    expect(href.origin + href.pathname).toBe('https://www.linkedin.com/sharing/share-offsite/');
    expect(href.searchParams.get('url')).toBe(url);
  });
});
