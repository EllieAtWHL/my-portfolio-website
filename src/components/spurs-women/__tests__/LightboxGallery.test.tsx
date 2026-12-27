import { render, screen, fireEvent } from '@testing-library/react';
import LightboxGallery from '../LightboxGallery';
import type { PhotoMedia } from '@/types/media';

const photos: PhotoMedia[] = [
  { id: 1, url: 'https://example.com/a.jpg', caption: 'First photo', type: 'photo' },
  { id: 2, url: 'https://example.com/b.jpg', caption: 'Second photo', type: 'photo' },
];

describe('LightboxGallery', () => {
  it('renders nothing when closed', () => {
    const { container } = render(<LightboxGallery photos={photos} isOpen={false} onClose={jest.fn()} />);

    expect(container).toBeEmptyDOMElement();
  });

  it('shows a pulsing placeholder, not a spinner, before the image loads', () => {
    const { container } = render(<LightboxGallery photos={photos} isOpen={true} onClose={jest.fn()} />);

    expect(container.querySelector('.animate-spin')).not.toBeInTheDocument();
    expect(screen.getByRole('status', { name: /loading image/i })).toHaveClass('animate-pulse');
  });

  it('hides the loading indicator once the image fires onLoad', () => {
    render(<LightboxGallery photos={photos} isOpen={true} onClose={jest.fn()} />);

    expect(screen.getByRole('status', { name: /loading image/i })).toBeInTheDocument();

    fireEvent.load(screen.getByAltText('First photo'));

    expect(screen.queryByRole('status', { name: /loading image/i })).not.toBeInTheDocument();
  });

  it('resets to the loading state when navigating to a different photo', () => {
    render(<LightboxGallery photos={photos} isOpen={true} onClose={jest.fn()} />);

    fireEvent.load(screen.getByAltText('First photo'));
    expect(screen.queryByRole('status', { name: /loading image/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Next photo'));

    expect(screen.getByRole('status', { name: /loading image/i })).toBeInTheDocument();
    expect(screen.getByAltText('Second photo')).toBeInTheDocument();
  });

  it('labels each thumbnail and marks the current one', () => {
    render(<LightboxGallery photos={photos} isOpen={true} onClose={jest.fn()} />);

    const first = screen.getByRole('button', { name: 'Show photo 1 of 2' });
    const second = screen.getByRole('button', { name: 'Show photo 2 of 2' });
    expect(first).toHaveAttribute('aria-current', 'true');
    expect(second).not.toHaveAttribute('aria-current');

    fireEvent.click(second);

    expect(second).toHaveAttribute('aria-current', 'true');
    expect(first).not.toHaveAttribute('aria-current');
  });

  it('uses the shared Button for its previous, next and close controls', () => {
    render(<LightboxGallery photos={photos} isOpen={true} onClose={jest.fn()} />);

    for (const name of ['Previous photo', 'Next photo', 'Close']) {
      expect(screen.getByRole('button', { name })).toHaveClass('button', 'ghost', 'lightbox-nav-button');
    }
  });

  it('opens at initialIndex every time, not where it was last left', () => {
    const { rerender } = render(<LightboxGallery photos={photos} isOpen={false} onClose={jest.fn()} />);

    rerender(<LightboxGallery photos={photos} initialIndex={1} isOpen={true} onClose={jest.fn()} />);
    expect(screen.getByAltText('Second photo')).toBeInTheDocument();

    rerender(<LightboxGallery photos={photos} initialIndex={1} isOpen={false} onClose={jest.fn()} />);
    rerender(<LightboxGallery photos={photos} initialIndex={0} isOpen={true} onClose={jest.fn()} />);
    expect(screen.getByAltText('First photo')).toBeInTheDocument();
  });
});
