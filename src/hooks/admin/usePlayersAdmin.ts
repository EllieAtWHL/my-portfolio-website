import { useCallback, useRef, useState } from 'react';
import { useSearchPagination } from '@/hooks/useSearchPagination';
import { useRelatedRecords, relatedRecordsError } from '@/hooks/admin/useRelatedRecords';
import { callAdminApi, describeAdminError } from '@/lib/api-client';
import type { Player, PlayerStats, PlayerHistory } from '@/types/spurs-women-admin';

const PLAYERS_PER_PAGE = 20;

const emptyPlayerForm: Partial<Player> = {
  first_name: '',
  last_name: '',
  date_of_birth: null,
  nationality: null,
  position: null,
  height_cm: null,
  weight_kg: null,
  profile_image_url: null,
  legacy_number: null,
  retired_on: null,
};

const emptyPlayerHistoryForm: Partial<PlayerHistory> = {
  player_id: '',
  team_id: 1,
  joined_on: null,
  left_on: null,
  squad_number: null,
  on_loan_from_team_id: null,
};

interface UsePlayersAdminArgs {
  players: Player[];
  setPlayers: (players: Player[]) => void;
  setLoading: (loading: boolean) => void;
  showMessage: (text: string, type: 'success' | 'error') => void;
}

export function usePlayersAdmin({ players, setPlayers, setLoading, showMessage }: UsePlayersAdminArgs) {
  const playerFilterFn = useCallback((player: Player, search: string) => {
    const searchTerm = search.toLowerCase();
    return (
      player.first_name?.toLowerCase().includes(searchTerm) ||
      player.last_name?.toLowerCase().includes(searchTerm) ||
      player.position?.toLowerCase().includes(searchTerm) ||
      player.nationality?.toLowerCase().includes(searchTerm)
    );
  }, []);
  const search = useSearchPagination(players, playerFilterFn, PLAYERS_PER_PAGE);
  const { setCurrentPage } = search;

  const [isPlayerEditMode, setIsPlayerEditMode] = useState(false);
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [showPlayerForm, setShowPlayerForm] = useState(false);
  const [playerForm, setPlayerForm] = useState<Partial<Player>>(emptyPlayerForm);
  const [playerEditTab, setPlayerEditTab] = useState<'details' | 'related'>('details');

  const [
    relatedPlayerStatsForPlayer,
    setRelatedPlayerStatsForPlayer,
    relatedPlayerStatsError,
    setRelatedPlayerStatsError,
  ] = useRelatedRecords<PlayerStats>();
  const [relatedPlayerHistory, setRelatedPlayerHistory, relatedPlayerHistoryError, setRelatedPlayerHistoryError] =
    useRelatedRecords<PlayerHistory>();

  const [showPlayerHistoryModal, setShowPlayerHistoryModal] = useState(false);
  const [editingPlayerHistoryId, setEditingPlayerHistoryId] = useState<string | null>(null);
  const [playerHistoryForm, setPlayerHistoryForm] = useState<Partial<PlayerHistory>>(emptyPlayerHistoryForm);
  const [playerHistoryFormError, setPlayerHistoryFormError] = useState<string | null>(null);

  const [relatedLoading, setRelatedLoading] = useState(false);
  // Bumped on every open/close, so a related-records fetch for a player
  // who's no longer open can't overwrite the one who is.
  const relatedRequest = useRef(0);

  // Leaves edit mode and empties the form. Shared by Cancel, "+ New Player"
  // and the tab-change reset, so none of them carry the last record's values
  // into a new one (WEB-372).
  const clearPlayerForm = useCallback(() => {
    relatedRequest.current += 1;
    setIsPlayerEditMode(false);
    setEditingPlayerId(null);
    setPlayerForm(emptyPlayerForm);
    setPlayerEditTab('details');
    setRelatedPlayerStatsForPlayer([]);
    setRelatedPlayerHistory([]);
    setRelatedLoading(false);
  }, [setRelatedPlayerStatsForPlayer, setRelatedPlayerHistory]);

  const handleCancelEditPlayer = useCallback(() => {
    clearPlayerForm();
    setShowPlayerForm(false);
  }, [clearPlayerForm]);

  const openNewPlayer = useCallback(() => {
    clearPlayerForm();
    setShowPlayerForm(true);
  }, [clearPlayerForm]);

  const handleEditPlayer = useCallback(
    async (player: Player) => {
      const request = ++relatedRequest.current;
      setIsPlayerEditMode(true);
      setShowPlayerForm(true);
      setEditingPlayerId(player.id);
      setPlayerEditTab('details');
      window.scrollTo({ top: 250, left: 0, behavior: 'smooth' });
      // Filled from the table's row straight away, not after the related-records
      // fetch below, so the form never shows empty fields while it loads (WEB-373).
      setPlayerForm({
        first_name: player.first_name,
        last_name: player.last_name,
        date_of_birth: player.date_of_birth,
        nationality: player.nationality,
        position: player.position,
        height_cm: player.height_cm,
        weight_kg: player.weight_kg,
        profile_image_url: player.profile_image_url,
        legacy_number: player.legacy_number,
        retired_on: player.retired_on,
      });
      setRelatedPlayerStatsForPlayer([]);
      setRelatedPlayerHistory([]);
      setRelatedLoading(true);

      // allSettled, so one failed request doesn't blank the other list too.
      const [playerStatsRes, playerHistoryRes] = await Promise.allSettled([
        callAdminApi('player-stats', 'GET', undefined, { player_id: player.id }),
        callAdminApi('player-history', 'GET', undefined, { player_id: player.id }),
      ]);
      if (request !== relatedRequest.current) return;

      if (playerStatsRes.status === 'fulfilled') {
        if (playerStatsRes.value.data) setRelatedPlayerStatsForPlayer(playerStatsRes.value.data as PlayerStats[]);
      } else {
        console.error('Error fetching related player stats:', playerStatsRes.reason);
        setRelatedPlayerStatsError(relatedRecordsError('player'));
      }
      if (playerHistoryRes.status === 'fulfilled') {
        if (playerHistoryRes.value.data) setRelatedPlayerHistory(playerHistoryRes.value.data as PlayerHistory[]);
      } else {
        console.error('Error fetching related player history:', playerHistoryRes.reason);
        setRelatedPlayerHistoryError(relatedRecordsError('player'));
      }
      setRelatedLoading(false);
    },
    [setRelatedPlayerStatsForPlayer, setRelatedPlayerHistory, setRelatedPlayerStatsError, setRelatedPlayerHistoryError]
  );

  const handleDeletePlayer = useCallback(
    async (playerId: string) => {
      setLoading(true);
      try {
        await callAdminApi('players', 'DELETE', { id: playerId });
        showMessage('Player deleted successfully', 'success');

        try {
          const playersResponse = await callAdminApi('players', 'GET');
          if (playersResponse.data) setPlayers(playersResponse.data as Player[]);
        } catch (error) {
          console.error('Error reloading players:', error);
        }
      } catch (error) {
        console.error('Error deleting player:', error);
        showMessage('Error deleting player', 'error');
      } finally {
        setLoading(false);
      }
    },
    [setLoading, showMessage, setPlayers]
  );

  const handlePlayerSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setLoading(true);

      try {
        const payload = {
          first_name: playerForm.first_name || null,
          last_name: playerForm.last_name,
          date_of_birth: playerForm.date_of_birth || null,
          nationality: playerForm.nationality || null,
          position: playerForm.position || null,
          height_cm: playerForm.height_cm || null,
          weight_kg: playerForm.weight_kg || null,
          profile_image_url: playerForm.profile_image_url || null,
          legacy_number: playerForm.legacy_number || null,
          retired_on: playerForm.retired_on || null,
        };

        let response;
        if (isPlayerEditMode && editingPlayerId) {
          response = await fetch('/spurs-women/api/admin/players', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: editingPlayerId, ...payload }),
          });
        } else {
          response = await fetch('/spurs-women/api/admin/players', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
        }

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || `Failed to ${isPlayerEditMode ? 'update' : 'create'} player`);
        }

        // Non-blocking server warnings (e.g. retired with a club spell still
        // open) are repeated in the success message, as the matches tab does.
        const saved = isPlayerEditMode ? 'Player updated successfully' : 'Player created successfully';
        const warnings: string[] = Array.isArray(result.warnings) ? result.warnings : [];
        showMessage(warnings.length > 0 ? `${saved}. ${warnings.join(' ')}` : saved, 'success');

        handleCancelEditPlayer();

        try {
          const playersResponse = await fetch('/spurs-women/api/admin/players');
          const playersResult = await playersResponse.json();
          if (playersResult.data) setPlayers(playersResult.data as Player[]);
        } catch (error) {
          console.error('Error reloading players:', error);
        }
      } catch (error) {
        console.error(`Error ${isPlayerEditMode ? 'updating' : 'creating'} player:`, error);

        let errorMessage = isPlayerEditMode ? 'Error updating player' : 'Error creating player';
        if (error && typeof error === 'object') {
          if ('message' in error) {
            errorMessage = `${isPlayerEditMode ? 'Error updating player' : 'Error creating player'}: ${error.message}`;
          } else if ('code' in error) {
            errorMessage = `${isPlayerEditMode ? 'Error updating player' : 'Error creating player'}: ${error.code}`;
          } else {
            errorMessage = `${isPlayerEditMode ? 'Error updating player' : 'Error creating player'}: ${JSON.stringify(error)}`;
          }
        } else if (typeof error === 'string') {
          errorMessage = `${isPlayerEditMode ? 'Error updating player' : 'Error creating player'}: ${error}`;
        }

        showMessage(errorMessage, 'error');
      } finally {
        setLoading(false);
      }
    },
    [playerForm, isPlayerEditMode, editingPlayerId, setLoading, showMessage, handleCancelEditPlayer, setPlayers]
  );

  const closePlayerHistoryModal = useCallback(() => {
    setShowPlayerHistoryModal(false);
    setEditingPlayerHistoryId(null);
    setPlayerHistoryFormError(null);
    setPlayerHistoryForm({
      player_id: '',
      team_id: 1,
      joined_on: '',
      left_on: '',
      squad_number: null,
      on_loan_from_team_id: null,
    });
  }, []);

  const openNewPlayerHistory = useCallback(() => {
    setPlayerHistoryForm({
      player_id: editingPlayerId!,
      team_id: 1,
      joined_on: '',
      left_on: '',
      squad_number: null,
      on_loan_from_team_id: null,
    });
    setEditingPlayerHistoryId(null);
    setPlayerHistoryFormError(null);
    setShowPlayerHistoryModal(true);
  }, [editingPlayerId]);

  const openEditPlayerHistory = useCallback((history: PlayerHistory) => {
    setEditingPlayerHistoryId(history.id);
    setPlayerHistoryForm({
      player_id: history.player_id,
      team_id: history.team_id,
      joined_on: history.joined_on,
      left_on: history.left_on,
      squad_number: history.squad_number,
      on_loan_from_team_id: history.on_loan_from_team_id,
    });
    setPlayerHistoryFormError(null);
    setShowPlayerHistoryModal(true);
  }, []);

  // After a player-history save or delete: refetches just the open player's
  // history for their Related Records (WEB-380).
  const reloadPlayerHistory = useCallback(async () => {
    if (!editingPlayerId) return;
    const playerHistoryRes = await callAdminApi('player-history', 'GET', undefined, { player_id: editingPlayerId });
    if (playerHistoryRes.data) setRelatedPlayerHistory(playerHistoryRes.data as PlayerHistory[]);
  }, [editingPlayerId, setRelatedPlayerHistory]);

  const handleDeletePlayerHistory = useCallback(
    async (playerHistoryId: string) => {
      setLoading(true);
      try {
        await callAdminApi('player-history', 'DELETE', { id: playerHistoryId });
        showMessage('Player history deleted successfully', 'success');

        try {
          await reloadPlayerHistory();
        } catch (error) {
          console.error('Error reloading player history:', error);
        }
      } catch (error) {
        console.error('Error deleting player history:', error);
        showMessage('Error deleting player history', 'error');
      } finally {
        setLoading(false);
      }
    },
    [setLoading, showMessage, reloadPlayerHistory]
  );

  const handlePlayerHistorySubmit = useCallback(async () => {
    if (!playerHistoryForm.joined_on) {
      setPlayerHistoryFormError('Joined On is required');
      return;
    }
    try {
      setLoading(true);
      setPlayerHistoryFormError(null);
      const payload = {
        ...playerHistoryForm,
        // Only left_on needs a fallback here: it comes from a date <input> and can be
        // '', whereas on_loan_from_team_id is only ever set to number | null (its
        // <select>'s onChange already normalizes '' to null - see PlayerHistoryModal).
        left_on: playerHistoryForm.left_on || null,
      };
      if (editingPlayerHistoryId) {
        await callAdminApi('player-history', 'PUT', { id: editingPlayerHistoryId, ...payload });
      } else {
        await callAdminApi('player-history', 'POST', payload);
      }
      showMessage(
        editingPlayerHistoryId ? 'Player history updated successfully' : 'Player history created successfully',
        'success'
      );
      closePlayerHistoryModal();
      await reloadPlayerHistory();
    } catch (error) {
      setPlayerHistoryFormError(
        describeAdminError(
          editingPlayerHistoryId ? 'Error updating player history' : 'Error creating player history',
          error
        )
      );
      console.error('Error saving player history:', error);
    } finally {
      setLoading(false);
    }
  }, [
    playerHistoryForm,
    editingPlayerHistoryId,
    setLoading,
    showMessage,
    closePlayerHistoryModal,
    reloadPlayerHistory,
  ]);

  const resetTabState = useCallback(() => {
    handleCancelEditPlayer();
    setCurrentPage(1);
  }, [handleCancelEditPlayer, setCurrentPage]);

  return {
    ...search,
    perPage: PLAYERS_PER_PAGE,
    isPlayerEditMode,
    editingPlayerId,
    showPlayerForm,
    setShowPlayerForm,
    playerForm,
    setPlayerForm,
    playerEditTab,
    setPlayerEditTab,
    relatedPlayerStatsForPlayer,
    setRelatedPlayerStatsForPlayer,
    relatedPlayerHistory,
    relatedLoading,
    relatedPlayerStatsError,
    relatedPlayerHistoryError,
    openNewPlayer,
    handleEditPlayer,
    handleCancelEditPlayer,
    handleDeletePlayer,
    handlePlayerSubmit,
    resetTabState,
    // Player history modal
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
  };
}
