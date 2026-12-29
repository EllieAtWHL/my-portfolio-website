import { render, screen, within } from '@testing-library/react';
import SocialLinks, { SPURS_WOMEN_SOCIAL_ACCOUNTS } from '../SocialLinks';

describe('SocialLinks', () => {
  it('links to each official Spurs Women account', () => {
    render(<SocialLinks />);

    const expected: Record<string, string> = {
      Instagram: 'https://www.instagram.com/spurswomen/',
      X: 'https://x.com/SpursWomen',
      Facebook: 'https://www.facebook.com/SpursWomen/',
      TikTok: 'https://www.tiktok.com/@spurswomen',
      YouTube: 'https://www.youtube.com/@SpursWomen',
    };

    for (const [platform, url] of Object.entries(expected)) {
      const link = screen.getByRole('link', { name: `Spurs Women on ${platform} (opens in a new tab)` });
      expect(link).toHaveAttribute('href', url);
    }
    expect(screen.getAllByRole('link')).toHaveLength(Object.keys(expected).length);
  });

  it('opens every link in a new tab without passing the opener', () => {
    render(<SocialLinks />);

    for (const link of screen.getAllByRole('link')) {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });

  it('shows the platform name and hides the icon from assistive tech', () => {
    render(<SocialLinks />);

    for (const link of screen.getAllByRole('link')) {
      const icon = link.querySelector('svg');
      expect(icon).toHaveAttribute('aria-hidden', 'true');
    }
    const list = screen.getByRole('list');
    for (const { platform } of SPURS_WOMEN_SOCIAL_ACCOUNTS) {
      expect(within(list).getByText(platform, { exact: true })).toBeInTheDocument();
    }
  });

  it('only links to https URLs', () => {
    for (const { url } of SPURS_WOMEN_SOCIAL_ACCOUNTS) {
      expect(new URL(url).protocol).toBe('https:');
    }
  });
});
