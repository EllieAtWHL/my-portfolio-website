import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { Breadcrumbs } from '../Breadcrumbs';

const ITEMS = [
  { label: 'Home', href: '/' },
  { label: 'Speaking & Media', href: '/speaking' },
  { label: 'A </script> talk', href: '/speaking/a-talk' },
];

describe('Breadcrumbs (WEB-306)', () => {
  it('links every step but the current page', () => {
    render(<Breadcrumbs items={ITEMS} />);
    const nav = screen.getByRole('navigation', { name: 'Breadcrumb' });

    expect(within(nav).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(within(nav).getByRole('link', { name: 'Speaking & Media' })).toHaveAttribute('href', '/speaking');
    expect(within(nav).queryByRole('link', { name: 'A </script> talk' })).not.toBeInTheDocument();
    expect(within(nav).getByText('A </script> talk')).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getAllByRole('listitem')).toHaveLength(3);
  });

  it('outputs the same trail as BreadcrumbList structured data, safely escaped', () => {
    const { container } = render(<Breadcrumbs items={ITEMS} />);
    const script = container.querySelector('script[type="application/ld+json"]');

    expect(script?.innerHTML).not.toContain('</script>');
    expect(JSON.parse(script!.innerHTML).itemListElement.map((item: { name: string }) => item.name)).toEqual(
      ITEMS.map((item) => item.label)
    );
  });
});
