import { act, render, screen, fireEvent } from '@testing-library/react';
import { SALESFORCE_YEARS } from '@/lib/site';
import ExperienceContent from '../ExperienceContent';

describe('ExperienceContent', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('shows the Work tab by default', () => {
    render(<ExperienceContent />);
    expect(screen.getByRole('tab', { name: 'Work' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Collinson Group')).toBeInTheDocument();
  });

  it('switches to the Volunteer tab and renders its content', () => {
    render(<ExperienceContent />);
    fireEvent.click(screen.getByRole('tab', { name: 'Volunteer' }));

    expect(screen.getByRole('tab', { name: 'Volunteer' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('RAD Women')).toBeInTheDocument();
    expect(screen.queryByText('Collinson Group')).not.toBeInTheDocument();
  });

  it('switches to the Certifications tab and renders its content', () => {
    render(<ExperienceContent />);
    fireEvent.click(screen.getByRole('tab', { name: 'Certifications' }));

    expect(screen.getByText('Datadog')).toBeInTheDocument();
  });

  it('switches to the Awards tab and renders its content', () => {
    render(<ExperienceContent />);
    fireEvent.click(screen.getByRole('tab', { name: 'Awards' }));

    expect(screen.getByText('National Apprenticeship Awards 2023')).toBeInTheDocument();
  });

  // WEB-274: the home page credentials strip links straight to a tab.
  it('opens the tab named in the URL hash', () => {
    window.history.replaceState(null, '', '/experience#awards');
    render(<ExperienceContent />);

    expect(screen.getByRole('tab', { name: 'Awards' })).toHaveAttribute('aria-selected', 'true');
  });

  it('ignores a hash that is not a tab', () => {
    window.history.replaceState(null, '', '/experience#nope');
    render(<ExperienceContent />);

    expect(screen.getByRole('tab', { name: 'Work' })).toHaveAttribute('aria-selected', 'true');
  });

  it('switches tab when the hash changes', () => {
    render(<ExperienceContent />);
    act(() => {
      window.history.replaceState(null, '', '/experience#certs');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });

    expect(screen.getByRole('tab', { name: 'Certifications' })).toHaveAttribute('aria-selected', 'true');
  });

  it('puts the selected tab in the hash so it can be shared', () => {
    render(<ExperienceContent />);
    fireEvent.click(screen.getByRole('tab', { name: 'Volunteer' }));

    expect(window.location.hash).toBe('#volunteer');
  });

  it('shows the shared years figure in the subtitle', () => {
    render(<ExperienceContent />);

    expect(screen.getByText(`${SALESFORCE_YEARS}+ Years of Technological Excellence`)).toBeInTheDocument();
  });
});
