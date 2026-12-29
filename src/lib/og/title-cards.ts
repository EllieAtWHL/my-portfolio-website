import type { TitleCardData } from './cards';

// The share cards for the Spurs Women index pages (WEB-318), one per
// opengraph-image.tsx. Pages under these that have no card of their own
// (login, admin and the like) show the home page's.
const SECTION = 'Tottenham Hotspur Women';

export const INDEX_TITLE_CARDS = {
  home: {
    eyebrow: 'Unofficial fan site',
    title: SECTION,
    subtitle: 'Matches, players, news, videos and podcasts',
  },
  matches: { eyebrow: SECTION, title: 'Matches', subtitle: 'Every result and fixture on record' },
  players: { eyebrow: SECTION, title: 'Players', subtitle: 'The squad, past and present' },
  seasons: { eyebrow: SECTION, title: 'Seasons', subtitle: 'Results and statistics, season by season' },
  stadiums: { eyebrow: SECTION, title: 'Stadiums', subtitle: 'Every ground Spurs Women have played at' },
  teams: { eyebrow: SECTION, title: 'Teams', subtitle: "Opponents, and the other clubs in Spurs players' careers" },
  groundhopper: {
    eyebrow: SECTION,
    title: 'Groundhopper',
    subtitle: 'A daily map game: find five football grounds',
  },
} as const satisfies Record<string, TitleCardData>;

export type IndexTitleCard = keyof typeof INDEX_TITLE_CARDS;

/** Alt text for a card: what it says, in one line. */
export function titleCardAlt(card: TitleCardData): string {
  return [card.title, card.subtitle].filter(Boolean).join(': ');
}
