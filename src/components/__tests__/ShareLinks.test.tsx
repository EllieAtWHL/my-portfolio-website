import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ShareLinks } from '../ShareLinks';

const URL_TO_SHARE = 'https://ellieatwhl.co.uk/speaking/feature-flags';
const TITLE = 'Deploy Today, Release Tomorrow';

function setNavigator(key: 'share' | 'clipboard', value: unknown) {
  Object.defineProperty(navigator, key, { value, configurable: true, writable: true });
}

describe('ShareLinks (WEB-306)', () => {
  afterEach(() => {
    setNavigator('share', undefined);
    setNavigator('clipboard', undefined);
    jest.useRealTimers();
  });

  it('links to Bluesky and LinkedIn in a new tab', () => {
    render(<ShareLinks url={URL_TO_SHARE} title={TITLE} />);

    const bluesky = screen.getByRole('link', { name: 'Bluesky' });
    expect(bluesky.getAttribute('href')).toContain('https://bsky.app/intent/compose?text=');
    expect(bluesky).toHaveAttribute('target', '_blank');
    expect(bluesky).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute(
      'href',
      `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(URL_TO_SHARE)}`
    );
  });

  it('only offers the native share sheet where the browser has one', () => {
    render(<ShareLinks url={URL_TO_SHARE} title={TITLE} />);
    expect(screen.queryByRole('button', { name: 'Share…' })).not.toBeInTheDocument();
  });

  it('opens the native share sheet with the title and URL', async () => {
    const share = jest.fn().mockResolvedValue(undefined);
    setNavigator('share', share);
    render(<ShareLinks url={URL_TO_SHARE} title={TITLE} />);

    await act(async () => fireEvent.click(await screen.findByRole('button', { name: 'Share…' })));
    expect(share).toHaveBeenCalledWith({ title: TITLE, url: URL_TO_SHARE });
  });

  it('ignores a dismissed share sheet', async () => {
    setNavigator('share', jest.fn().mockRejectedValue(new DOMException('Share canceled', 'AbortError')));
    render(<ShareLinks url={URL_TO_SHARE} title={TITLE} />);

    await act(async () => fireEvent.click(await screen.findByRole('button', { name: 'Share…' })));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('copies the link and says so, then clears the message', async () => {
    jest.useFakeTimers();
    const writeText = jest.fn().mockResolvedValue(undefined);
    setNavigator('clipboard', { writeText });
    render(<ShareLinks url={URL_TO_SHARE} title={TITLE} />);

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Copy link' })));
    expect(writeText).toHaveBeenCalledWith(URL_TO_SHARE);
    expect(screen.getByRole('status')).toHaveTextContent('Link copied');

    act(() => jest.advanceTimersByTime(3000));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('shows the link to copy by hand if the clipboard is unavailable, and keeps it there', async () => {
    jest.useFakeTimers();
    setNavigator('clipboard', { writeText: jest.fn().mockRejectedValue(new Error('denied')) });
    render(<ShareLinks url={URL_TO_SHARE} title={TITLE} />);

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Copy link' })));
    expect(screen.getByRole('status')).toHaveTextContent(`Couldn't copy the link: ${URL_TO_SHARE}`);

    act(() => jest.advanceTimersByTime(10000));
    expect(screen.getByRole('status')).toHaveTextContent(`Couldn't copy the link: ${URL_TO_SHARE}`);
  });
});
