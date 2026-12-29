import type { Match } from '@/lib/data/matches';
import type { Player } from '@/lib/data/players';
import { TOTTENHAM_TEAM_ID } from '@/lib/data/player-history';
import type { Team } from '@/lib/data/stadiums';
import type { KitPattern } from '@/lib/utils/kit-patterns';
import { getFinalScore, getMatchRecord, type MatchRecord } from '@/lib/utils/match-result';
import { getTeamColor } from '@/lib/utils/team-colors';

// What the Spurs Women share cards and descriptions show (WEB-318), worked
// out from the data layer's rows. Pure, so Jest covers every case without
// rendering an image.

export type MatchCardStatus = 'played' | 'fixture' | 'cancelled';

export interface MatchCardSide {
  name: string;
  /** The deciding score (after extra time if it was played); null when there isn't one. */
  score: number | null;
  isTottenham: boolean;
}

export interface MatchCardData {
  status: MatchCardStatus;
  competition: string | null;
  /** e.g. "Sun 20 Dec 2026" */
  date: string | null;
  home: MatchCardSide;
  away: MatchCardSide;
  /** "14:00", or null when the kick-off time isn't known. */
  kickOff: string | null;
  /** Whether extra time was played. */
  extraTime: boolean;
  /** The shootout score, home side first ("3-5"), or null if there wasn't one. */
  penalties: string | null;
  /** FULL TIME, AFTER EXTRA TIME, or FT/AET with the shootout score; null unless played. */
  resultLabel: string | null;
  ground: string | null;
}

export interface PlayerCardData {
  name: string;
  squadNumber: number | null;
  legacyNumber: number | null;
  position: string | null;
  /** The flag emoji from her nationality ("🇯🇵"), drawn as an image on the card. */
  flag: string | null;
  /** Her nationality without the flag ("Japan"). */
  country: string | null;
  /** "Tottenham Hotspur Women", or "Former Tottenham Hotspur Women player". */
  clubLine: string;
}

// Stored as a stadium name so a behind-closed-doors match has a "ground" (see MatchInfo).
const BEHIND_CLOSED_DOORS = 'Behind-Closed-Doors';

/** "2026-12-20" → "Sun 20 Dec 2026". Dates are calendar dates, so read as UTC. */
export function formatCardDate(date: string | null | undefined): string | null {
  if (!date) return null;
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed
    .toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    .replace(',', '');
}

/** "14:00:00" → "14:00"; anything that isn't a time → null. */
export function formatKickOff(time: string | null | undefined): string | null {
  const match = time?.match(/^(\d{1,2}):(\d{2})/);
  return match ? `${match[1].padStart(2, '0')}:${match[2]}` : null;
}

// The full name, as the match page's title has it, not the short one.
function teamName(team: Match['home_team']): string {
  return team?.name || team?.short_name || 'TBC';
}

export function matchCardData(match: Match): MatchCardData {
  const final = match.cancelled ? null : getFinalScore(match);
  const status: MatchCardStatus = match.cancelled ? 'cancelled' : final ? 'played' : 'fixture';

  const spursHome = match.is_home_match;
  const homeScore = final ? (spursHome ? final.spurs : final.opponent) : null;
  const awayScore = final ? (spursHome ? final.opponent : final.spurs) : null;

  const extraTime = status === 'played' && match.spurs_score_aet != null && match.opponent_score_aet != null;
  const penalties =
    status === 'played' && match.spurs_score_pens != null && match.opponent_score_pens != null
      ? spursHome
        ? `${match.spurs_score_pens}-${match.opponent_score_pens}`
        : `${match.opponent_score_pens}-${match.spurs_score_pens}`
      : null;
  // League Cup ties go straight to penalties, so a shootout isn't always after extra time.
  const resultLabel =
    status !== 'played'
      ? null
      : penalties
        ? `${extraTime ? 'AET' : 'FT'} · ${penalties} ON PENS`
        : extraTime
          ? 'AFTER EXTRA TIME'
          : 'FULL TIME';

  const ground = match.stadium_display_name
    ? match.stadium_display_name === BEHIND_CLOSED_DOORS
      ? 'Behind closed doors'
      : match.stadium_display_name
    : null;

  return {
    status,
    competition: match.competitions?.name || null,
    date: formatCardDate(match.date),
    home: {
      name: teamName(match.home_team),
      score: homeScore,
      isTottenham: !!match.home_team?.is_tottenham,
    },
    away: {
      name: teamName(match.away_team),
      score: awayScore,
      isTottenham: !!match.away_team?.is_tottenham,
    },
    kickOff: formatKickOff(match.kickoff_time),
    extraTime,
    penalties,
    resultLabel,
    ground,
  };
}

/** "Women's Super League, Sun 20 Dec 2026, at Ground." - whatever of it is known. */
function detailsSentence(parts: Array<string | null>, ground: string | null): string {
  const text = [...parts, ground ? `at ${ground}` : null].filter(Boolean).join(', ');
  return text ? ` ${text.charAt(0).toUpperCase()}${text.slice(1)}.` : '';
}

/** The share description for a match page: the score and competition once played. */
export function matchDescription(card: MatchCardData): string {
  const teams = `${card.home.name} v ${card.away.name}`;

  if (card.status === 'played') {
    const extra = [card.extraTime && 'after extra time', card.penalties && `${card.penalties} on penalties`]
      .filter(Boolean)
      .join(', ');
    const score = `${card.home.name} ${card.home.score}-${card.away.score} ${card.away.name}`;
    return `Full time: ${score}${extra ? ` ${extra}` : ''}.${detailsSentence([card.competition, card.date], card.ground)}`;
  }

  if (card.status === 'cancelled') {
    return `Cancelled: ${teams}, not played.${detailsSentence([card.competition, card.date], null)}`;
  }

  const kickOff = card.kickOff ? `kick-off ${card.kickOff}` : null;
  return `Fixture: ${teams}.${detailsSentence([card.competition, card.date, kickOff], card.ground)}`;
}

export function playerName(player: Pick<Player, 'first_name' | 'last_name'>): string {
  return player.first_name && player.last_name
    ? `${player.first_name} ${player.last_name}`
    : player.last_name || player.first_name || 'Player';
}

// A flag emoji at the start of the nationality: two regional indicators
// (🇯🇵), or a black flag with tag letters (🏴 England, Scotland, Wales).
const LEADING_FLAG = /^(\p{RI}{2}|\u{1F3F4}[\u{E0020}-\u{E007E}]+\u{E007F})\s*/u;

/** "🇯🇵 Japan" → flag "🇯🇵", country "Japan". Either part can be missing. */
export function splitNationality(nationality: string | null | undefined): {
  flag: string | null;
  country: string | null;
} {
  const text = nationality?.trim() ?? '';
  const match = text.match(LEADING_FLAG);
  return {
    flag: match?.[1] ?? null,
    country: (match ? text.slice(match[0].length) : text).trim() || null,
  };
}

/**
 * Whether she's at Tottenham now: true with an ongoing Tottenham row in her
 * club history (so a Spurs player out on loan still counts), false once every
 * Tottenham spell that has started has ended. null when no Tottenham row has
 * started - an announced signing, or history that lists only other clubs - so
 * the card never calls someone a former player who hasn't played for Spurs.
 */
export function isAtTottenham(player: Pick<Player, 'history'>, now: Date = new Date()): boolean | null {
  const started = (player.history ?? []).filter(
    (row) => row.team?.id === TOTTENHAM_TEAM_ID && (!row.joined_on || new Date(row.joined_on) <= now)
  );
  if (!started.length) return null;
  return started.some((row) => !row.left_on || new Date(row.left_on) > now);
}

export function playerCardData(player: Player, now: Date = new Date()): PlayerCardData {
  const { flag, country } = splitNationality(player.nationality);
  return {
    name: playerName(player),
    squadNumber: player.squad_number ?? null,
    legacyNumber: player.legacy_number ?? null,
    position: player.position?.trim() || null,
    flag,
    country,
    clubLine:
      isAtTottenham(player, now) === false ? 'Former Tottenham Hotspur Women player' : 'Tottenham Hotspur Women',
  };
}

/** The share description for a player page: what the card shows, in words. */
export function playerDescription(card: PlayerCardData): string {
  const details = [
    card.squadNumber != null ? `number ${card.squadNumber}` : null,
    card.position,
    card.country,
    card.legacyNumber != null ? `legacy number ${card.legacyNumber}` : null,
  ]
    .filter(Boolean)
    .join(', ');
  const former = card.clubLine.startsWith('Former');
  return `${card.name}${details ? `, ${details}` : ''}. ${
    former
      ? 'Former Tottenham Hotspur Women player: profile and appearances.'
      : 'Player profile and appearances for Tottenham Hotspur Women.'
  }`;
}

export interface TeamCardData {
  name: string;
  /** Hex colours, from the team's Tailwind colour names. */
  primaryColor: string;
  secondaryColor: string;
  kitPattern: KitPattern | null;
  isTottenham: boolean;
  /** Tottenham's record against them (or overall, for Tottenham); null if none played. */
  record: MatchRecord | null;
}

export function teamCardData(team: Team, matches: Match[]): TeamCardData {
  const record = getMatchRecord(matches);
  return {
    name: team.name,
    primaryColor: getTeamColor(team.primary_color || undefined),
    secondaryColor: getTeamColor(team.secondary_color || undefined),
    kitPattern: team.kit_pattern ?? null,
    isTottenham: team.is_tottenham,
    record: record.played > 0 ? record : null,
  };
}

/** "played 14, won 5, drawn 3, lost 6" */
function recordText(record: MatchRecord): string {
  return `played ${record.played}, won ${record.wins}, drawn ${record.draws}, lost ${record.losses}`;
}

/** The share description for a team page: Tottenham's record against them. */
export function teamDescription(card: TeamCardData): string {
  if (!card.record) return `Matches and players for ${card.name} - Tottenham Hotspur Women`;
  return card.isTottenham
    ? `Tottenham Hotspur Women's record in every match on file: ${recordText(card.record)}.`
    : `Tottenham Hotspur Women against ${card.name}: ${recordText(card.record)}. Matches and players.`;
}

/** The share description for a season page: the season's record, once a match has a result. */
export function seasonDescription(seasonName: string, matches: Match[]): string {
  const record = getMatchRecord(matches);
  return record.played > 0
    ? `Tottenham Hotspur Women in ${seasonName}: ${recordText(record)}. Results and statistics.`
    : `View matches and statistics for ${seasonName}`;
}

/** The season card's record, or null before any match has a result. */
export function seasonRecord(matches: Match[]): MatchRecord | null {
  const record = getMatchRecord(matches);
  return record.played > 0 ? record : null;
}
