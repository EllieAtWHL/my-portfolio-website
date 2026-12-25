import { describe, it, expect } from '@jest/globals';
import { formatTottenhamSpells, tottenhamSpellSortKey } from '@/lib/utils/tottenham-spells';

describe('formatTottenhamSpells (WEB-344)', () => {
  it('shows each spell as a year range, comma-separated', () => {
    expect(
      formatTottenhamSpells([
        { joined_on: '2017-07-01', left_on: '2019-06-30' },
        { joined_on: '2021-07-01', left_on: '2023-06-30' },
      ])
    ).toBe('2017–2019, 2021–2023');
  });

  it('leaves an ongoing spell open-ended, and collapses a spell within one year', () => {
    expect(formatTottenhamSpells([{ joined_on: '2024-07-01', left_on: null }])).toBe('2024–');
    expect(formatTottenhamSpells([{ joined_on: '2021-01-15', left_on: '2021-05-31' }])).toBe('2021');
  });

  it('marks an unrecorded join date with "?", and is empty for no spells', () => {
    expect(formatTottenhamSpells([{ joined_on: null, left_on: '2019-06-30' }])).toBe('?–2019');
    expect(formatTottenhamSpells([])).toBe('');
    expect(formatTottenhamSpells(undefined)).toBe('');
  });
});

describe('tottenhamSpellSortKey', () => {
  it("is the first spell's start year, its end year without a start, and null with no spells", () => {
    expect(
      tottenhamSpellSortKey([
        { joined_on: '2019-07-01', left_on: null },
        { joined_on: '2023-07-01', left_on: null },
      ])
    ).toBe(2019);
    expect(tottenhamSpellSortKey([{ joined_on: null, left_on: '2018-06-30' }])).toBe(2018);
    expect(tottenhamSpellSortKey([{ joined_on: null, left_on: null }])).toBe(0);
    expect(tottenhamSpellSortKey([])).toBeNull();
    expect(tottenhamSpellSortKey(undefined)).toBeNull();
  });
});
