import React from 'react';
import { render, screen } from '@testing-library/react';
import AboutMe, { metadata } from '../page';
import { LINKTREE_URL, LONDON_DEVELOPER_GROUP_URL, PROFILES, SITE_IMAGE } from '@/lib/site';

jest.mock('@/components/MainSitePage', () => {
  return function MockMainSitePage({ children }: { children: React.ReactNode }) {
    return <div data-testid="main-site-page">{children}</div>;
  };
});

describe('About Me page', () => {
  it('renders the page heading and tagline inside MainSitePage', () => {
    render(<AboutMe />);

    expect(screen.getByTestId('main-site-page')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'About Me' })).toBeInTheDocument();
    expect(screen.getByText('Trailblazer. Mentor. Champion.')).toBeInTheDocument();
  });

  // The name in visible text and the photo alt is what ties this page to a
  // "Ellie Matthewman" search (WEB-238).
  it('names Ellie Matthewman in the intro and the profile photo alt text', () => {
    render(<AboutMe />);

    expect(
      screen.getByRole('heading', { level: 2, name: /Ellie Matthewman/ })
    ).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Ellie Matthewman' })).toBeInTheDocument();
  });

  it('introduces Ellie with her current job title and employer', () => {
    render(<AboutMe />);

    expect(
      screen.getByText(/I'm a Salesforce Multi-Cloud Lead Technical Developer at Collinson Group/)
    ).toBeInTheDocument();
  });

  // Ellie hasn't authored Salesforce Ben articles - she's quoted in them.
  it('describes Salesforce Ben as expert input, not authorship', () => {
    render(<AboutMe />);

    expect(screen.getByText(/Salesforce Ben also comes to me as a subject matter expert/)).toBeInTheDocument();
    expect(screen.queryByText(/write for Salesforce Ben/)).not.toBeInTheDocument();
  });

  it('mentions the Golden Hoodie award', () => {
    render(<AboutMe />);

    expect(
      screen.getByText(/Salesforce Golden Hoodie at the AIForce World Tour London/)
    ).toBeInTheDocument();
  });

  it('links to the community group, Regicide, the London 2012 blog, contact and experience pages', () => {
    render(<AboutMe />);

    expect(screen.getByRole('link', { name: 'London Salesforce Developer Group' })).toHaveAttribute(
      'href',
      'https://trailblazercommunitygroups.com/salesforce-developer-group-london-united-kingdom/'
    );
    expect(screen.getByRole('link', { name: 'Regicide' })).toHaveAttribute('href', '/regicide');
    expect(screen.getByRole('link', { name: 'Projects' })).toHaveAttribute('href', '/projects');
    expect(screen.getByRole('link', { name: 'Speaking & Media' })).toHaveAttribute('href', '/speaking');
    expect(screen.getByRole('link', { name: 'Classic to Lightning blog series' })).toHaveAttribute(
      'href',
      '/salesforce/lightning-rollout'
    );
    expect(screen.getByRole('link', { name: 'my blog' })).toHaveAttribute('href', '/london-2012');
    expect(screen.getByRole('link', { name: 'Get In Touch' })).toHaveAttribute('href', '/contact-me');
    expect(screen.getByRole('link', { name: 'View My Experience' })).toHaveAttribute('href', '/experience');
  });

  it('opens external links in a new tab safely', () => {
    render(<AboutMe />);

    const external = screen.getByRole('link', { name: 'London Salesforce Developer Group' });
    expect(external).toHaveAttribute('target', '_blank');
    expect(external).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });

  it('mentions the Basildon community work and Green Party roles (WEB-269)', () => {
    render(<AboutMe />);

    expect(screen.getByRole('heading', { level: 3, name: 'Closer to Home' })).toBeInTheDocument();
    expect(
      screen.getByText(/Green Party candidate for St Martin's ward on Basildon Borough Council/)
    ).toBeInTheDocument();
    expect(screen.getByText(/treasurer of South West Essex Green Party/)).toBeInTheDocument();
  });

  // About Me points to Ellie's own pages, not out to talks or videos - those
  // belong on a dedicated page. The only external links are her profiles and
  // the developer group she runs.
  it('has no external links other than the profiles and the developer group', () => {
    const { container } = render(<AboutMe />);
    const allowed = new Set<string>([...PROFILES.map((p) => p.url), LONDON_DEVELOPER_GROUP_URL]);
    const external = Array.from(container.querySelectorAll('a'))
      .map((a) => a.getAttribute('href') ?? '')
      .filter((href) => href.startsWith('http'));

    expect(external.filter((href) => !allowed.has(href))).toEqual([]);
  });

  // Supermums is a past programme (dates on the Volunteer tab); About Me only
  // mentions the mentee Ellie still works with, never present-tense Supermums.
  it('mentions Supermums only through the ongoing mentee', () => {
    render(<AboutMe />);

    expect(
      screen.getByText(/one person I've mentored ever since we were paired through Supermums/)
    ).toBeInTheDocument();
  });

  it('lists every profile except Linktree (already in the footer) as a crawlable rel="me" link', () => {
    render(<AboutMe />);

    expect(screen.queryByRole('link', { name: 'Linktree' })).not.toBeInTheDocument();
    for (const profile of PROFILES.filter((p) => p.url !== LINKTREE_URL)) {
      const link = screen.getByRole('link', { name: profile.label });
      expect(link).toHaveAttribute('href', profile.url);
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'me noopener noreferrer');
    }
  });

  it('has a canonical URL', () => {
    expect(metadata.alternates.canonical).toBe('/about-me');
  });

  it('exports name-bearing metadata with an existing share image', () => {
    expect(metadata.title).toBe('About Me');
    expect(metadata.description).toContain('Ellie Matthewman');
    expect(metadata.openGraph.images).toEqual([SITE_IMAGE]);
    expect(metadata.twitter.images).toEqual([SITE_IMAGE]);
  });

  // Same facts as the Advisory Board role on the Experience page's Volunteer tab.
  it('describes the Community Advisory Board the same way as the Experience page', () => {
    render(<AboutMe />);

    expect(screen.getByText(/inaugural Salesforce Community Advisory Board, one of 28 community leaders worldwide and representing the UK/)).toBeInTheDocument();
  });
});
