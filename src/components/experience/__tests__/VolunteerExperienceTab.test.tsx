import { render, screen } from '@testing-library/react';
import { VolunteerExperienceTab } from '../VolunteerExperienceTab';

describe('VolunteerExperienceTab', () => {
  it('lists the Green Party candidacies and treasurer role (WEB-269)', () => {
    render(<VolunteerExperienceTab />);

    expect(screen.getByRole('heading', { level: 3, name: 'Green Party' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 4, name: "Candidate for St Martin's ward, Basildon Borough Council" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 4, name: 'Treasurer, South West Essex Green Party' })
    ).toBeInTheDocument();
    // Must match LinkedIn.
    expect(screen.getByText('June 2025 - December 2025')).toBeInTheDocument();
  });

  it('renders logos only for organisations that have one', () => {
    render(<VolunteerExperienceTab />);

    expect(screen.getByRole('img', { name: 'Salesforce' })).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Green Party' })).not.toBeInTheDocument();
  });
});
