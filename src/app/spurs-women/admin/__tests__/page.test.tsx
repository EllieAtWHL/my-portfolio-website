import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import AdminPage from '../page';

// This suite is a smoke/integration test for the composed page: it exercises
// prop-wiring between page.tsx and its hooks/components (table row click -> hook
// edit-mode -> form; modal open/submit -> hook -> fetch) that per-unit tests
// (see src/hooks/admin/__tests__ and src/components/admin/**/__tests__) can't
// catch because they mock their collaborators directly. It intentionally does
// NOT re-cover field-by-field form behaviour, pagination math, or every CRUD
// permutation per entity - that's already covered at the unit level.

// The related-record modals (Media/Player Stats/Player History/Stadium Name) use
// plain <label> elements not associated to their control via htmlFor/id, so
// getByLabelText doesn't work there - grab the sibling control by DOM position instead.
// Scoped to the modal card itself, since several of these labels (e.g. "Player",
// "Title", "Name") collide with unrelated table column headers rendered behind the modal.
function getModal(headingText: string): HTMLElement {
  return screen.getByText(headingText).closest('[role="dialog"]') as HTMLElement;
}

function getFieldInModal(modal: HTMLElement, labelText: string | RegExp): HTMLElement {
  const label = within(modal).getByText(labelText);
  return label.parentElement!.querySelector('input, select, textarea') as HTMLElement;
}

// Related lists render a "New" button per section (e.g. one per media type); scope
// to the specific section's heading to avoid ambiguity between multiple "New"s.
function clickNewButtonNear(headingText: RegExp) {
  const heading = screen.getByText(headingText);
  const header = heading.closest('div')!;
  fireEvent.click(within(header).getByText('New'));
}

jest.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: { email: 'admin@example.com' } } }),
      signOut: async () => ({}),
    },
  }),
}));

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

const mockTeam = {
  id: 1,
  name: 'Tottenham Hotspur',
  short_name: 'Spurs',
  is_tottenham: true,
  primary_color: null,
  secondary_color: null,
};

const mockOpponentTeam = {
  id: 2,
  name: 'Arsenal',
  short_name: 'ARS',
  is_tottenham: false,
  primary_color: null,
  secondary_color: null,
};

const mockMatch = {
  id: 'match-1',
  season_id: 'season-1',
  competition_id: 'comp-1',
  date: '2026-03-01',
  kickoff_time: '15:00',
  is_home_match: true,
  spurs_score: 2,
  opponent_score: 1,
  spurs_score_aet: null,
  opponent_score_aet: null,
  spurs_score_pens: null,
  opponent_score_pens: null,
  stadium_id: 'stadium-1',
  stadium_display_name: 'Tottenham Hotspur Stadium',
  attended: false,
  notes: null,
  home_team_id: 1,
  away_team_id: 2,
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

const mockPlayer = {
  id: 'player-1',
  first_name: 'Alice',
  last_name: 'Smith',
  date_of_birth: null,
  nationality: null,
  position: 'Forward',
  height_cm: null,
  weight_kg: null,
  profile_image_url: null,
  squad_number: null,
  created_at: '',
  updated_at: '',
};

// Alice played this match for the home team (Spurs), so the opponent is the away team (Arsenal)
const mockPlayerStat = {
  id: 'stat-1',
  player_id: 'player-1',
  match_id: 'match-1',
  team_id: 1,
  started: true,
  captain: false,
  was_substitute: false,
  was_unused_substitute: false,
  minute_on: null,
  minute_off: null,
  minutes_played: 90,
  goals: 1,
  assists: 0,
  yellow_cards: 0,
  red_cards: 0,
  clean_sheet: null,
  saves: null,
  shots: 3,
  shots_on_target: 2,
  passes_completed: null,
  passes_attempted: null,
  tackles: null,
  interceptions: null,
  clearances: null,
  fouls_committed: null,
  fouls_won: null,
  offsides: null,
  player_rating: null,
  player_of_the_match: false,
};

const mockStadium = {
  id: 'stadium-1',
  name: 'Tottenham Hotspur Stadium',
  slug: 'tottenham-hotspur-stadium',
  city: 'London',
  country: 'England',
  capacity: 62850,
  opened_date: '2019-04-03',
  address_line_1: null,
  postcode: null,
  latitude: null,
  longitude: null,
  home_team_id: 1,
};

const mockSeason = { id: 'season-1', name: '2025/26', start_date: '2025-08-01', end_date: '2026-05-31' };
const mockCompetition = { id: 'comp-1', name: "Barclays Women's Super League", type: 'league', nickname: 'WSL' };

const mockMedia = {
  id: 'media-1',
  match_id: 'match-1',
  type: 'social media' as const,
  title: 'Old title',
  url: 'https://example.com/old',
  caption: null,
  sort_order: 0,
};

async function defaultCallAdminApiImpl(endpoint: string): Promise<{ data: unknown }> {
  if (endpoint === 'teams') return { data: [mockTeam, mockOpponentTeam] };
  if (endpoint === 'matches') return { data: [mockMatch] };
  if (endpoint === 'players') return { data: [mockPlayer] };
  if (endpoint === 'player-stats') return { data: [mockPlayerStat] };
  if (endpoint === 'stadia') return { data: [mockStadium] };
  if (endpoint === 'seasons') return { data: [mockSeason] };
  if (endpoint === 'competitions') return { data: [mockCompetition] };
  if (endpoint === 'media') return { data: [mockMedia] };
  return { data: [] };
}

const callAdminApiMock = jest.fn<Promise<{ data: unknown }>, [string, ...unknown[]]>((endpoint: string) =>
  defaultCallAdminApiImpl(endpoint)
);

const createEntityAndReloadMock = jest.fn<Promise<unknown>, unknown[]>(async () => ({}));

jest.mock('@/lib/api-client', () => ({
  callAdminApi: (...args: [string, ...unknown[]]) => callAdminApiMock(...args),
  createEntityAndReload: (...args: unknown[]) => createEntityAndReloadMock(...args),
}));

beforeAll(() => {
  window.scrollTo = jest.fn();
  window.confirm = jest.fn(() => true);
});

beforeEach(() => {
  callAdminApiMock.mockClear();
  callAdminApiMock.mockImplementation(defaultCallAdminApiImpl);
  createEntityAndReloadMock.mockClear();
  (window.confirm as jest.Mock).mockClear();
  global.fetch = jest.fn(async (url: string, options?: { method?: string }) => {
    const method = options?.method || 'GET';
    if (method === 'GET') {
      if (url.includes('/spurs-women/api/admin/teams'))
        return { ok: true, json: async () => ({ data: [mockTeam, mockOpponentTeam] }) } as Response;
      if (url.includes('/spurs-women/api/admin/players'))
        return { ok: true, json: async () => ({ data: [mockPlayer] }) } as Response;
      if (url.includes('/spurs-women/api/admin/matches'))
        return { ok: true, json: async () => ({ data: [mockMatch] }) } as Response;
    }
    // POST/PUT/DELETE create-and-update calls
    return { ok: true, json: async () => ({ data: { id: 'new-id' } }) } as Response;
  }) as unknown as typeof fetch;
});

describe('AdminPage', () => {
  it('renders all four tabs and switches between them', async () => {
    render(<AdminPage />);

    await waitFor(() => expect(screen.getByText('Matches')).toBeInTheDocument());
    expect(screen.getByRole('tab', { name: 'Teams' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Players' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Stadiums' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Teams' }));
    expect(await screen.findByText('+ New Team')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Matches' }));
    expect(await screen.findByText('+ New Match')).toBeInTheDocument();
  });

  it('shows the football loader, not empty tab content, until the first load finishes (WEB-346)', async () => {
    let resolveMatches: (value: { data: unknown }) => void = () => {};
    callAdminApiMock.mockImplementation((endpoint: string) =>
      endpoint === 'matches'
        ? new Promise((resolve) => {
            resolveMatches = resolve;
          })
        : defaultCallAdminApiImpl(endpoint)
    );

    render(<AdminPage />);

    expect(await screen.findByRole('status')).toHaveTextContent('Loading matches...');
    expect(screen.getByRole('tab', { name: 'Matches' })).toBeInTheDocument();
    expect(screen.queryByText('+ New Match')).not.toBeInTheDocument();

    resolveMatches({ data: [mockMatch] });

    expect(await screen.findByText('+ New Match')).toBeInTheDocument();
    expect(screen.queryByText('Loading matches...')).not.toBeInTheDocument();
  });

  it('shows an error with a retry, not empty tables, when the first load fails (WEB-259)', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    callAdminApiMock.mockImplementation(async (endpoint: string) => {
      if (endpoint === 'teams') throw new Error('boom');
      return defaultCallAdminApiImpl(endpoint);
    });

    render(<AdminPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load the admin data");
    expect(screen.queryByText('Loading matches...')).not.toBeInTheDocument();
    expect(screen.queryByText('No matches found')).not.toBeInTheDocument();
    expect(screen.queryByText('+ New Match')).not.toBeInTheDocument();

    // Every tab shows the error, not its own empty list.
    fireEvent.click(screen.getByRole('tab', { name: 'Teams' }));
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't load the admin data");
    expect(screen.queryByText('No teams found')).not.toBeInTheDocument();

    callAdminApiMock.mockImplementation(defaultCallAdminApiImpl);
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));

    expect(await screen.findByText('+ New Team')).toBeInTheDocument();
    expect(screen.queryByText("Couldn't load the admin data", { exact: false })).not.toBeInTheDocument();
    expect(screen.getByText('Arsenal')).toBeInTheDocument();
    (console.error as jest.Mock).mockRestore();
  });

  it('says so when refreshing the Stadiums list fails, keeping the stadiums it already has (WEB-259)', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    render(<AdminPage />);
    await screen.findByRole('button', { name: '+ New Match' });

    callAdminApiMock.mockImplementation(async (endpoint: string) => {
      if (endpoint === 'stadia') throw new Error('boom');
      return defaultCallAdminApiImpl(endpoint);
    });
    fireEvent.click(screen.getByRole('tab', { name: 'Stadiums' }));

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't refresh the stadiums list.");
    expect(screen.getByText('Tottenham Hotspur Stadium')).toBeInTheDocument();
    (console.error as jest.Mock).mockRestore();
  });

  it('shows stadiums straight away on the Stadiums tab, without waiting for its own refetch', async () => {
    render(<AdminPage />);
    expect(await screen.findByText('+ New Match')).toBeInTheDocument();

    // Every stadia GET from here on (the tab's per-open refetch) never resolves.
    callAdminApiMock.mockImplementation((endpoint: string) =>
      endpoint === 'stadia' ? new Promise(() => {}) : defaultCallAdminApiImpl(endpoint)
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Stadiums' }));

    expect(await screen.findByText('Tottenham Hotspur Stadium')).toBeInTheDocument();
    expect(screen.queryByText(/No stadiums/i)).not.toBeInTheDocument();
  });

  it('opens the form in edit mode when an existing record is clicked', async () => {
    render(<AdminPage />);
    await waitFor(() => expect(screen.getByText('Matches')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('tab', { name: 'Teams' }));
    const teamRow = await screen.findByText('Tottenham Hotspur');
    fireEvent.click(teamRow);

    expect(await screen.findByText('Edit Team')).toBeInTheDocument();
    // "+ New Team" stays available while an edit is in progress (WEB-372)
    expect(screen.getByRole('button', { name: '+ New Team' })).toBeInTheDocument();
  });

  // WEB-372: "+ New" shows on every tab at all times and always opens an empty form.
  describe.each([
    { tab: 'Matches', title: 'Match', row: '2026-03-01', field: /^Date/, value: '2026-03-01' },
    { tab: 'Teams', title: 'Team', row: 'Tottenham Hotspur', field: /Team Name/i, value: 'Tottenham Hotspur' },
    { tab: 'Players', title: 'Player', row: 'Alice Smith', field: /^Last Name/, value: 'Smith' },
    {
      tab: 'Stadiums',
      title: 'Stadium',
      row: 'Tottenham Hotspur Stadium',
      field: /^Stadium Name/,
      value: 'Tottenham Hotspur Stadium',
    },
  ])('"+ New $title" on the $tab tab', ({ tab, title, row, field, value }) => {
    const otherTab = tab === 'Teams' ? 'Players' : 'Teams';

    async function openTab(name: string) {
      fireEvent.click(screen.getByRole('tab', { name }));
      await screen.findByRole('button', { name: `+ New ${title}` }).catch(() => undefined);
    }

    async function openRecord() {
      fireEvent.click(await screen.findByText(row));
      expect(await screen.findByText(`Edit ${title}`)).toBeInTheDocument();
      expect(screen.getByLabelText(field)).toHaveValue(value);
    }

    function clickNew() {
      fireEvent.click(screen.getByRole('button', { name: `+ New ${title}` }));
    }

    function expectEmptyNewForm() {
      expect(screen.getByText(`Add New ${title}`)).toBeInTheDocument();
      expect(screen.queryByText(`Edit ${title}`)).not.toBeInTheDocument();
      expect(screen.getByLabelText(field)).toHaveValue('');
    }

    beforeEach(async () => {
      render(<AdminPage />);
      await screen.findByRole('button', { name: '+ New Match' });
      await openTab(tab);
    });

    it('stays visible on the list, with a new form open, and while editing', async () => {
      expect(screen.getByRole('button', { name: `+ New ${title}` })).toBeInTheDocument();
      clickNew();
      expect(await screen.findByText(`Add New ${title}`)).toBeInTheDocument();
      // It doesn't toggle into "Cancel": the form's own Cancel button closes it.
      expect(screen.getByRole('button', { name: `+ New ${title}` })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(screen.queryByText(`Add New ${title}`)).not.toBeInTheDocument();

      await openRecord();
      expect(screen.getByRole('button', { name: `+ New ${title}` })).toBeInTheDocument();
    });

    it('leaves edit mode and opens an empty form when clicked while editing', async () => {
      await openRecord();
      clickNew();
      expectEmptyNewForm();
    });

    it('opens an empty form after editing a record and switching tabs', async () => {
      await openRecord();
      await openTab(otherTab);
      await openTab(tab);
      clickNew();
      expectEmptyNewForm();
    });
  });

  it('opens an empty form after saving a record', async () => {
    render(<AdminPage />);
    await screen.findByRole('button', { name: '+ New Match' });
    fireEvent.click(screen.getByRole('tab', { name: 'Teams' }));

    fireEvent.click(await screen.findByText('Tottenham Hotspur'));
    expect(await screen.findByLabelText(/Team Name/i)).toHaveValue('Tottenham Hotspur');
    fireEvent.click(screen.getByRole('button', { name: /Update Team/i }));
    expect(await screen.findByText('Team updated successfully')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '+ New Team' }));
    expect(screen.getByText('Add New Team')).toBeInTheDocument();
    expect(screen.getByLabelText(/Team Name/i)).toHaveValue('');
  });

  // WEB-373: the form fills from the table's row, without waiting for the related records.
  it.each([
    {
      tab: 'Stadiums',
      row: 'Tottenham Hotspur Stadium',
      field: /^Stadium Name/,
      value: 'Tottenham Hotspur Stadium',
      related: ['stadium-names'],
      loading: ['Loading stadium names...'],
    },
    {
      tab: 'Players',
      row: 'Alice Smith',
      field: /^Last Name/,
      value: 'Smith',
      related: ['player-stats', 'player-history'],
      loading: ['Loading player stats...', 'Loading player history...'],
    },
  ])(
    'fills the $tab edit form before its related records load',
    async ({ tab, row, field, value, related, loading }) => {
      render(<AdminPage />);
      await screen.findByRole('button', { name: '+ New Match' });

      // From here on the related-records requests never resolve.
      callAdminApiMock.mockImplementation((endpoint: string) =>
        related.includes(endpoint) ? new Promise(() => {}) : defaultCallAdminApiImpl(endpoint)
      );
      fireEvent.click(screen.getByRole('tab', { name: tab }));
      fireEvent.click(await screen.findByText(row));

      expect(screen.getByLabelText(field)).toHaveValue(value);

      fireEvent.click(screen.getByRole('tab', { name: 'Related Records' }));
      for (const text of loading) {
        expect(screen.getByText(text)).toBeInTheDocument();
      }
      expect(screen.queryByText(/No .* records found|No stadium names found/)).not.toBeInTheDocument();
    }
  );

  // WEB-259: a failed related-records fetch shows an error, not the empty messages.
  it.each([
    // Media is five lists, one per type; the match's Player Stats list still loads.
    { tab: 'Matches', row: '2026-03-01', related: 'media', lists: 5 },
    { tab: 'Players', row: 'Alice Smith', related: 'player-history', lists: 1 },
    { tab: 'Stadiums', row: 'Tottenham Hotspur Stadium', related: 'stadium-names', lists: 1 },
  ])('shows an error in the $tab related lists when they fail to load', async ({ tab, row, related, lists }) => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    render(<AdminPage />);
    await screen.findByRole('button', { name: '+ New Match' });

    callAdminApiMock.mockImplementation(async (endpoint: string) => {
      if (endpoint === related) throw new Error('boom');
      return defaultCallAdminApiImpl(endpoint);
    });
    fireEvent.click(screen.getByRole('tab', { name: tab }));
    fireEvent.click((await screen.findAllByText(row))[0]);
    fireEvent.click(screen.getByRole('tab', { name: 'Related Records' }));

    const alerts = await screen.findAllByRole('alert');
    expect(alerts).toHaveLength(lists);
    for (const alert of alerts) {
      expect(alert).toHaveTextContent(/Couldn't load these records\. Open the (match|player|stadium) again/);
    }
    expect(
      screen.queryByText(
        /No (photo|photo album|article|social media|video-external|player history) records found|No stadium names found/
      )
    ).not.toBeInTheDocument();
    (console.error as jest.Mock).mockRestore();
  });

  it('creates a new team end-to-end through the real form and hooks', async () => {
    render(<AdminPage />);
    await waitFor(() => expect(screen.getByText('Matches')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('tab', { name: 'Teams' }));
    fireEvent.click(await screen.findByText('+ New Team'));
    await screen.findByText('Add New Team');

    fireEvent.change(screen.getByLabelText(/Team Name/i), { target: { value: 'Chelsea' } });
    fireEvent.change(screen.getByLabelText(/Short Name/i), { target: { value: 'CHE' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Team/i }));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        '/spurs-women/api/admin/teams',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"name":"Chelsea"'),
        })
      );
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Team created successfully');
  });

  it('invalidates the cache when the button is clicked', async () => {
    render(<AdminPage />);
    await waitFor(() => expect(screen.getByText('Matches')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: 'Invalidate Cache' }));

    await waitFor(() => {
      expect(callAdminApiMock).toHaveBeenCalledWith('cache/revalidate', 'POST');
    });
    expect(await screen.findByText('Cache invalidated successfully')).toBeInTheDocument();
  });

  it('shows an error message if cache invalidation fails', async () => {
    callAdminApiMock.mockImplementation((endpoint: string) =>
      endpoint === 'cache/revalidate'
        ? Promise.reject(new Error('Revalidation failed'))
        : defaultCallAdminApiImpl(endpoint)
    );

    render(<AdminPage />);
    await waitFor(() => expect(screen.getByText('Matches')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: 'Invalidate Cache' }));

    expect(await screen.findByText('Revalidation failed')).toBeInTheDocument();
  });

  it('deletes an existing team after confirming', async () => {
    render(<AdminPage />);
    await waitFor(() => expect(screen.getByText('Matches')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('tab', { name: 'Teams' }));
    fireEvent.click(await screen.findByText('Tottenham Hotspur'));
    fireEvent.click(await screen.findByText('Delete'));

    expect(window.confirm).toHaveBeenCalled();
    await waitFor(() => {
      expect(callAdminApiMock).toHaveBeenCalledWith('teams', 'DELETE', { id: mockTeam.id });
    });
    expect(await screen.findByText('Team deleted successfully')).toBeInTheDocument();
  });

  it('adds media to a match via the related-record modal', async () => {
    render(<AdminPage />);
    await waitFor(() => expect(screen.getByText('Matches')).toBeInTheDocument());

    fireEvent.click(await screen.findByText('2026-03-01'));
    fireEvent.click(await screen.findByText('Related Records'));

    clickNewButtonNear(/^Photo \(/);
    expect(await screen.findByText('Add New Media')).toBeInTheDocument();
    const mediaModal = getModal('Add New Media');

    fireEvent.change(getFieldInModal(mediaModal, 'Title'), { target: { value: 'Matchday programme' } });
    fireEvent.click(within(mediaModal).getByRole('button', { name: 'Create' }));

    await waitFor(() => {
      expect(callAdminApiMock).toHaveBeenCalledWith(
        'media',
        'POST',
        expect.objectContaining({ title: 'Matchday programme', match_id: mockMatch.id })
      );
    });
    expect(await screen.findByText('Media created successfully')).toBeInTheDocument();
  });

  // usePlayerStatsModal is shared between the matches and players tabs, wired to
  // two different hooks' setters (setRelatedPlayerStats vs
  // setRelatedPlayerStatsForPlayer) - this is the riskiest wiring in page.tsx
  // and the one thing a per-hook unit test can't catch, since those tests mock
  // the setters directly rather than exercising the real cross-hook wiring.
  it('adds player stats to a player via the related-record modal, scoped to that player', async () => {
    render(<AdminPage />);
    await waitFor(() => expect(screen.getByText('Matches')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('tab', { name: 'Players' }));
    fireEvent.click(await screen.findByText('Alice Smith'));
    fireEvent.click(await screen.findByText('Related Records'));

    clickNewButtonNear(/^Player Stats/);
    const playerStatsModal = getModal('Add Player Stats');

    expect((getFieldInModal(playerStatsModal, 'Player') as HTMLSelectElement).value).toBe(mockPlayer.id);
    fireEvent.change(getFieldInModal(playerStatsModal, 'Match'), { target: { value: mockMatch.id } });
    fireEvent.click(within(playerStatsModal).getByRole('button', { name: 'Create' }));

    await waitFor(() => {
      expect(callAdminApiMock).toHaveBeenCalledWith(
        'player-stats',
        'POST',
        expect.objectContaining({ player_id: mockPlayer.id, match_id: mockMatch.id })
      );
    });
    expect(await screen.findByText('Player stats created successfully')).toBeInTheDocument();
  });
});
