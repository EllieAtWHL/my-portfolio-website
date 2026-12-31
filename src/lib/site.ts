/**
 * Site-wide identity used for SEO: page titles, canonical URLs, the sitemap
 * and the schema.org Person structured data on the home page (WEB-238).
 * Keep the name here in sync with how it appears on external profiles -
 * consistency between the site and `sameAs` profiles is what lets search
 * engines tie them together.
 */
export const SITE_URL = 'https://ellieatwhl.co.uk';

export const SITE_NAME = 'Ellie Matthewman';

/**
 * Word for word Ellie's LinkedIn headline (WEB-276). Keep it under ~60
 * characters so Google shows it in full; "Salesforce" is in SITE_DESCRIPTION.
 */
export const SITE_TITLE = 'Ellie Matthewman | Technical Leader & Community Advocate';

/** Ellie started working in Salesforce in November 2011. */
export const SALESFORCE_START = new Date(Date.UTC(2011, 10, 1));

/** Whole years since `start` - one more only once the anniversary has passed. */
export function fullYearsSince(start: Date, now: Date = new Date()): number {
  const years = now.getUTCFullYear() - start.getUTCFullYear();
  const anniversaryPassed =
    now.getUTCMonth() > start.getUTCMonth() ||
    (now.getUTCMonth() === start.getUTCMonth() && now.getUTCDate() >= start.getUTCDate());
  return anniversaryPassed ? years : years - 1;
}

/**
 * Headline numbers, shared by the home page credentials strip, About Me, the
 * Experience page and SITE_DESCRIPTION, so they can't disagree (WEB-274).
 * The years figure is worked out from SALESFORCE_START (pages pick up a new
 * year on their next build or revalidation). The certification count must
 * match the Salesforce entries on the Experience page's Certifications tab -
 * a CertificationsTab test checks this.
 */
export const SALESFORCE_YEARS = fullYearsSince(SALESFORCE_START);
export const SALESFORCE_CERTIFICATIONS = 12;

export const SITE_DESCRIPTION = `Ellie Matthewman (EllieAtWHL) - Salesforce technical leader and community advocate: ${SALESFORCE_CERTIFICATIONS}x certified, ${SALESFORCE_YEARS}+ years in the ecosystem, co-leader of the London Salesforce Developer Group and RAD Women mentor.`;

/**
 * Profile photo for link previews and the schema.org Person image: a square crop
 * of EllieProfile.jpg, the photo on About Me and /links. Give a new photo a new
 * file name, since social sites cache previews by URL (WEB-399).
 */
export const SITE_IMAGE = '/img/ellie-matthewman.jpg';

/**
 * External profiles that belong to Ellie. One list feeds both the schema.org
 * `sameAs` links and the visible links on About Me and /links, so they can't
 * drift (WEB-269). Linking the Salesforce profiles and the Who Can I Vote For
 * candidate page from the same site is what tells search engines they're the
 * same person.
 */
export const PROFILES = [
  { label: 'LinkedIn', url: 'https://www.linkedin.com/in/elliematthewman' },
  { label: 'Salesforce Trailblazer', url: 'https://www.salesforce.com/trailblazer/elliematthewman' },
  { label: 'GitHub', url: 'https://github.com/EllieAtWHL' },
  { label: 'Bluesky', url: 'https://bsky.app/profile/ellieatwhl.co.uk' },
  { label: 'Who Can I Vote For', url: 'https://whocanivotefor.co.uk/person/109539/ellie-matthewman' },
] as const;

export const PROFILE_URLS: readonly string[] = PROFILES.map((profile) => profile.url);

export const LONDON_DEVELOPER_GROUP_URL =
  'https://trailblazercommunitygroups.com/salesforce-developer-group-london-united-kingdom/';

/** The group's own pages, listed on /links (WEB-398). They aren't Ellie's, so they stay out of PROFILES. */
export const LONDON_DEVELOPER_GROUP_LINKS = [
  { label: 'Trailblazer Community', url: LONDON_DEVELOPER_GROUP_URL },
  { label: 'Group LinkedIn', url: 'https://www.linkedin.com/company/london-salesforce-developer-group/' },
  { label: 'Group Bluesky', url: 'https://bsky.app/profile/londevsfdc.bsky.social' },
] as const;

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
