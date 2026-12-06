/**
 * Site-wide identity used for SEO: page titles, canonical URLs, the sitemap
 * and the schema.org Person structured data on the home page (WEB-238).
 * Keep the name here in sync with how it appears on external profiles -
 * consistency between the site and `sameAs` profiles is what lets search
 * engines tie them together.
 */
export const SITE_URL = 'https://ellieatwhl.co.uk';

export const SITE_NAME = 'Ellie Matthewman';

export const SITE_TITLE = 'Ellie Matthewman | Salesforce Developer & Mentor';

/**
 * Headline numbers, shared by the home page credentials strip, About Me, the
 * Experience page and SITE_DESCRIPTION, so updating one place updates them all
 * (WEB-274). Update when they change: years in Salesforce count from Nov 2011,
 * and the certification count must match the Salesforce entries on the
 * Experience page's Certifications tab (a test checks this).
 */
export const SALESFORCE_YEARS = 15;
export const SALESFORCE_CERTIFICATIONS = 12;

export const SITE_DESCRIPTION = `Ellie Matthewman (EllieAtWHL) - ${SALESFORCE_CERTIFICATIONS}x certified Salesforce developer with ${SALESFORCE_YEARS}+ years in the Salesforce ecosystem, co-leader of the London Salesforce Developer Group and RAD Women mentor.`;

/** Profile photo: home page share image and the schema.org Person image. */
export const SITE_IMAGE = '/img/EllieMatthewman(Square).jpg';

export const LINKTREE_URL = 'https://linktr.ee/EllieAtWHL';

/**
 * External profiles that belong to Ellie. One list feeds both the schema.org
 * `sameAs` links and the visible "Find me elsewhere" links on About Me (minus
 * Linktree, which the footer already links), so the two can't drift (WEB-269). Linking the Salesforce profiles and the Who Can I
 * Vote For candidate page from the same site is what tells search engines
 * they're the same person.
 */
export const PROFILES = [
  { label: 'LinkedIn', url: 'https://www.linkedin.com/in/elliematthewman' },
  { label: 'Salesforce Trailblazer', url: 'https://www.salesforce.com/trailblazer/elliematthewman' },
  { label: 'GitHub', url: 'https://github.com/EllieAtWHL' },
  { label: 'Bluesky', url: 'https://bsky.app/profile/ellieatwhl.co.uk' },
  { label: 'Linktree', url: LINKTREE_URL },
  { label: 'Who Can I Vote For', url: 'https://whocanivotefor.co.uk/person/109539/ellie-matthewman' },
] as const;

export const PROFILE_URLS: readonly string[] = PROFILES.map((profile) => profile.url);

export const LONDON_DEVELOPER_GROUP_URL =
  'https://trailblazercommunitygroups.com/salesforce-developer-group-london-united-kingdom/';

/** Current role, shown on the Experience page and in the JSON-LD - keep in sync with LinkedIn. */
export const JOB_TITLE = 'Salesforce Multi-Cloud Lead Technical Developer';

const PERSON_ID = `${SITE_URL}/#person`;

/** schema.org JSON-LD for the home page: who the site is about, and the site itself. */
export function buildHomeStructuredData() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Person',
        '@id': PERSON_ID,
        name: SITE_NAME,
        alternateName: ['Eleanor Matthewman', 'EllieAtWHL'],
        url: SITE_URL,
        image: `${SITE_URL}${SITE_IMAGE}`,
        jobTitle: JOB_TITLE,
        description:
          `${SITE_DESCRIPTION} She is a ${JOB_TITLE} and a Salesforce Golden Hoodie recipient. ` +
          "She stood as the Green Party candidate for St Martin's ward, Basildon, in 2024, 2025 and 2026, " +
          'and was treasurer of South West Essex Green Party in 2025.',
        knowsAbout: ['Salesforce', 'Salesforce development', 'Mentoring'],
        award: ['Salesforce Golden Hoodie (2026)'],
        memberOf: [
          {
            '@type': 'Organization',
            name: 'London Salesforce Developer Group',
            url: LONDON_DEVELOPER_GROUP_URL,
          },
          { '@type': 'PoliticalParty', name: 'Green Party of England and Wales' },
        ],
        homeLocation: {
          '@type': 'Place',
          name: 'Basildon, Essex, United Kingdom',
        },
        sameAs: [...PROFILE_URLS],
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: SITE_URL,
        name: SITE_NAME,
        alternateName: 'EllieAtWHL',
        publisher: { '@id': PERSON_ID },
      },
    ],
  };
}
