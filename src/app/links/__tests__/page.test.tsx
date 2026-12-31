import React from 'react';
import { render, screen, within } from '@testing-library/react';
import Links, { metadata } from '../page';
import { LONDON_DEVELOPER_GROUP_LINKS, PROFILES, SALESFORCE_CERTIFICATIONS } from '@/lib/site';
import { latestTalkPages, talkPath } from '@/lib/speaking';

jest.mock('@/components/MainSitePage', () => {
  return function MockMainSitePage({ children }: { children: React.ReactNode }) {
    return <div>{children}</div>;
  };
});

describe('Links page', () => {
  it('names Ellie and uses the shared certification count', () => {
    render(<Links />);
    expect(screen.getByRole('heading', { level: 1, name: 'Ellie Matthewman' })).toBeInTheDocument();
    expect(
      screen.getByText(new RegExp(`${SALESFORCE_CERTIFICATIONS}x certified Salesforce technical leader`))
    ).toBeInTheDocument();
  });

  it('lists every profile as a rel="me" link', () => {
    render(<Links />);
    const section = within(screen.getByRole('region', { name: 'Find me' }));
    for (const { label, url } of PROFILES) {
      const link = section.getByRole('link', { name: label });
      expect(link).toHaveAttribute('href', url);
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'me noopener noreferrer');
    }
  });

  it("links the developer group's pages, not marked as Ellie's own profiles", () => {
    render(<Links />);
    const section = within(screen.getByRole('region', { name: 'London Salesforce Developer Group' }));
    for (const { label, url } of LONDON_DEVELOPER_GROUP_LINKS) {
      const link = section.getByRole('link', { name: label });
      expect(link).toHaveAttribute('href', url);
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });

  it('links the latest talk pages and the full list, in the same tab', () => {
    render(<Links />);
    const section = within(screen.getByRole('region', { name: 'Talks' }));
    for (const { title, slug } of latestTalkPages(4)) {
      expect(section.getByRole('link', { name: title })).toHaveAttribute('href', talkPath(slug));
    }
    const all = section.getByRole('link', { name: 'All talks and media' });
    expect(all).toHaveAttribute('href', '/speaking');
    expect(all).not.toHaveAttribute('target');
  });

  it('offers the contact form and never an email address', () => {
    const { container } = render(<Links />);
    expect(screen.getByRole('link', { name: 'Get in touch' })).toHaveAttribute('href', '/contact-me');
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
  });

  it('has a canonical URL', () => {
    expect(metadata.alternates.canonical).toBe('/links');
  });
});
