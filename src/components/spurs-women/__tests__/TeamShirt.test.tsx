import { render, screen } from '@testing-library/react';
import TeamShirt from '../TeamShirt';
import { getTeamColor } from '@/lib/utils/team-colors';

const body = (shirt: Element) => shirt.querySelector('g rect');

describe('TeamShirt', () => {
  it('fills the shirt with the primary colour and outlines it in the secondary, via getTeamColor', () => {
    render(<TeamShirt primaryColor="blue-700" secondaryColor="white" />);

    const shirt = screen.getByTestId('team-shirt');
    expect(body(shirt)).toHaveAttribute('fill', getTeamColor('blue-700'));
    expect(screen.getByTestId('team-shirt-outline')).toHaveAttribute('stroke', getTeamColor('white'));
  });

  it('falls back to the default colour when a team has none, like TeamPill', () => {
    render(<TeamShirt primaryColor={null} secondaryColor={undefined} />);

    expect(body(screen.getByTestId('team-shirt'))).toHaveAttribute('fill', getTeamColor(undefined));
    expect(screen.getByTestId('team-shirt-outline')).toHaveAttribute('stroke', getTeamColor(undefined));
  });

  it('is hidden from assistive technology, since the team name is shown beside it', () => {
    render(<TeamShirt primaryColor="red-600" secondaryColor="white" />);

    expect(screen.getByTestId('team-shirt')).toHaveAttribute('aria-hidden', 'true');
  });

  it('renders at the given size and keeps the outline readable at small and large sizes', () => {
    const { rerender } = render(<TeamShirt primaryColor="red-600" secondaryColor="white" />);
    let shirt = screen.getByTestId('team-shirt');
    expect(shirt).toHaveAttribute('width', '32');
    expect(shirt).toHaveAttribute('height', '32');
    // 1.5px at 32px.
    expect(screen.getByTestId('team-shirt-outline')).toHaveAttribute('stroke-width', '1.5');

    rerender(<TeamShirt primaryColor="red-600" secondaryColor="white" size={96} />);
    shirt = screen.getByTestId('team-shirt');
    expect(shirt).toHaveAttribute('width', '96');
    // One viewBox unit, 3px, at 96px rather than a hairline 0.5.
    expect(screen.getByTestId('team-shirt-outline')).toHaveAttribute('stroke-width', '1');
  });

  it('gives each shirt its own clipPath id and clips the body to it', () => {
    render(
      <>
        <TeamShirt primaryColor="red-600" secondaryColor="white" />
        <TeamShirt primaryColor="blue-700" secondaryColor="white" />
      </>
    );

    const ids = screen.getAllByTestId('team-shirt').map((shirt) => {
      const id = shirt.querySelector('clipPath')?.getAttribute('id');
      expect(shirt.querySelector('g')).toHaveAttribute('clip-path', `url(#${id})`);
      return id;
    });
    expect(ids[0]).toBeTruthy();
    expect(ids[0]).not.toEqual(ids[1]);
  });
});
