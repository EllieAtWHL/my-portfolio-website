import { render, screen } from '@testing-library/react';
import FootballLoader from '../FootballLoader';

describe('FootballLoader', () => {
  it('announces "Loading {label}..." as a polite status', () => {
    render(<FootballLoader label="players" />);

    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveTextContent('Loading players...');
  });

  it('hides the animation from assistive technology, so only the text is read', () => {
    render(<FootballLoader label="matches" />);

    const animation = screen.getByTestId('football-loader-animation');
    expect(animation).toHaveAttribute('aria-hidden', 'true');
    expect(animation.querySelector('svg')).toBeInTheDocument();
    expect(animation).not.toHaveTextContent(/\S/);
  });

  it('gives each instance its own clip path id, so two loaders on a page cannot collide', () => {
    const { container } = render(
      <>
        <FootballLoader label="players" />
        <FootballLoader label="matches" />
      </>
    );

    const ids = Array.from(container.querySelectorAll('clipPath')).map((clip) => clip.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    container.querySelectorAll('g[clip-path]').forEach((group, i) => {
      expect(group).toHaveAttribute('clip-path', `url(#${ids[i]})`);
    });
  });
});
