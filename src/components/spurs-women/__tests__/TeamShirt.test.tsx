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

  describe('kit patterns (WEB-378)', () => {
    const shapes = (pattern: Element | null) =>
      Array.from(pattern?.children ?? []).map((shape) =>
        shape.tagName === 'path'
          ? shape.getAttribute('d')
          : ['x', 'y', 'width', 'height'].map((attr) => Number(shape.getAttribute(attr)))
      );

    it.each([
      [
        'stripes',
        [
          [9, 0, 2.75, 32],
          [14.5, 0, 2.75, 32],
          [20, 0, 2.75, 32],
        ],
      ],
      [
        'hoops',
        [
          [0, 10, 32, 2.75],
          [0, 15.5, 32, 2.75],
          [0, 21, 32, 2.75],
        ],
      ],
      ['halves', [[16, 0, 16, 32]]],
      [
        'sleeves',
        [
          [0, 0, 9.5, 32],
          [22.5, 0, 9.5, 32],
        ],
      ],
      ['sash', ['M6 4h6l16 24h-6Z']],
      ['centre_band', [[12.5, 0, 7, 32]]],
      ['centre_stripe', [[14.5, 0, 3, 32]]],
      ['chest_band', [[0, 11, 32, 4.5]]],
    ] as const)(
      'draws %s in the secondary colour over the body, inside the clip, with a faint light outline',
      (pattern, expected) => {
        render(<TeamShirt primaryColor="gray-900" secondaryColor="white" kitPattern={pattern} />);

        const shirt = screen.getByTestId('team-shirt');
        expect(shirt).toHaveAttribute('data-kit-pattern', pattern);
        const drawn = screen.getByTestId('team-shirt-pattern');
        expect(drawn).toHaveAttribute('fill', getTeamColor('white'));
        expect(shapes(drawn)).toEqual(expected);
        // In the clipped group, after the body, so it paints over it and stays in the shirt.
        expect(drawn.parentElement).toBe(shirt.querySelector('g[clip-path]'));
        expect(drawn.previousElementSibling).toBe(body(shirt));
        expect(body(shirt)).toHaveAttribute('fill', getTeamColor('gray-900'));

        const outline = screen.getByTestId('team-shirt-outline');
        expect(outline).not.toHaveAttribute('stroke');
        expect(outline.style.stroke).toBe('var(--spurs-text)');
        expect(outline.style.strokeOpacity).toBe('0.45');
      }
    );

    it.each([['plain'], [null], [undefined], ['checks']])(
      'draws %p as a plain shirt outlined in the secondary colour',
      (pattern) => {
        render(<TeamShirt primaryColor="gray-900" secondaryColor="white" kitPattern={pattern as never} />);

        expect(screen.getByTestId('team-shirt')).toHaveAttribute('data-kit-pattern', 'plain');
        expect(screen.queryByTestId('team-shirt-pattern')).not.toBeInTheDocument();
        const outline = screen.getByTestId('team-shirt-outline');
        expect(outline).toHaveAttribute('stroke', getTeamColor('white'));
        expect(outline.style.stroke).toBe('');
      }
    );
  });
});
