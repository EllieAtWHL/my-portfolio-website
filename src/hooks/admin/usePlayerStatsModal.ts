import { useCallback, useState } from 'react';
import { callAdminApi, describeAdminError } from '@/lib/api-client';
import type { PlayerStats } from '@/types/spurs-women-admin';

// Only the fields PlayerStatsModal renders (plus team_id, which it doesn't
// show). Everything else is deliberately left out rather than defaulted
// (WEB-263): creating stats is an upsert on (player, match), so a hidden
// default would silently overwrite a value already stored for that pair, and
// on a new row a hidden 0 would claim "no shots" or "0 minutes" where nothing
// was recorded. Left out, a new row gets the database default (null for the
// optional stats) and an existing row keeps what it has.
const emptyPlayerStatsForm: Partial<PlayerStats> = {
  player_id: '',
  match_id: '',
  team_id: 1,
  started: false,
  captain: false,
  minute_on: null,
  minute_off: null,
  goals: 0,
  assists: 0,
  yellow_cards: 0,
  red_cards: 0,
  player_rating: null,
};

interface UsePlayerStatsModalArgs {
  editingMatchId: string | null;
  editingPlayerId: string | null;
  setRelatedPlayerStats: (stats: PlayerStats[]) => void;
  setRelatedPlayerStatsForPlayer: (stats: PlayerStats[]) => void;
  setLoading: (loading: boolean) => void;
  showMessage: (text: string, type: 'success' | 'error') => void;
}

/**
 * Player stats are edited from both the match "related records" tab and the
 * player "related records" tab, sharing one modal. `context` tracks which
 * tab opened it, so submit/delete know which related-records list to refresh.
 */
export function usePlayerStatsModal({
  editingMatchId,
  editingPlayerId,
  setRelatedPlayerStats,
  setRelatedPlayerStatsForPlayer,
  setLoading,
  showMessage,
}: UsePlayerStatsModalArgs) {
  const [showPlayerStatsModal, setShowPlayerStatsModal] = useState(false);
  const [editingPlayerStatsId, setEditingPlayerStatsId] = useState<string | null>(null);
  const [playerStatsContext, setPlayerStatsContext] = useState<'match' | 'player'>('match');
  const [newPlayerStatsForm, setNewPlayerStatsForm] = useState<Partial<PlayerStats>>(emptyPlayerStatsForm);
  const [playerStatsFormError, setPlayerStatsFormError] = useState<string | null>(null);

  const closeModal = useCallback(() => {
    setShowPlayerStatsModal(false);
    setEditingPlayerStatsId(null);
    setPlayerStatsFormError(null);
    setNewPlayerStatsForm(emptyPlayerStatsForm);
  }, []);

  const openNew = useCallback(
    (context: 'match' | 'player') => {
      setNewPlayerStatsForm({
        ...emptyPlayerStatsForm,
        match_id: context === 'match' ? editingMatchId! : '',
        player_id: context === 'player' ? editingPlayerId! : '',
      });
      setPlayerStatsContext(context);
      setPlayerStatsFormError(null);
      setShowPlayerStatsModal(true);
    },
    [editingMatchId, editingPlayerId]
  );

  const openEdit = useCallback((stat: PlayerStats, context: 'match' | 'player') => {
    setEditingPlayerStatsId(stat.id);
    setNewPlayerStatsForm({ ...stat });
    setPlayerStatsContext(context);
    setPlayerStatsFormError(null);
    setShowPlayerStatsModal(true);
  }, []);

  const refreshRelatedStats = useCallback(async () => {
    // Just the open match's or player's rows, not the whole table (WEB-380).
    if (playerStatsContext === 'match' && editingMatchId) {
      const playerStatsRes = await callAdminApi('player-stats', 'GET', undefined, { match_id: editingMatchId });
      if (playerStatsRes.data) setRelatedPlayerStats(playerStatsRes.data as PlayerStats[]);
    } else if (playerStatsContext === 'player' && editingPlayerId) {
      const playerStatsRes = await callAdminApi('player-stats', 'GET', undefined, { player_id: editingPlayerId });
      if (playerStatsRes.data) setRelatedPlayerStatsForPlayer(playerStatsRes.data as PlayerStats[]);
    }
  }, [playerStatsContext, editingMatchId, editingPlayerId, setRelatedPlayerStats, setRelatedPlayerStatsForPlayer]);

  const handleDelete = useCallback(
    async (playerStatsId: string) => {
      setLoading(true);
      try {
        await callAdminApi('player-stats', 'DELETE', { id: playerStatsId });
        showMessage('Player stats deleted successfully', 'success');

        try {
          await refreshRelatedStats();
        } catch (error) {
          console.error('Error reloading player stats:', error);
        }
      } catch (error) {
        console.error('Error deleting player stats:', error);
        showMessage('Error deleting player stats', 'error');
      } finally {
        setLoading(false);
      }
    },
    [setLoading, showMessage, refreshRelatedStats]
  );

  const handleSubmit = useCallback(async () => {
    if (!newPlayerStatsForm.player_id || !newPlayerStatsForm.match_id) {
      setPlayerStatsFormError('Player and Match are both required');
      return;
    }
    try {
      setLoading(true);
      setPlayerStatsFormError(null);
      // Determine was_substitute and was_unused_substitute based on started and minute_on
      const wasSubstitute = !newPlayerStatsForm.started && newPlayerStatsForm.minute_on !== null;
      const wasUnusedSubstitute = !newPlayerStatsForm.started && newPlayerStatsForm.minute_on === null;

      const payload = {
        ...newPlayerStatsForm,
        was_substitute: wasSubstitute,
        was_unused_substitute: wasUnusedSubstitute,
      };

      if (editingPlayerStatsId) {
        await callAdminApi('player-stats', 'PUT', { id: editingPlayerStatsId, ...payload });
      } else {
        await callAdminApi('player-stats', 'POST', payload);
      }
      showMessage(
        editingPlayerStatsId ? 'Player stats updated successfully' : 'Player stats created successfully',
        'success'
      );
      closeModal();
      await refreshRelatedStats();
    } catch (error) {
      setPlayerStatsFormError(
        describeAdminError(editingPlayerStatsId ? 'Error updating player stats' : 'Error creating player stats', error)
      );
      console.error('Error saving player stats:', error);
    } finally {
      setLoading(false);
    }
  }, [newPlayerStatsForm, editingPlayerStatsId, setLoading, showMessage, closeModal, refreshRelatedStats]);

  return {
    showPlayerStatsModal,
    editingPlayerStatsId,
    newPlayerStatsForm,
    setNewPlayerStatsForm,
    playerStatsFormError,
    openNew,
    openEdit,
    closeModal,
    handleDelete,
    handleSubmit,
  };
}
