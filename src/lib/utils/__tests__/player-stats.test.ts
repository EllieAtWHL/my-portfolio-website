import {
  formatStat,
  getPlayerRates,
  MIN_MINUTES_FOR_RATES,
  playerMilestones,
  seasonBreakdown,
  splitByCompetitionType,
  summarisePlayerStats,
  teamRecordWithPlayer,
  type PlayerStatInput,
} from '../player-stats';

// The match fields each helper reads, on top of what summarisePlayerStats needs.
type TestRow = Omit<PlayerStatInput, 'match'> & {
  match?: NonNullable<PlayerStatInput['match']> & {
    competitions?: { type?: string | null } | null;
    season_id?: string;
    date?: string;
    kickoff_time?: string | null;
  };
};

const start = (overrides: TestRow = {}): TestRow => ({
  started: true,
  was_unused_substitute: false,
  minutes_played: 90,
  minute_off: null,
  goals: 0,
  assists: 0,
  yellow_cards: 0,
  red_cards: 0,
  ...overrides,
});
const sub = (overrides: TestRow = {}) => start({ started: false, minutes_played: 20, ...overrides });
const unused = (overrides: TestRow = {}) =>
  start({ started: false, was_unused_substitute: true, minutes_played: 0, ...overrides });

describe('summarisePlayerStats', () => {
  it('counts starts and sub appearances, but not unused subs, as appearances', () => {
    const summary = summarisePlayerStats([start(), start(), sub(), unused()]);

    expect(summary).toMatchObject({ appearances: 3, starts: 2, sub_appearances: 1, unused_subs: 1, minutes: 200 });
  });

  it('sums goals, assists, cards, POTM and captaincies', () => {
    const summary = summarisePlayerStats([
      start({ goals: 2, assists: 1, yellow_cards: 1, player_of_the_match: true, captain: true }),
      sub({ goals: 1, red_cards: 1 }),
      start({ goals: null, assists: null, yellow_cards: null, red_cards: null }),
    ]);

    expect(summary).toMatchObject({
      goals: 3,
      assists: 1,
      yellow_cards: 1,
      red_cards: 1,
      player_of_the_match: 1,
      captain: 1,
    });
  });

  it('counts a stoppage-time cameo with 0 minutes as a sub appearance with 0 minutes', () => {
    const summary = summarisePlayerStats([sub({ minutes_played: 0, goals: 1 })]);

    expect(summary).toMatchObject({
      appearances: 1,
      sub_appearances: 1,
      minutes: 0,
      minutes_appearances: 1,
      minutes_missing: 0,
      minutes_goals: 1,
    });
  });

  it('leaves an appearance with no minutes recorded out of the minute-based figures, and counts it', () => {
    const summary = summarisePlayerStats([start({ goals: 1 }), start({ minutes_played: null, goals: 2, assists: 1 })]);

    expect(summary).toMatchObject({
      appearances: 2,
      goals: 3,
      minutes: 90,
      minutes_appearances: 1,
      minutes_missing: 1,
      minutes_goals: 1,
      minutes_assists: 0,
    });
  });

  it('ignores rows on a cancelled fixture', () => {
    const summary = summarisePlayerStats([
      start({ goals: 1, match: { cancelled: true } }),
      unused({ match: { cancelled: true } }),
    ]);

    expect(summary).toMatchObject({ appearances: 0, unused_subs: 0, goals: 0, minutes: 0 });
  });

  it('counts full matches and substitutions off, but not a red card as either', () => {
    const summary = summarisePlayerStats([
      start(),
      start({ minutes_played: 120 }),
      start({ minute_off: 70, minutes_played: 70 }),
      start({ minute_off: 60, minutes_played: 60, red_cards: 1 }),
      sub({ minute_off: 80 }),
    ]);

    expect(summary.full_matches).toBe(2);
    expect(summary.subbed_off).toBe(2);
  });

  it('only counts a start with no minute_off as a full match if her minutes agree', () => {
    const summary = summarisePlayerStats([start({ minutes_played: 62 }), start({ minutes_played: null })]);

    expect(summary.full_matches).toBe(1);
  });

  it('works out clean sheets from the score, using the stored flag only with no score, for appearances only', () => {
    const summary = summarisePlayerStats([
      start({ match: { spurs_score: 2, opponent_score: 0 } }),
      sub({ match: { spurs_score: 1, opponent_score: 1 } }),
      // 0-0 after 90 minutes but conceded in extra time: not a clean sheet
      start({ match: { spurs_score: 0, opponent_score: 0, spurs_score_aet: 0, opponent_score_aet: 1 } }),
      // No score to go on, so the stored flag counts
      start({ clean_sheet: true }),
      // The score beats a wrong stored flag
      start({ clean_sheet: true, match: { spurs_score: 1, opponent_score: 2 } }),
      unused({ match: { spurs_score: 3, opponent_score: 0 } }),
      start({ match: { spurs_score: null, opponent_score: null } }),
    ]);

    expect(summary.clean_sheets).toBe(2);
  });

  it('counts a hat-trick for each appearance with 3 or more goals', () => {
    const summary = summarisePlayerStats([
      start({ goals: 3 }),
      start({ goals: 4 }),
      start({ goals: 2 }),
      sub({ goals: 3, minutes_played: null }),
      start({ goals: 3, match: { cancelled: true } }),
    ]);

    expect(summary.hat_tricks).toBe(3);
    expect(summary.goals).toBe(12);
  });

  it('sums saves', () => {
    expect(summarisePlayerStats([start({ saves: 3 }), start({ saves: null }), start({ saves: 2 })]).saves).toBe(5);
  });
});

describe('getPlayerRates', () => {
  it('gives per-90 rates, minutes per goal and average minutes', () => {
    const summary = summarisePlayerStats([start({ goals: 2 }), start({ assists: 1 }), start(), start({ goals: 1 })]);
    const rates = getPlayerRates(summary);

    expect(rates.goals_per_90).toBeCloseTo(0.75);
    expect(rates.assists_per_90).toBeCloseTo(0.25);
    expect(rates.goal_contributions_per_90).toBeCloseTo(1);
    expect(rates.minutes_per_goal).toBe(120);
    expect(rates.average_minutes).toBe(90);
  });

  it(`gives no per-90 rate or minutes per goal under ${MIN_MINUTES_FOR_RATES} minutes`, () => {
    const rates = getPlayerRates(summarisePlayerStats([sub({ minutes_played: 10, goals: 1 })]));

    expect(rates.goals_per_90).toBeNull();
    expect(rates.goal_contributions_per_90).toBeNull();
    expect(rates.minutes_per_goal).toBeNull();
    expect(rates.average_minutes).toBe(10);
  });

  it(`gives rates from exactly ${MIN_MINUTES_FOR_RATES} minutes`, () => {
    const rates = getPlayerRates(summarisePlayerStats([start({ goals: 1 }), start(), start()]));

    expect(rates.goals_per_90).toBeCloseTo(1 / 3);
    expect(rates.minutes_per_goal).toBe(270);
  });

  it('gives no minutes per goal with no goals, but a 0 per-90 rate', () => {
    const rates = getPlayerRates(summarisePlayerStats([start(), start(), start(), start()]));

    expect(rates.minutes_per_goal).toBeNull();
    expect(rates.goals_per_90).toBe(0);
  });

  it('gives nothing at all with no appearances, rather than NaN', () => {
    const rates = getPlayerRates(summarisePlayerStats([unused()]));

    expect(Object.values(rates)).toEqual([null, null, null, null, null]);
  });

  it('leaves goals from an appearance with no minutes out of the rates', () => {
    const rates = getPlayerRates(
      summarisePlayerStats([start(), start(), start(), start({ minutes_played: null, goals: 5 })])
    );

    expect(rates.goals_per_90).toBe(0);
    expect(rates.minutes_per_goal).toBeNull();
    expect(rates.average_minutes).toBe(90);
  });
});

describe('formatStat', () => {
  it('shows a dash for no value, Infinity or NaN', () => {
    expect(formatStat(null)).toBe('-');
    expect(formatStat(undefined)).toBe('-');
    expect(formatStat(Infinity)).toBe('-');
    expect(formatStat(NaN)).toBe('-');
  });

  it('rounds to the given decimals, and shows a real 0', () => {
    expect(formatStat(127.6)).toBe('128');
    expect(formatStat(0.6667, 2)).toBe('0.67');
    expect(formatStat(0, 2)).toBe('0.00');
  });
});

describe('teamRecordWithPlayer', () => {
  it("counts Tottenham's results in matches she played in, using the extra-time score", () => {
    const record = teamRecordWithPlayer([
      start({ match: { spurs_score: 2, opponent_score: 1 } }),
      sub({ match: { spurs_score: 1, opponent_score: 1, spurs_score_aet: 2, opponent_score_aet: 1 } }),
      start({ match: { spurs_score: 0, opponent_score: 0 } }),
      start({ match: { spurs_score: 0, opponent_score: 3 } }),
      unused({ match: { spurs_score: 4, opponent_score: 0 } }),
      start({ match: { spurs_score: null, opponent_score: null, cancelled: true } }),
      start(),
    ]);

    expect(record).toEqual({ played: 4, wins: 2, draws: 1, losses: 1, win_percentage: 50 });
  });

  it('has no win percentage with no results', () => {
    expect(teamRecordWithPlayer([unused()]).win_percentage).toBeNull();
  });
});

describe('splitByCompetitionType', () => {
  it('summarises each competition type in League, Cup, Friendly order, with unknown types last', () => {
    const split = splitByCompetitionType([
      start({ goals: 1, match: { competitions: { type: 'friendly' } } }),
      start({ match: { competitions: { type: 'cup' } } }),
      sub({ goals: 2, match: { competitions: { type: 'league' } } }),
      start({ match: { competitions: { type: 'league' } } }),
      start({ match: { competitions: null } }),
      start({ match: { cancelled: true, competitions: { type: 'cup' } } }),
    ]);

    expect(split.map(({ label, summary }) => [label, summary.appearances, summary.goals])).toEqual([
      ['League', 2, 2],
      ['Cup', 1, 0],
      ['Friendly', 1, 1],
      ['Other', 1, 0],
    ]);
  });
});

describe('seasonBreakdown', () => {
  const seasons = [
    { id: 1, name: '2024/25' },
    { id: 2, name: '2025/26' },
    { id: 3, name: '2026/27' },
  ];

  it('summarises each season she has a row in, in season order', () => {
    const rows = seasonBreakdown(
      [
        start({ goals: 1, match: { season_id: '2' } }),
        sub({ match: { season_id: '1' } }),
        unused({ match: { season_id: '2' } }),
      ],
      seasons
    );

    expect(rows.map(({ season_name, summary }) => [season_name, summary.appearances, summary.unused_subs])).toEqual([
      ['2024/25', 1, 0],
      ['2025/26', 1, 1],
    ]);
  });

  it('lists a season missing from the seasons list last', () => {
    const rows = seasonBreakdown([start({ match: { season_id: 'x' } }), start({ match: { season_id: '1' } })], seasons);

    expect(rows.map((row) => row.season_name)).toEqual(['2024/25', 'Unknown season']);
  });
});

describe('playerMilestones', () => {
  const on = (date: string, overrides: TestRow = {}) => ({
    ...start(overrides),
    match: { date, kickoff_time: null, cancelled: overrides.match?.cancelled ?? false },
  });

  it('finds her debut, first goal and every 50th appearance in date order', () => {
    const rows = Array.from({ length: 101 }, (_, i) =>
      on(new Date(Date.UTC(2020, 0, 1 + i)).toISOString().slice(0, 10), {
        goals: i === 4 ? 1 : 0,
      })
    ).reverse();

    expect(playerMilestones(rows).map(({ label, row }) => [label, row.match.date])).toEqual([
      ['Debut', '2020-01-01'],
      ['First goal', '2020-01-05'],
      ['50th appearance', '2020-02-19'],
      ['100th appearance', '2020-04-09'],
    ]);
  });

  it('leaves out unused subs and cancelled fixtures, and can be debut and first goal at once', () => {
    const milestones = playerMilestones([
      { ...unused(), match: { date: '2020-01-01' } },
      on('2020-01-02', { match: { cancelled: true } }),
      on('2020-01-03', { goals: 1 }),
    ]);

    expect(milestones.map(({ label, row }) => [label, row.match.date])).toEqual([
      ['Debut', '2020-01-03'],
      ['First goal', '2020-01-03'],
    ]);
  });

  it('finds her first hat-trick, after her first goal, and only the first one', () => {
    const milestones = playerMilestones([
      on('2020-01-01'),
      on('2020-01-02', { goals: 1 }),
      on('2020-01-03', { goals: 4 }),
      on('2020-01-04', { goals: 3 }),
    ]);

    expect(milestones.map(({ label, row }) => [label, row.match.date])).toEqual([
      ['Debut', '2020-01-01'],
      ['First goal', '2020-01-02'],
      ['First hat-trick', '2020-01-03'],
    ]);
  });

  it('lists first goal and first hat-trick on the same match when her first goals are a hat-trick', () => {
    const milestones = playerMilestones([on('2020-01-01'), on('2020-01-02', { goals: 3 })]);

    expect(milestones.map(({ label }) => label)).toEqual(['Debut', 'First goal', 'First hat-trick']);
  });

  it('orders matches on the same day by kickoff time', () => {
    const milestones = playerMilestones([
      { ...start(), match: { date: '2020-01-01', kickoff_time: '19:00' } },
      { ...start({ goals: 1 }), match: { date: '2020-01-01', kickoff_time: '12:30' } },
    ]);

    expect(milestones[0].row.match.kickoff_time).toBe('12:30');
  });
});
