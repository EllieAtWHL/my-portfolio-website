import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { notFound } from 'next/navigation';
import TalkPage, { dynamicParams, generateMetadata, generateStaticParams, revalidate } from '../page';
import type { Talk } from '@/lib/speaking';
import { useCookieConsent } from '@/components/CookieConsentProvider';

jest.mock('@/components/CookieConsentProvider', () => ({
  useCookieConsent: jest.fn(),
}));

const mockUseCookieConsent = useCookieConsent as jest.Mock;
const allowEmbeds = (allowed: boolean) =>
  mockUseCookieConsent.mockReturnValue({
    hasConsent: (category: string) => allowed && category === 'embeds',
    isConsentKnown: true,
    openPreferences: jest.fn(),
  });

jest.mock('@/components/MainSitePage', () => {
  return function MockMainSitePage({ children }: { children: React.ReactNode }) {
    return <div data-testid="main-site-page">{children}</div>;
  };
});

jest.mock('next/navigation', () => ({
  notFound: jest.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
}));

const EMBED = 'https://docs.google.com/presentation/d/e/2PACX-test/pubembed?start=false&loop=false&delayms=3000';

const FIXTURE_TALKS: Talk[] = [
  {
    date: '2027-01-28',
    event: "DevOps Dreamin' 2027",
    location: 'London',
    title: 'With Slides',
    slug: 'with-slides',
    summary: 'A talk about things.',
    coSpeaker: 'A. Colleague',
    slides: EMBED,
    resources: [
      { label: 'Demo repo', href: 'https://github.com/example/demo', description: 'The code from the demo' },
      { label: 'Docs', href: 'https://example.com/docs', group: 'Further reading' },
    ],
  },
  { date: '2027-03', event: 'Some Conf', title: 'No Slides Yet', slug: 'no-slides' },
  { date: '2026-06', event: 'Other Conf', title: 'Bad Slides', slug: 'bad-slides', slides: 'https://example.com/x' },
  { date: '2025-06', event: 'Old Conf', title: 'No Page' },
  // One talk at four events (WEB-308, WEB-314): the newest has no deck yet, the oldest reuses the one before's.
  {
    date: '2025-03',
    event: "Irish Dreamin'",
    location: 'Dublin',
    title: 'Repeated',
    slug: 'repeated',
    link: { href: 'https://www.youtube.com/watch?v=abc', label: 'Recording' },
  },
  {
    date: '2024-12',
    event: "French Touch Dreamin'",
    location: 'Paris',
    title: 'Repeated',
    slug: 'repeated',
    coSpeaker: 'A. Colleague',
    slides: EMBED,
  },
  {
    date: '2024-07',
    event: "London's Calling",
    location: 'London',
    title: 'Repeated (Earlier Title)',
    slug: 'repeated',
    slides: 'https://docs.google.com/presentation/d/e/2PACX-older/pubembed',
    resources: [{ label: 'Demo repo', href: 'https://github.com/example/demo' }],
  },
  // A user group session given with the London's Calling deck (WEB-314), as userGroupTalksAsTalks maps it.
  {
    date: '2024-06',
    event: 'London Developer Group',
    title: 'Repeated (Earlier Title)',
    slug: 'repeated',
    slides: 'https://docs.google.com/presentation/d/e/2PACX-older/pubembed',
  },
];

jest.mock('@/lib/speaking', () => {
  const actual = jest.requireActual('@/lib/speaking');
  return {
    ...actual,
    talksWithPages: () => actual.talksWithPages(FIXTURE_TALKS),
    getTalkPage: (slug: string) => actual.getTalkPage(slug, FIXTURE_TALKS),
  };
});

const params = (slug: string) => ({ params: Promise.resolve({ slug }) });

describe('Talk page', () => {
  beforeEach(() => {
    allowEmbeds(true);
    // Fixed, so the fixtures' upcoming/past split (the slides placeholder) doesn't change as time passes.
    jest.useFakeTimers({ now: new Date('2026-12-19T12:00:00Z') });
  });

  afterEach(() => jest.useRealTimers());

  it('builds a page for each talk with a slug, and 404s anything else', () => {
    expect(generateStaticParams()).toEqual([
      { slug: 'with-slides' },
      { slug: 'no-slides' },
      { slug: 'bad-slides' },
      { slug: 'repeated' },
    ]);
    expect(dynamicParams).toBe(false);
    expect(revalidate).toBe(86400);
  });

  it('renders the talk details, embedded slides and resources', async () => {
    render(await TalkPage(params('with-slides')));

    expect(screen.getByRole('heading', { level: 1, name: 'With Slides' })).toBeInTheDocument();
    expect(screen.getByText(/DevOps Dreamin' 2027 · London/)).toBeInTheDocument();
    expect(screen.getByText('28 January 2027')).toBeInTheDocument();
    expect(screen.getByText(/with A\. Colleague/)).toBeInTheDocument();
    expect(screen.getByText('A talk about things.')).toBeInTheDocument();

    const iframe = screen.getByTitle('Slides: With Slides');
    expect(iframe).toHaveAttribute('src', EMBED);
    expect(iframe).toHaveAttribute('allowfullscreen');
    expect(screen.getByRole('link', { name: 'Open the slides in a new tab' })).toHaveAttribute(
      'href',
      'https://docs.google.com/presentation/d/e/2PACX-test/pub?start=false&loop=false&delayms=3000'
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Resources' })).toBeInTheDocument();
    const repo = screen.getByRole('link', { name: 'Demo repo' });
    expect(repo).toHaveAttribute('href', 'https://github.com/example/demo');
    expect(repo).toHaveAttribute('target', '_blank');
    expect(repo).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByText('The code from the demo')).toBeInTheDocument();
    // Grouped resources go under a subheading; ungrouped ones come first, without one (WEB-310).
    const group = screen.getByRole('heading', { level: 3, name: 'Further reading' });
    expect(within(group.nextElementSibling as HTMLElement).getByRole('link', { name: 'Docs' })).toBeInTheDocument();
    expect(
      within(group.previousElementSibling as HTMLElement).getByRole('link', { name: 'Demo repo' })
    ).toBeInTheDocument();

    const breadcrumbs = within(screen.getByRole('navigation', { name: 'Breadcrumb' }));
    expect(breadcrumbs.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(breadcrumbs.getByRole('link', { name: 'Projects' })).toHaveAttribute('href', '/projects#speaking');
    expect(breadcrumbs.getByRole('link', { name: 'Speaking & Media' })).toHaveAttribute('href', '/speaking');
    expect(breadcrumbs.getByText('With Slides')).toHaveAttribute('aria-current', 'page');
  });

  it('shows a single-event talk in the subtitle, with no events list', async () => {
    render(await TalkPage(params('with-slides')));

    expect(screen.queryByRole('heading', { name: 'Events' })).not.toBeInTheDocument();
    expect(screen.queryByText(/^From /)).not.toBeInTheDocument();
  });

  it('gives a talk given at several events one page listing each event, newest first (WEB-308)', async () => {
    render(await TalkPage(params('repeated')));

    expect(screen.getByRole('heading', { level: 1, name: 'Repeated' })).toBeInTheDocument();
    expect(screen.getByText(/^4 events/)).toHaveTextContent('4 events · June 2024 to March 2025');

    const events = within(
      screen.getByRole('heading', { level: 2, name: 'Events' }).closest('.accent-card') as HTMLElement
    );
    const rows = events.getAllByRole('listitem');
    expect(rows.map((row) => within(row).getByText(/Dreamin'|Calling|Group/).textContent)).toEqual([
      "Irish Dreamin'",
      "French Touch Dreamin'",
      "London's Calling",
      'London Developer Group',
    ]);
    // No event links in the events list: decks are embedded below and event links belong in the resources (WEB-310).
    // (A. Colleague has no profile in CO_SPEAKER_PROFILES, so their name isn't a link either; see CoSpeaker.test.tsx.)
    for (const row of rows) expect(within(row).queryByRole('link')).not.toBeInTheDocument();
    expect(rows[1]).toHaveTextContent('Paris · with A. Colleague');
    // An event given under a different title shows it; the others don't repeat the page's (WEB-310).
    expect(within(rows[2]).getByText('As “Repeated (Earlier Title)”')).toBeInTheDocument();
    expect(within(rows[0]).queryByText(/^As /)).not.toBeInTheDocument();
    expect(within(rows[1]).queryByText(/^As /)).not.toBeInTheDocument();

    // Every event's deck has a tab, newest first, named for the event it's from (WEB-310, WEB-314).
    const tabs = within(screen.getByRole('tablist', { name: 'Slides by event' })).getAllByRole('tab');
    expect(tabs.map((t) => [t.textContent, t.getAttribute('aria-selected')])).toEqual([
      ["French Touch Dreamin' · December 2024", 'true'],
      ["London's Calling · July 2024", 'false'],
    ]);
    // Only the selected deck is embedded, so the page loads one Google Slides iframe rather than every deck.
    const deck = () =>
      screen.getAllByTitle(/^Slides from /).map((d) => [d.getAttribute('title'), d.getAttribute('src')]);
    expect(deck()).toEqual([["Slides from French Touch Dreamin': Repeated", EMBED]]);
    expect(screen.getByRole('link', { name: 'Open the slides in a new tab' })).toHaveAttribute(
      'href',
      'https://docs.google.com/presentation/d/e/2PACX-test/pub?start=false&loop=false&delayms=3000'
    );
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', tabs[0].id);

    // The deck London's Calling shared with a user group is one tab, noting the other event (WEB-314).
    expect(screen.queryByText(/^Also used at/)).not.toBeInTheDocument();
    fireEvent.click(tabs[1]);
    expect(screen.getByText('Also used at London Developer Group, June 2024.')).toBeInTheDocument();
    expect(deck()).toEqual([
      [
        "Slides from London's Calling: Repeated (Earlier Title)",
        'https://docs.google.com/presentation/d/e/2PACX-older/pubembed',
      ],
    ]);
    expect(screen.getByRole('link', { name: 'Open the slides in a new tab' })).toHaveAttribute(
      'href',
      'https://docs.google.com/presentation/d/e/2PACX-older/pub'
    );
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', tabs[1].id);
    // Resources set on an older entry still show.
    const resources = within(
      screen.getByRole('heading', { level: 2, name: 'Resources' }).closest('.accent-card') as HTMLElement
    );
    expect(resources.getByRole('link', { name: 'Demo repo' })).toBeInTheDocument();
    // Ungrouped resources have no subheading.
    expect(resources.queryByRole('heading', { level: 3 })).not.toBeInTheDocument();
    expect(screen.getByAltText('QR code linking to https://ellieatwhl.co.uk/speaking/repeated')).toBeInTheDocument();
  });

  it('says the slides are coming soon, not "after the talk", once every event has happened', async () => {
    render(await TalkPage(params('bad-slides')));

    expect(screen.getByText('The slides will be shared here soon.')).toBeInTheDocument();
  });

  it('builds the new-tab link from an older /embed URL too', async () => {
    FIXTURE_TALKS[1].slides = 'https://docs.google.com/presentation/d/e/2PACX-old/embed';
    try {
      render(await TalkPage(params('no-slides')));
      expect(screen.getByRole('link', { name: 'Open the slides in a new tab' })).toHaveAttribute(
        'href',
        'https://docs.google.com/presentation/d/e/2PACX-old/pub'
      );
    } finally {
      delete FIXTURE_TALKS[1].slides;
    }
  });

  it('shows a link to the slides instead of the embed until embedded content is allowed', async () => {
    allowEmbeds(false);
    render(await TalkPage(params('with-slides')));

    expect(screen.queryByTitle('Slides: With Slides')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View the slides on Google Slides' })).toHaveAttribute(
      'href',
      'https://docs.google.com/presentation/d/e/2PACX-test/pub?start=false&loop=false&delayms=3000'
    );
    expect(screen.getByText(/Google Slides sets cookies/)).toBeInTheDocument();
  });

  it('shows a placeholder before the slides are added, and no empty resources section', async () => {
    render(await TalkPage(params('no-slides')));

    expect(screen.getByText('The slides will be shared here after the talk.')).toBeInTheDocument();
    expect(screen.queryByTitle(/^Slides:/)).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Resources' })).not.toBeInTheDocument();
  });

  it('never embeds a slides URL that is not a Google Slides published embed', async () => {
    render(await TalkPage(params('bad-slides')));

    expect(screen.queryByTitle(/^Slides:/)).not.toBeInTheDocument();
  });

  it('offers share links and the branded QR code for the talk (WEB-306)', async () => {
    render(await TalkPage(params('with-slides')));

    expect(screen.getByRole('heading', { level: 2, name: 'Share this talk' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute(
      'href',
      `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent('https://ellieatwhl.co.uk/speaking/with-slides')}`
    );
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument();

    expect(screen.getByAltText('QR code linking to https://ellieatwhl.co.uk/speaking/with-slides')).toHaveAttribute(
      'src',
      '/speaking/with-slides/qr.svg'
    );
    expect(screen.getByRole('link', { name: 'SVG' })).toHaveAttribute('download', 'ellieatwhl-qr-with-slides.svg');
    expect(screen.getByRole('link', { name: 'PNG' })).toHaveAttribute('href', '/speaking/with-slides/qr.png');
  });

  it('calls notFound for an unknown slug', async () => {
    await expect(TalkPage(params('no-page'))).rejects.toThrow('NEXT_NOT_FOUND');
    expect(notFound).toHaveBeenCalled();
  });

  it('sets a canonical and relative metadata URLs for the talk', async () => {
    const metadata = await generateMetadata(params('with-slides'));

    expect(metadata.alternates?.canonical).toBe('/speaking/with-slides');
    expect(metadata.title).toBe('With Slides');
    expect(metadata.description).toBe('A talk about things.');
    expect(metadata.openGraph).toMatchObject({ url: '/speaking/with-slides', title: 'With Slides | Ellie Matthewman' });
  });

  it('falls back to a generated description when the talk has no summary', async () => {
    const metadata = await generateMetadata(params('no-slides'));

    expect(metadata.description).toBe(
      'Slides and resources for "No Slides Yet", Ellie Matthewman\'s talk at Some Conf.'
    );
  });

  it('names every event in the generated description of a repeated talk', async () => {
    const metadata = await generateMetadata(params('repeated'));

    expect(metadata.description).toBe(
      "Slides and resources for \"Repeated\", Ellie Matthewman's talk at Irish Dreamin', French Touch Dreamin', London's Calling and London Developer Group."
    );
  });
});
