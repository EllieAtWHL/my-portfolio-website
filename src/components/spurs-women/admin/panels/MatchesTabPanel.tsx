'use client';

import { MatchForm } from '@/components/spurs-women/admin/MatchForm';
import { MediaModal } from '@/components/spurs-women/admin/modals/MediaModal';
import { PhotoUploadModal } from '@/components/spurs-women/admin/modals/PhotoUploadModal';
import { RelatedList } from '@/components/spurs-women/admin/RelatedList';
import { TabNav } from '@/components/spurs-women/admin/TabNav';
import { Pagination } from '@/components/spurs-women/admin/Pagination';
import { MatchesTable } from '@/components/spurs-women/admin/tables/MatchesTable';
import SearchInput from '@/components/spurs-women/SearchInput';
import { useMatchesAdmin } from '@/hooks/admin/useMatchesAdmin';
import { usePhotoUploadModal } from '@/hooks/admin/usePhotoUploadModal';
import type { Competition, Media, Player, PlayerStats, Season, Stadium, Team } from '@/types/spurs-women-admin';

interface MatchesTabPanelProps {
  matchesAdmin: ReturnType<typeof useMatchesAdmin>;
  photoUpload: ReturnType<typeof usePhotoUploadModal>;
  seasons: Season[];
  competitions: Competition[];
  teams: Team[];
  stadiums: Stadium[];
  players: Player[];
  loading: boolean;
  openNewPlayerStats: (context: 'match' | 'player') => void;
  openEditPlayerStats: (stat: PlayerStats, context: 'match' | 'player') => void;
}

export function MatchesTabPanel({
  matchesAdmin,
  photoUpload,
  seasons,
  competitions,
  teams,
  stadiums,
  players,
  loading,
  openNewPlayerStats,
  openEditPlayerStats,
}: MatchesTabPanelProps) {
  const {
    search: matchSearch,
    setSearch: setMatchSearch,
    currentPage: matchesCurrentPage,
    setCurrentPage: setMatchesCurrentPage,
    totalPages: matchesTotalPages,
    filteredCount: filteredMatchesCount,
    paginatedItems: paginatedMatches,
    perPage: matchesPerPage,
    isEditMode,
    editingMatchId,
    showMatchForm,
    matchForm,
    setMatchForm,
    matchEditTab,
    setMatchEditTab,
    showExtraTimeSection,
    setShowExtraTimeSection,
    showStatsSection,
    setShowStatsSection,
    relatedPlayerStats,
    getMediaByType,
    relatedLoading,
    relatedMediaError,
    relatedPlayerStatsError,
    handleEditMatch,
    handleCancelEdit,
    handleDeleteMatch,
    handleMatchSubmit,
    showMediaModal,
    editingMediaId,
    newMediaForm,
    setNewMediaForm,
    openNewMedia,
    openEditMedia,
    closeMediaModal,
    handleDeleteMedia,
    handleMediaSubmit,
    getCurrentStadiumName,
  } = matchesAdmin;

  return (
    <>
      {isEditMode && (
        <TabNav
          className="mb-4 flex space-x-2"
          tabs={[
            { key: 'details', label: 'Details', panelId: 'match-details-panel' },
            { key: 'related', label: 'Related Records', panelId: 'match-related-panel' },
          ]}
          activeKey={matchEditTab}
          onChange={setMatchEditTab}
        />
      )}

      {matchEditTab === 'details' && (isEditMode || showMatchForm) && (
        <div id="match-details-panel" role="tabpanel" aria-labelledby="tab-details">
          <MatchForm
            matchForm={matchForm}
            setMatchForm={setMatchForm}
            seasons={seasons}
            competitions={competitions}
            teams={teams}
            stadiums={stadiums}
            isEditMode={isEditMode}
            editingMatchId={editingMatchId}
            loading={loading}
            sectionState={{
              showStats: showStatsSection,
              showExtraTime: showExtraTimeSection,
              setShowStats: setShowStatsSection,
              setShowExtraTime: setShowExtraTimeSection,
            }}
            getCurrentStadiumName={getCurrentStadiumName}
            onSubmit={handleMatchSubmit}
            onDelete={() => {
              if (confirm('Are you sure you want to delete this match?')) {
                handleDeleteMatch(editingMatchId!);
              }
            }}
            onCancel={handleCancelEdit}
          />
        </div>
      )}

      {matchEditTab === 'related' && isEditMode && (
        <div id="match-related-panel" role="tabpanel" aria-labelledby="tab-related" className="space-y-4">
          {/* Media related lists grouped by type. "Photo Album" routes to the
              WEB-149 upload flow instead of the generic media form - there's
              never a good reason to hand-type a gallery folder key, and at
              most one photo-album row exists per match, so both "+ New" and
              clicking the existing row open the same upload modal. */}
          {Object.entries(getMediaByType()).map(([mediaType, mediaRecords]) => (
            <RelatedList
              key={mediaType}
              title={`${mediaType.charAt(0).toUpperCase() + mediaType.slice(1)}`}
              records={mediaRecords}
              columns={[
                { key: 'title', label: 'Title' },
                {
                  key: 'url',
                  label: 'URL',
                  render: (value: unknown) => {
                    const url = value as string;
                    return (
                      <a href={url} target="_blank" rel="noopener noreferrer" className="spurs-text hover:underline">
                        {url.length > 50 ? `${url.substring(0, 50)}...` : url}
                      </a>
                    );
                  },
                },
                { key: 'sort_order', label: 'Sort Order' },
              ]}
              onNew={() =>
                mediaType === 'photo album'
                  ? photoUpload.openPhotoUploadModal()
                  : openNewMedia(mediaType as Media['type'])
              }
              onRecordClick={mediaType === 'photo album' ? () => photoUpload.openPhotoUploadModal() : openEditMedia}
              emptyMessage={`No ${mediaType} records found`}
              loading={relatedLoading}
              error={relatedMediaError}
            />
          ))}

          {/* Player Stats related list */}
          <RelatedList
            title="Player Stats"
            records={relatedPlayerStats}
            columns={[
              {
                key: 'player_id',
                label: 'Player',
                render: (value: unknown) => {
                  const playerId = value as string;
                  const player = players.find((p) => p.id === playerId);
                  return player ? `${player.first_name} ${player.last_name}` : playerId;
                },
              },
              { key: 'started', label: 'Started', render: (value: unknown) => ((value as boolean) ? 'Yes' : 'No') },
              { key: 'captain', label: 'Captain', render: (value: unknown) => ((value as boolean) ? 'Yes' : 'No') },
              { key: 'goals', label: 'Goals' },
              { key: 'assists', label: 'Assists' },
            ]}
            onNew={() => openNewPlayerStats('match')}
            onRecordClick={(stat) => openEditPlayerStats(stat, 'match')}
            emptyMessage="No player stats records found"
            loading={relatedLoading}
            error={relatedPlayerStatsError}
          />
        </div>
      )}

      {/* Recent Records Preview */}
      <div className="mt-8 spurs-accent-card p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-semibold spurs-text">
            {matchSearch ? `All Matches (${filteredMatchesCount} filtered)` : 'All Matches'}
          </h3>
        </div>
        <div className="mb-4">
          <SearchInput
            id="admin-matches-search"
            label="Search matches"
            srOnlyLabel
            placeholder="Search matches by date, opponent, or stadium..."
            value={matchSearch}
            onChange={setMatchSearch}
          />
        </div>
        <MatchesTable matches={paginatedMatches} teams={teams} competitions={competitions} onSelect={handleEditMatch} />
        <Pagination
          currentPage={matchesCurrentPage}
          totalPages={matchesTotalPages}
          totalItems={filteredMatchesCount}
          perPage={matchesPerPage}
          itemLabel="matches"
          onPageChange={setMatchesCurrentPage}
        />
      </div>

      {/* Media Modal */}
      {showMediaModal && (
        <MediaModal
          editingMediaId={editingMediaId}
          form={newMediaForm}
          onChange={setNewMediaForm}
          onCancel={closeMediaModal}
          onDelete={() => {
            if (editingMediaId && confirm('Are you sure you want to delete this media item?')) {
              handleDeleteMedia(editingMediaId);
              closeMediaModal();
            }
          }}
          onSubmit={handleMediaSubmit}
        />
      )}

      {photoUpload.showPhotoUploadModal && (
        <PhotoUploadModal
          photoQueue={photoUpload.photoQueue}
          finalizeStatus={photoUpload.finalizeStatus}
          finalizeError={photoUpload.finalizeError}
          onFilesSelected={photoUpload.addFiles}
          onRetry={photoUpload.retryItem}
          onRetryFinalize={photoUpload.retryFinalize}
          onClose={photoUpload.closePhotoUploadModal}
        />
      )}
    </>
  );
}
