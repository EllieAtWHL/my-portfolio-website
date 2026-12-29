import { useCallback, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useSearchPagination } from '@/hooks/useSearchPagination';
import { useRelatedRecords, relatedRecordsError } from '@/hooks/admin/useRelatedRecords';
import { callAdminApi, createEntityAndReload, describeAdminError } from '@/lib/api-client';
import type { Stadium, StadiumName } from '@/types/spurs-women-admin';

const STADIUMS_PER_PAGE = 20;

const emptyStadiumForm: Partial<Stadium> = {
  name: '',
  slug: '',
  city: null,
  country: null,
  capacity: null,
  opened_date: null,
  address_line_1: null,
  postcode: null,
  latitude: null,
  longitude: null,
  home_team_id: null,
  // Unticked: a ground added ahead of its matches shouldn't show on the public
  // stadium pages yet. Saving its first match ticks it (WEB-224 trigger).
  spurs_women: false,
};

const emptyStadiumNameForm: Partial<StadiumName> = {
  stadium_id: '',
  name: '',
  valid_from: null,
  valid_to: null,
};

interface UseStadiumsAdminArgs {
  recentStadiums: Stadium[];
  setStadiums: (stadiums: Stadium[]) => void;
  setRecentStadiums: (stadiums: Stadium[]) => void;
  setStadiumNames: Dispatch<SetStateAction<StadiumName[]>>;
  setLoading: (loading: boolean) => void;
  showMessage: (text: string, type: 'success' | 'error') => void;
}

// Which grounds the stadiums list shows. Defaults to the Spurs Women ones so
// the (much larger) set imported only for Groundhopper doesn't bury them.
export type StadiumScope = 'spurs-women' | 'game-only' | 'all';

export function useStadiumsAdmin({
  recentStadiums,
  setStadiums,
  setRecentStadiums,
  setStadiumNames,
  setLoading,
  showMessage,
}: UseStadiumsAdminArgs) {
  const stadiumFilterFn = useCallback((stadium: Stadium, search: string) => {
    const searchTerm = search.toLowerCase();
    return (
      stadium.name?.toLowerCase().includes(searchTerm) ||
      stadium.slug?.toLowerCase().includes(searchTerm) ||
      stadium.city?.toLowerCase().includes(searchTerm) ||
      stadium.country?.toLowerCase().includes(searchTerm)
    );
  }, []);
  const [stadiumScope, setStadiumScopeState] = useState<StadiumScope>('spurs-women');
  const scopedStadiums = useMemo(
    () =>
      recentStadiums.filter(
        (stadium) => stadiumScope === 'all' || (stadiumScope === 'spurs-women') === (stadium.spurs_women !== false)
      ),
    [recentStadiums, stadiumScope]
  );
  const search = useSearchPagination(scopedStadiums, stadiumFilterFn, STADIUMS_PER_PAGE);
  const { setCurrentPage } = search;
  const setStadiumScope = useCallback(
    (scope: StadiumScope) => {
      setStadiumScopeState(scope);
      setCurrentPage(1);
    },
    [setCurrentPage]
  );

  const [isStadiumEditMode, setIsStadiumEditMode] = useState(false);
  const [editingStadiumId, setEditingStadiumId] = useState<string | null>(null);
  const [showStadiumForm, setShowStadiumForm] = useState(false);
  const [stadiumForm, setStadiumForm] = useState<Partial<Stadium>>(emptyStadiumForm);
  const [stadiumEditTab, setStadiumEditTab] = useState<'details' | 'related'>('details');

  const [relatedStadiumNames, setRelatedStadiumNames, relatedStadiumNamesError, setRelatedStadiumNamesError] =
    useRelatedRecords<StadiumName>();

  const [showStadiumNameModal, setShowStadiumNameModal] = useState(false);
  const [editingStadiumNameId, setEditingStadiumNameId] = useState<string | null>(null);
  const [stadiumNameForm, setStadiumNameForm] = useState<Partial<StadiumName>>(emptyStadiumNameForm);
  const [stadiumNameFormError, setStadiumNameFormError] = useState<string | null>(null);

  const [relatedLoading, setRelatedLoading] = useState(false);
  // Bumped on every open/close, so a related-records fetch for a stadium
  // that's no longer open can't overwrite the one that is.
  const relatedRequest = useRef(0);

  // Leaves edit mode and empties the form. Shared by Cancel, "+ New Stadium"
  // and the tab-change reset, so none of them carry the last record's values
  // into a new one (WEB-372).
  const clearStadiumForm = useCallback(() => {
    relatedRequest.current += 1;
    setIsStadiumEditMode(false);
    setEditingStadiumId(null);
    setStadiumForm(emptyStadiumForm);
    setStadiumEditTab('details');
    setRelatedStadiumNames([]);
    setRelatedLoading(false);
  }, [setRelatedStadiumNames]);

  const handleCancelEditStadium = useCallback(() => {
    clearStadiumForm();
    setShowStadiumForm(false);
  }, [clearStadiumForm]);

  const openNewStadium = useCallback(() => {
    clearStadiumForm();
    setShowStadiumForm(true);
  }, [clearStadiumForm]);

  const handleEditStadium = useCallback(
    async (stadium: Stadium) => {
      const request = ++relatedRequest.current;
      setIsStadiumEditMode(true);
      setShowStadiumForm(true);
      setEditingStadiumId(stadium.id);
      setStadiumEditTab('details');
      window.scrollTo({ top: 250, left: 0, behavior: 'smooth' });
      // Filled from the table's row straight away, not after the related-records
      // fetch below, so the form never shows empty fields while it loads (WEB-373).
      setStadiumForm({
        name: stadium.name,
        slug: stadium.slug,
        city: stadium.city,
        country: stadium.country,
        capacity: stadium.capacity,
        opened_date: stadium.opened_date,
        address_line_1: stadium.address_line_1,
        postcode: stadium.postcode,
        latitude: stadium.latitude,
        longitude: stadium.longitude,
        home_team_id: stadium.home_team_id,
        spurs_women: stadium.spurs_women !== false,
      });
      setRelatedStadiumNames([]);
      setRelatedLoading(true);

      try {
        const stadiumNamesRes = await callAdminApi('stadium-names', 'GET', undefined, { stadium_id: stadium.id });
        if (request !== relatedRequest.current) return;
        if (stadiumNamesRes.data) setRelatedStadiumNames(stadiumNamesRes.data as StadiumName[]);
      } catch (error) {
        console.error('Error fetching related records:', error);
        if (request === relatedRequest.current) setRelatedStadiumNamesError(relatedRecordsError('stadium'));
      }
      if (request === relatedRequest.current) setRelatedLoading(false);
    },
    [setRelatedStadiumNames, setRelatedStadiumNamesError]
  );

  const handleDeleteStadium = useCallback(
    async (stadiumId: string) => {
      setLoading(true);
      try {
        await callAdminApi('stadia', 'DELETE', { id: stadiumId });
        showMessage('Stadium deleted successfully', 'success');

        try {
          const stadiumsResponse = await callAdminApi('stadia', 'GET');
          if (stadiumsResponse.data) {
            setStadiums(stadiumsResponse.data as Stadium[]);
            setRecentStadiums(stadiumsResponse.data as Stadium[]);
          }
        } catch (error) {
          console.error('Error reloading stadiums:', error);
        }
      } catch (error) {
        console.error('Error deleting stadium:', error);
        showMessage('Error deleting stadium', 'error');
      } finally {
        setLoading(false);
      }
    },
    [setLoading, showMessage, setStadiums, setRecentStadiums]
  );

  const handleStadiumSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setLoading(true);
      let serverError: string | null = null;
      try {
        const payload = {
          name: stadiumForm.name,
          slug: stadiumForm.slug,
          city: stadiumForm.city,
          country: stadiumForm.country,
          capacity: stadiumForm.capacity,
          opened_date: stadiumForm.opened_date,
          address_line_1: stadiumForm.address_line_1,
          postcode: stadiumForm.postcode,
          latitude: stadiumForm.latitude,
          longitude: stadiumForm.longitude,
          home_team_id: stadiumForm.home_team_id,
          spurs_women: stadiumForm.spurs_women !== false,
        };

        if (isStadiumEditMode && editingStadiumId) {
          const response = await fetch('/spurs-women/api/admin/stadia', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: editingStadiumId, ...payload }),
          });
          if (!response.ok) {
            // e.g. the stadia route refusing to untick "Spurs Women ground" on a
            // ground that has matches - worth showing, not just "Error updating".
            try {
              serverError = (await response.json())?.error ?? null;
            } catch {
              // No JSON body - fall back to the generic message.
            }
            throw new Error('Failed to update stadium');
          }
          showMessage('Stadium updated successfully', 'success');
        } else {
          await createEntityAndReload('stadia', payload, 'stadia', setStadiums);
          showMessage('Stadium created successfully', 'success');
        }

        try {
          const stadiumsRes = await callAdminApi('stadia', 'GET');
          if (stadiumsRes.data) {
            setStadiums(stadiumsRes.data as Stadium[]);
            setRecentStadiums(stadiumsRes.data as Stadium[]);
          }
        } catch (error) {
          console.error('Error reloading stadiums:', error);
        }

        handleCancelEditStadium();
      } catch (error) {
        // A create goes through callAdminApi, which throws with the server's
        // reason (e.g. a validation error), so it's in error.message.
        showMessage(
          serverError ??
            (isStadiumEditMode ? 'Error updating stadium' : describeAdminError('Error creating stadium', error)),
          'error'
        );
        console.error('Error saving stadium:', error);
      } finally {
        setLoading(false);
      }
    },
    [
      stadiumForm,
      isStadiumEditMode,
      editingStadiumId,
      setLoading,
      showMessage,
      setStadiums,
      setRecentStadiums,
      handleCancelEditStadium,
    ]
  );

  const closeStadiumNameModal = useCallback(() => {
    setShowStadiumNameModal(false);
    setEditingStadiumNameId(null);
    setStadiumNameFormError(null);
    setStadiumNameForm({ stadium_id: '', name: '', valid_from: '', valid_to: null });
  }, []);

  const openNewStadiumName = useCallback(() => {
    setStadiumNameForm({ stadium_id: editingStadiumId!, name: '', valid_from: '', valid_to: null });
    setEditingStadiumNameId(null);
    setStadiumNameFormError(null);
    setShowStadiumNameModal(true);
  }, [editingStadiumId]);

  const openEditStadiumName = useCallback((stadiumName: StadiumName) => {
    setEditingStadiumNameId(stadiumName.id);
    setStadiumNameForm({
      stadium_id: stadiumName.stadium_id,
      name: stadiumName.name,
      valid_from: stadiumName.valid_from,
      valid_to: stadiumName.valid_to,
    });
    setStadiumNameFormError(null);
    setShowStadiumNameModal(true);
  }, []);

  // After a stadium-name save or delete: refetches just the open stadium's
  // names for its Related Records (WEB-380), and swaps them into the page-wide
  // list the matches tab resolves stadium names from, so that list doesn't go
  // stale until the next page load.
  const reloadStadiumNames = useCallback(async () => {
    if (!editingStadiumId) return;
    const stadiumNamesRes = await callAdminApi('stadium-names', 'GET', undefined, { stadium_id: editingStadiumId });
    if (!stadiumNamesRes.data) return;
    const stadiumNamesForStadium = stadiumNamesRes.data as StadiumName[];
    setRelatedStadiumNames(stadiumNamesForStadium);
    setStadiumNames((all) => [...all.filter((sn) => sn.stadium_id !== editingStadiumId), ...stadiumNamesForStadium]);
  }, [editingStadiumId, setStadiumNames, setRelatedStadiumNames]);

  const handleDeleteStadiumName = useCallback(
    async (stadiumNameId: string) => {
      setLoading(true);
      try {
        await callAdminApi('stadium-names', 'DELETE', { id: stadiumNameId });
        showMessage('Stadium name deleted successfully', 'success');

        try {
          await reloadStadiumNames();
        } catch (error) {
          console.error('Error reloading stadium names:', error);
        }
      } catch (error) {
        console.error('Error deleting stadium name:', error);
        showMessage('Error deleting stadium name', 'error');
      } finally {
        setLoading(false);
      }
    },
    [setLoading, showMessage, reloadStadiumNames]
  );

  const handleStadiumNameSubmit = useCallback(async () => {
    if (!stadiumNameForm.valid_from) {
      setStadiumNameFormError('Valid From is required');
      return;
    }
    try {
      setLoading(true);
      setStadiumNameFormError(null);
      const payload = {
        ...stadiumNameForm,
        valid_to: stadiumNameForm.valid_to || null,
      };
      if (editingStadiumNameId) {
        await callAdminApi('stadium-names', 'PUT', { id: editingStadiumNameId, ...payload });
      } else {
        await callAdminApi('stadium-names', 'POST', payload);
      }
      showMessage(
        editingStadiumNameId ? 'Stadium name updated successfully' : 'Stadium name created successfully',
        'success'
      );
      closeStadiumNameModal();
      await reloadStadiumNames();
    } catch (error) {
      setStadiumNameFormError(
        describeAdminError(editingStadiumNameId ? 'Error updating stadium name' : 'Error creating stadium name', error)
      );
      console.error('Error saving stadium name:', error);
    } finally {
      setLoading(false);
    }
  }, [stadiumNameForm, editingStadiumNameId, setLoading, showMessage, closeStadiumNameModal, reloadStadiumNames]);

  const resetTabState = useCallback(() => {
    handleCancelEditStadium();
    setCurrentPage(1);
  }, [handleCancelEditStadium, setCurrentPage]);

  return {
    ...search,
    perPage: STADIUMS_PER_PAGE,
    stadiumScope,
    setStadiumScope,
    isStadiumEditMode,
    editingStadiumId,
    showStadiumForm,
    setShowStadiumForm,
    stadiumForm,
    setStadiumForm,
    stadiumEditTab,
    setStadiumEditTab,
    relatedStadiumNames,
    relatedLoading,
    relatedStadiumNamesError,
    openNewStadium,
    handleEditStadium,
    handleCancelEditStadium,
    handleDeleteStadium,
    handleStadiumSubmit,
    resetTabState,
    // Stadium name modal
    showStadiumNameModal,
    editingStadiumNameId,
    stadiumNameForm,
    setStadiumNameForm,
    stadiumNameFormError,
    openNewStadiumName,
    openEditStadiumName,
    closeStadiumNameModal,
    handleDeleteStadiumName,
    handleStadiumNameSubmit,
  };
}
