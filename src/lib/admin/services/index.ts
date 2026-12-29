// Admin write services (WEB-83): one validated code path for every admin
// write, shared by the /spurs-women/api/admin/* route handlers and the admin MCP write
// tools (WEB-251). Server-only - they use the service-role client, which
// bypasses RLS, so never import this from a client component or from the
// public MCP server's read tools.
export { createMatch, updateMatch, deleteMatch, matchFields } from './matches';
export {
  createPlayer,
  updatePlayer,
  deletePlayer,
  playerFields,
  PLAYER_POSITIONS,
  RETIRED_WITH_CURRENT_CLUB_WARNING,
} from './players';
export { createTeam, updateTeam, deleteTeam, teamFields } from './teams';
export {
  createStadium,
  updateStadium,
  deleteStadium,
  findAllStadiums,
  stadiumFields,
  type AdminStadiumName,
  type AdminStadiumSummary,
} from './stadia';
export { createStadiumName, updateStadiumName, deleteStadiumName, stadiumNameFields } from './stadium-names';
export {
  createMedia,
  updateMedia,
  deleteMedia,
  findMediaIdsByUrl,
  findMediaRow,
  mediaFields,
  MEDIA_TYPES,
} from './media';
export {
  createPlayerHistory,
  updatePlayerHistory,
  deletePlayerHistory,
  findPlayerHistoryIds,
  playerHistoryFields,
  SPELL_AFTER_RETIREMENT_WARNING,
} from './player-history';
export {
  createPlayerStats,
  updatePlayerStats,
  deletePlayerStats,
  findPlayerStatsId,
  playerStatsFields,
} from './player-stats';
export { AdminServiceError } from './errors';
export type { ServiceResult } from './crud';
