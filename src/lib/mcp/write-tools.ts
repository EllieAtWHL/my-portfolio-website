// Write MCP tools for the private admin server (WEB-251), so Ellie can say
// "add Saturday's result, 2-1 v Arsenal" from Claude.
//
// SECURITY: these write with the service-role client (via the admin
// services), which bypasses RLS. Only src/app/spurs-women/mcp/admin/route.ts
// may import this module, and only behind its bearer-token check. Never import
// it from the public /spurs-women/mcp route or from read-tools.ts. A Jest test
// (src/app/spurs-women/mcp/__tests__/routes.test.ts) asserts the public route
// never loads it.
//
// Every tool calls a WEB-83 admin service (src/lib/admin/services/), never
// Supabase directly. So an MCP write gets the same zod validation, match score
// rules and cache invalidation as a save from the admin UI. There are
// deliberately no delete tools: deletes stay in the admin UI.
//
// The input schemas here describe the shape to the model (types, which fields
// exist, what they mean). The services own the real rules (ranges, lengths,
// cross-field checks), so those aren't repeated here and can't drift apart.
import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import { KIT_PATTERNS } from '@/lib/utils/kit-patterns';
import { slugify } from '@/lib/utils/slug';
import {
  AdminServiceError,
  createMatch,
  createPlayer,
  createPlayerHistory,
  createPlayerStats,
  findPlayerStatsId,
  createStadium,
  createStadiumName,
  createTeam,
  createMedia,
  findMediaIdsByUrl,
  findMediaRow,
  findPlayerHistoryIds,
  updateMatch,
  updateMedia,
  updatePlayer,
  updatePlayerHistory,
  updatePlayerStats,
  updateStadium,
  updateStadiumName,
  updateTeam,
  type ServiceResult,
} from '@/lib/admin/services';
import { buildMatchPayload } from '@/lib/admin-match-payload';
import { getAllTeams } from '@/lib/data/teams';
import { CACHE_TAGS } from '@/lib/data/cache-utils';
import { revalidateSiteTags } from './revalidate-site';
import { ToolInputError } from './read-tools';

interface ToolAnnotations {
  readOnlyHint: false;
  /** True when the tool can overwrite existing data. */
  destructiveHint: boolean;
  idempotentHint: boolean;
  openWorldHint: false;
}

export interface WriteTool {
  name: string;
  title: string;
  description: string;
  inputSchema: z.ZodObject;
  annotations: ToolAnnotations;
  /** Validates raw arguments against inputSchema, then runs the tool. */
  run: (args: unknown) => Promise<unknown>;
}

const CREATES: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
};
const OVERWRITES: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: false,
};

function defineTool<S extends z.ZodObject>(definition: {
  name: string;
  title: string;
  description: string;
  inputSchema: S;
  annotations: ToolAnnotations;
  handler: (args: z.infer<S>) => Promise<unknown>;
}): WriteTool {
  return {
    name: definition.name,
    title: definition.title,
    description: definition.description,
    inputSchema: definition.inputSchema,
    annotations: definition.annotations,
    run: async (args) => definition.handler(definition.inputSchema.parse(args ?? {})),
  };
}

/** What a write tool returns to the model: the saved row, plus any non-blocking warnings. */
function saved({ data, warnings }: ServiceResult) {
  return { saved: data[0] ?? null, warnings };
}

// Read before writing: the model should look the ids up rather than guess
// them, and check what's already stored before changing it.
const READ_FIRST = 'Look up ids with the search_*/list_* tools first - never guess an id.';

// The ids the read tools return: match, player, season and competition ids
// are UUIDs, team ids are integers. Shape only; the services check the format.
const recordId = (what: string) => z.string().describe(`${what} id (UUID).`);
const teamId = (what: string) => z.number().int().describe(`${what} id (integer, from search_teams).`);
const date = (what: string) => z.string().describe(`${what} (YYYY-MM-DD).`);
const nullableCount = (what: string) =>
  z.number().int().nullable().optional().describe(`${what}. null = not recorded.`);
const nullableText = (what: string) => z.string().nullable().optional().describe(what);
const flag = (what: string) => z.boolean().optional().describe(what);

async function getSpursTeamId(): Promise<number> {
  const spurs = (await getAllTeams()).find((team) => team.is_tottenham);
  if (!spurs) throw new Error('No team is marked is_tottenham');
  return spurs.id;
}

/**
 * Home and away team ids for a Spurs match, via buildMatchPayload so the MCP
 * tools and the admin form can't disagree about which side is which.
 */
async function matchTeams(isHomeMatch: boolean, opponentTeamId: number) {
  const { home_team_id, away_team_id } = buildMatchPayload(
    { is_home_match: isHomeMatch, home_team_id: opponentTeamId, away_team_id: opponentTeamId },
    { id: await getSpursTeamId() }
  );
  return { home_team_id, away_team_id };
}

// --- matches ---------------------------------------------------------------

const matchScoreShape = {
  spurs_score: nullableCount('Tottenham goals after 90 minutes'),
  opponent_score: nullableCount('Opponent goals after 90 minutes'),
  spurs_score_aet: nullableCount('Tottenham goals after extra time (cumulative, including the 90-minute goals)'),
  opponent_score_aet: nullableCount('Opponent goals after extra time (cumulative)'),
  spurs_score_pens: nullableCount('Tottenham penalties scored in the shootout'),
  opponent_score_pens: nullableCount('Opponent penalties scored in the shootout'),
};

const matchStatsShape = {
  attendance: nullableCount('Crowd size'),
  home_possession: z.number().nullable().optional().describe('Home possession % (0-100). null = not recorded.'),
  away_possession: z.number().nullable().optional().describe('Away possession % (0-100). null = not recorded.'),
  home_total_shots: nullableCount('Home total shots'),
  away_total_shots: nullableCount('Away total shots'),
  home_shots_on_target: nullableCount('Home shots on target'),
  away_shots_on_target: nullableCount('Away shots on target'),
  home_corners: nullableCount('Home corners'),
  away_corners: nullableCount('Away corners'),
};

const matchDetailsShape = {
  kickoff_time: nullableText('Kick-off time, HH:MM (UK time).'),
  is_neutral_venue: z.boolean().nullable().optional().describe('True for a neutral ground (e.g. a cup final).'),
  stadium_id: nullableText(
    'Ground id (UUID): the id from search_all_stadiums, or stadium_id from get_match. A Groundhopper-only ground ' +
      'becomes a Spurs Women ground when the match is saved.'
  ),
  attended: flag('Whether Ellie (the site owner) was at the match. Not the crowd size.'),
  cancelled: flag(
    'True for a fixture that was called off and never played (e.g. one left when 2019/20 was curtailed). ' +
      'A cancelled match has no score, stats or attendance: leave them out. A postponed match that was played ' +
      "later isn't cancelled; record it on the date it was played."
  ),
  notes: nullableText('Free-text notes.'),
};

const createMatchTool = defineTool({
  name: 'create_match',
  title: 'Create a match',
  description:
    'Add a Tottenham Hotspur Women fixture or result. ' +
    READ_FIRST +
    ' ' +
    'Get season_id from list_seasons, opponent_team_id from search_teams, stadium_id from search_all_stadiums, and ' +
    'competition_id from get_match on an earlier match in the same competition. ' +
    "Check get_upcoming_matches / get_matches_v_team first so you don't add a duplicate. " +
    "Leave scores out for a fixture that hasn't been played: missing scores and stats are saved as null (not 0). " +
    'For a fixture that was called off for good, set cancelled: true.',
  annotations: CREATES,
  inputSchema: z.object({
    season_id: recordId('Season'),
    competition_id: recordId('Competition'),
    date: date('Match date'),
    is_home_match: z.boolean().describe('True if Tottenham are the home side.'),
    opponent_team_id: teamId('Opponent team'),
    ...matchDetailsShape,
    ...matchScoreShape,
    ...matchStatsShape,
  }),
  handler: async ({ opponent_team_id, kickoff_time, stadium_id, is_neutral_venue, ...match }) => {
    // buildMatchPayload turns every missing score/stat into null (never 0),
    // exactly as for a save from the admin form.
    const payload = buildMatchPayload(
      {
        ...match,
        kickoff_time: kickoff_time ?? undefined,
        stadium_id: stadium_id ?? undefined,
        home_team_id: opponent_team_id,
        away_team_id: opponent_team_id,
      },
      { id: await getSpursTeamId() }
    );
    // The admin form has no neutral-venue input, so buildMatchPayload doesn't
    // carry it; pass it straight through.
    return saved(await createMatch({ ...payload, is_neutral_venue }));
  },
});

const updateMatchTool = defineTool({
  name: 'update_match',
  title: 'Update a match',
  description:
    'Change details of an existing match: date, kick-off, ground, notes, attendance, match stats and so on. ' +
    'Call get_match first to check the current values. Only the fields you pass change. Pass null to clear an optional value ' +
    '(a score, stat, kick-off, ground or notes). ' +
    'To change the opponent or home/away, pass both is_home_match and opponent_team_id. ' +
    'For just the score, set_match_score is simpler.',
  annotations: OVERWRITES,
  inputSchema: z.object({
    match_id: recordId('Match'),
    season_id: recordId('Season').optional(),
    competition_id: recordId('Competition').optional(),
    date: date('Match date').optional(),
    is_home_match: z.boolean().optional().describe('True if Tottenham are the home side. Pass with opponent_team_id.'),
    opponent_team_id: teamId('Opponent team').optional(),
    ...matchDetailsShape,
    ...matchScoreShape,
    ...matchStatsShape,
  }),
  handler: async ({ match_id, is_home_match, opponent_team_id, ...changes }) => {
    if ((is_home_match === undefined) !== (opponent_team_id === undefined)) {
      throw new ToolInputError(
        'Pass is_home_match and opponent_team_id together (get_match shows the current ones), so the home and ' +
          'away teams are set correctly. Nothing was saved.'
      );
    }
    const teams =
      is_home_match === undefined || opponent_team_id === undefined
        ? {}
        : { is_home_match, ...(await matchTeams(is_home_match, opponent_team_id)) };
    return saved(await updateMatch({ id: match_id, ...changes, ...teams }));
  },
});

const setMatchScoreTool = defineTool({
  name: 'set_match_score',
  title: 'Set a match score',
  description:
    'Record or correct the result of a match. Call get_match first to confirm it is the right one. ' +
    'Sets all six score fields at once: any extra-time or penalty score you leave out is cleared to null, so a ' +
    "corrected score can't keep a stale shootout. Extra time only if the 90-minute score was level; penalties " +
    'only if the deciding score was level. Pass null for both 90-minute scores to clear a result.',
  annotations: OVERWRITES,
  inputSchema: z.object({
    match_id: recordId('Match'),
    spurs_score: z.number().int().nullable().describe('Tottenham goals after 90 minutes.'),
    opponent_score: z.number().int().nullable().describe('Opponent goals after 90 minutes.'),
    spurs_score_aet: matchScoreShape.spurs_score_aet,
    opponent_score_aet: matchScoreShape.opponent_score_aet,
    spurs_score_pens: matchScoreShape.spurs_score_pens,
    opponent_score_pens: matchScoreShape.opponent_score_pens,
  }),
  handler: async ({ match_id, ...scores }) =>
    saved(
      await updateMatch({
        id: match_id,
        spurs_score: scores.spurs_score,
        opponent_score: scores.opponent_score,
        spurs_score_aet: scores.spurs_score_aet ?? null,
        opponent_score_aet: scores.opponent_score_aet ?? null,
        spurs_score_pens: scores.spurs_score_pens ?? null,
        opponent_score_pens: scores.opponent_score_pens ?? null,
      })
    ),
});

// --- player stats ----------------------------------------------------------

const playerStatsShape = {
  started: flag('Started the match.'),
  captain: z.boolean().nullable().optional().describe('Captained the side.'),
  was_substitute: flag('Came on as a substitute.'),
  was_unused_substitute: flag("On the bench but didn't play."),
  minute_on: nullableCount('Minute she came on'),
  minute_off: nullableCount('Minute she went off'),
  minutes_played: nullableCount('Minutes played'),
  goals: z.number().int().optional().describe('Goals scored (default 0).'),
  assists: z.number().int().optional().describe('Assists (default 0).'),
  yellow_cards: z.number().int().optional().describe('Yellow cards, 0-2 (default 0).'),
  red_cards: z.number().int().optional().describe('Red cards, 0-1 (default 0).'),
  clean_sheet: z.boolean().nullable().optional().describe('Kept a clean sheet (goalkeepers/defenders).'),
  saves: nullableCount('Saves'),
  shots: nullableCount('Shots'),
  shots_on_target: nullableCount('Shots on target'),
  passes_completed: nullableCount('Passes completed'),
  passes_attempted: nullableCount('Passes attempted'),
  tackles: nullableCount('Tackles'),
  interceptions: nullableCount('Interceptions'),
  clearances: nullableCount('Clearances'),
  fouls_committed: nullableCount('Fouls committed'),
  fouls_won: nullableCount('Fouls won'),
  offsides: nullableCount('Offsides'),
  player_rating: z.number().nullable().optional().describe('Rating out of 10. null = not rated.'),
  player_of_the_match: flag('Player of the match.'),
};

const addPlayerStatsTool = defineTool({
  name: 'add_player_stats',
  title: "Add a player's match stats",
  description:
    "Record one player's appearance and stats for a match (one call per player). " +
    READ_FIRST +
    ' ' +
    'Get player_id from search_players and match_id from get_previous_matches or get_match; get_match also shows ' +
    'who already has stats. For a new appearance, stats you leave out are not recorded (null), not 0. If she ' +
    'already has stats for that match, only the fields you pass change, the rest (and her team) are kept, and ' +
    'null clears a field.',
  annotations: OVERWRITES,
  inputSchema: z.object({
    player_id: recordId('Player'),
    match_id: recordId('Match'),
    team_id: teamId('The team she played for')
      .optional()
      .describe('The team she played for (integer, from search_teams). Defaults to Tottenham for a new appearance.'),
    ...playerStatsShape,
  }),
  handler: async ({ player_id, match_id, team_id, ...stats }) => {
    // An existing row goes through the update service, which checks the
    // merged row and keeps its stored team. The create service is an upsert
    // that would only check the new fields, and the Tottenham default would
    // move an opponent's player to Spurs.
    const existingId = await findPlayerStatsId({ player_id, match_id });
    if (existingId) {
      return saved(
        await updatePlayerStats({ id: existingId, ...stats, ...(team_id === undefined ? {} : { team_id }) })
      );
    }
    return saved(
      await createPlayerStats({ player_id, match_id, ...stats, team_id: team_id ?? (await getSpursTeamId()) })
    );
  },
});

const updatePlayerStatsTool = defineTool({
  name: 'update_player_stats',
  title: "Update a player's match stats",
  description:
    "Correct an existing player_stats row by its own id: player_stats_id on each player in get_match's " +
    'line-ups. Call get_match first. Only the fields you pass change; pass null to clear a stat, minute, rating or captain. ' +
    'If you only have the player and match, add_player_stats does the same job.',
  annotations: OVERWRITES,
  inputSchema: z.object({
    player_stats_id: recordId('The player_stats row'),
    team_id: teamId('The team she played for').optional(),
    ...playerStatsShape,
  }),
  handler: async ({ player_stats_id, ...changes }) =>
    saved(await updatePlayerStats({ id: player_stats_id, ...changes })),
});

// --- players ---------------------------------------------------------------

const playerShape = {
  first_name: nullableText('First name.'),
  date_of_birth: nullableText('Date of birth (YYYY-MM-DD).'),
  nationality: nullableText('Nationality, e.g. "England".'),
  position: z.enum(['Goalkeeper', 'Defender', 'Midfielder', 'Forward']).nullable().optional().describe('Position.'),
  height_cm: nullableCount('Height in cm'),
  weight_kg: nullableCount('Weight in kg'),
  profile_image_url: nullableText('Profile photo URL (http/https).'),
  legacy_number: nullableCount("Legacy number (the club's all-time player number)"),
  retired_on: nullableText(
    'Date she retired from playing (YYYY-MM-DD). Close her last club spell too (update_player_history), or the site ' +
      'keeps showing that club. ' +
      'Pass null if she comes out of retirement.'
  ),
};

const createPlayerTool = defineTool({
  name: 'create_player',
  title: 'Create a player',
  description:
    "Add a new player. Call search_players first (try the surname, and spelling without accents) so you don't " +
    'add a duplicate. Squad numbers and club spells are player history: add them with add_player_history.',
  annotations: CREATES,
  inputSchema: z.object({
    last_name: z.string().describe('Surname (required).'),
    ...playerShape,
  }),
  handler: async (player) => saved(await createPlayer(player)),
});

const updatePlayerTool = defineTool({
  name: 'update_player',
  title: 'Update a player',
  description:
    "Change an existing player's profile. Call get_player first to check the current values. " +
    'Only the fields you pass change; pass null to clear any field except last_name.',
  annotations: OVERWRITES,
  inputSchema: z.object({
    player_id: recordId('Player'),
    last_name: z.string().optional().describe('Surname.'),
    ...playerShape,
  }),
  handler: async ({ player_id, ...changes }) => saved(await updatePlayer({ id: player_id, ...changes })),
});

// --- player history (club spells) -----------------------------------------

// One row per spell at a club, at Tottenham or anywhere else (WEB-337). The
// player page lists every row as her club history, and her current club is
// the most recently joined row with no left_on.
const playerHistoryShape = {
  squad_number: nullableCount('Squad number she wore in this spell'),
  left_on: nullableText('Date she left (YYYY-MM-DD). Leave out or null while the spell is ongoing.'),
  on_loan_from_team_id: z
    .number()
    .int()
    .nullable()
    .optional()
    .describe('For a loan: the parent club she was loaned from (integer team id). null = not a loan.'),
};

const addPlayerHistoryTool = defineTool({
  name: 'add_player_history',
  title: "Add a club spell to a player's history",
  description:
    "Record one spell at a club in a player's club history: Tottenham or any other club, before or after her time " +
    'at Tottenham, or a loan. ' +
    READ_FIRST +
    ' ' +
    'Call get_player first: its club_history shows the spells already recorded (it can lag behind writes made since ' +
    'the last refresh_cache, but a spell at the same club from the same date is refused anyway). ' +
    "Get team_id from search_teams; if the club isn't there, add it with create_team. " +
    'One row per spell, and a new row when her squad number changes partway through a spell (adjoining dates). ' +
    'Leave left_on out only for the club she is at now: an open spell becomes her current club. ' +
    'For a loan, team_id is the club she went to and on_loan_from_team_id her parent club. ' +
    "The saved row's id is the history_id that update_player_history takes.",
  annotations: CREATES,
  inputSchema: z.object({
    player_id: recordId('Player'),
    team_id: teamId('The club'),
    joined_on: date('Date she joined'),
    ...playerHistoryShape,
  }),
  handler: async (history) => {
    // Uncached, so a spell added earlier in the same session counts too.
    const existing = await findPlayerHistoryIds(history);
    if (existing.length > 0) {
      throw new ToolInputError(
        `She already has a spell at that club from ${history.joined_on} (history id ${existing[0]}). ` +
          'Use update_player_history to change it.'
      );
    }
    return saved(await createPlayerHistory(history));
  },
});

const updatePlayerHistoryTool = defineTool({
  name: 'update_player_history',
  title: "Update a club spell in a player's history",
  description:
    "Correct an existing club spell by its id: history_id on each entry in get_player's club_history. " +
    'Call get_player first to check the current values. Only the fields you pass change; pass null to clear ' +
    'left_on (the spell is ongoing again), squad_number or on_loan_from_team_id (not a loan). ' +
    'Use it to close a spell when she leaves a club, by setting left_on.',
  annotations: OVERWRITES,
  inputSchema: z.object({
    history_id: recordId('The player_history row'),
    team_id: teamId('The club').optional(),
    joined_on: date('Date she joined').optional(),
    ...playerHistoryShape,
  }),
  handler: async ({ history_id, ...changes }) => saved(await updatePlayerHistory({ id: history_id, ...changes })),
});

// --- teams and grounds -----------------------------------------------------

// is_tottenham is deliberately left out of both team tools: the site finds
// Tottenham's matches through it, so only the admin UI can set it.
const teamShape = {
  short_name: nullableText('Short name shown in fixtures, e.g. "Arsenal".'),
  primary_color: nullableText('Primary colour as a Tailwind colour name, e.g. "red-600" or "white".'),
  secondary_color: nullableText('Secondary colour as a Tailwind colour name.'),
  kit_pattern: z
    .enum(KIT_PATTERNS)
    .optional()
    .describe(
      'Pattern of the home kit, drawn in the secondary colour over the primary: plain (the default), stripes ' +
        '(vertical), hoops (horizontal), halves, sleeves (contrasting sleeves), sash (diagonal), centre_band (one ' +
        'broad vertical panel, e.g. Ajax), centre_stripe (one narrow vertical stripe, e.g. PSG) or chest_band (one ' +
        'horizontal band across the chest, e.g. Motherwell).'
    ),
};

const createTeamTool = defineTool({
  name: 'create_team',
  title: 'Create a team',
  description:
    'Add a new team: an opponent, or a club a player has played for. Call search_teams first (try the short name ' +
    "too) so you don't add a duplicate. Returns the new team's integer id, for create_match or add_player_history. " +
    "A team only appears on the site's Teams page once it has a match against Tottenham.",
  annotations: CREATES,
  inputSchema: z.object({
    name: z.string().describe('Full name, e.g. "Arsenal Women".'),
    ...teamShape,
  }),
  handler: async (team) => saved(await createTeam(team)),
});

const updateTeamTool = defineTool({
  name: 'update_team',
  title: 'Update a team',
  description:
    "Change an existing team's name, short name, colours or kit pattern by its integer id. Call search_teams or get_team " +
    'first to check the current values. Only the fields you pass change; pass null to clear the short name or a ' +
    "colour. Whether a team is Tottenham (is_tottenham) can't be changed here: that is done in the admin UI.",
  annotations: OVERWRITES,
  inputSchema: z.object({
    team_id: teamId('The team'),
    name: z.string().optional().describe('Full name, e.g. "Arsenal Women".'),
    ...teamShape,
  }),
  handler: async ({ team_id, ...changes }) => saved(await updateTeam({ id: team_id, ...changes })),
});

// Coordinates and the Wikidata id come from the caller's own research (e.g.
// Wikidata): the tools don't look anything up (WEB-370).
const stadiumShape = {
  city: nullableText('Town or city, e.g. "Leyton".'),
  country: nullableText('Country, e.g. "England".'),
  address_line_1: nullableText('First line of the address.'),
  postcode: nullableText('Postcode.'),
  latitude: z.number().nullable().optional().describe('Latitude in decimal degrees (-90 to 90).'),
  longitude: z.number().nullable().optional().describe('Longitude in decimal degrees (-180 to 180).'),
  capacity: nullableCount('Capacity'),
  opened_date: nullableText('Date the ground opened (YYYY-MM-DD).'),
  closed_date: nullableText('Date the ground closed (YYYY-MM-DD). Leave out if it is still open.'),
  home_team_id: z
    .number()
    .int()
    .nullable()
    .optional()
    .describe("The club whose home ground it is (integer team id, from search_teams). null = nobody's."),
  wikidata_qid: nullableText('Wikidata id, e.g. "Q19542".'),
};
const STADIUM_SLUG = z
  .string()
  .describe('URL slug: lowercase letters, numbers and single hyphens, e.g. "brisbane-road". Must be unique.');
const SPURS_WOMEN_GROUND =
  'Whether it is a Spurs Women ground. Leave it out: the ground becomes one by itself when its first match is ' +
  'saved, and a Spurs Women ground with no matches would show on the stadium pages.';

const createStadiumTool = defineTool({
  name: 'create_stadium',
  title: 'Create a ground',
  description:
    "Add a new ground. Call search_all_stadiums first (try the town and any sponsor's name) so you don't add a " +
    'duplicate: it also finds the Groundhopper-only grounds that search_stadiums leaves out. ' +
    "Returns the new ground's id, for create_match's stadium_id. Leave spurs_women out: the ground stays " +
    'Groundhopper-only until a match is saved there, then becomes a Spurs Women ground automatically. ' +
    'Add sponsor or former names afterwards with add_stadium_name. ' +
    'Then call refresh_cache with "stadiums" and "matches" so the site shows it.',
  annotations: CREATES,
  inputSchema: z.object({
    name: z.string().describe('Current name, e.g. "Brisbane Road".'),
    slug: STADIUM_SLUG.optional().describe(
      'URL slug: lowercase letters, numbers and single hyphens. Leave it out to make it from the name, the way ' +
        'the admin form does ("St Andrew\'s Stadium" -> "st-andrews-stadium"). Pass one if that slug is already ' +
        'taken (search_all_stadiums shows every slug), e.g. with the city added: "memorial-stadium-bristol". Must be unique.'
    ),
    ...stadiumShape,
    spurs_women: z.boolean().optional().describe(`${SPURS_WOMEN_GROUND} Default false.`),
  }),
  // The same slugify as the admin form and the Groundhopper import (WEB-371).
  handler: async ({ spurs_women, slug, ...stadium }) =>
    saved(await createStadium({ ...stadium, slug: slug ?? slugify(stadium.name), spurs_women: spurs_women ?? false })),
});

const updateStadiumTool = defineTool({
  name: 'update_stadium',
  title: 'Update a ground',
  description:
    'Correct an existing ground by its id (from search_all_stadiums): coordinates, capacity, address and so on. ' +
    'Only the fields you pass change; pass null to clear an optional field. ' +
    'A new sponsored name is a stadium name: use add_stadium_name rather than renaming the ground. ' +
    "A Spurs Women ground with matches (cancelled ones included) can't stop being one. " +
    'Then call refresh_cache with "stadiums" and "matches".',
  annotations: OVERWRITES,
  inputSchema: z.object({
    stadium_id: recordId('Ground'),
    name: z.string().optional().describe('Name.'),
    slug: STADIUM_SLUG.optional(),
    ...stadiumShape,
    spurs_women: z.boolean().optional().describe(SPURS_WOMEN_GROUND),
  }),
  handler: async ({ stadium_id, ...changes }) => saved(await updateStadium({ id: stadium_id, ...changes })),
});

const stadiumNameShape = {
  valid_to: nullableText('Date the name stopped being used (YYYY-MM-DD). Leave out or null while it is still in use.'),
  is_primary: flag('Whether this is the name to show by default.'),
};

const addStadiumNameTool = defineTool({
  name: 'add_stadium_name',
  title: 'Add a stadium name',
  description:
    'Record a new name for an existing ground, e.g. a new sponsored name. Get stadium_id from search_all_stadiums: ' +
    "its name_history shows the names already recorded, so you don't add one twice. Set valid_from to the date " +
    "the name took effect. A ground's names can't overlap (both dates count as in use), so if it replaces a name " +
    'still in use, first end that one with update_stadium_name, setting its valid_to to the day before. ' +
    'Then call refresh_cache with "stadium-names", "stadiums" and "matches".',
  annotations: CREATES,
  inputSchema: z.object({
    stadium_id: recordId('Ground'),
    name: z.string().describe("The ground's name."),
    valid_from: date('Date the name took effect'),
    ...stadiumNameShape,
  }),
  handler: async (stadiumName) => saved(await createStadiumName(stadiumName)),
});

const updateStadiumNameTool = defineTool({
  name: 'update_stadium_name',
  title: 'Update a stadium name',
  description:
    "Correct an existing name of a ground by its id: name_id on each entry in search_all_stadiums' name_history. " +
    "Use it to end a name when a new one takes over (set valid_to to the day before the new name's valid_from), " +
    'or to fix a spelling or date. Dates that would overlap another name of the ground are refused. Only the fields ' +
    'you pass change; pass null to clear valid_to (the name is in use again). The name stays on its ground. ' +
    'Then call refresh_cache with "stadium-names", "stadiums" and "matches".',
  annotations: OVERWRITES,
  inputSchema: z.object({
    name_id: recordId('The stadium_names row'),
    name: z.string().optional().describe("The ground's name."),
    valid_from: date('Date the name took effect').optional(),
    ...stadiumNameShape,
  }),
  handler: async ({ name_id, ...changes }) => saved(await updateStadiumName({ id: name_id, ...changes })),
});

// --- media ---------------------------------------------------------------

// Photos and photo albums come from Ellie's own photos through the admin
// upload flow, so these tools only handle links (WEB-324).
const LINK_MEDIA_TYPES = ['article', 'social media', 'video-external'] as const;

/** Refuses a link that's already on the match, other than the row being changed. */
async function refuseDuplicateLink(match_id: string, url: string, ownId?: string) {
  const existing = (await findMediaIdsByUrl({ match_id, url: url.trim() })).filter((id) => id !== ownId);
  if (existing.length > 0) {
    throw new ToolInputError(
      `That url is already linked to this match (media id ${existing[0]}). Use update_media to change it.`
    );
  }
}

const mediaShape = {
  title: nullableText('Title shown on the match page, e.g. the article headline or video title.'),
  caption: nullableText('Optional caption or short description.'),
  sort_order: z.number().int().optional().describe("Display order within the match's media, lower first (default 0)."),
};

const addMediaTool = defineTool({
  name: 'add_media',
  title: 'Add a media link to a match',
  description:
    'Link an article, social media post or video to a match. Call get_match first: its media list shows what is ' +
    "already linked, and the same url can't be added twice to one match. " +
    'type "video-external" is a YouTube (or other) video link, "social media" a post (e.g. Bluesky), "article" a ' +
    'news report or blog post. Photos and photo albums are added through the admin upload flow, not here.',
  annotations: CREATES,
  inputSchema: z.object({
    match_id: recordId('Match'),
    type: z.enum(LINK_MEDIA_TYPES).describe('What the link is.'),
    url: z.string().describe('The link (http/https).'),
    ...mediaShape,
  }),
  handler: async ({ match_id, url, ...media }) => {
    await refuseDuplicateLink(match_id, url);
    return saved(await createMedia({ match_id, url, ...media }));
  },
});

const updateMediaTool = defineTool({
  name: 'update_media',
  title: 'Update a match media link',
  description:
    "Correct an existing media link by its id (the id on each item in get_match's media). Call get_match first. " +
    'Only the fields you pass change; pass null to clear the title or caption. ' +
    'To move a link to another match, pass match_id. Only article, social media and video links can be changed ' +
    'here: photos and photo albums are managed in the admin UI.',
  annotations: OVERWRITES,
  inputSchema: z.object({
    media_id: recordId('The media row'),
    match_id: recordId('Match').optional(),
    type: z.enum(LINK_MEDIA_TYPES).optional().describe('What the link is.'),
    url: z.string().optional().describe('The link (http/https).'),
    ...mediaShape,
  }),
  handler: async ({ media_id, ...changes }) => {
    const current = await findMediaRow({ id: media_id });
    if (!current) throw new AdminServiceError('Media not found', 404);
    if (!(LINK_MEDIA_TYPES as readonly string[]).includes(current.type)) {
      throw new ToolInputError(`That media row is a ${current.type}, which is managed in the admin UI, not here.`);
    }
    if (changes.match_id !== undefined || changes.url !== undefined) {
      await refuseDuplicateLink(changes.match_id ?? current.match_id, changes.url ?? current.url, media_id);
    }
    return saved(await updateMedia({ id: media_id, ...changes }));
  },
});

// --- cache -----------------------------------------------------------------

const CACHE_TAG_VALUES = Object.values(CACHE_TAGS) as [string, ...string[]];

const refreshCacheTool = defineTool({
  name: 'refresh_cache',
  title: 'Refresh the site cache',
  description:
    "Clear the site's cached data so pages show the latest saves. Call it once after a batch of writes " +
    "(for example after adding all of a research ticket's media links), not after every write. " +
    'Pass the tags to clear, or leave tags out to clear everything. Writes to media need "media", match ' +
    'details and scores "matches", player stats "players" and "matches", club history "players" and "teams", team names and colours "teams", "matches", "players" and "stadiums", grounds "stadiums" and "matches", ' +
    'stadium names "stadium-names", "stadiums" and "matches".',
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  inputSchema: z.object({
    tags: z.array(z.enum(CACHE_TAG_VALUES)).min(1).optional().describe('Cache tags to clear. Default: all of them.'),
  }),
  handler: async ({ tags }) => {
    const refreshed = tags ?? CACHE_TAG_VALUES;
    try {
      await revalidateSiteTags(refreshed);
    } catch (error) {
      // A configuration problem, not bad data: say so, so the model doesn't
      // re-check or redo the writes it just made.
      console.error('MCP tool refresh_cache failed:', error);
      throw new ToolInputError(
        `The cache could not be refreshed (${error instanceof Error ? error.message : 'unknown error'}). ` +
          'Earlier saves are kept and will show on the site when the cache expires; tell the user rather than retrying.'
      );
    }
    return { refreshed };
  },
});

export const writeTools: WriteTool[] = [
  createMatchTool,
  updateMatchTool,
  setMatchScoreTool,
  addPlayerStatsTool,
  updatePlayerStatsTool,
  createPlayerTool,
  updatePlayerTool,
  addPlayerHistoryTool,
  updatePlayerHistoryTool,
  createTeamTool,
  updateTeamTool,
  createStadiumTool,
  updateStadiumTool,
  addStadiumNameTool,
  updateStadiumNameTool,
  addMediaTool,
  updateMediaTool,
  refreshCacheTool,
];

/** Appends "Nothing was saved." as its own sentence, e.g. "Match not found. Nothing was saved." */
function withNothingSaved(message: string): string {
  if (message.endsWith('Nothing was saved.')) return message;
  return `${/[.!?]$/.test(message) ? message : `${message}.`} Nothing was saved.`;
}

/** Runs a write tool and converts its outcome into an MCP tool result. */
export async function callWriteTool(tool: WriteTool, args: unknown) {
  try {
    const data = await tool.run(args);
    return { content: [{ type: 'text' as const, text: JSON.stringify(data) }] };
  } catch (error) {
    // Invalid input, a broken match score rule and a missing row are all
    // explained to the model so it can fix the call. The services validate
    // before writing, and each write is a single statement, so in every one of
    // these cases nothing was saved.
    let message = 'Something went wrong saving that. Check the current data with the get_* tools before retrying.';
    if (error instanceof AdminServiceError || error instanceof ToolInputError) {
      message = withNothingSaved(error.message);
    } else if (error instanceof z.ZodError) {
      message = withNothingSaved(`Invalid input: ${z.prettifyError(error)}`);
    } else {
      console.error(`MCP tool ${tool.name} failed:`, error);
    }
    return { content: [{ type: 'text' as const, text: message }], isError: true };
  }
}

export function registerWriteTools(server: McpServer): void {
  for (const tool of writeTools) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: tool.annotations,
      },
      (args: unknown) => callWriteTool(tool, args)
    );
  }
}
