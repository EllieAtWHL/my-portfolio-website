import { breadcrumbStructuredData } from '../breadcrumbs';

describe('breadcrumbStructuredData (WEB-306)', () => {
  it('builds a schema.org BreadcrumbList with absolute URLs and positions', () => {
    expect(
      breadcrumbStructuredData([
        { label: 'Home', href: '/' },
        { label: 'Speaking & Media', href: '/speaking' },
      ])
    ).toEqual({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://ellieatwhl.co.uk' },
        { '@type': 'ListItem', position: 2, name: 'Speaking & Media', item: 'https://ellieatwhl.co.uk/speaking' },
      ],
    });
  });

  it('names the page, not the section, for a link to part of one', () => {
    const [item] = breadcrumbStructuredData([{ label: 'Projects', href: '/projects#speaking' }]).itemListElement;
    expect(item.item).toBe('https://ellieatwhl.co.uk/projects');
  });
});
