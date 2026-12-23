import { describe, it, expect } from '@jest/globals';
import { findTeamById, getTeamDisplayName, teamNameById } from '../team-display';

describe('Team Display Utils', () => {
  describe('getTeamDisplayName', () => {
    it('should prefer short_name over name', () => {
      expect(getTeamDisplayName({ short_name: 'Chelsea', name: 'Chelsea FC Women' })).toBe('Chelsea');
    });

    it('should fall back to name when short_name is missing', () => {
      expect(getTeamDisplayName({ name: 'Chelsea FC Women' })).toBe('Chelsea FC Women');
    });

    it('should fall back to name when short_name is an empty string', () => {
      expect(getTeamDisplayName({ short_name: '', name: 'Chelsea FC Women' })).toBe('Chelsea FC Women');
    });

    it('should fall back to the default "Unknown Team" when neither field is set', () => {
      expect(getTeamDisplayName({})).toBe('Unknown Team');
      expect(getTeamDisplayName(null)).toBe('Unknown Team');
      expect(getTeamDisplayName(undefined)).toBe('Unknown Team');
    });

    it('should use a caller-supplied fallback instead of the default', () => {
      expect(getTeamDisplayName(null, '')).toBe('');
      expect(getTeamDisplayName({}, '-')).toBe('-');
    });
  });

  const teams = [
    { id: 1, name: 'Tottenham Hotspur', short_name: 'Spurs' },
    { id: 2, name: 'Arsenal', short_name: 'ARS' },
  ];

  describe('findTeamById', () => {
    it('should return the team with the matching id', () => {
      expect(findTeamById(teams, 2)).toBe(teams[1]);
    });

    it('should return undefined for an unknown, null or undefined id', () => {
      expect(findTeamById(teams, 99)).toBeUndefined();
      expect(findTeamById(teams, null)).toBeUndefined();
      expect(findTeamById(teams, undefined)).toBeUndefined();
    });
  });

  describe('teamNameById', () => {
    it("should return the team's full name", () => {
      expect(teamNameById(teams, 1)).toBe('Tottenham Hotspur');
    });

    it('should fall back to the id when the team is not in the list', () => {
      expect(teamNameById(teams, 99)).toBe('99');
    });
  });
});
