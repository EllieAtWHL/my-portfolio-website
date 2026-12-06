import { SALESFORCE_START, SALESFORCE_YEARS, SITE_DESCRIPTION, SITE_TITLE, fullYearsSince } from '../site';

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

// WEB-276: same words as Ellie's LinkedIn headline.
describe('SITE_TITLE and SITE_DESCRIPTION', () => {
  it('uses the LinkedIn headline and stays short enough for Google to show in full', () => {
    expect(SITE_TITLE).toBe('Ellie Matthewman | Technical Leader & Community Advocate');
    expect(SITE_TITLE.length).toBeLessThanOrEqual(60);
  });

  it('describes Ellie the same way as the title', () => {
    expect(SITE_DESCRIPTION).toContain('technical leader and community advocate');
  });
});
