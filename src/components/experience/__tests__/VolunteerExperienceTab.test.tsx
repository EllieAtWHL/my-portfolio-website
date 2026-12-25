import { render, screen } from '@testing-library/react';
import { VolunteerExperienceTab } from '../VolunteerExperienceTab';
import { imageSrc } from '@/test-utils/next-image';

describe('VolunteerExperienceTab', () => {
  it('lists the Green Party candidacies and treasurer role (WEB-269)', () => {
    render(<VolunteerExperienceTab />);

    expect(screen.getByRole('heading', { level: 3, name: 'South West Essex Green Party' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        level: 4,
        name: "Green Party candidate for St Martin's ward, Basildon Borough Council",
      })
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 4, name: 'Treasurer' })).toBeInTheDocument();
    expect(screen.getByText(/income and spending to the national party every quarter/)).toBeInTheDocument();
    // Must match LinkedIn.
    expect(screen.getByText('June 2025 - December 2025')).toBeInTheDocument();
  });

  // Past role - must match About Me's wording (no longer active with the programme).
  it('lists Supermums mentoring with its logo', () => {
    render(<VolunteerExperienceTab />);

    expect(screen.getByRole('heading', { level: 3, name: 'Supermums' })).toBeInTheDocument();
    expect(imageSrc(screen.getByRole('img', { name: 'Supermums' }))).toBe('/img/Supermums.png');
    expect(screen.getByText('July 2019 - June 2021')).toBeInTheDocument();
    expect(screen.getByText(/Still meet regularly with one of my former mentees/)).toBeInTheDocument();
  });

  it('shows the South West Essex Green Party logo', () => {
    render(<VolunteerExperienceTab />);

    expect(imageSrc(screen.getByRole('img', { name: 'South West Essex Green Party' }))).toBe(
      '/img/sw-essex-green-party.png'
    );
  });

  // WEB-272: say what each Salesforce community role actually involved.
  it('describes the Salesforce community roles', () => {
    render(<VolunteerExperienceTab />);

    // Same facts as About Me's Advisory Board sentence.
    expect(
      screen.getByText(/One of 28 community leaders worldwide on the inaugural board, representing the UK/)
    ).toBeInTheDocument();
    expect(screen.getByText('Member of the Content & Learning subcommittee')).toBeInTheDocument();
    expect(screen.getByText('Coaching first-time speakers through their first talk')).toBeInTheDocument();
    expect(screen.getByText(/Co-organise the annual Winter Megameet every December since 2024/)).toBeInTheDocument();
    expect(screen.getByText(/summer picnic in the park every August since 2025/)).toBeInTheDocument();
    expect(
      screen.getByText(/exam design and blueprint for the Platform Developer I certification/)
    ).toBeInTheDocument();
    expect(screen.getByText(/Inbound Integration Specialist Superbadge/)).toBeInTheDocument();
  });

  it('lists Shirtforce with its logo and a safe link to the designs', () => {
    render(<VolunteerExperienceTab />);

    expect(screen.getByRole('heading', { level: 3, name: 'Shirtforce' })).toBeInTheDocument();
    expect(imageSrc(screen.getByRole('img', { name: 'Shirtforce' }))).toBe('/img/shirtforce.png');
    expect(screen.getByText('May 2025 to present')).toBeInTheDocument();
    expect(screen.getByText(/Mind the Gender Gap/)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'See my designs' });
    expect(link).toHaveAttribute('href', 'https://shirtforce.org/product-tag/ellie/');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });
});
