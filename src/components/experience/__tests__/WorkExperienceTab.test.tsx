import { render, screen } from '@testing-library/react';
import { WorkExperienceTab } from '../WorkExperienceTab';
import { JOB_TITLE } from '@/lib/site';

describe('WorkExperienceTab', () => {
  it('shows the current Collinson role from LinkedIn, with its platform scope (WEB-272)', () => {
    render(<WorkExperienceTab />);

    expect(screen.getByRole('heading', { name: 'Collinson Group' })).toBeInTheDocument();
    expect(screen.getByText(JOB_TITLE)).toBeInTheDocument();
    expect(screen.getByText(/Lead all Salesforce developers across multiple global squads/)).toBeInTheDocument();
    expect(
      screen.getByText(/Architecture Round Table, Salesforce Round Table and Scrum of Scrums/)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Sales Cloud, Service Cloud, Agentforce, Data 360, Loyalty Management and Revenue Cloud/)
    ).toBeInTheDocument();
  });

  // Matches LinkedIn, in the past tense now the role has ended.
  it('shows the LendInvest role from LinkedIn', () => {
    render(<WorkExperienceTab />);

    expect(screen.getByText(/across Salesforce and NetSuite/)).toBeInTheDocument();
    expect(screen.getByText(/optimised CI\/CD process and a robust new logging framework/)).toBeInTheDocument();
  });

  // The Collinson entry used to repeat LendInvest's bullets word for word.
  it('does not repeat bullets between roles', () => {
    const { container } = render(<WorkExperienceTab />);
    const bullets = Array.from(container.querySelectorAll('li')).map((li) => li.textContent);

    expect(new Set(bullets).size).toBe(bullets.length);
  });
});
