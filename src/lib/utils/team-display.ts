interface TeamLike {
  short_name?: string | null;
  name?: string | null;
}

// The one place that looks a team up by id from an already-loaded list (WEB-166):
// the admin panels, tables, modals and hooks all used to repeat
// `teams.find(t => t.id === id)` with their own fallback. Pair it with
// getTeamDisplayName or teamNameById below rather than re-writing the lookup.
export function findTeamById<T extends { id: number }>(
  teams: readonly T[],
  id: number | null | undefined
): T | undefined {
  if (id == null) return undefined;
  return teams.find((t) => t.id === id);
}

// A team's full name by id, falling back to the id itself so a team missing from
// the list (e.g. deleted, or not loaded yet) still shows something identifiable
// rather than a blank cell. Used where the full name matters more than the short
// one, such as the admin Player History list's Team and Loan From columns.
export function teamNameById(teams: readonly (TeamLike & { id: number })[], id: number): string {
  return findTeamById(teams, id)?.name || id.toString();
}

// Prefer a team's short_name over its full name (e.g. "Chelsea" over "Chelsea FC
// Women") wherever a single display value is needed - already duplicated
// independently in MatchNavigation.tsx and PlayersTabPanel.tsx's opponent-name
// resolution before this was extracted (WEB-169); new callers should use this
// instead of re-writing the same fallback again. Not a fit for useMatchesAdmin.ts's
// search filter, which deliberately checks both fields rather than picking one.
export function getTeamDisplayName(team: TeamLike | null | undefined, fallback = 'Unknown Team'): string {
  return team?.short_name || team?.name || fallback;
}
