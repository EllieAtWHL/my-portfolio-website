import { render, screen, within } from '@testing-library/react';
import LightningRolloutContent from '../LightningRolloutContent';

describe('LightningRolloutContent', () => {
  it('lists the three parts of the series', () => {
    render(<LightningRolloutContent />);
    const hrefs = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(
      expect.arrayContaining([
        '/salesforce/lightning-rollout/part-1',
        '/salesforce/lightning-rollout/part-2',
        '/salesforce/lightning-rollout/part-3',
      ])
    );
  });

  // WEB-350: each card has one link, the title, which .stretched-link stretches
  // over the whole card. "Read Part N" used to be a second link to the same post.
  // WEB-362: the card is `clickable`, so it lifts on hover and takes the focus ring.
  it('gives each post card a single link, with the call to action as text', () => {
    const { container } = render(<LightningRolloutContent />);
    const cards = [...container.querySelectorAll('.blog-post-card')] as HTMLElement[];
    expect(cards).toHaveLength(3);

    cards.forEach((card, index) => {
      const links = within(card).getAllByRole('link');
      expect(links).toHaveLength(1);
      expect(links[0]).toHaveClass('post-link', 'stretched-link');
      expect(card).toHaveClass('hover-enabled', 'card-link-target');
      expect(card).not.toHaveClass('no-hover');
      expect(links[0]).toHaveAttribute('href', `/salesforce/lightning-rollout/part-${index + 1}`);
      expect(
        within(card)
          .getByText(`Read Part ${index + 1} →`)
          .closest('a')
      ).toBeNull();
    });
  });
});
