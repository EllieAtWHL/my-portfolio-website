// Helpers over a player's raw player_history rows, shared by players.ts and
// teams.ts. They live here, not in players.ts, because players.ts already
// imports from teams.ts (the player_stats aggregate), so teams.ts importing
// them back from players.ts would be a circular import.

// Tottenham Women's team_id - the single source of truth for this fact in the
// data layer (call sites that need a string, e.g.
// fetchPlayerStatsAggregateForTeam's teamId param, convert with String()).
export const TOTTENHAM_TEAM_ID = 1;

// Shared Supabase select fragment for player_history joined to both of its team
// relations. Needs explicit FK hints (team:teams!<fk_name>) because player_history
// now has two FKs to teams (team_id, on_loan_from_team_id) - PostgREST can't
// disambiguate an embed on "teams" without one.
export const PLAYER_HISTORY_WITH_TEAMS_SELECT =
  'player_history:player_history(*, team:teams!player_history_team_id_fkey(id, name), on_loan_from_team:teams!player_history_on_loan_from_team_id_fkey(id, name))';

export interface CurrentClub {
  id: number;
  name: string;
  onLoanFrom: { id: number; name: string } | null;
}

// One unbroken stretch at Tottenham. left_on is null while it's ongoing
// (including a future left_on, e.g. a contract end date, or a loan away with
// the Tottenham record still open).
export interface TottenhamSpell {
  joined_on: string | null;
  left_on: string | null;
}

function hasStarted(history: { joined_on?: string | null }, now: Date): boolean {
  return !history.joined_on || new Date(history.joined_on) <= now;
}

// Projects a joined team/on_loan_from_team relation (as returned by Supabase's
// embedded-resource select) down to the {id, name} shape exposed on Player/PlayerHistoryEntry.
export function toTeamRef(team: { id: number; name: string } | null | undefined): { id: number; name: string } | null {
  return team ? { id: team.id, name: team.name } : null;
}

// Shared by getCurrentClubFromHistory and getHistoryFromRecord: orders raw player_history
// rows by joined_on descending, breaking ties on created_at. The created_at tiebreak
// matters because Array.sort is only stable relative to input order, and PostgREST does
// not guarantee row order for an embedded relation without an explicit .order() - so two
// rows sharing a joined_on (a same-day transfer, or a data-entry duplicate) would
// otherwise fall back to unordered DB return order, silently reintroducing the same
// DB-order-dependent ambiguity these functions exist to avoid.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function compareByJoinedOnDesc(a: any, b: any): number {
  const joinedDiff = (b.joined_on ?? '').localeCompare(a.joined_on ?? '');
  if (joinedDiff !== 0) return joinedDiff;
  return (b.created_at ?? '').localeCompare(a.created_at ?? '');
}

// Helper function to find a player's current club (any team, not just Tottenham) from
// player_history. A player can have two records open at once - e.g. an outbound loan
// away from Tottenham while the Tottenham contract itself stays open with no left_on.
// Picking the most recently joined open record (rather than an unordered .find())
// resolves this correctly on its own: a loan's joined_on is always later than the
// still-open parent-club record it overlaps, so it naturally sorts first - no separate
// "prefer loan records" rule needed, which would otherwise risk surfacing a stale loan
// row over a genuinely newer non-loan record (e.g. an admin forgetting to close the old
// loan row when the player returns). The chosen record's own on_loan_from_team (if any)
// is what's surfaced via onLoanFrom. A row that hasn't started yet (an announced
// signing) doesn't count, or she'd show at her next club before joining it.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getCurrentClubFromHistory(player: any, now: Date = new Date()): CurrentClub | null {
  const openRecords = (player?.player_history ?? [])
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .filter((history: any) => hasStarted(history, now) && (!history.left_on || new Date(history.left_on) > now))
    .sort(compareByJoinedOnDesc);

  const record = openRecords[0];
  if (!record?.team) return null;

  return {
    id: record.team.id,
    name: record.team.name,
    onLoanFrom: toTeamRef(record.on_loan_from_team),
  };
}

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// A player's Tottenham spells, earliest first, from her raw player_history rows.
// Rows that touch or overlap are merged into one spell: a squad-number change is
// stored as two rows with adjoining dates (the Tandberg pattern), which is still
// one spell. A gap of up to a day counts as adjoining, since a row can end the
// day before the next one starts. Includes loans *to* Tottenham (team_id is
// Tottenham's either way), but not a spell that hasn't started yet.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getTottenhamSpellsFromHistory(player: any, now: Date = new Date()): TottenhamSpell[] {
  const rows: TottenhamSpell[] = (player?.player_history ?? [])
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .filter((history: any) => history.team_id === TOTTENHAM_TEAM_ID && hasStarted(history, now))
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .map((history: any) => ({
      joined_on: history.joined_on ?? null,
      left_on: history.left_on && new Date(history.left_on) > now ? null : (history.left_on ?? null),
    }))
    .sort((a: TottenhamSpell, b: TottenhamSpell) => (a.joined_on ?? '').localeCompare(b.joined_on ?? ''));

  const spells: TottenhamSpell[] = [];
  rows.forEach((row) => {
    const previous = spells[spells.length - 1];
    const touchesPrevious =
      previous &&
      (previous.left_on === null ||
        row.joined_on === null ||
        new Date(row.joined_on).getTime() - new Date(previous.left_on).getTime() <= ONE_DAY_MS);

    if (!touchesPrevious) {
      spells.push({ ...row });
      return;
    }

    // Extend the previous spell to whichever ends later (null = ongoing).
    if (previous.left_on !== null && (row.left_on === null || row.left_on > previous.left_on)) {
      previous.left_on = row.left_on;
    }
  });

  return spells;
}
