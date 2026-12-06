import { SALESFORCE_START, SALESFORCE_YEARS, SITE_DESCRIPTION, fullYearsSince } from '../site';

describe('fullYearsSince', () => {
  const start = new Date(Date.UTC(2011, 10, 1)); // 1 Nov 2011

  it('counts a year only once the anniversary has passed', () => {
    expect(fullYearsSince(start, new Date(Date.UTC(2026, 9, 31)))).toBe(14);
    expect(fullYearsSince(start, new Date(Date.UTC(2026, 10, 1)))).toBe(15);
    expect(fullYearsSince(start, new Date(Date.UTC(2026, 11, 6)))).toBe(15);
    expect(fullYearsSince(start, new Date(Date.UTC(2027, 10, 1)))).toBe(16);
  });
});

// WEB-274: the years figure is derived, not hardcoded, so it can't go stale.
describe('SALESFORCE_YEARS', () => {
  it('is the number of full years since Ellie started in Salesforce', () => {
    expect(SALESFORCE_YEARS).toBe(fullYearsSince(SALESFORCE_START));
    expect(SALESFORCE_YEARS).toBeGreaterThanOrEqual(15);
  });

  it('feeds the site description', () => {
    expect(SITE_DESCRIPTION).toContain(`${SALESFORCE_YEARS}+ years`);
  });
});
