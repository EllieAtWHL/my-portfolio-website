/**
 * @jest-environment node
 */
const { loadPlayerStatsRules, validateRows } = require('../lib/player-stats-validation');
// The same module the admin service uses, imported directly (Jest compiles
// the TypeScript), so these tests exercise the real rules, not a copy.
const rules = require('../../src/lib/admin/player-stats-rules');

const MATCH_ID = 'bf4eb036-2ead-447c-9305-0f8b7aad4e81';
const PLAYER_A = '1e377cb1-24a9-4e10-b11f-fe986fabd051';
const PLAYER_B = '436248aa-9a17-4809-9c70-62ed1c74cc29';

// Rows shaped exactly like apply-player-stats.js's toRow() output.
function row(overrides = {}) {
  return {
    player_id: PLAYER_A,
    match_id: MATCH_ID,
    team_id: 1,
    started: true,
    captain: false,
    was_substitute: false,
    was_unused_substitute: false,
    minute_on: null,
    minute_off: null,
    minutes_played: 90,
    goals: 0,
    assists: 0,
    yellow_cards: 0,
    red_cards: 0,
    shots: null,
    shots_on_target: null,
    player_of_the_match: false,
    ...overrides,
  };
}

const names = ['Matilda Vinberg', 'Lize Kop'];
const labelFor = (_row, index) => names[index];

describe('validateRows', () => {
  it('passes a valid match, including a substitution and an unused sub', () => {
    const rows = [
      row({ goals: 2, minute_off: 74, minutes_played: 74, player_of_the_match: true }),
      row({ player_id: PLAYER_B, started: false, was_substitute: true, minute_on: 74, minutes_played: 16 }),
      row({
        player_id: '9a2b3c4d-1111-4222-8333-444455556666',
        started: false,
        was_unused_substitute: true,
        minutes_played: 0,
      }),
    ];
    expect(validateRows(rows, (_r, i) => `player ${i}`, rules).errors).toEqual([]);
  });

  it('names the player and the broken rule for a cross-field failure', () => {
    const { errors } = validateRows(
      [row(), row({ player_id: PLAYER_B, minute_on: 70, minute_off: 60 })],
      labelFor,
      rules
    );
    expect(errors).toEqual(["Lize Kop: Minute off can't be before minute on."]);
  });

  it('names the player and field for a schema failure', () => {
    const { errors } = validateRows([row({ red_cards: 2, player_rating: 11 })], labelFor, rules);
    expect(errors).toEqual([
      'Matilda Vinberg: red_cards: must be at most 1',
      'Matilda Vinberg: player_rating: must be 0-10',
    ]);
  });

  it('rejects a null tally (NOT NULL in the database) and a bad id', () => {
    const { errors } = validateRows([row({ goals: null, player_id: 'not-an-id' })], labelFor, rules);
    expect(errors).toEqual(
      expect.arrayContaining([
        'Matilda Vinberg: player_id: must be a valid id',
        expect.stringMatching(/^Matilda Vinberg: goals: /),
      ])
    );
  });

  it('reports every problem across all rows, not just the first', () => {
    const { errors } = validateRows(
      [row({ shots: 1, shots_on_target: 2 }), row({ player_id: PLAYER_B, yellow_cards: 3 })],
      labelFor,
      rules
    );
    expect(errors).toEqual([
      "Matilda Vinberg: Shots on target can't be more than shots.",
      'Lize Kop: yellow_cards: must be at most 2',
    ]);
  });
});

describe('validateRows: output and duplicates', () => {
  it('returns the schema-parsed rows, so a blank string is inserted as null', () => {
    const { errors, rows } = validateRows([row({ minute_on: '', shots: '  ' })], labelFor, rules);

    expect(errors).toEqual([]);
    expect(rows[0]).toEqual(expect.objectContaining({ minute_on: null, shots: null, player_id: PLAYER_A }));
  });

  it('rejects a player listed twice in the file', () => {
    const { errors } = validateRows([row(), row()], labelFor, rules);

    expect(errors).toEqual(['Lize Kop: already has stats for this match (listed twice, or already entered).']);
  });

  it('rejects a player who already has a row for the match (--force)', () => {
    const { errors } = validateRows([row({ player_id: PLAYER_B })], labelFor, rules, [PLAYER_B]);

    expect(errors).toEqual(['Matilda Vinberg: already has stats for this match (listed twice, or already entered).']);
  });
});

describe('loadPlayerStatsRules', () => {
  it('loads the shared TypeScript rules module through jiti, as the script does', async () => {
    const loaded = await loadPlayerStatsRules();

    expect(typeof loaded.playerStatsRuleErrors).toBe('function');
    expect(validateRows([row({ minute_on: 70, minute_off: 60 })], labelFor, loaded).errors).toEqual([
      "Matilda Vinberg: Minute off can't be before minute on.",
    ]);
  });
});
