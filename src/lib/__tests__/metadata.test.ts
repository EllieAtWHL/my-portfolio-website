import { generatePageMetadata, generateDefaultMetadata, SPURS_WOMEN_SITE_NAME } from '../metadata';

describe('generatePageMetadata', () => {
  const metadata = generatePageMetadata('Players - Tottenham Hotspur Women', 'The squad', '/spurs-women/players');

  it('returns the title (as absolute, so the root template is skipped) and description', () => {
    expect(metadata.title).toEqual({ absolute: 'Players - Tottenham Hotspur Women' });
    expect(metadata.description).toBe('The squad');
  });

  it('sets the canonical to the page path, relative so metadataBase resolves it (WEB-270)', () => {
    expect(metadata.alternates).toEqual({ canonical: '/spurs-women/players' });
  });

  it('emits OpenGraph title, description, url, type and the unofficial site name', () => {
    expect(metadata.openGraph).toEqual({
      title: 'Players - Tottenham Hotspur Women',
      description: 'The squad',
      url: '/spurs-women/players',
      type: 'website',
      siteName: 'EllieAtWHL · Spurs Women (Unofficial)',
      locale: 'en_GB',
    });
  });

  it('never brands the fan site with Ellie’s name, and says it is unofficial', () => {
    expect(SPURS_WOMEN_SITE_NAME).not.toMatch(/Ellie Matthewman/);
    expect(SPURS_WOMEN_SITE_NAME).toMatch(/Unofficial/);
  });

  it('emits a large-image Twitter card', () => {
    expect(metadata.twitter).toEqual({
      card: 'summary_large_image',
      title: 'Players - Tottenham Hotspur Women',
      description: 'The squad',
    });
  });

  // An images key would override each route's opengraph-image.tsx.
  it('leaves the share image to the opengraph-image files', () => {
    expect(metadata.openGraph).not.toHaveProperty('images');
    expect(metadata.twitter).not.toHaveProperty('images');
  });

  it('gives a not-found result no canonical or og:url', () => {
    const notFound = generatePageMetadata('Match Not Found', 'Not found', null);
    expect(notFound.alternates).toBeUndefined();
    expect(notFound.openGraph).not.toHaveProperty('url');
    expect(notFound.openGraph).toHaveProperty('siteName', SPURS_WOMEN_SITE_NAME);
  });
});

describe('generateDefaultMetadata', () => {
  it('builds a title suffixed with the club name', () => {
    const metadata = generateDefaultMetadata('Fixtures', '/spurs-women/fixtures');
    expect(metadata.title).toEqual({ absolute: 'Fixtures - Tottenham Hotspur Women' });
  });

  it('builds a lowercased description sentence from the page name', () => {
    const metadata = generateDefaultMetadata('Fixtures', '/spurs-women/fixtures');
    expect(metadata.description).toBe('Browse fixtures for Tottenham Hotspur Women FC');
  });

  it('lowercases a mixed-case page name in the description but preserves case in the title', () => {
    const metadata = generateDefaultMetadata('Player Stats', '/spurs-women/player-stats');
    expect(metadata.title).toEqual({ absolute: 'Player Stats - Tottenham Hotspur Women' });
    expect(metadata.description).toBe('Browse player stats for Tottenham Hotspur Women FC');
  });

  it('passes the path through to the canonical, OpenGraph and Twitter tags', () => {
    const metadata = generateDefaultMetadata('Fixtures', '/spurs-women/fixtures');
    expect(metadata.alternates).toEqual({ canonical: '/spurs-women/fixtures' });
    expect(metadata.openGraph).toMatchObject({ url: '/spurs-women/fixtures', siteName: SPURS_WOMEN_SITE_NAME });
    expect(metadata.twitter).toMatchObject({ card: 'summary_large_image' });
  });
});
