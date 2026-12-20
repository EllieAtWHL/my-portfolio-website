import React from 'react';
import { render, screen, within } from '@testing-library/react';
import Speaking, { metadata } from '../page';
import { FEATURED_IN, TALKS, splitTalks, talksWithPages } from '@/lib/speaking';

jest.mock('@/components/MainSitePage', () => {
  return function MockMainSitePage({ children }: { children: React.ReactNode }) {
    return <div data-testid="main-site-page">{children}</div>;
  };
});

describe('Speaking & Media page', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-06T12:00:00Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders the heading and every section', () => {
    render(<Speaking />);

    expect(screen.getByRole('heading', { level: 1, name: 'Speaking & Media' })).toBeInTheDocument();
    for (const name of [
      'Upcoming Talks',
      'Conference Talks & Panels',
      'User Groups',
      'Featured In',
      'Videos & Podcasts',
      'Articles',
    ]) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument();
    }
  });

  it('lists upcoming talks separately from past ones', () => {
    render(<Speaking />);

    const upcoming = screen.getByRole('heading', { name: 'Upcoming Talks' }).parentElement!;
    expect(
      within(upcoming).getByText('Deploy Today, Release Tomorrow: Feature Flags in Salesforce')
    ).toBeInTheDocument();
    expect(within(upcoming).queryByText('Seeing Clearly: Introduction to Observability')).not.toBeInTheDocument();

    const pastCount = splitTalks(TALKS, new Date('2026-12-06T12:00:00Z')).past.length;
    const past = screen.getByRole('heading', { name: 'Conference Talks & Panels' }).parentElement!;
    expect(within(past).getAllByRole('listitem')).toHaveLength(pastCount);
  });

  it('opens every external link in a new tab safely', () => {
    const { container } = render(<Speaking />);
    const external = Array.from(container.querySelectorAll('a')).filter((a) =>
      a.getAttribute('href')?.startsWith('http')
    );

    expect(external.length).toBeGreaterThan(0);
    for (const link of external) {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });

  // Ellie is quoted in these, she didn't write them.
  it('describes Salesforce Ben pieces as expert input, not authorship', () => {
    render(<Speaking />);

    expect(screen.getByText(/Salesforce Ben asked me for expert input and quotes/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: FEATURED_IN[0].title })).toHaveAttribute('href', FEATURED_IN[0].href);
  });

  // The Projects page's Speaking & Media card links to these anchors.
  it('gives each section heading an anchor id', () => {
    render(<Speaking />);

    for (const [name, id] of [
      ['Upcoming Talks', 'upcoming'],
      ['Conference Talks & Panels', 'conference-talks'],
      ['User Groups', 'user-groups'],
      ['Featured In', 'featured-in'],
      ['Videos & Podcasts', 'videos-and-podcasts'],
      ['Articles', 'articles'],
    ]) {
      expect(screen.getByRole('heading', { level: 2, name })).toHaveAttribute('id', id);
    }
  });

  it('links to the Lightning Rollout series on this site', () => {
    render(<Speaking />);

    expect(screen.getByRole('link', { name: 'Lightning Rollout' })).toHaveAttribute(
      'href',
      '/salesforce/lightning-rollout'
    );
  });

  it('links each talk that has its own page to it, every event of a repeated talk to the same page (WEB-304, WEB-308)', () => {
    render(<Speaking />);

    for (const { slug, deliveries } of talksWithPages()) {
      // Each event links under the title it was given with, which can differ between events (WEB-310).
      for (const title of new Set(deliveries.map((d) => d.title))) {
        const links = screen.getAllByRole('link', { name: title });
        expect(links).toHaveLength(deliveries.filter((d) => d.title === title).length);
        for (const link of links) expect(link).toHaveAttribute('href', `/speaking/${slug}`);
      }
    }
  });

  it("leaves out the event link for a talk with its own page, which lists it among its resources (WEB-310)", () => {
    // Talks without a page keep theirs. Every linked talk in the real data has a page now (WEB-316), so add one.
    const linked = {
      date: '2020-01',
      event: 'Example Conference',
      title: 'A Talk Without a Page',
      link: { href: 'https://example.com/recording', label: 'Recording' },
    };
    TALKS.push(linked);
    try {
      render(<Speaking />);

      for (const { deliveries } of talksWithPages()) {
        for (const { link } of deliveries) {
          if (link) expect(document.querySelector(`a[href="${link.href}"]`)).toBeNull();
        }
      }
      expect(document.querySelector(`a[href="${linked.link.href}"]`)).not.toBeNull();
    } finally {
      TALKS.pop();
    }
  });

  it('shows where Speaking & Media sits: under Projects (WEB-306)', () => {
    render(<Speaking />);
    const breadcrumbs = within(screen.getByRole('navigation', { name: 'Breadcrumb' }));

    expect(breadcrumbs.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(breadcrumbs.getByRole('link', { name: 'Projects' })).toHaveAttribute('href', '/projects#speaking');
    expect(breadcrumbs.getByText('Speaking & Media')).toHaveAttribute('aria-current', 'page');
  });

  it('has a canonical and revalidates daily', async () => {
    expect(metadata.alternates.canonical).toBe('/speaking');
    const { revalidate } = await import('../page');
    expect(revalidate).toBe(86400);
  });
});
