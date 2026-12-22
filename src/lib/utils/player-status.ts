// WEB-165: a player is shown as retired once her retired_on date has passed,
// but only while she has no current club. A current club always wins, so a
// club spell left open by mistake shows up as that club rather than being
// hidden behind "Retired" (the admin save warns about it instead). See
// decision 0015.
export function isRetired<T extends { retired_on?: string | null; current_club?: unknown }>(
  player: T,
  now: Date = new Date()
): player is T & { retired_on: string } {
  if (!player.retired_on || player.current_club) return false;
  return new Date(player.retired_on) <= now;
}
