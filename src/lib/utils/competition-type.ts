import { getFinalScore, type MatchScoreFields } from './match-result';

// What kind of match a competition is, from competitions.type (WEB-375).
// The column is NOT NULL and a CHECK constraint limits it to these values
// (migration 20261228200000), so name matching ("super league", "friendly")
// isn't needed: it would put a second-tier league (WSL2, Championship, WPL)
// under Cup.
export const COMPETITION_TYPES = ['league', 'cup', 'friendly'] as const;

export type CompetitionType = (typeof COMPETITION_TYPES)[number];

export const COMPETITION_TYPE_LABELS: Record<CompetitionType, string> = {
  league: 'League',
  cup: 'Cup',
  friendly: 'Friendly',
};

/**
 * The competition's type, or null when the competition (or its type) wasn't
 * selected or holds a value this code doesn't know.
 */
export function getCompetitionType(competition?: { type?: string | null } | null): CompetitionType | null {
  const type = competition?.type;
  return (COMPETITION_TYPES as readonly string[]).includes(type ?? '') ? (type as CompetitionType) : null;
}

/**
 * The matches of one competition type that have a result (getFinalScore, so a
 * cancelled or unplayed fixture is left out). Shared by SeasonStats and the
 * season stats chart, so the two always agree on what counts as a league or
 * cup match.
 */
export function scoredMatchesOfType<T extends MatchScoreFields & { competitions?: { type?: string | null } | null }>(
  matches: T[],
  type: CompetitionType
): T[] {
  return matches.filter((match) => getFinalScore(match) !== null && getCompetitionType(match.competitions) === type);
}
