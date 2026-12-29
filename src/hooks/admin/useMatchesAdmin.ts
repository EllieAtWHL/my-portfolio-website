import { useCallback, useRef, useState } from 'react';
import { useSearchPagination } from '@/hooks/useSearchPagination';
import { callAdminApi, describeAdminError } from '@/lib/api-client';
import { useRelatedRecords, relatedRecordsError } from '@/hooks/admin/useRelatedRecords';
import { buildMatchPayload } from '@/lib/admin-match-payload';
import { getCurrentStadiumName } from '@/lib/admin-stadium-names';
import { findTeamById } from '@/lib/utils/team-display';
import type { Match, Media, PlayerStats, Team, Stadium, StadiumName } from '@/types/spurs-women-admin';

const MATCHES_PER_PAGE = 20;

const emptyMatchForm: Partial<Match> = {
  season_id: '',
  competition_id: '',
  date: '',
  kickoff_time: '',
  is_home_match: true,
  spurs_score: null,
  opponent_score: null,
  spurs_score_aet: null,
  opponent_score_aet: null,
  spurs_score_pens: null,
  opponent_score_pens: null,
  stadium_id: '',
  attended: false,
  cancelled: false,
  notes: '',
  home_team_id: 1,
  away_team_id: 1,
  attendance: null,
  home_possession: null,
  away_possession: null,
  home_total_shots: null,
  away_total_shots: null,
  home_shots_on_target: null,
  away_shots_on_target: null,
  home_corners: null,
  away_corners: null,
};

const emptyMediaForm: Partial<Media> = {
  match_id: '',
  type: 'social media',
  title: '',
  url: '',
  caption: '',
  sort_order: 0,
};

interface UseMatchesAdminArgs {
  matches: Match[];
  setMatches: (matches: Match[]) => void;
  teams: Team[];
  stadiums: Stadium[];
  stadiumNames: StadiumName[];
  setLoading: (loading: boolean) => void;
  showMessage: (text: string, type: 'success' | 'error') => void;
}

export function useMatchesAdmin({
  matches,
  setMatches,
  teams,
  stadiums,
  stadiumNames,
  setLoading,
  showMessage,
}: UseMatchesAdminArgs) {
  const matchFilterFn = useCallback(
    (match: Match, search: string) => {
      const searchTerm = search.toLowerCase();
      const homeTeam = findTeamById(teams, match.home_team_id);
      const awayTeam = findTeamById(teams, match.away_team_id);
      const homeTeamShortName = homeTeam?.short_name || '';
      const homeTeamFullName = homeTeam?.name || '';
      const awayTeamShortName = awayTeam?.short_name || '';
      const awayTeamFullName = awayTeam?.name || '';
      return (
        match.date?.toLowerCase().includes(searchTerm) ||
        homeTeamShortName.toLowerCase().includes(searchTerm) ||
        homeTeamFullName.toLowerCase().includes(searchTerm) ||
        awayTeamShortName.toLowerCase().includes(searchTerm) ||
        awayTeamFullName.toLowerCase().includes(searchTerm) ||
        match.stadium_display_name?.toLowerCase().includes(searchTerm)
      );
    },
    [teams]
  );
  const search = useSearchPagination(matches, matchFilterFn, MATCHES_PER_PAGE);
  const { setCurrentPage } = search;

  const resolveStadiumName = useCallback(
    (stadiumId: string, matchDate: string) => getCurrentStadiumName(stadiums, stadiumNames, stadiumId, matchDate),
    [stadiums, stadiumNames]
  );

  const [isEditMode, setIsEditMode] = useState(false);
  const [editingMatchId, setEditingMatchId] = useState<string | null>(null);
  const [showMatchForm, setShowMatchForm] = useState(false);
  const [matchForm, setMatchForm] = useState<Partial<Match>>(emptyMatchForm);
  const [matchEditTab, setMatchEditTab] = useState<'details' | 'related'>('details');
  const [showExtraTimeSection, setShowExtraTimeSection] = useState(false);
  const [showStatsSection, setShowStatsSection] = useState(false);

  const [relatedMedia, setRelatedMedia, relatedMediaError, setRelatedMediaError] = useRelatedRecords<Media>();
  const [relatedPlayerStats, setRelatedPlayerStats, relatedPlayerStatsError, setRelatedPlayerStatsError] =
    useRelatedRecords<PlayerStats>();

  const [showMediaModal, setShowMediaModal] = useState(false);
  const [editingMediaId, setEditingMediaId] = useState<string | null>(null);
  const [newMediaForm, setNewMediaForm] = useState<Partial<Media>>(emptyMediaForm);

  const getMediaByType = useCallback(() => {
    const grouped: Record<string, Media[]> = {
      photo: [],
      'photo album': [],
      article: [],
      'social media': [],
      'video-external': [],
    };
    relatedMedia.forEach((media) => {
      if (grouped[media.type]) {
        grouped[media.type].push(media);
      }
    });
    return grouped;
  }, [relatedMedia]);

  const [relatedLoading, setRelatedLoading] = useState(false);
  // Bumped on every open/close, so a related-records fetch for a match that's
  // no longer open can't overwrite the one that is.
  const relatedRequest = useRef(0);

  // Leaves edit mode and empties the form. Shared by Cancel, "+ New Match" and
  // the tab-change reset, so none of them carry the last record's values into
  // a new one (WEB-372).
  const clearMatchForm = useCallback(() => {
    relatedRequest.current += 1;
    setIsEditMode(false);
    setEditingMatchId(null);
    setShowExtraTimeSection(false);
    setShowStatsSection(false);
    setMatchForm(emptyMatchForm);
    setMatchEditTab('details');
    setRelatedMedia([]);
    setRelatedPlayerStats([]);
    setRelatedLoading(false);
  }, [setRelatedMedia, setRelatedPlayerStats]);

  const handleCancelEdit = useCallback(() => {
    clearMatchForm();
    setShowMatchForm(false);
  }, [clearMatchForm]);

  const openNewMatch = useCallback(() => {
    clearMatchForm();
    setShowMatchForm(true);
  }, [clearMatchForm]);

  const handleEditMatch = useCallback(
    async (match: Match) => {
      const request = ++relatedRequest.current;
      setIsEditMode(true);
      setShowMatchForm(true);
      setEditingMatchId(match.id);
      setMatchEditTab('details');
      window.scrollTo({ top: 250, left: 0, behavior: 'smooth' });

      // Try to match the stadium by comparing stadium_id with stadium_display_name
      const matchedStadium = stadiums.find((s) => {
        if (s.id === match.stadium_id) {
          return true;
        }
        // A blank display name must not fall through to the fuzzy-name checks
        // below: every string .includes('') is true, so without this guard a
        // blank name would "match" the first stadium in the list regardless of
        // its actual id, silently reassigning the match's stadium on save.
        if (!match.stadium_display_name) {
          return false;
        }
        const currentName = resolveStadiumName(s.id, match.date);
        const displayNameLower = match.stadium_display_name.toLowerCase();
        const currentNameLower = currentName.toLowerCase();

        return (
          currentName === match.stadium_display_name ||
          currentNameLower === displayNameLower ||
          displayNameLower.includes(currentNameLower) ||
          currentNameLower.includes(displayNameLower)
        );
      });

      const stadiumIdValue = matchedStadium ? matchedStadium.id : match.stadium_id || '';

      setMatchForm({
        season_id: match.season_id,
        competition_id: match.competition_id,
        date: match.date,
        kickoff_time: match.kickoff_time || '',
        is_home_match: match.is_home_match,
        spurs_score: match.spurs_score,
        opponent_score: match.opponent_score,
        spurs_score_aet: match.spurs_score_aet,
        opponent_score_aet: match.opponent_score_aet,
        spurs_score_pens: match.spurs_score_pens,
        opponent_score_pens: match.opponent_score_pens,
        stadium_id: stadiumIdValue,
        attended: match.attended,
        cancelled: match.cancelled ?? false,
        notes: match.notes || '',
        home_team_id: match.home_team_id,
        away_team_id: match.away_team_id,
        attendance: match.attendance,
        home_possession: match.home_possession,
        away_possession: match.away_possession,
        home_total_shots: match.home_total_shots,
        away_total_shots: match.away_total_shots,
        home_shots_on_target: match.home_shots_on_target,
        away_shots_on_target: match.away_shots_on_target,
        home_corners: match.home_corners,
        away_corners: match.away_corners,
      });
      setRelatedMedia([]);
      setRelatedPlayerStats([]);
      setRelatedLoading(true);

      // allSettled, so one failed request doesn't blank the other list too.
      const [mediaRes, playerStatsRes] = await Promise.allSettled([
        callAdminApi('media', 'GET', undefined, { match_id: match.id }),
        callAdminApi('player-stats', 'GET', undefined, { match_id: match.id }),
      ]);
      if (request !== relatedRequest.current) return;

      if (mediaRes.status === 'fulfilled') {
        if (mediaRes.value.data) setRelatedMedia(mediaRes.value.data as Media[]);
      } else {
        console.error('Error fetching related media:', mediaRes.reason);
        setRelatedMediaError(relatedRecordsError('match'));
      }
      if (playerStatsRes.status === 'fulfilled') {
        if (playerStatsRes.value.data) setRelatedPlayerStats(playerStatsRes.value.data as PlayerStats[]);
      } else {
        console.error('Error fetching related player stats:', playerStatsRes.reason);
        setRelatedPlayerStatsError(relatedRecordsError('match'));
      }
      setRelatedLoading(false);
    },
    [
      stadiums,
      resolveStadiumName,
      setRelatedMedia,
      setRelatedPlayerStats,
      setRelatedMediaError,
      setRelatedPlayerStatsError,
    ]
  );

  const handleDeleteMatch = useCallback(
    async (matchId: string) => {
      setLoading(true);
      try {
        await callAdminApi('matches', 'DELETE', { id: matchId });
        showMessage('Match deleted successfully', 'success');

        try {
          const matchesResponse = await callAdminApi('matches', 'GET');
          if (matchesResponse.data) setMatches(matchesResponse.data as Match[]);
        } catch (error) {
          console.error('Error reloading matches:', error);
        }
      } catch (error) {
        console.error('Error deleting match:', error);
        showMessage('Error deleting match', 'error');
      } finally {
        setLoading(false);
      }
    },
    [setLoading, showMessage, setMatches]
  );

  const handleMatchSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setLoading(true);

      try {
        const spursTeam = teams.find((t) => t.is_tottenham);
        if (!spursTeam) {
          showMessage('Tottenham team not found', 'error');
          return;
        }

        if (!matchForm.season_id || !matchForm.competition_id || !matchForm.date || !matchForm.away_team_id) {
          showMessage('Please fill in all required fields', 'error');
          return;
        }

        const payload = buildMatchPayload(matchForm, spursTeam);

        let response;
        if (isEditMode && editingMatchId) {
          response = await fetch('/spurs-women/api/admin/matches', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: editingMatchId, ...payload }),
          });
        } else {
          response = await fetch('/spurs-women/api/admin/matches', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
        }

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || `Failed to ${isEditMode ? 'update' : 'create'} match`);
        }

        // Warnings (e.g. penalties with no extra-time score) don't block the
        // save, but are worth repeating once the form has closed.
        const warnings: string[] = Array.isArray(result.warnings) ? result.warnings : [];
        const saved = isEditMode ? 'Match updated successfully' : 'Match created successfully';
        showMessage(warnings.length > 0 ? `${saved}. ${warnings.join(' ')}` : saved, 'success');

        handleCancelEdit();

        try {
          const matchesResponse = await fetch('/spurs-women/api/admin/matches');
          const matchesResult = await matchesResponse.json();
          if (matchesResult.data) setMatches(matchesResult.data as Match[]);
        } catch (error) {
          console.error('Error reloading matches:', error);
        }
      } catch (error) {
        console.error(`Error ${isEditMode ? 'updating' : 'creating'} match:`, error);

        let errorMessage = isEditMode ? 'Error updating match' : 'Error creating match';
        if (error && typeof error === 'object') {
          if ('message' in error) {
            errorMessage = `${isEditMode ? 'Error updating match' : 'Error creating match'}: ${error.message}`;
          } else if ('code' in error) {
            errorMessage = `${isEditMode ? 'Error updating match' : 'Error creating match'}: ${error.code}`;
          } else {
            errorMessage = `${isEditMode ? 'Error updating match' : 'Error creating match'}: ${JSON.stringify(error)}`;
          }
        } else if (typeof error === 'string') {
          errorMessage = `${isEditMode ? 'Error updating match' : 'Error creating match'}: ${error}`;
        }

        showMessage(errorMessage, 'error');
      } finally {
        setLoading(false);
      }
    },
    [matchForm, isEditMode, editingMatchId, teams, setLoading, showMessage, handleCancelEdit, setMatches]
  );

  const closeMediaModal = useCallback(() => {
    setShowMediaModal(false);
    setEditingMediaId(null);
    setNewMediaForm(emptyMediaForm);
  }, []);

  const openNewMedia = useCallback(
    (mediaType: Media['type']) => {
      setNewMediaForm({ match_id: editingMatchId!, type: mediaType, title: '', url: '', caption: '', sort_order: 0 });
      setShowMediaModal(true);
    },
    [editingMatchId]
  );

  const openEditMedia = useCallback((media: Media) => {
    setEditingMediaId(media.id);
    setNewMediaForm({
      match_id: media.match_id,
      type: media.type,
      title: media.title || '',
      url: media.url || '',
      caption: media.caption || '',
      sort_order: media.sort_order || 0,
    });
    setShowMediaModal(true);
  }, []);

  const refreshRelatedMedia = useCallback(async () => {
    if (!editingMatchId) return;
    const mediaRes = await callAdminApi('media', 'GET', undefined, { match_id: editingMatchId });
    if (mediaRes.data) setRelatedMedia(mediaRes.data as Media[]);
  }, [editingMatchId, setRelatedMedia]);

  const handleDeleteMedia = useCallback(
    async (mediaId: string) => {
      setLoading(true);
      try {
        await callAdminApi('media', 'DELETE', { id: mediaId });
        showMessage('Media deleted successfully', 'success');

        try {
          await refreshRelatedMedia();
        } catch (error) {
          console.error('Error reloading media:', error);
        }
      } catch (error) {
        console.error('Error deleting media:', error);
        showMessage('Error deleting media', 'error');
      } finally {
        setLoading(false);
      }
    },
    [setLoading, showMessage, refreshRelatedMedia]
  );

  const handleMediaSubmit = useCallback(async () => {
    try {
      setLoading(true);
      if (editingMediaId) {
        await callAdminApi('media', 'PUT', { id: editingMediaId, ...newMediaForm });
      } else {
        await callAdminApi('media', 'POST', newMediaForm);
      }
      showMessage(editingMediaId ? 'Media updated successfully' : 'Media created successfully', 'success');
      closeMediaModal();
      await refreshRelatedMedia();
    } catch (error) {
      showMessage(describeAdminError(editingMediaId ? 'Error updating media' : 'Error creating media', error), 'error');
      console.error('Error saving media:', error);
    } finally {
      setLoading(false);
    }
  }, [editingMediaId, newMediaForm, setLoading, showMessage, closeMediaModal, refreshRelatedMedia]);

  const resetTabState = useCallback(() => {
    handleCancelEdit();
    setCurrentPage(1);
  }, [handleCancelEdit, setCurrentPage]);

  return {
    ...search,
    perPage: MATCHES_PER_PAGE,
    isEditMode,
    editingMatchId,
    showMatchForm,
    setShowMatchForm,
    matchForm,
    setMatchForm,
    matchEditTab,
    setMatchEditTab,
    showExtraTimeSection,
    setShowExtraTimeSection,
    showStatsSection,
    setShowStatsSection,
    relatedMedia,
    relatedPlayerStats,
    setRelatedPlayerStats,
    getMediaByType,
    relatedLoading,
    relatedMediaError,
    relatedPlayerStatsError,
    getCurrentStadiumName: resolveStadiumName,
    openNewMatch,
    handleEditMatch,
    handleCancelEdit,
    handleDeleteMatch,
    handleMatchSubmit,
    resetTabState,
    // Media modal
    showMediaModal,
    editingMediaId,
    newMediaForm,
    setNewMediaForm,
    openNewMedia,
    openEditMedia,
    closeMediaModal,
    handleDeleteMedia,
    handleMediaSubmit,
    refreshRelatedMedia,
  };
}
