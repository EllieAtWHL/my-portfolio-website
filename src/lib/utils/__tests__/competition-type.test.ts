import { getCompetitionType, scoredMatchesOfType } from '../competition-type';

describe('getCompetitionType', () => {
  it.each(['league', 'cup', 'friendly'])('reads %s from competitions.type', (type) => {
    expect(getCompetitionType({ type })).toBe(type);
  });

  it('goes by the type, not the name, so a second-tier league is a league', () => {
    expect(getCompetitionType({ type: 'league', name: "FA Women's Championship" } as { type: string })).toBe('league');
  });

  it('is null for a missing competition, a missing type or an unknown one', () => {
    expect(getCompetitionType(null)).toBeNull();
    expect(getCompetitionType(undefined)).toBeNull();
    expect(getCompetitionType({})).toBeNull();
    expect(getCompetitionType({ type: null })).toBeNull();
    expect(getCompetitionType({ type: 'League' })).toBeNull();
  });
});

describe('scoredMatchesOfType', () => {
  const match = (id: string, type: string, spurs: number | null, opponent: number | null = 0) => ({
    id,
    competitions: { type },
    spurs_score: spurs,
    opponent_score: opponent,
  });

  it('keeps the scored matches of one type, leaving out unplayed or cancelled ones', () => {
    const matches = [
      match('league', 'league', 2),
      match('unplayed', 'league', null, null),
      match('cup', 'cup', 1),
      match('friendly', 'friendly', 3),
    ];

    expect(scoredMatchesOfType(matches, 'league').map((m) => m.id)).toEqual(['league']);
    expect(scoredMatchesOfType(matches, 'cup').map((m) => m.id)).toEqual(['cup']);
    expect(scoredMatchesOfType(matches, 'friendly').map((m) => m.id)).toEqual(['friendly']);
  });
});
