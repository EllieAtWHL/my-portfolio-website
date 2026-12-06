import { render, screen } from '@testing-library/react';
import { CertificationsTab } from '../CertificationsTab';
import { SALESFORCE_CERTIFICATIONS } from '@/lib/site';

describe('CertificationsTab', () => {
  // The headline count (home page, About Me, SITE_DESCRIPTION) comes from
  // site.ts - adding or removing a certification here means updating it (WEB-274).
  it('lists as many Salesforce certifications as SALESFORCE_CERTIFICATIONS says', () => {
    render(<CertificationsTab />);

    const salesforceCerts = screen
      .getAllByRole('heading', { level: 4 })
      .filter((heading) => heading.textContent?.startsWith('Salesforce Certified'));
    expect(salesforceCerts).toHaveLength(SALESFORCE_CERTIFICATIONS);
  });
});
