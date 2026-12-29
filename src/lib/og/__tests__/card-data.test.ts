import type { Match } from '@/lib/data/matches';
import type { Player } from '@/lib/data/players';
import {
  isAtTottenham,
  splitNationality,
  formatCardDate,
  formatKickOff,
  matchCardData,
  matchDescription,
  playerCardData,
  playerDescription,
  seasonDescription,
  seasonRecord,
  teamCardData,
  teamDescription,
} from '../card-data';
import type { Team } from '@/lib/data/stadiums';

const spurs = {
  id: 1,
  name: 'Tottenham Hotspur',
  short_name: 'Spurs',
  primary_color: null,
  secondary_color: null,
  is_tottenham: true,
};
const united = {
  id: 2,
  name: 'Manchester United',
  short_name: 'Man Utd',
  primary_color: null,
  secondary_color: null,
  is_tottenham: false,
};

function makeMatch(overrides: Partial<Match> = {}): Match {
  return {
    id: 'm1',
    date: '2026-12-20',
    kickoff_time: '14:30:00',
    home_team: united,
    away_team: spurs,
    spurs_score: 1,
    opponent_score: 0,
    attended: false,
    is_home_match: false,
    is_neutral_venue: false,
    stadium_id: 's1',
    stadium_display_name: 'The Progress With Unity Stadium',
    stadium_slug: 'leigh-sports-village',
    attendance: null,
    notes: null,
    competitions: { name: "Women's Super League" },
    season_id: 'season',
    home_possession: null,
    away_possession: null,
    home_total_shots: null,
    away_total_shots: null,
    home_shots_on_target: null,
    away_shots_on_target: null,
    home_corners: null,
    away_corners: null,
    ...overrides,
  };
}

describe('formatCardDate', () => {
  it('formats a calendar date as weekday, day, month and year', () => {
    expect(formatCardDate('2026-12-20')).toBe('Sun 20 Dec 2026');
  });

  it('returns null for a missing or unreadable date', () => {
    expect(formatCardDate(null)).toBeNull();
    expect(formatCardDate('')).toBeNull();
    expect(formatCardDate('not a date')).toBeNull();
  });
});

describe('formatKickOff', () => {
  it('trims seconds and pads the hour', () => {
    expect(formatKickOff('14:30:00')).toBe('14:30');
    expect(formatKickOff('9:05')).toBe('09:05');
  });

  it('returns null when there is no time', () => {
    expect(formatKickOff(null)).toBeNull();
    expect(formatKickOff('TBC')).toBeNull();
  });
});

describe('matchCardData', () => {
  it('puts the home side first with each side’s score, for an away win', () => {
    const card = matchCardData(makeMatch());
    expect(card).toMatchObject({
      status: 'played',
      competition: "Women's Super League",
      date: 'Sun 20 Dec 2026',
      home: { name: 'Manchester United', score: 0, isTottenham: false },
      away: { name: 'Tottenham Hotspur', score: 1, isTottenham: true },
      resultLabel: 'FULL TIME',
      ground: 'The Progress With Unity Stadium',
    });
  });

  it('uses the score after extra time when it was played', () => {
    const card = matchCardData(
      makeMatch({ spurs_score: 2, opponent_score: 2, spurs_score_aet: 3, opponent_score_aet: 2 })
    );
    expect(card.home.score).toBe(2);
    expect(card.away.score).toBe(3);
    expect(card.extraTime).toBe(true);
    expect(card.resultLabel).toBe('AFTER EXTRA TIME');
  });

  it('labels a shootout straight after 90 minutes FT, home side first', () => {
    const card = matchCardData(
      makeMatch({
        is_home_match: true,
        home_team: spurs,
        away_team: united,
        spurs_score: 1,
        opponent_score: 1,
        spurs_score_pens: 3,
        opponent_score_pens: 5,
      })
    );
    expect(card.penalties).toBe('3-5');
    expect(card.resultLabel).toBe('FT · 3-5 ON PENS');
  });

  it('labels a shootout after extra time AET, and flips the shootout for an away match', () => {
    const card = matchCardData(
      makeMatch({
        spurs_score: 1,
        opponent_score: 1,
        spurs_score_aet: 1,
        opponent_score_aet: 1,
        spurs_score_pens: 4,
        opponent_score_pens: 2,
      })
    );
    expect(card.resultLabel).toBe('AET · 2-4 ON PENS');
  });

  it('treats a match with no score as a fixture, with its kick-off time', () => {
    const card = matchCardData(makeMatch({ spurs_score: null, opponent_score: null }));
    expect(card).toMatchObject({ status: 'fixture', kickOff: '14:30', resultLabel: null });
    expect(card.home.score).toBeNull();
  });

  it('treats a cancelled match as cancelled, never played, even with a stray score', () => {
    const card = matchCardData(makeMatch({ cancelled: true }));
    expect(card).toMatchObject({ status: 'cancelled', resultLabel: null, penalties: null, extraTime: false });
    expect(card.home.score).toBeNull();
    expect(card.away.score).toBeNull();
  });

  it('copes with missing teams, competition, kick-off time and ground', () => {
    const card = matchCardData(
      makeMatch({
        home_team: null,
        away_team: null,
        competitions: null,
        kickoff_time: null,
        stadium_display_name: null,
        spurs_score: null,
        opponent_score: null,
      })
    );
    expect(card).toMatchObject({
      home: { name: 'TBC', isTottenham: false },
      away: { name: 'TBC', isTottenham: false },
      competition: null,
      kickOff: null,
      ground: null,
    });
  });

  it('falls back to the short name when a team has no full name', () => {
    const card = matchCardData(makeMatch({ home_team: { ...united, name: '' } }));
    expect(card.home.name).toBe('Man Utd');
  });

  it('spells out a behind-closed-doors match', () => {
    expect(matchCardData(makeMatch({ stadium_display_name: 'Behind-Closed-Doors' })).ground).toBe(
      'Behind closed doors'
    );
  });
});

describe('matchDescription', () => {
  it('gives the score, competition, date and ground for a played match', () => {
    expect(matchDescription(matchCardData(makeMatch()))).toBe(
      "Full time: Manchester United 0-1 Tottenham Hotspur. Women's Super League, Sun 20 Dec 2026, at The Progress With Unity Stadium."
    );
  });

  it('mentions extra time and penalties', () => {
    const description = matchDescription(
      matchCardData(
        makeMatch({
          spurs_score: 1,
          opponent_score: 1,
          spurs_score_aet: 1,
          opponent_score_aet: 1,
          spurs_score_pens: 4,
          opponent_score_pens: 2,
        })
      )
    );
    expect(description).toMatch(
      /^Full time: Manchester United 1-1 Tottenham Hotspur after extra time, 2-4 on penalties\./
    );
  });

  it('gives the kick-off time for a fixture', () => {
    expect(matchDescription(matchCardData(makeMatch({ spurs_score: null, opponent_score: null })))).toBe(
      "Fixture: Manchester United v Tottenham Hotspur. Women's Super League, Sun 20 Dec 2026, kick-off 14:30, at The Progress With Unity Stadium."
    );
  });

  it('says a cancelled match was not played', () => {
    expect(matchDescription(matchCardData(makeMatch({ cancelled: true })))).toBe(
      "Cancelled: Manchester United v Tottenham Hotspur, not played. Women's Super League, Sun 20 Dec 2026."
    );
  });

  it('leaves out details that are missing', () => {
    const card = matchCardData(
      makeMatch({
        competitions: null,
        date: '',
        kickoff_time: null,
        stadium_display_name: null,
        spurs_score: null,
        opponent_score: null,
      })
    );
    expect(matchDescription(card)).toBe('Fixture: Manchester United v Tottenham Hotspur.');
  });

  it('capitalises the ground when it is the only detail', () => {
    const card = matchCardData(makeMatch({ competitions: null, date: '' }));
    expect(matchDescription(card)).toBe(
      'Full time: Manchester United 0-1 Tottenham Hotspur. At The Progress With Unity Stadium.'
    );
  });
});

function makePlayer(overrides: Partial<Player> = {}): Player {
  return {
    id: 'p1',
    first_name: 'Tōko',
    last_name: 'Koga',
    date_of_birth: null,
    nationality: null,
    position: 'Defender',
    height_cm: null,
    weight_kg: null,
    profile_image_url: null,
    squad_number: 32,
    legacy_number: null,
    retired_on: null,
    created_at: '',
    updated_at: '',
    ...overrides,
  };
}

const NOW = new Date('2026-12-29T12:00:00Z');
const spursRow = (overrides: Partial<NonNullable<Player['history']>[number]> = {}) => ({
  team: { id: 1, name: 'Tottenham Hotspur' },
  joined_on: '2025-07-01',
  left_on: null,
  squad_number: 32,
  on_loan_from_team: null,
  ...overrides,
});

describe('splitNationality', () => {
  it('splits the flag from the country', () => {
    expect(splitNationality('🇯🇵 Japan')).toEqual({ flag: '🇯🇵', country: 'Japan' });
  });

  it('handles the tag-sequence flags of England, Scotland and Wales', () => {
    expect(splitNationality('🏴󠁧󠁢󠁥󠁮󠁧󠁿 England')).toEqual({ flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', country: 'England' });
    expect(splitNationality('🏴󠁧󠁢󠁳󠁣󠁴󠁿 Scotland').country).toBe('Scotland');
  });

  it('copes with a leading space, no flag, or nothing at all', () => {
    expect(splitNationality(' 🇦🇺 Australia')).toEqual({ flag: '🇦🇺', country: 'Australia' });
    expect(splitNationality('Japan')).toEqual({ flag: null, country: 'Japan' });
    expect(splitNationality('🇯🇵')).toEqual({ flag: '🇯🇵', country: null });
    expect(splitNationality(null)).toEqual({ flag: null, country: null });
  });
});

describe('isAtTottenham', () => {
  it('is true with an ongoing Tottenham row, including a future end date', () => {
    expect(isAtTottenham({ history: [spursRow()] }, NOW)).toBe(true);
    expect(isAtTottenham({ history: [spursRow({ left_on: '2027-06-30' })] }, NOW)).toBe(true);
  });

  it('is true for a Spurs player out on loan, whose Tottenham row is still open', () => {
    const loan = { ...spursRow(), team: { id: 9, name: 'Brighton' }, joined_on: '2026-08-01' };
    expect(isAtTottenham({ history: [loan, spursRow()] }, NOW)).toBe(true);
  });

  it('is false once her Tottenham rows have ended', () => {
    expect(isAtTottenham({ history: [spursRow({ left_on: '2024-05-15' })] }, NOW)).toBe(false);
    const laterClub = { ...spursRow(), team: { id: 9, name: 'Brighton' }, joined_on: '2024-07-01' };
    expect(
      isAtTottenham({ history: [laterClub, spursRow({ joined_on: '2020-07-01', left_on: '2024-05-15' })] }, NOW)
    ).toBe(false);
  });

  // Never "former" for someone who hasn't played for Spurs yet.
  it('is null for an announced signing whose Tottenham spell has not started', () => {
    const previousClub = { ...spursRow(), team: { id: 9, name: 'Brighton' }, joined_on: '2023-07-01' };
    expect(isAtTottenham({ history: [previousClub, spursRow({ joined_on: '2027-01-15' })] }, NOW)).toBeNull();
  });

  it('is null with only other clubs, or no history, on record', () => {
    expect(isAtTottenham({ history: [{ ...spursRow(), team: { id: 9, name: 'Brighton' } }] }, NOW)).toBeNull();
    expect(isAtTottenham({ history: [] }, NOW)).toBeNull();
    expect(isAtTottenham({}, NOW)).toBeNull();
  });
});

describe('playerCardData and playerDescription', () => {
  it('shows a current player: squad number, legacy number, name, flag, country and position', () => {
    const card = playerCardData(
      makePlayer({ legacy_number: 177, nationality: '🇯🇵 Japan', history: [spursRow()] }),
      NOW
    );
    expect(card).toEqual({
      name: 'Tōko Koga',
      squadNumber: 32,
      legacyNumber: 177,
      position: 'Defender',
      flag: '🇯🇵',
      country: 'Japan',
      clubLine: 'Tottenham Hotspur Women',
    });
    expect(playerDescription(card)).toBe(
      'Tōko Koga, number 32, Defender, Japan, legacy number 177. Player profile and appearances for Tottenham Hotspur Women.'
    );
  });

  it('calls a player whose Tottenham spell has ended a former player', () => {
    const card = playerCardData(
      makePlayer({
        first_name: 'Ria',
        last_name: 'Percival',
        squad_number: null,
        legacy_number: 111,
        nationality: '🇳🇿 New Zealand',
        history: [spursRow({ left_on: '2023-06-30' })],
      }),
      NOW
    );
    expect(card.clubLine).toBe('Former Tottenham Hotspur Women player');
    expect(playerDescription(card)).toBe(
      'Ria Percival, Defender, New Zealand, legacy number 111. Former Tottenham Hotspur Women player: profile and appearances.'
    );
  });

  it('leaves out what she doesn’t have', () => {
    const card = playerCardData(makePlayer({ squad_number: null, position: '  ' }), NOW);
    expect(card).toMatchObject({ squadNumber: null, legacyNumber: null, position: null, flag: null, country: null });
    expect(card.clubLine).toBe('Tottenham Hotspur Women');
    expect(playerDescription(card)).toBe('Tōko Koga. Player profile and appearances for Tottenham Hotspur Women.');
  });

  it('uses whichever name is known', () => {
    expect(playerCardData(makePlayer({ first_name: null })).name).toBe('Koga');
    expect(playerCardData(makePlayer({ first_name: null, last_name: '' })).name).toBe('Player');
  });
});

// One win, one draw (a shootout), one loss, plus a fixture and a cancelled
// match, which don't count.
const mixedMatches = [
  makeMatch({ spurs_score: 2, opponent_score: 0 }),
  makeMatch({ spurs_score: 1, opponent_score: 1, spurs_score_pens: 5, opponent_score_pens: 4 }),
  makeMatch({ spurs_score: 0, opponent_score: 3 }),
  makeMatch({ spurs_score: null, opponent_score: null }),
  makeMatch({ spurs_score: null, opponent_score: null, cancelled: true }),
];

function makeTeam(overrides: Partial<Team> = {}): Team {
  return {
    id: 7,
    name: 'Manchester City',
    short_name: 'Man City',
    primary_color: 'sky-300',
    secondary_color: 'sky-900',
    kit_pattern: null,
    is_tottenham: false,
    ...overrides,
  } as Team;
}

describe('teamCardData', () => {
  it('turns the team colours into hex and counts only matches with a result', () => {
    const card = teamCardData(makeTeam({ kit_pattern: 'stripes' } as Partial<Team>), mixedMatches);
    expect(card.name).toBe('Manchester City');
    expect(card.primaryColor).toMatch(/^#[0-9a-f]{6}$/i);
    expect(card.secondaryColor).toMatch(/^#[0-9a-f]{6}$/i);
    expect(card.kitPattern).toBe('stripes');
    expect(card.isTottenham).toBe(false);
    expect(card.record).toEqual({ played: 3, wins: 1, draws: 1, losses: 1 });
  });

  it('falls back to grey with no colours, and has no record before a match has a result', () => {
    const card = teamCardData(makeTeam({ primary_color: null, secondary_color: null }), [
      makeMatch({ spurs_score: null, opponent_score: null }),
    ]);
    expect(card.primaryColor).toBe('#6b7280');
    expect(card.kitPattern).toBeNull();
    expect(card.record).toBeNull();
  });
});

describe('teamDescription', () => {
  it("gives Tottenham's record against an opponent", () => {
    expect(teamDescription(teamCardData(makeTeam(), mixedMatches))).toBe(
      'Tottenham Hotspur Women against Manchester City: played 3, won 1, drawn 1, lost 1. Matches and players.'
    );
  });

  it("gives Tottenham's overall record on Tottenham's own page", () => {
    expect(
      teamDescription(teamCardData(makeTeam({ name: 'Tottenham Hotspur', is_tottenham: true }), mixedMatches))
    ).toBe("Tottenham Hotspur Women's record in every match on file: played 3, won 1, drawn 1, lost 1.");
  });

  it('falls back to a plain line with no results', () => {
    expect(teamDescription(teamCardData(makeTeam(), []))).toBe(
      'Matches and players for Manchester City - Tottenham Hotspur Women'
    );
  });
});

describe('seasonDescription and seasonRecord', () => {
  it("gives the season's record once a match has a result", () => {
    expect(seasonDescription('2026/2027', mixedMatches)).toBe(
      'Tottenham Hotspur Women in 2026/2027: played 3, won 1, drawn 1, lost 1. Results and statistics.'
    );
    expect(seasonRecord(mixedMatches)).toEqual({ played: 3, wins: 1, draws: 1, losses: 1 });
  });

  it('falls back before any match has a result', () => {
    const fixtures = [makeMatch({ spurs_score: null, opponent_score: null })];
    expect(seasonDescription('2027/2028', fixtures)).toBe('View matches and statistics for 2027/2028');
    expect(seasonRecord(fixtures)).toBeNull();
  });
});
