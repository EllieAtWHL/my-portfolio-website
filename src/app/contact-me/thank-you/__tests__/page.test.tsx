import React from 'react';
import { render, screen } from '@testing-library/react';
import ThankYou from '../page';
import { trackEvent, trackPageView } from '@/lib/fullstory';
import { LINKTREE_URL } from '@/lib/site';

jest.mock('@/lib/fullstory', () => ({
  trackEvent: jest.fn(),
  trackPageView: jest.fn(),
}));

jest.mock('@/components/MainSitePage', () => {
  return function MockMainSitePage({ children }: { children: React.ReactNode }) {
    return <div data-testid="main-site-page">{children}</div>;
  };
});

describe('Contact thank-you page', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('confirms the message was sent', () => {
    render(<ThankYou />);
    expect(screen.getByRole('heading', { level: 1, name: 'Thank you' })).toBeInTheDocument();
    expect(screen.getByText(/reply by email/)).toBeInTheDocument();
  });

  it('offers a way home and a way to find Ellie elsewhere', () => {
    render(<ThankYou />);
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
    const elsewhere = screen.getByRole('link', { name: 'Find me elsewhere' });
    expect(elsewhere).toHaveAttribute('href', LINKTREE_URL);
    expect(elsewhere).toHaveAttribute('target', '_blank');
  });

  it('keeps the FullStory page-view and Form Completed tracking', () => {
    render(<ThankYou />);
    expect(trackPageView).toHaveBeenCalledWith('/contact-me/thank-you', 'Contact Thank You');
    expect(trackEvent).toHaveBeenCalledWith(
      'Form Completed',
      expect.objectContaining({ formType: 'contact', step: 'thank_you_page' })
    );
  });
});
