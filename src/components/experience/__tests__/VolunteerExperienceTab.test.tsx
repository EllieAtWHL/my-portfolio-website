import { render, screen } from '@testing-library/react';
import { VolunteerExperienceTab } from '../VolunteerExperienceTab';

describe('VolunteerExperienceTab', () => {
  it('lists the Green Party candidacies and treasurer role (WEB-269)', () => {
    render(<VolunteerExperienceTab />);

    expect(
      screen.getByRole('heading', { level: 3, name: 'South West Essex Green Party' })
    ).toBeInTheDocument();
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
    expect(screen.getByRole('img', { name: 'Supermums' })).toHaveAttribute('src', '/img/Supermums.png');
    expect(screen.getByText('July 2019 - June 2021')).toBeInTheDocument();
    expect(screen.getByText(/Still meet regularly with one of my former mentees/)).toBeInTheDocument();
  });

  it('shows the South West Essex Green Party logo', () => {
    render(<VolunteerExperienceTab />);

    expect(screen.getByRole('img', { name: 'South West Essex Green Party' })).toHaveAttribute(
      'src',
      '/img/sw-essex-green-party.png'
    );
  });
});
