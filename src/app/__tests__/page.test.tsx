import React from 'react';
import { render } from '@testing-library/react';
import Home, { metadata } from '../page';
import { JOB_TITLE, PROFILE_URLS, SITE_URL } from '@/lib/site';

jest.mock('@/components/HomeHero', () => {
  return function MockHomeHero() {
    return <div data-testid="home-hero" />;
  };
});

describe('Home page (server)', () => {
  it('renders Person structured data with the sameAs profiles', () => {
    const { container, getByTestId } = render(<Home />);
    expect(getByTestId('home-hero')).toBeInTheDocument();

    const script = container.querySelector('script[type="application/ld+json"]');
    expect(script).not.toBeNull();
    const data = JSON.parse(script!.innerHTML);
    const person = data['@graph'].find((node: { '@type': string }) => node['@type'] === 'Person');

    expect(person.name).toBe('Ellie Matthewman');
    expect(person.url).toBe(SITE_URL);
    expect(person.sameAs).toEqual([...PROFILE_URLS]);
    expect(person.award).toContain('Salesforce Golden Hoodie (2026)');
  });

  // WEB-269: tie the Salesforce and Basildon/Green Party identities together.
  it('links the Salesforce and Green Party candidate profiles as one Person', () => {
    const { container } = render(<Home />);
    const data = JSON.parse(container.querySelector('script[type="application/ld+json"]')!.innerHTML);
    const person = data['@graph'].find((node: { '@type': string }) => node['@type'] === 'Person');

    expect(person.jobTitle).toBe(JOB_TITLE);
    expect(person.sameAs).toEqual(
      expect.arrayContaining([
        'https://www.salesforce.com/trailblazer/elliematthewman',
        'https://linktr.ee/EllieAtWHL',
        'https://whocanivotefor.co.uk/person/109539/ellie-matthewman',
      ])
    );
    expect(person.memberOf.map((org: { name: string }) => org.name)).toEqual([
      'London Salesforce Developer Group',
      'Green Party of England and Wales',
    ]);
    expect(person.homeLocation.name).toContain('Basildon');
    expect(person.description).toContain("St Martin's ward, Basildon");
  });

  it('has a name-first absolute title and a canonical URL', () => {
    expect(metadata.title).toEqual({ absolute: expect.stringContaining('Ellie Matthewman') });
    expect(metadata.alternates?.canonical).toBe('/');
  });
});
