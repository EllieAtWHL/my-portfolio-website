import { describe, it, expect } from '@jest/globals';
import { getCurrentClubFromHistory, getTottenhamSpellsFromHistory, TOTTENHAM_TEAM_ID } from '@/lib/data/player-history';

const now = new Date('2026-12-23');
const row = (team_id: number, joined_on: string | null, left_on: string | null) => ({ team_id, joined_on, left_on });

describe('getTottenhamSpellsFromHistory (WEB-344)', () => {
  it('returns no spells for a player who never played for Spurs', () => {
    expect(getTottenhamSpellsFromHistory({ player_history: [row(3, '2020-07-01', null)] }, now)).toEqual([]);
    expect(getTottenhamSpellsFromHistory({}, now)).toEqual([]);
  });

  it('merges adjoining rows (a squad-number change) into one spell, and keeps separate spells apart, earliest first', () => {
    const spells = getTottenhamSpellsFromHistory(
      {
        player_history: [
          row(TOTTENHAM_TEAM_ID, '2023-07-01', '2024-06-30'),
          row(3, '2020-07-01', '2023-06-30'),
          row(TOTTENHAM_TEAM_ID, '2017-07-01', '2018-06-30'),
          row(TOTTENHAM_TEAM_ID, '2018-07-01', '2020-06-30'),
          // Same-day adjoining dates count too.
          row(TOTTENHAM_TEAM_ID, '2024-06-30', '2025-06-30'),
        ],
      },
      now
    );

    expect(spells).toEqual([
      { joined_on: '2017-07-01', left_on: '2020-06-30' },
      { joined_on: '2023-07-01', left_on: '2025-06-30' },
    ]);
  });

  it('treats an open or future left_on as ongoing, e.g. a Spurs player out on loan', () => {
    expect(
      getTottenhamSpellsFromHistory(
        {
          player_history: [row(TOTTENHAM_TEAM_ID, '2024-07-01', null), row(3, '2025-08-01', '2026-05-31')],
        },
        now
      )
    ).toEqual([{ joined_on: '2024-07-01', left_on: null }]);

    expect(
      getTottenhamSpellsFromHistory(
        {
          player_history: [row(TOTTENHAM_TEAM_ID, '2024-07-01', '2027-06-30')],
        },
        now
      )
    ).toEqual([{ joined_on: '2024-07-01', left_on: null }]);
  });

  it('absorbs a row nested inside an ongoing spell without ending it', () => {
    expect(
      getTottenhamSpellsFromHistory(
        {
          player_history: [
            row(TOTTENHAM_TEAM_ID, '2020-07-01', null),
            row(TOTTENHAM_TEAM_ID, '2021-07-01', '2022-06-30'),
          ],
        },
        now
      )
    ).toEqual([{ joined_on: '2020-07-01', left_on: null }]);
  });
});

describe('future-dated rows (an announced signing)', () => {
  const player = {
    player_history: [
      { team_id: 3, joined_on: '2022-07-01', left_on: null, team: { id: 3, name: 'Arsenal' } },
      {
        team_id: TOTTENHAM_TEAM_ID,
        joined_on: '2027-07-01',
        left_on: null,
        team: { id: 1, name: 'Tottenham Hotspur' },
      },
    ],
  };

  it('is not a Spurs spell until it starts', () => {
    expect(getTottenhamSpellsFromHistory(player, now)).toEqual([]);
    expect(getTottenhamSpellsFromHistory(player, new Date('2027-08-01'))).toEqual([
      { joined_on: '2027-07-01', left_on: null },
    ]);
  });

  it('is not her current club until it starts', () => {
    expect(getCurrentClubFromHistory(player, now)).toEqual({ id: 3, name: 'Arsenal', onLoanFrom: null });
    expect(getCurrentClubFromHistory(player, new Date('2027-08-01'))?.name).toBe('Tottenham Hotspur');
  });
});
