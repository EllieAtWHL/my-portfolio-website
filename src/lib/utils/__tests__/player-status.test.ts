import { isRetired } from '../player-status';

describe('isRetired', () => {
  const now = new Date('2026-12-22T12:00:00Z');

  it('is true once her retirement date has passed and she has no current club', () => {
    expect(isRetired({ retired_on: '2025-05-31', current_club: null }, now)).toBe(true);
    expect(isRetired({ retired_on: '2026-12-22', current_club: null }, now)).toBe(true);
  });

  it('is false when no retirement date is recorded', () => {
    expect(isRetired({ retired_on: null, current_club: null }, now)).toBe(false);
    expect(isRetired({ current_club: null }, now)).toBe(false);
  });

  it('is false for an announced retirement that has not happened yet', () => {
    expect(isRetired({ retired_on: '2027-05-31', current_club: null }, now)).toBe(false);
  });

  it('is false while she has a current club, which always wins', () => {
    expect(
      isRetired({ retired_on: '2025-05-31', current_club: { id: 1, name: 'Tottenham Hotspur', onLoanFrom: null } }, now)
    ).toBe(false);
  });
});
