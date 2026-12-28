import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/Button';
import LegacyNumberBadge from '@/components/spurs-women/LegacyNumberBadge';
import { getPositionSortOrder } from '@/lib/utils/player-position';
import { compareNullableNumbers } from '@/lib/utils/sort';
import { isRetired } from '@/lib/utils/player-status';
import { formatTottenhamSpells, tottenhamSpellSortKey } from '@/lib/utils/tottenham-spells';
import type { TeamRosterPlayer } from '@/lib/data/teams';
import { formatStat, MIN_MINUTES_FOR_RATES } from '@/lib/utils/player-stats';

interface PlayerTableProps {
  players: TeamRosterPlayer[];
  // Caps the table at a fixed height with its own internal scrollbar - a good
  // fit when the table sits alongside other content (e.g. the team roster
  // page's tabs/stadium card), but not for a page where the table is the
  // only content and should just flow to its full length.
  constrainHeight?: boolean;
  // current_club is resolved by getAllPlayers (the all-players index) and by
  // getPlayersForTeam for a non-Tottenham team (whose Former tab shows it,
  // WEB-344), but not for Tottenham's own roster, whose Current/Former tabs
  // already say where she stands at Spurs. Off by default so the column
  // doesn't show a misleading dash for every row wherever it's left unresolved.
  showCurrentClub?: boolean;
  // Apps, starts, minutes, goals, assists, rates, POTM and card columns
  // (Tottenham career figures). Off on a non-Tottenham team's roster,
  // where they'd only count matches against Spurs (WEB-344).
  showStats?: boolean;
  // When she was at Tottenham, from tottenham_spells - which only a
  // non-Tottenham team's roster resolves (WEB-344).
  showSpursSpell?: boolean;
}

type SortColumn =
  'squad_number' | 'name' | 'nationality' | 'position' | 'current_club' | 'spurs_spell' | StatColumn | 'legacy_number';
type SortDirection = 'asc' | 'desc';

type StatColumn =
  | 'appearances'
  | 'starts'
  | 'sub_appearances'
  | 'minutes'
  | 'goals'
  | 'assists'
  | 'minutes_per_goal'
  | 'goal_contributions_per_90'
  | 'player_of_the_match'
  | 'yellow_cards'
  | 'red_cards';

const RATE_NOTE = `A dash means under ${MIN_MINUTES_FOR_RATES} minutes played, or no goals.`;

// The stat columns, in order (WEB-375). `title` explains an abbreviation on hover.
const STAT_COLUMNS: { column: StatColumn; label: string; title?: string; decimals?: number }[] = [
  { column: 'appearances', label: 'Apps', title: 'Appearances (starts and sub appearances)' },
  { column: 'starts', label: 'Starts', title: 'Appearances in the starting line-up' },
  { column: 'sub_appearances', label: 'Sub', title: 'Appearances off the bench' },
  { column: 'minutes', label: 'Mins', title: 'Minutes played' },
  { column: 'goals', label: 'Goals' },
  { column: 'assists', label: 'Assists' },
  { column: 'minutes_per_goal', label: 'Mins/Goal', title: `Minutes per goal. ${RATE_NOTE}` },
  {
    column: 'goal_contributions_per_90',
    label: 'G+A/90',
    title: `Goals plus assists per 90 minutes. A dash means under ${MIN_MINUTES_FOR_RATES} minutes played.`,
    decimals: 2,
  },
  { column: 'player_of_the_match', label: 'POTM', title: 'Player of the match awards' },
  { column: 'yellow_cards', label: 'Yellows', title: 'Yellow cards' },
  { column: 'red_cards', label: 'Reds', title: 'Red cards' },
];

// Kept on screen while the table scrolls sideways (on mobile, mostly), on the
// card's own background so the columns scrolling under it don't show through.
const STICKY_NAME = 'sticky left-0 z-[1] bg-[var(--spurs-panel)]';
// The row's hover tint, layered over that background, so it reaches the sticky cell.
const STICKY_ROW_HOVER = 'group-hover:bg-[linear-gradient(var(--spurs-opacity-20),var(--spurs-opacity-20))]';

// Sorts on the text the column shows, so retired players sort as "Retired"
// among the club names and players with no club recorded sort together.
function currentClubSortKey(player: TeamRosterPlayer): string {
  if (player.current_club) return player.current_club.name.toLowerCase();
  return isRetired(player) ? 'retired' : '';
}

export default function PlayerTable({
  players,
  constrainHeight = true,
  showCurrentClub = false,
  showStats = true,
  showSpursSpell = false,
}: PlayerTableProps) {
  const [sortColumn, setSortColumn] = useState<SortColumn>('name');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  const handleSort = (column: SortColumn) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  const getSortedPlayers = () => {
    const sorted = [...players];
    sorted.sort((a, b) => {
      let aValue: string | number;
      let bValue: string | number;

      switch (sortColumn) {
        // Matters more now than when this table only ever showed a team's
        // current squad (all numbered): the all-players index also lists
        // players with no squad number.
        case 'squad_number':
          return compareNullableNumbers(a.squad_number, b.squad_number, sortDirection);
        case 'name':
          aValue = `${a.last_name}, ${a.first_name || ''}`.toLowerCase();
          bValue = `${b.last_name}, ${b.first_name || ''}`.toLowerCase();
          break;
        case 'nationality':
          aValue = (a.nationality || '').toLowerCase();
          bValue = (b.nationality || '').toLowerCase();
          break;
        // On-pitch order (Goalkeeper, Defender, Midfielder, Forward), not
        // alphabetical - see getPositionSortOrder.
        case 'position':
          return compareNullableNumbers(
            getPositionSortOrder(a.position),
            getPositionSortOrder(b.position),
            sortDirection
          );
        case 'current_club':
          aValue = currentClubSortKey(a);
          bValue = currentClubSortKey(b);
          break;
        // Stats are optional on TeamRosterPlayer, but only ever shown (and so
        // sorted) where they're all present. A rate with no value (a dash)
        // sorts last either way.
        case 'appearances':
        case 'starts':
        case 'sub_appearances':
        case 'minutes':
        case 'goals':
        case 'assists':
        case 'minutes_per_goal':
        case 'goal_contributions_per_90':
        case 'player_of_the_match':
        case 'yellow_cards':
        case 'red_cards':
          return compareNullableNumbers(a[sortColumn], b[sortColumn], sortDirection);
        case 'spurs_spell':
          return compareNullableNumbers(
            tottenhamSpellSortKey(a.tottenham_spells),
            tottenhamSpellSortKey(b.tottenham_spells),
            sortDirection
          );
        case 'legacy_number':
          return compareNullableNumbers(a.legacy_number, b.legacy_number, sortDirection);
        default:
          return 0;
      }

      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
    return sorted;
  };

  // A real button in each header, so sorting works from the keyboard, with
  // aria-sort on the header for screen readers (the arrow is visual only).
  const sortHeader = (
    column: SortColumn,
    label: string,
    { align = 'left', title, className = '' }: { align?: 'left' | 'center'; title?: string; className?: string } = {}
  ) => {
    const active = sortColumn === column;
    return (
      <th
        key={column}
        scope="col"
        aria-sort={active ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
        className={`py-2 px-2 ${align === 'center' ? 'text-center' : 'text-left'} ${className}`}
      >
        <Button
          variant="ghost"
          size="xs"
          onClick={() => handleSort(column)}
          className="spurs-text font-semibold whitespace-nowrap"
        >
          {title ? (
            <abbr title={title} className="no-underline">
              {label}
            </abbr>
          ) : (
            label
          )}
          {active && <span aria-hidden="true">{sortDirection === 'asc' ? ' ↑' : ' ↓'}</span>}
        </Button>
      </th>
    );
  };

  const sortedPlayers = getSortedPlayers();

  if (players.length === 0) {
    return <div className="text-center text-[var(--spurs-text-subtle)] py-8">No players to display</div>;
  }

  return (
    <div className={constrainHeight ? 'overflow-x-auto max-h-96 overflow-y-auto' : 'overflow-x-auto'}>
      <table className="w-full">
        <thead className="sticky top-0 z-10" style={{ backgroundColor: 'var(--spurs-panel)' }}>
          <tr className="border-b border-[var(--spurs-table-border)]">
            {sortHeader('squad_number', '#', { align: 'center', title: 'Squad number' })}
            {sortHeader('legacy_number', 'Legacy #', { align: 'center', title: 'Legacy number' })}
            {sortHeader('name', 'Name', { className: STICKY_NAME })}
            {sortHeader('nationality', 'Nationality')}
            {sortHeader('position', 'Position')}
            {showCurrentClub && sortHeader('current_club', 'Current Club')}
            {showSpursSpell && sortHeader('spurs_spell', 'Spurs Spell')}
            {showStats &&
              STAT_COLUMNS.map(({ column, label, title }) => sortHeader(column, label, { align: 'center', title }))}
          </tr>
        </thead>
        <tbody>
          {sortedPlayers.map((player) => (
            <tr
              key={player.id}
              className="group border-b border-[var(--spurs-table-row-border)] hover:bg-[var(--spurs-opacity-20)]"
            >
              <td className="py-3 px-4 text-center spurs-text font-bold">
                {/* `||` rather than `!= null`: a genuine squad_number of 0 would show '-' too -
                    known limitation, see the matching note in getSquadNumberFromHistory */}
                {player.squad_number || '-'}
              </td>
              <td className="py-3 px-4 text-center spurs-text">
                {player.legacy_number != null ? <LegacyNumberBadge number={player.legacy_number} size="sm" /> : '-'}
              </td>
              <td className={`py-3 px-4 spurs-text ${STICKY_NAME} ${STICKY_ROW_HOVER}`}>
                <Link
                  href={`/spurs-women/players/${player.id}`}
                  className="font-medium hover:underline transition-colors"
                  style={{ color: 'var(--spurs-dark-text)' }}
                >
                  {player.first_name && `${player.first_name} `}
                  {player.last_name}
                </Link>
              </td>
              <td className="py-3 px-4 spurs-text opacity-75">{player.nationality || '-'}</td>
              <td className="py-3 px-4 spurs-text opacity-75">{player.position || '-'}</td>
              {showCurrentClub && (
                <td className="py-3 px-4 spurs-text opacity-75">
                  {player.current_club
                    ? player.current_club.onLoanFrom
                      ? `${player.current_club.name} (on loan from ${player.current_club.onLoanFrom.name})`
                      : player.current_club.name
                    : isRetired(player)
                      ? 'Retired'
                      : '-'}
                </td>
              )}
              {showSpursSpell && (
                <td className="py-3 px-4 spurs-text opacity-75 whitespace-nowrap">
                  {formatTottenhamSpells(player.tottenham_spells) || '-'}
                </td>
              )}
              {showStats &&
                STAT_COLUMNS.map(({ column, decimals }) => (
                  <td key={column} className="py-3 px-4 text-center spurs-text">
                    {formatStat(player[column], decimals)}
                  </td>
                ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
