// Content for the /projects page (WEB-275): one tab per kind of project, one
// card per project. Kept as data so new projects (WEB-273, WEB-191) are a new
// entry here rather than new markup.

export type ProjectIcon =
  'conference' | 'community' | 'quote' | 'play' | 'article' | 'volunteer' | 'build' | 'football';

export interface Project {
  id: string;
  title: string;
  /** Small label above the title, e.g. "Card game". */
  tag: string;
  description: string;
  /** Omitted for a "Coming soon" card, which renders without a link. */
  href?: string;
  /**
   * A screenshot or photo; cards without one show `icon` instead. `alignTop`
   * crops from the top of a tall image instead of its middle.
   */
  image?: { src: string; alt: string; alignTop?: boolean };
  icon?: ProjectIcon;
  /**
   * Kept here but not shown, and not linked from anywhere else on the site,
   * while Ellie walks through how it works (WEB-394). The page itself stays
   * live. Remove the flag to list it again: see isProjectListed.
   */
  hidden?: boolean;
}

export interface ProjectTab {
  id: 'salesforce' | 'games' | 'speaking' | 'volunteering';
  label: string;
  intro: string;
  more?: { href: string; label: string };
  projects: Project[];
}

export const PROJECT_TABS: ProjectTab[] = [
  {
    id: 'salesforce',
    label: 'Salesforce',
    intro: "Things I've built and written on the Salesforce platform.",
    projects: [
      {
        id: 'lightning-rollout',
        title: 'Lightning Rollout',
        tag: 'Blog series',
        description:
          'A three-part guide to moving from Salesforce Classic to Lightning, from business buy-in to adoption.',
        href: '/salesforce/lightning-rollout',
        image: { src: '/salesforce/lightning-rollout/lightning.jpeg', alt: 'A lightning bolt across a dark blue sky' },
      },
      {
        id: 'fantasy-football-draft',
        title: 'Fantasy Football Draft',
        tag: 'Salesforce app',
        description: "How I built our Fantasy Football league's draft application on Salesforce.",
        href: '/salesforce/fantasy-football-draft',
        image: {
          src: '/salesforce/fantasy-football-draft/GHLdataModel.png',
          alt: "The draft app's data model: team owners, NFL teams, players and picks",
          alignTop: true,
        },
      },
      {
        id: 'social-deduction-engine',
        title: 'Social Deduction Game Engine',
        tag: 'Salesforce app',
        description: 'A game engine for social deduction games, built on Salesforce.',
        icon: 'build',
      },
    ],
  },
  {
    id: 'speaking',
    label: 'Speaking & Media',
    intro: 'Talks, panels, videos and articles from the Salesforce community.',
    more: { href: '/speaking', label: 'All talks & media' },
    projects: [
      {
        id: 'conference-talks',
        title: 'Conference talks & panels',
        tag: 'Conferences',
        description: 'Talks and panels at community conferences in the UK, Ireland and France.',
        href: '/speaking#conference-talks',
        icon: 'conference',
      },
      {
        id: 'user-groups',
        title: 'User groups',
        tag: 'Community',
        description: 'Sessions and panels at Salesforce community groups in London and beyond.',
        href: '/speaking#user-groups',
        icon: 'community',
      },
      {
        id: 'featured-in',
        title: 'Featured in',
        tag: 'Expert input',
        description: 'Articles where Salesforce Ben asked me for expert input and quotes.',
        href: '/speaking#featured-in',
        icon: 'quote',
      },
      {
        id: 'videos-and-podcasts',
        title: 'Videos & podcasts',
        tag: 'Watch & listen',
        description: 'Recorded talks, deep dives and podcast episodes.',
        href: '/speaking#videos-and-podcasts',
        icon: 'play',
      },
      {
        id: 'articles',
        title: 'Articles',
        tag: 'Read',
        description: 'Posts and write-ups from community events.',
        href: '/speaking#articles',
        icon: 'article',
      },
    ],
  },
  {
    id: 'games',
    label: 'Games',
    intro: "Games I've built for fun. All free, with no ads.",
    projects: [
      {
        id: 'regicide',
        title: 'Regicide',
        tag: 'Card game',
        description: 'A challenging card game played with a standard 52-card deck.',
        href: '/regicide',
        image: {
          src: '/img/projects/regicide.webp',
          alt: 'A game of Regicide in progress: the royal to defeat and the tavern deck',
        },
      },
      {
        // A static Vite app served at /bobbin/play, not a Next route - the card
        // uses a plain <a> for the full page load it needs. Linked directly
        // (not via the /bobbin redirect) so the link also works offline, inside
        // the app's /bobbin/ service worker scope.
        id: 'bobbin',
        title: 'Bobbin',
        hidden: true, // WEB-394, until WEB-396
        tag: 'Puzzle · works offline',
        description: 'An ad-free colour-sorting puzzle you can install on your phone and play without signal.',
        href: '/bobbin/play',
        image: {
          src: '/img/projects/bobbin.webp',
          alt: 'A Bobbin puzzle: a grid of coloured bobbins on a conveyor belt',
        },
      },
      {
        // Lives in the Spurs Women section (it plays on that site's stadium data).
        id: 'groundhopper',
        title: 'Groundhopper',
        hidden: true, // WEB-394, until WEB-397
        tag: 'Daily map game',
        description: 'Five football grounds a day. Find each one on the map: the closer you tap, the more you score.',
        href: '/spurs-women/groundhopper',
        image: {
          src: '/img/projects/groundhopper.webp',
          alt: 'Groundhopper: a stadium name beside a map of the UK and Europe',
        },
      },
    ],
  },
  {
    id: 'volunteering',
    label: 'Volunteering',
    intro: 'Write-ups from my volunteering away from Salesforce.',
    projects: [
      {
        id: 'london-2012',
        title: 'London 2012',
        tag: 'Blog',
        description: 'My journey as a volunteer performer at the London 2012 Olympic Games.',
        href: '/london-2012',
        image: {
          src: '/london-2012/parade1.jpg',
          alt: 'Volunteer drummers performing in the London 2012 Olympic Stadium',
        },
      },
      {
        // Blog tracked under the Euro 2020 Blog epic (WEB-36).
        id: 'euro-2020',
        title: 'Euro 2020',
        tag: 'Blog',
        description: 'My volunteering at the Euro 2020 football tournament.',
        icon: 'football',
      },
      {
        id: 'volunteer-roles',
        title: 'Community & volunteer roles',
        tag: 'On my Experience page',
        description: 'My current and past volunteer roles, from RAD Women to the Community Advisory Board.',
        href: '/experience#volunteer',
        icon: 'volunteer',
      },
    ],
  },
];

export const PROJECT_TAB_IDS = PROJECT_TABS.map((tab) => tab.id);

/**
 * Whether a project is shown on /projects (true for an id that isn't listed
 * there at all). Other links to a hidden project - Groundhopper's on
 * /spurs-women/stadiums and its sitemap entry - check this too, so un-hiding
 * is just removing `hidden: true`.
 */
export function isProjectListed(id: string): boolean {
  const project = PROJECT_TABS.flatMap((tab) => tab.projects).find((p) => p.id === id);
  return !project?.hidden;
}
