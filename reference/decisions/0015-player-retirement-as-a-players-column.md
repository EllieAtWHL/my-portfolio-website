# 0015. Player retirement is a `players.retired_on` column, not a history row

- **Status:** Accepted
- **Date:** 2026-12-22
- **Jira:** [WEB-165](https://eleanormatthewman.atlassian.net/browse/WEB-165) (split from [WEB-156](https://eleanormatthewman.atlassian.net/browse/WEB-156))

## Context

A former player with no current club was always shown as "No club found",
whether she had retired or her later clubs just hadn't been entered. The site
needed a way to tell the two apart.

A player's current club and squad number are worked out entirely from
`player_history` (`getCurrentClubFromHistory`); `players` has no status
column (WEB-156 checked). Two options were considered:

1. A placeholder `player_history` row marking the retirement, which fits that
   derive-from-history pattern.
2. A nullable `retired_on` date on `players`.

## Decision

Option 2: a nullable `players.retired_on` date. A player shows as "Retired"
(`isRetired` in `src/lib/utils/player-status.ts`) once that date has passed,
**and only while she has no current club**. A current club always wins.

A placeholder history row was rejected because retirement isn't a stint at a
club. Every `player_history` row must point to a real team, so it would need a
fake "Retired" team in `teams`. That team would show up on the Teams page, in
admin dropdowns and in the MCP's `search_teams`, and every reader of club
history (the player page's Club History, squad lists, squad-number lookup)
would need a special case to skip it.

## Consequences

- How the current club is worked out is unchanged. `retired_on` only changes
  what's shown when there's no current club: "Retired" instead of "No club
  found" (player page), "Retired" instead of "-" (all-players table), and
  `retired_on` in the MCP's `get_player`/`search_players` output.
- Because a current club wins, a player retired without her last spell being
  closed still shows that club. Saving a `retired_on` while she has a spell
  that runs past it (no `left_on`, or a later one) returns a warning, in the
  admin UI and from the admin MCP's `update_player`, rather than blocking the
  save.
- A future date (an announced retirement) only takes effect once it passes.
- If she comes out of retirement, clear `retired_on` and add the new club as a
  normal history row. Leaving it set would bring "Retired" back with the old
  date once the new spell closes.
- Revisit if retirement ever needs more than one date (e.g. separate retirement
  from club and international football), or if other career states (career
  break, coaching role) need recording the same way.
