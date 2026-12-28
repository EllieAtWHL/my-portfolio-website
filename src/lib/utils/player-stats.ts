// Player stats from player_stats rows (WEB-375). Pure functions, shared by the
// players list (via aggregatePlayerStats in src/lib/data/teams.ts) and the
// player page, so the two always show the same numbers.
//
// The rules:
// - An unused substitute never took the pitch, so her row isn't an appearance.
// - An appearance is a start or a sub appearance (`started` is always set).
//   A sub who came on in stoppage time with minutes_played 0 is still a sub
//   appearance, with 0 minutes.
// - A row on a cancelled fixture is ignored (there shouldn't be any).
// - An appearance with minutes_played missing (null) is left out of every
//   minute-based figure, numerators included, so it can't skew them. The page
//   says how many were left out (minutes_missing).
// - Per-90 rates and minutes per goal need MIN_MINUTES_FOR_RATES, so a goal in
//   one 10-minute cameo doesn't read as "9.0 per 90".
// - A figure with nothing to divide by is null, never Infinity, NaN or 0.
//   formatStat shows it as a dash.

import {
  COMPETITION_TYPES,
  COMPETITION_TYPE_LABELS,
  getCompetitionType,
  type CompetitionType,
} from './competition-type';
import { getFinalScore, getMatchResult, type MatchScoreFields } from './match-result';

export const MIN_MINUTES_FOR_RATES = 270;

export const HAT_TRICK_GOALS = 3;

export interface PlayerStatInput {
  started?: boolean | null;
  was_unused_substitute?: boolean | null;
  minutes_played?: number | null;
  minute_off?: number | null;
  goals?: number | null;
  assists?: number | null;
  yellow_cards?: number | null;
  red_cards?: number | null;
  player_of_the_match?: boolean | null;
  captain?: boolean | null;
  clean_sheet?: boolean | null;
  saves?: number | null;
  // Only `cancelled` is needed for counting. With the score fields too,
  // clean sheets are worked out from the result (see summarisePlayerStats).
  match?: (MatchScoreFields & { cancelled?: boolean | null }) | null;
}

export interface PlayerStatsSummary {
  appearances: number;
  starts: number;
  sub_appearances: number;
  unused_subs: number;
  // Minutes from the appearances that have minutes_played recorded.
  minutes: number;
  minutes_appearances: number;
  // Appearances with no minutes_played, left out of the minute-based figures.
  minutes_missing: number;
  goals: number;
  // Matches she scored 3 or more in (4 goals is still one hat-trick).
  hat_tricks: number;
  assists: number;
  // Goals and assists from the appearances counted in `minutes`, the
  // numerators for the per-90 rates.
  minutes_goals: number;
  minutes_assists: number;
  yellow_cards: number;
  red_cards: number;
  player_of_the_match: number;
  captain: number;
  // Started and was never taken off (no minute_off, no red card, 90+ minutes).
  full_matches: number;
  // Taken off by a substitution; a red card sets minute_off too, but isn't one.
  subbed_off: number;
  clean_sheets: number;
  saves: number;
}

export function emptySummary(): PlayerStatsSummary {
  return {
    appearances: 0,
    starts: 0,
    sub_appearances: 0,
    unused_subs: 0,
    minutes: 0,
    minutes_appearances: 0,
    minutes_missing: 0,
    goals: 0,
    hat_tricks: 0,
    assists: 0,
    minutes_goals: 0,
    minutes_assists: 0,
    yellow_cards: 0,
    red_cards: 0,
    player_of_the_match: 0,
    captain: 0,
    full_matches: 0,
    subbed_off: 0,
    clean_sheets: 0,
    saves: 0,
  };
}

export function isAppearance(row: PlayerStatInput): boolean {
  return !row.was_unused_substitute && !row.match?.cancelled;
}

/** Adds one row to a summary, in place. */
export function addToSummary(summary: PlayerStatsSummary, row: PlayerStatInput): void {
  if (row.match?.cancelled) return;
  if (row.was_unused_substitute) {
    summary.unused_subs++;
    return;
  }

  const goals = row.goals || 0;
  const assists = row.assists || 0;
  const redCards = row.red_cards || 0;

  summary.appearances++;
  if (row.started) summary.starts++;
  else summary.sub_appearances++;

  if (row.minutes_played == null) {
    summary.minutes_missing++;
  } else {
    summary.minutes += row.minutes_played;
    summary.minutes_appearances++;
    summary.minutes_goals += goals;
    summary.minutes_assists += assists;
  }

  summary.goals += goals;
  if (goals >= HAT_TRICK_GOALS) summary.hat_tricks++;
  summary.assists += assists;
  summary.yellow_cards += row.yellow_cards || 0;
  summary.red_cards += redCards;
  if (row.player_of_the_match) summary.player_of_the_match++;
  if (row.captain) summary.captain++;
  // minute_off may be blank on an older row, so the minutes have to agree too.
  if (row.started && row.minute_off == null && redCards === 0 && (row.minutes_played ?? 90) >= 90) {
    summary.full_matches++;
  }
  if (row.minute_off != null && redCards === 0) summary.subbed_off++;
  // clean_sheet is barely ever recorded, so a clean sheet is worked out from
  // the score when there is one: the opponent scored no goals at all, so none
  // came while she was on, whenever she came on or off. The stored flag only
  // counts for a match with no score to go on.
  const score = row.match ? getFinalScore(row.match) : null;
  if (score ? score.opponent === 0 : !!row.clean_sheet) summary.clean_sheets++;
  summary.saves += row.saves || 0;
}

export function summarisePlayerStats(rows: PlayerStatInput[]): PlayerStatsSummary {
  const summary = emptySummary();
  rows.forEach((row) => addToSummary(summary, row));
  return summary;
}

export interface PlayerRates {
  goals_per_90: number | null;
  assists_per_90: number | null;
  goal_contributions_per_90: number | null;
  minutes_per_goal: number | null;
  average_minutes: number | null;
}

function per90(count: number, minutes: number): number | null {
  return minutes >= MIN_MINUTES_FOR_RATES ? (count * 90) / minutes : null;
}

export function getPlayerRates(summary: PlayerStatsSummary): PlayerRates {
  const { minutes, minutes_goals, minutes_assists, minutes_appearances } = summary;
  return {
    goals_per_90: per90(minutes_goals, minutes),
    assists_per_90: per90(minutes_assists, minutes),
    goal_contributions_per_90: per90(minutes_goals + minutes_assists, minutes),
    minutes_per_goal: minutes >= MIN_MINUTES_FOR_RATES && minutes_goals > 0 ? minutes / minutes_goals : null,
    average_minutes: minutes_appearances > 0 ? minutes / minutes_appearances : null,
  };
}

/** A figure for display: a dash when there isn't one. */
export function formatStat(value: number | null | undefined, decimals = 0): string {
  return value == null || !Number.isFinite(value) ? '-' : value.toFixed(decimals);
}

export interface TeamRecord {
  played: number;
  wins: number;
  draws: number;
  losses: number;
  win_percentage: number | null;
}

/** Tottenham's results in the matches she played in (not unused-sub ones). */
export function teamRecordWithPlayer(rows: PlayerStatInput[]): TeamRecord {
  const record = { played: 0, wins: 0, draws: 0, losses: 0 };
  rows.forEach((row) => {
    if (!isAppearance(row) || !row.match) return;
    const result = getMatchResult(row.match);
    if (!result) return;
    record.played++;
    if (result === 'W') record.wins++;
    else if (result === 'D') record.draws++;
    else record.losses++;
  });
  return { ...record, win_percentage: record.played > 0 ? (record.wins / record.played) * 100 : null };
}

type MatchWithCompetition = MatchScoreFields & {
  cancelled?: boolean | null;
  competitions?: { type?: string | null } | null;
};

export interface CompetitionSplitRow {
  type: CompetitionType | null;
  label: string;
  summary: PlayerStatsSummary;
}

/**
 * One summary per competition type she has a row in, in League, Cup,
 * Friendly order, with any competition of an unknown type last as "Other".
 */
export function splitByCompetitionType(rows: (PlayerStatInput & { match?: MatchWithCompetition | null })[]) {
  const byType = new Map<CompetitionType | null, PlayerStatsSummary>();
  rows.forEach((row) => {
    if (row.match?.cancelled) return;
    const type = getCompetitionType(row.match?.competitions);
    if (!byType.has(type)) byType.set(type, emptySummary());
    addToSummary(byType.get(type)!, row);
  });
  const order: (CompetitionType | null)[] = [...COMPETITION_TYPES, null];
  return order
    .filter((type) => byType.has(type))
    .map((type): CompetitionSplitRow => ({
      type,
      label: type ? COMPETITION_TYPE_LABELS[type] : 'Other',
      summary: byType.get(type)!,
    }));
}

export interface SeasonBreakdownRow {
  season_id: string;
  season_name: string;
  summary: PlayerStatsSummary;
}

/**
 * One summary per season she has a row in, in the order of `seasons`
 * (getSeasons gives them oldest first). A season missing from `seasons` goes
 * last as "Unknown season".
 */
export function seasonBreakdown(
  rows: (PlayerStatInput & {
    match?: (MatchScoreFields & { cancelled?: boolean | null; season_id?: string }) | null;
  })[],
  seasons: { id: string | number; name: string }[]
): SeasonBreakdownRow[] {
  const bySeason = new Map<string, PlayerStatsSummary>();
  rows.forEach((row) => {
    if (row.match?.cancelled) return;
    const seasonId = String(row.match?.season_id ?? '');
    if (!bySeason.has(seasonId)) bySeason.set(seasonId, emptySummary());
    addToSummary(bySeason.get(seasonId)!, row);
  });
  const known = seasons
    .filter((season) => bySeason.has(String(season.id)))
    .map((season) => ({
      season_id: String(season.id),
      season_name: season.name,
      summary: bySeason.get(String(season.id))!,
    }));
  const knownIds = new Set(known.map((row) => row.season_id));
  const unknown = [...bySeason]
    .filter(([seasonId]) => !knownIds.has(seasonId))
    .map(([seasonId, summary]) => ({ season_id: seasonId, season_name: 'Unknown season', summary }));
  return [...known, ...unknown];
}

export interface Milestone<T> {
  label: string;
  row: T;
}

export const APPEARANCE_MILESTONE_STEP = 50;

/**
 * Her debut, first goal, first hat-trick and every 50th appearance, oldest
 * first, each with the row it happened in (so the page can link to the match).
 */
export function playerMilestones<
  T extends PlayerStatInput & { match: { date: string; kickoff_time?: string | null; cancelled?: boolean | null } },
>(rows: T[]): Milestone<T>[] {
  const appearances = rows
    .filter(isAppearance)
    .sort(
      (a, b) =>
        a.match.date.localeCompare(b.match.date) ||
        (a.match.kickoff_time ?? '').localeCompare(b.match.kickoff_time ?? '')
    );

  const milestones: Milestone<T>[] = [];
  let firstGoalFound = false;
  let firstHatTrickFound = false;
  appearances.forEach((row, index) => {
    const count = index + 1;
    const goals = row.goals || 0;
    if (count === 1) milestones.push({ label: 'Debut', row });
    if (!firstGoalFound && goals > 0) {
      firstGoalFound = true;
      milestones.push({ label: 'First goal', row });
    }
    if (!firstHatTrickFound && goals >= HAT_TRICK_GOALS) {
      firstHatTrickFound = true;
      milestones.push({ label: 'First hat-trick', row });
    }
    if (count % APPEARANCE_MILESTONE_STEP === 0) milestones.push({ label: `${count}th appearance`, row });
  });
  return milestones;
}
