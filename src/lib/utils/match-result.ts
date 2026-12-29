// A match's result from Tottenham's point of view, following the usual football
// record-keeping convention:
// - a blank score means the match hasn't been played/scored yet (scores are
//   stored as null, never 0, for exactly this reason - see CLAUDE.md), so
//   that's "no result", not a 0-0 draw;
// - extra time counts: a match level at 90 minutes but won after extra time is
//   a win (spurs_score/opponent_score hold the 90-minute score, the _aet
//   columns the score after extra time);
// - a penalty shootout does NOT change the result: a match still level after
//   extra time is a draw in the record, with the shootout reported separately
//   by getShootoutWinner.
// - a cancelled fixture (called off, never played) has null scores too, and
//   so also has no result.
export type MatchResult = 'W' | 'D' | 'L';

export interface MatchScoreFields {
  spurs_score?: number | null;
  opponent_score?: number | null;
  spurs_score_aet?: number | null;
  opponent_score_aet?: number | null;
  spurs_score_pens?: number | null;
  opponent_score_pens?: number | null;
}

export interface ScorelineFields extends MatchScoreFields {
  is_home_match: boolean;
  cancelled?: boolean | null;
}

/** The deciding score: after extra time when it was played, else 90 minutes. */
export function getFinalScore(match: MatchScoreFields): { spurs: number; opponent: number } | null {
  if (match.spurs_score == null || match.opponent_score == null) {
    return null;
  }
  if (match.spurs_score_aet != null && match.opponent_score_aet != null) {
    return { spurs: match.spurs_score_aet, opponent: match.opponent_score_aet };
  }
  return { spurs: match.spurs_score, opponent: match.opponent_score };
}

export function getMatchResult(match: MatchScoreFields): MatchResult | null {
  const score = getFinalScore(match);
  if (!score) return null;
  if (score.spurs === score.opponent) return 'D';
  return score.spurs > score.opponent ? 'W' : 'L';
}

/** Who won a penalty shootout, or null if there wasn't one. */
export function getShootoutWinner(match: MatchScoreFields): 'spurs' | 'opponent' | null {
  if (
    match.spurs_score_pens == null ||
    match.opponent_score_pens == null ||
    match.spurs_score_pens === match.opponent_score_pens
  ) {
    return null;
  }
  return match.spurs_score_pens > match.opponent_score_pens ? 'spurs' : 'opponent';
}

/**
 * The scoreline as a match card or header shows it, home side first: the
 * 90-minute score with the extra-time or shootout score in brackets beside
 * each side, and a label for under it ('PENS', 'AET' or 'Cancelled').
 * A cancelled fixture shows "v" rather than a blank " - ", so it doesn't
 * look like a result that's still to be filled in.
 */
export function getScoreline(match: ScorelineFields): {
  score: string;
  label: 'PENS' | 'AET' | 'Cancelled' | null;
} {
  if (match.cancelled) {
    return { score: 'v', label: 'Cancelled' };
  }

  const side = (spurs: number | null | undefined, opponent: number | null | undefined) =>
    match.is_home_match
      ? { home: spurs ?? null, away: opponent ?? null }
      : { home: opponent ?? null, away: spurs ?? null };
  const ninety = side(match.spurs_score, match.opponent_score);
  const aet = side(match.spurs_score_aet, match.opponent_score_aet);
  const pens = side(match.spurs_score_pens, match.opponent_score_pens);

  const home = ninety.home ?? '';
  const away = ninety.away ?? '';

  // A shootout score wins over an extra-time one, as only one bracket fits.
  if (pens.home !== null && pens.away !== null) {
    return { score: `(${pens.home}) ${home} - ${away} (${pens.away})`, label: 'PENS' };
  }
  if (aet.home !== null && aet.away !== null) {
    return { score: `(${aet.home}) ${home} - ${away} (${aet.away})`, label: 'AET' };
  }
  return { score: `${home} - ${away}`, label: null };
}

export interface MatchRecord {
  played: number;
  wins: number;
  draws: number;
  losses: number;
}

/**
 * Tottenham's played/won/drawn/lost over a set of matches. Only matches with a
 * result count, so fixtures and cancelled matches don't; extra time counts and
 * a shootout doesn't, as in getMatchResult. Shared by the team page and the
 * team and season share cards (WEB-318).
 */
export function getMatchRecord(matches: MatchScoreFields[]): MatchRecord {
  const results = matches.map(getMatchResult).filter((result) => result !== null);
  const count = (result: MatchResult) => results.filter((r) => r === result).length;
  return { played: results.length, wins: count('W'), draws: count('D'), losses: count('L') };
}
