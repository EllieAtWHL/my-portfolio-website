import { DataTable } from './DataTable';
import { findTeamById, getTeamDisplayName } from '@/lib/utils/team-display';
import type { Match, Team, Competition } from '@/types/spurs-women-admin';

interface MatchesTableProps {
  matches: Match[];
  teams: Team[];
  competitions: Competition[];
  onSelect: (match: Match) => void;
}

export function MatchesTable({ matches, teams, competitions, onSelect }: MatchesTableProps) {
  return (
    <DataTable
      records={matches}
      getRowKey={(match) => match.id}
      onRowClick={onSelect}
      emptyMessage="No matches found"
      columns={[
        { key: 'date', label: 'Date', render: (match) => match.date },
        {
          key: 'teams',
          label: 'Teams',
          render: (match) => (
            <>
              {getTeamDisplayName(findTeamById(teams, match.home_team_id), 'TBC')} vs{' '}
              {getTeamDisplayName(findTeamById(teams, match.away_team_id), 'TBC')}
            </>
          ),
        },
        {
          key: 'competition',
          label: 'Competition',
          render: (match) => competitions.find((c) => c.id === match.competition_id)?.nickname,
        },
        {
          key: 'score',
          label: 'Score',
          render: (match) => (
            <>
              {match.spurs_score ?? '-'} - {match.opponent_score ?? '-'}
            </>
          ),
        },
        { key: 'venue', label: 'Venue', render: (match) => match.stadium_display_name },
      ]}
    />
  );
}
