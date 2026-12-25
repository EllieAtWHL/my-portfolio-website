#!/usr/bin/env node

/**
 * Match Data Coverage Survey
 *
 * Read-only survey of completed Spurs Women matches (matches.spurs_score is not
 * null) with gaps in their data. Run it with `npm run find-missing-player-stats`.
 *
 *   --since-days=N   only matches from the last N days (default 21)
 *   --all            every completed match, ignoring --since-days
 *   --check=LIST     comma-separated checks, default `player-stats`:
 *                      player-stats  core-lineup player_stats coverage (WEB-113)
 *                      match-stats   null possession/shots/on target/corners
 *                      media         missing article/social/video media, and
 *                                    stored video links that are dead or not
 *                                    from an approved channel (WEB-325)
 *                    or `all` for all three. match-stats also flags
 *                    possession that isn't whole numbers summing to 100.
 *
 * With the default check, output is unchanged: a summary, then `---JSON---`
 * and the player_stats array. Each other check adds its own section and
 * `---JSON:<check>---` block after that.
 *
 * Read-only: uses the public anon Supabase client (same credential already
 * shipped to every browser), never the service-role key. Makes no writes. The
 * media check also calls YouTube's public oEmbed endpoint for each stored video.
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env.local') });
const { createClient } = require('@supabase/supabase-js');

const SINCE_DAYS_DEFAULT = 21;

// Fields fetched per row (the "core lineup" definition from WEB-113).
const CORE_FIELDS = [
  'started',
  'captain',
  'was_substitute',
  'was_unused_substitute',
  'minute_on',
  'minute_off',
  'minutes_played',
  'goals',
  'assists',
  'yellow_cards',
  'red_cards',
];

// Fields that should always be non-null for a player known to have appeared.
// minute_on/minute_off are legitimately null for non-substitutes, and
// existing data stores non-captains inconsistently as `false` or `null` —
// both mean "not captain" in practice, so `captain` isn't a reliable
// completeness signal and is excluded here.
const REQUIRED_NON_NULL_FIELDS = CORE_FIELDS.filter((field) => !['captain', 'minute_on', 'minute_off'].includes(field));

// Each stat is stored as a home_/away_ pair.
const MATCH_STAT_FIELDS = ['possession', 'total_shots', 'shots_on_target', 'corners'];

// Media types the research covers. Photos and albums are Ellie's own uploads.
const MEDIA_TYPES = ['article', 'social media', 'video-external'];

// Approved YouTube channels, matched against oEmbed's author_url. Kept in step
// with "Approved sources" in reference/spurs-women/player-stats-research-job.md.
const APPROVED_YOUTUBE_CHANNELS = [
  '@spurswomen',
  '@ellieatwhl4344',
  '@skysportswsl',
  '@barclayswsl',
  '@womensfacup',
  '@tntsportsfootball',
];

// Stored videos from an unapproved channel that Ellie has decided to keep,
// by media id, so the survey reports them as kept rather than as problems.
const KEPT_UNAPPROVED_VIDEOS = {
  // 2026-02-23 v London City Lionesses: added by Ellie herself (WEB-325).
  'c2e9e908-5382-4801-9c41-ebc6a8663ff3': 'kept by Ellie (WEB-325)',
};

const ALL_CHECKS = ['player-stats', 'match-stats', 'media'];

function parseArgs(argv) {
  const sinceDaysArg = argv.find((arg) => arg.startsWith('--since-days='));
  const checkArg = argv.find((arg) => arg.startsWith('--check='));
  const checks = checkArg
    ? checkArg
        .split('=')[1]
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean)
    : ['player-stats'];
  const expanded = checks.includes('all') ? ALL_CHECKS : checks;
  const unknown = expanded.filter((c) => !ALL_CHECKS.includes(c));
  if (unknown.length > 0) {
    console.error(`Unknown check(s): ${unknown.join(', ')}. Use ${ALL_CHECKS.join(', ')} or all.`);
    process.exit(1);
  }
  return {
    sinceDays: sinceDaysArg ? parseInt(sinceDaysArg.split('=')[1], 10) : SINCE_DAYS_DEFAULT,
    all: argv.includes('--all'),
    checks: expanded,
  };
}

// PostgREST truncates a plain select at 1000 rows, so page through anything
// that grows over time (same reason as src/lib/utils/paginate.ts).
async function fetchAllPages(buildQuery, pageSize = 1000) {
  const rows = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await buildQuery().range(from, from + pageSize - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < pageSize) return rows;
  }
}

function describeMatch(match) {
  const opponent = match.home_team?.is_tottenham ? match.away_team : match.home_team;
  return {
    matchId: match.id,
    date: match.date,
    opponent: opponent?.name ?? 'Unknown opponent',
    venue: match.home_team?.is_tottenham ? 'home' : 'away',
    competition: match.competitions?.name ?? 'Unknown competition',
    score: `${match.spurs_score}-${match.opponent_score}`,
  };
}

function seasonOf(date) {
  // Seasons run August to May; label by the year they start in.
  const [year, month] = date.split('-').map(Number);
  return month >= 7 ? year : year - 1;
}

function surveyMatchStats(matches) {
  const results = [];
  for (const match of matches) {
    const missing = MATCH_STAT_FIELDS.filter(
      (field) => match[`home_${field}`] === null || match[`away_${field}`] === null
    );
    // Possession should be whole numbers summing to 100 (WEB-262 convention).
    const home = match.home_possession;
    const away = match.away_possession;
    const badPossession =
      home !== null && away !== null && (!Number.isInteger(home) || !Number.isInteger(away) || home + away !== 100);
    if (missing.length === 0 && !badPossession) continue;
    let status = 'partial';
    if (missing.length === MATCH_STAT_FIELDS.length) status = 'missing';
    else if (missing.length === 0) status = 'possession';
    results.push({
      ...describeMatch(match),
      status,
      missingFields: missing,
      ...(badPossession ? { possession: `${home}/${away}` } : {}),
    });
  }
  return results;
}

function isYouTubeUrl(url) {
  try {
    const host = new URL(url).hostname.replace(/^(www\.|m\.)/, '');
    return host === 'youtube.com' || host === 'youtu.be';
  } catch {
    return false;
  }
}

async function checkYouTubeVideo(url) {
  // YouTube's oEmbed can't check other hosts' links, so don't call them dead.
  if (!isYouTubeUrl(url)) return { ok: false, problem: 'not a YouTube link, not checked' };
  try {
    const response = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`);
    if (!response.ok) {
      // Only a 404 means the video is gone. 401/403 is a private or
      // non-embeddable video, 429 rate limiting, 5xx a YouTube fault.
      const { status } = response;
      if (status === 404) return { ok: false, problem: 'dead (oEmbed HTTP 404)' };
      if (status === 401 || status === 403)
        return { ok: false, problem: `private or not embeddable (oEmbed HTTP ${status})` };
      return { ok: false, problem: `not checked (oEmbed HTTP ${status}), try again later` };
    }
    const { author_url: authorUrl = '', author_name: authorName = '', title = '' } = await response.json();
    // author_url is normally https://www.youtube.com/@handle, but can be a
    // /channel/<id> or /user/<name> URL, or end in a slash.
    const handle = authorUrl
      .split('/')
      .filter(Boolean)
      .find((segment) => segment.startsWith('@'))
      ?.toLowerCase();
    if (!handle) {
      return {
        ok: false,
        problem: `channel not identifiable from "${authorName}" (${authorUrl}), check by hand`,
        title,
      };
    }
    if (!APPROVED_YOUTUBE_CHANNELS.includes(handle)) {
      return { ok: false, problem: `unapproved channel "${authorName}" (${authorUrl})`, title };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, problem: `oEmbed request failed: ${err.message}` };
  }
}

async function surveyMedia(supabase, matches) {
  const matchIds = new Set(matches.map((m) => m.id));
  const media = await fetchAllPages(() =>
    supabase
      .from('media')
      .select('id, match_id, type, title, url')
      .in('type', MEDIA_TYPES)
      .order('id', { ascending: true })
  );

  const byMatch = new Map();
  for (const row of media) {
    if (!matchIds.has(row.match_id)) continue;
    if (!byMatch.has(row.match_id)) byMatch.set(row.match_id, []);
    byMatch.get(row.match_id).push(row);
  }

  const gaps = [];
  for (const match of matches) {
    const rows = byMatch.get(match.id) || [];
    const missingTypes = MEDIA_TYPES.filter((type) => !rows.some((r) => r.type === type));
    if (missingTypes.length === 0) continue;
    const counts = Object.fromEntries(MEDIA_TYPES.map((type) => [type, rows.filter((r) => r.type === type).length]));
    gaps.push({ ...describeMatch(match), missingTypes, counts });
  }

  const matchById = new Map(matches.map((m) => [m.id, m]));
  const badVideos = [];
  const videos = media.filter((row) => row.type === 'video-external' && matchIds.has(row.match_id));
  for (const video of videos) {
    const result = await checkYouTubeVideo(video.url);
    if (result.ok) continue;
    if (KEPT_UNAPPROVED_VIDEOS[video.id] && result.problem.startsWith('unapproved channel')) {
      result.problem += `, ${KEPT_UNAPPROVED_VIDEOS[video.id]}`;
      result.kept = true;
    }
    badVideos.push({
      mediaId: video.id,
      ...describeMatch(matchById.get(video.match_id)),
      url: video.url,
      storedTitle: video.title,
      problem: result.problem,
      kept: Boolean(result.kept),
    });
  }

  return { gaps, badVideos, videosChecked: videos.length };
}

async function main() {
  const { sinceDays, all, checks } = parseArgs(process.argv.slice(2));

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY');
    process.exit(1);
  }
  const supabase = createClient(supabaseUrl, supabaseAnonKey);

  const { data: tottenham, error: teamError } = await supabase
    .from('teams')
    .select('id, name')
    .eq('is_tottenham', true)
    .single();

  if (teamError || !tottenham) {
    console.error('Could not resolve Tottenham team row:', teamError?.message);
    process.exit(1);
  }

  const sinceDate = all ? null : new Date(Date.now() - sinceDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  let matches;
  try {
    matches = await fetchAllPages(() => {
      let query = supabase
        .from('matches')
        .select(
          `
          id,
          date,
          spurs_score,
          opponent_score,
          ${MATCH_STAT_FIELDS.flatMap((f) => [`home_${f}`, `away_${f}`]).join(',\n          ')},
          home_team:home_team_id(id, name, is_tottenham),
          away_team:away_team_id(id, name, is_tottenham),
          competitions:competition_id(name)
        `
        )
        .not('spurs_score', 'is', null);
      if (sinceDate) query = query.gte('date', sinceDate);
      return query.order('date', { ascending: false }).order('id', { ascending: true });
    });
  } catch (matchesError) {
    console.error('Error fetching matches:', matchesError.message);
    process.exit(1);
  }

  const scope = sinceDate ? `since ${sinceDate}` : 'in total';

  if (checks.includes('player-stats')) {
    await reportPlayerStats(supabase, tottenham, matches, scope);
  }
  if (checks.includes('match-stats')) {
    reportMatchStats(matches, scope);
  }
  if (checks.includes('media')) {
    await reportMedia(supabase, matches, scope);
  }
}

function printSeasonTally(label, matches, flagged) {
  const tally = new Map();
  for (const m of matches) {
    const season = seasonOf(m.date);
    if (!tally.has(season)) tally.set(season, { total: 0, flagged: 0 });
    tally.get(season).total += 1;
  }
  for (const r of flagged) tally.get(seasonOf(r.date)).flagged += 1;
  const parts = [...tally.entries()]
    .sort(([a], [b]) => a - b)
    .map(([season, { total, flagged: n }]) => `${season}/${String(season + 1).slice(2)}: ${n}/${total}`);
  console.log(`${label} by season: ${parts.join(', ')}`);
}

function reportMatchStats(matches, scope) {
  const results = surveyMatchStats(matches);
  console.log(`\n=== Match stats ===`);
  console.log(`Checked ${matches.length} completed match(es) ${scope}.`);
  console.log(`${results.length} have null match stats or possession that breaks the convention:`);
  printSeasonTally('Missing or partial', matches, results);
  console.log('');
  for (const r of results) {
    const details = [];
    if (r.missingFields.length > 0) details.push(`null: ${r.missingFields.join(', ')}`);
    if (r.possession) details.push(`possession ${r.possession} not whole numbers summing to 100`);
    console.log(
      `  [${r.status}] ${r.date} ${r.venue} vs ${r.opponent} (${r.competition}, ${r.score}) — match ${r.matchId}, ${details.join('; ')}`
    );
  }
  console.log('\n---JSON:match-stats---');
  console.log(JSON.stringify(results, null, 2));
}

async function reportMedia(supabase, matches, scope) {
  let result;
  try {
    result = await surveyMedia(supabase, matches);
  } catch (err) {
    console.error('Error fetching media:', err.message);
    process.exit(1);
  }
  const { gaps, badVideos, videosChecked } = result;
  console.log(`\n=== Media ===`);
  console.log(`Checked ${matches.length} completed match(es) ${scope}.`);
  for (const type of MEDIA_TYPES) {
    const missing = gaps.filter((g) => g.missingTypes.includes(type));
    printSeasonTally(`No ${type}`, matches, missing);
  }
  const none = gaps.filter((g) => g.missingTypes.length === MEDIA_TYPES.length);
  printSeasonTally('None of the three', matches, none);
  console.log('');
  for (const g of gaps) {
    console.log(
      `  ${g.date} ${g.venue} vs ${g.opponent} (${g.competition}, ${g.score}) — match ${g.matchId}, missing: ${g.missingTypes.join(', ')}`
    );
  }
  const problems = badVideos.filter((v) => !v.kept).length;
  console.log(
    `\nChecked ${videosChecked} stored video link(s) with YouTube oEmbed; ${problems} problem(s), ${badVideos.length - problems} kept by decision:`
  );
  for (const v of badVideos) {
    console.log(
      `  ${v.date} vs ${v.opponent} — media ${v.mediaId}: ${v.problem}\n    ${v.url} (stored title: ${v.storedTitle ?? 'none'})`
    );
  }
  console.log('\n---JSON:media---');
  console.log(JSON.stringify({ gaps, badVideos }, null, 2));
}

async function reportPlayerStats(supabase, tottenham, matches, scope) {
  const results = [];
  for (const match of matches || []) {
    const opponent = match.home_team?.is_tottenham ? match.away_team : match.home_team;

    const { data: stats, error: statsError } = await supabase
      .from('player_stats')
      .select(CORE_FIELDS.join(', '))
      .eq('match_id', match.id)
      .eq('team_id', tottenham.id);

    if (statsError) {
      console.error(`Error fetching player_stats for match ${match.id}:`, statsError.message);
      continue;
    }

    let status;
    if (!stats || stats.length === 0) {
      status = 'missing';
    } else if (stats.some((row) => REQUIRED_NON_NULL_FIELDS.some((field) => row[field] === null))) {
      status = 'partial';
    } else {
      status = 'complete';
    }

    if (status === 'complete') continue;

    results.push({
      matchId: match.id,
      date: match.date,
      opponent: opponent?.name ?? 'Unknown opponent',
      competition: match.competitions?.name ?? 'Unknown competition',
      score: `${match.spurs_score}-${match.opponent_score}`,
      playerStatsRowCount: stats?.length ?? 0,
      status,
    });
  }

  console.log(`Checked ${matches?.length ?? 0} completed match(es) ${scope}.`);
  console.log(`${results.length} need player_stats research:\n`);
  for (const r of results) {
    console.log(
      `  [${r.status}] ${r.date} vs ${r.opponent} (${r.competition}, ${r.score}) — match ${r.matchId}, ${r.playerStatsRowCount} existing row(s)`
    );
  }

  console.log('\n---JSON---');
  console.log(JSON.stringify(results, null, 2));
}

main();
