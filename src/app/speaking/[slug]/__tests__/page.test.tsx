import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { notFound } from 'next/navigation';
import TalkPage, { dynamicParams, generateMetadata, generateStaticParams } from '../page';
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
      { label: 'Docs', href: 'https://example.com/docs' },
    ],
  },
  { date: '2027-03', event: 'Some Conf', title: 'No Slides Yet', slug: 'no-slides' },
  { date: '2026-06', event: 'Other Conf', title: 'Bad Slides', slug: 'bad-slides', slides: 'https://example.com/x' },
  { date: '2025-06', event: 'Old Conf', title: 'No Page' },
];

jest.mock('@/lib/speaking', () => {
  const actual = jest.requireActual('@/lib/speaking');
  return {
    ...actual,
    talksWithPages: () => actual.talksWithPages(FIXTURE_TALKS),
    getTalkBySlug: (slug: string) => actual.getTalkBySlug(slug, FIXTURE_TALKS),
  };
});

const params = (slug: string) => ({ params: Promise.resolve({ slug }) });

describe('Talk page', () => {
  beforeEach(() => allowEmbeds(true));

  it('builds a page for each talk with a slug, and 404s anything else', () => {
    expect(generateStaticParams()).toEqual([
      { slug: 'with-slides' },
      { slug: 'no-slides' },
      { slug: 'bad-slides' },
    ]);
    expect(dynamicParams).toBe(false);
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

    const breadcrumbs = within(screen.getByRole('navigation', { name: 'Breadcrumb' }));
    expect(breadcrumbs.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(breadcrumbs.getByRole('link', { name: 'Projects' })).toHaveAttribute('href', '/projects#speaking');
    expect(breadcrumbs.getByRole('link', { name: 'Speaking & Media' })).toHaveAttribute('href', '/speaking');
    expect(breadcrumbs.getByText('With Slides')).toHaveAttribute('aria-current', 'page');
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
});
