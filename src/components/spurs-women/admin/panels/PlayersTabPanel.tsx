'use client';

import { useCallback } from 'react';
import { PlayerForm } from '@/components/spurs-women/admin/PlayerForm';
import { PlayerHistoryModal } from '@/components/spurs-women/admin/modals/PlayerHistoryModal';
import { RelatedList } from '@/components/spurs-women/admin/RelatedList';
import { TabNav } from '@/components/spurs-women/admin/TabNav';
import { Pagination } from '@/components/spurs-women/admin/Pagination';
import { PlayersTable } from '@/components/spurs-women/admin/tables/PlayersTable';
import SearchInput from '@/components/spurs-women/SearchInput';
import { usePlayersAdmin } from '@/hooks/admin/usePlayersAdmin';
import { findTeamById, getTeamDisplayName, teamNameById } from '@/lib/utils/team-display';
import type { Match, PlayerStats, Team } from '@/types/spurs-women-admin';

// Shared by the Player Stats related list's Opponent column and its search filter
// (WEB-169), so the two stay in sync rather than re-deriving this independently.
// Exported (with matchesPlayerStatsSearch below) so this non-trivial logic gets its
// own direct unit tests rather than only indirect coverage through the rendered panel.
export function resolveOpponentName(stat: PlayerStats, match: Match | undefined, teams: Team[]): string {
  if (!match) return '';
  const opponentTeamId = match.home_team_id === stat.team_id ? match.away_team_id : match.home_team_id;
  return getTeamDisplayName(findTeamById(teams, opponentTeamId), '');
}

// The Player Stats related list's search predicate (WEB-169) - a plain function so it
// can be unit tested directly, wrapped in a useCallback below only where it needs to be
// a stable reference for useSearchPagination's memoization.
export function matchesPlayerStatsSearch(
  stat: PlayerStats,
  searchTerm: string,
  matches: Match[],
  teams: Team[]
): boolean {
  const term = searchTerm.toLowerCase();
  const match = matches.find((m) => m.id === stat.match_id);
  const opponentName = resolveOpponentName(stat, match, teams);
  return (match?.date ?? '').toLowerCase().includes(term) || opponentName.toLowerCase().includes(term);
}

interface PlayersTabPanelProps {
  playersAdmin: ReturnType<typeof usePlayersAdmin>;
  teams: Team[];
  matches: Match[];
  loading: boolean;
  openNewPlayerStats: (context: 'match' | 'player') => void;
  openEditPlayerStats: (stat: PlayerStats, context: 'match' | 'player') => void;
}

export function PlayersTabPanel({
  playersAdmin,
  teams,
  matches,
  loading,
  openNewPlayerStats,
  openEditPlayerStats,
}: PlayersTabPanelProps) {
  const {
    search: playerSearch,
    setSearch: setPlayerSearch,
    currentPage: playersCurrentPage,
    setCurrentPage: setPlayersCurrentPage,
    totalPages: playersTotalPages,
    filteredCount: filteredPlayersCount,
    paginatedItems: paginatedPlayers,
    perPage: playersPerPage,
    isPlayerEditMode,
    editingPlayerId,
    showPlayerForm,
    playerForm,
    setPlayerForm,
    playerEditTab,
    setPlayerEditTab,
    relatedPlayerStatsForPlayer,
    relatedPlayerHistory,
    relatedLoading,
    relatedPlayerStatsError,
    relatedPlayerHistoryError,
    handleEditPlayer,
    handleCancelEditPlayer,
    handleDeletePlayer,
    handlePlayerSubmit,
    showPlayerHistoryModal,
    editingPlayerHistoryId,
    playerHistoryForm,
    setPlayerHistoryForm,
    playerHistoryFormError,
    openNewPlayerHistory,
    openEditPlayerHistory,
    closePlayerHistoryModal,
    handleDeletePlayerHistory,
    handlePlayerHistorySubmit,
  } = playersAdmin;

  const playerStatsFilterFn = useCallback(
    (stat: PlayerStats, searchTerm: string) => matchesPlayerStatsSearch(stat, searchTerm, matches, teams),
    [matches, teams]
  );

  return (
    <>
      {isPlayerEditMode && (
        <TabNav
          className="mb-4 flex space-x-2"
          tabs={[
            { key: 'details', label: 'Details', panelId: 'player-details-panel' },
            { key: 'related', label: 'Related Records', panelId: 'player-related-panel' },
          ]}
          activeKey={playerEditTab}
          onChange={setPlayerEditTab}
        />
      )}

      {playerEditTab === 'details' && (isPlayerEditMode || showPlayerForm) && (
        <div id="player-details-panel" role="tabpanel" aria-labelledby="tab-details">
          <PlayerForm
            playerForm={playerForm}
            setPlayerForm={setPlayerForm}
            isPlayerEditMode={isPlayerEditMode}
            editingPlayerId={editingPlayerId}
            loading={loading}
            onSubmit={handlePlayerSubmit}
            onDelete={() => {
              if (editingPlayerId && confirm('Are you sure you want to delete this player?')) {
                handleDeletePlayer(editingPlayerId);
              }
            }}
            onCancel={handleCancelEditPlayer}
          />
        </div>
      )}

      {playerEditTab === 'related' && isPlayerEditMode && (
        <div id="player-related-panel" role="tabpanel" aria-labelledby="tab-related" className="space-y-4">
          {/* Player Stats related list - a player's whole career, which can grow long
              (unlike the Match tab's version of this list, capped at one squad), so
              this is the one RelatedList consumer that opts into search + pagination
              (WEB-169). */}
          <RelatedList
            title="Player Stats"
            records={relatedPlayerStatsForPlayer}
            columns={[
              {
                key: 'match_id',
                label: 'Match',
                render: (value: unknown) => {
                  const matchId = value as string;
                  const match = matches.find((m) => m.id === matchId);
                  return match ? `${match.date}` : matchId;
                },
              },
              {
                key: 'match_id',
                id: 'opponent',
                label: 'Opponent',
                render: (value: unknown, stat: PlayerStats) => {
                  const match = matches.find((m) => m.id === (value as string));
                  return resolveOpponentName(stat, match, teams) || '-';
                },
              },
              { key: 'started', label: 'Started', render: (value: unknown) => ((value as boolean) ? 'Yes' : 'No') },
              { key: 'goals', label: 'Goals' },
              { key: 'assists', label: 'Assists' },
            ]}
            onNew={() => openNewPlayerStats('player')}
            onRecordClick={(stat) => openEditPlayerStats(stat, 'player')}
            emptyMessage="No player stats records found"
            loading={relatedLoading}
            error={relatedPlayerStatsError}
            search={{
              id: 'player-stats',
              placeholder: 'Search by match date or opponent...',
              perPage: 10,
              filterFn: playerStatsFilterFn,
            }}
          />

          {/* Player History related list */}
          <RelatedList
            title="Player History"
            records={relatedPlayerHistory}
            columns={[
              {
                key: 'team_id',
                label: 'Team',
                render: (value: unknown) => teamNameById(teams, value as number),
              },
              { key: 'joined_on', label: 'Joined On' },
              { key: 'left_on', label: 'Left On' },
              { key: 'squad_number', label: 'Squad Number' },
              {
                key: 'on_loan_from_team_id',
                label: 'Loan From',
                render: (value: unknown) => {
                  const teamId = value as number | null;
                  return teamId ? teamNameById(teams, teamId) : '-';
                },
              },
            ]}
            onNew={openNewPlayerHistory}
            onRecordClick={openEditPlayerHistory}
            emptyMessage="No player history records found"
            loading={relatedLoading}
            error={relatedPlayerHistoryError}
          />
        </div>
      )}

      {/* Recent Records Preview */}
      <div className="mt-8 spurs-accent-card p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-semibold spurs-text">
            {playerSearch ? `All Players (${filteredPlayersCount} filtered)` : 'All Players'}
          </h3>
        </div>
        <div className="mb-4">
          <SearchInput
            id="admin-players-search"
            label="Search players"
            srOnlyLabel
            placeholder="Search players by name, position, or nationality..."
            value={playerSearch}
            onChange={setPlayerSearch}
          />
        </div>
        <PlayersTable players={paginatedPlayers} onSelect={handleEditPlayer} />
        <Pagination
          currentPage={playersCurrentPage}
          totalPages={playersTotalPages}
          totalItems={filteredPlayersCount}
          perPage={playersPerPage}
          itemLabel="players"
          onPageChange={setPlayersCurrentPage}
        />
      </div>

      {/* Player History Modal */}
      {showPlayerHistoryModal && (
        <PlayerHistoryModal
          editingPlayerHistoryId={editingPlayerHistoryId}
          form={playerHistoryForm}
          onChange={setPlayerHistoryForm}
          error={playerHistoryFormError}
          teams={teams}
          onCancel={closePlayerHistoryModal}
          onDelete={() => {
            if (editingPlayerHistoryId && confirm('Are you sure you want to delete this player history record?')) {
              handleDeletePlayerHistory(editingPlayerHistoryId);
              closePlayerHistoryModal();
            }
          }}
          onSubmit={handlePlayerHistorySubmit}
        />
      )}
    </>
  );
}
