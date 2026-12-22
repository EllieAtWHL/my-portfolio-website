'use client';

import { useState } from 'react';
import { Card } from '@/components/Card';
import { Button } from '@/components/Button';
import { Match } from '@/lib/data/matches';
import { getFinalScore, getMatchResult, MatchResult } from '@/lib/utils/match-result';

function countResults(matches: Match[], result: MatchResult) {
  return matches.filter(match => getMatchResult(match) === result).length;
}

// Average crowd over matches with a recorded attendance; null when there are none,
// so the UI can show a dash instead of a misleading 0.
function averageAttendance(matches: Match[]): number | null {
  const recorded = matches.filter(match => match.attendance !== null && match.attendance > 0);
  if (recorded.length === 0) return null;
  const total = recorded.reduce((sum, match) => sum + (match.attendance ?? 0), 0);
  return Math.round(total / recorded.length);
}

function formatAttendance(value: number | null) {
  return value === null ? '-' : value.toLocaleString('en-GB');
}

function sumGoals(matches: Match[], side: 'spurs' | 'opponent') {
  return matches.reduce((sum, match) => sum + (getFinalScore(match)?.[side] ?? 0), 0);
}

interface SeasonStatsProps {
  matches: Match[];
  seasonName: string;
}

interface Stats {
  totalMatches: number;
  wins: number;
  draws: number;
  losses: number;
  goalsScored: number;
  goalsConceded: number;
  cleanSheets: number;
  attendedMatches: number;
  averageAttendance: number | null;
  averageHomeAttendance: number | null;
  averageAwayAttendance: number | null;
  winPercentage: number;
  pointsPerGame: number;
  goalDifference: number;
  // Cup stats
  cupMatches: number;
  cupWins: number;
  cupDraws: number;
  cupLosses: number;
  cupGoalsScored: number;
  cupGoalsConceded: number;
  // Total competitive matches (league + cups)
  allCompetitiveMatches: number;
  // Match stats (league only)
  averagePossession: number;
  averageTotalShots: number;
  averageShotsOnTarget: number;
  averageCorners: number;
  averageShotsFaced: number;
  averageCornersConceded: number;
}

export default function SeasonStats({ matches }: SeasonStatsProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  const calculateStats = (): Stats => {
    // Filter matches by competition type
    // "Scored" uses the same null check as getMatchResult, so every counted
    // match has a result and Wins + Draws + Losses always equals Total Matches.
    const leagueMatches = matches.filter(match => {
      const hasScore = getFinalScore(match) !== null;
      const isWSL = match.competitions?.name?.toLowerCase().includes('super league');
      return hasScore && isWSL;
    });

    const cupMatches = matches.filter(match =>
      getFinalScore(match) !== null &&
      match.competitions?.name &&
      !match.competitions.name.toLowerCase().includes('super league') &&
      !match.competitions.name.toLowerCase().includes('friendly')
    );
    
    // For main stats, use only league matches (WSL)
    const completedMatches = leagueMatches;

    // Results and goals use the deciding score (after extra time when played), so a
    // cup tie won in extra time is a win, not a 90-minute draw - see match-result.ts.
    const totalMatches = completedMatches.length;
    const wins = countResults(completedMatches, 'W');
    const draws = countResults(completedMatches, 'D');
    const losses = countResults(completedMatches, 'L');

    const goalsScored = sumGoals(completedMatches, 'spurs');
    const goalsConceded = sumGoals(completedMatches, 'opponent');

    const cleanSheets = completedMatches.filter(match =>
      getFinalScore(match)?.opponent === 0
    ).length;

    // Attendance includes all competitive matches (league + cup)
    const allCompetitiveMatches = [...leagueMatches, ...cupMatches];
    const attendedMatches = allCompetitiveMatches.filter(match => match.attended).length;
    const averageCrowd = averageAttendance(allCompetitiveMatches);
    // Neutral grounds (e.g. a cup final) count towards the overall average but are
    // neither home nor away (as in the MCP tools' home/away/neutral `venue`, lib/mcp/format.ts).
    const averageHomeAttendance = averageAttendance(
      allCompetitiveMatches.filter(match => !match.is_neutral_venue && match.is_home_match)
    );
    const averageAwayAttendance = averageAttendance(
      allCompetitiveMatches.filter(match => !match.is_neutral_venue && !match.is_home_match)
    );

    const winPercentage = totalMatches > 0 ? (wins / totalMatches) * 100 : 0;
    const pointsPerGame = totalMatches > 0 ? ((wins * 3 + draws) / totalMatches) : 0;
    const goalDifference = goalsScored - goalsConceded;

    // Calculate cup stats
    const cupWins = countResults(cupMatches, 'W');
    const cupDraws = countResults(cupMatches, 'D');
    const cupLosses = countResults(cupMatches, 'L');
    const cupGoalsScored = sumGoals(cupMatches, 'spurs');
    const cupGoalsConceded = sumGoals(cupMatches, 'opponent');

    // Calculate match stats (league only)
    const matchesWithStats = leagueMatches.filter(match => 
      match.home_possession !== null || match.away_possession !== null
    );

    const possessionSum = matchesWithStats.reduce((sum, match) => {
      if (match.is_home_match) {
        return sum + (match.home_possession || 0);
      } else {
        return sum + (match.away_possession || 0);
      }
    }, 0);

    const totalShotsSum = matchesWithStats.reduce((sum, match) => {
      if (match.is_home_match) {
        return sum + (match.home_total_shots || 0);
      } else {
        return sum + (match.away_total_shots || 0);
      }
    }, 0);

    const shotsOnTargetSum = matchesWithStats.reduce((sum, match) => {
      if (match.is_home_match) {
        return sum + (match.home_shots_on_target || 0);
      } else {
        return sum + (match.away_shots_on_target || 0);
      }
    }, 0);

    const cornersSum = matchesWithStats.reduce((sum, match) => {
      if (match.is_home_match) {
        return sum + (match.home_corners || 0);
      } else {
        return sum + (match.away_corners || 0);
      }
    }, 0);

    // The opponent's side of the same columns: Spurs' figures are the home ones at home.
    const shotsFacedSum = matchesWithStats.reduce((sum, match) =>
      sum + ((match.is_home_match ? match.away_total_shots : match.home_total_shots) || 0), 0);
    const cornersConcededSum = matchesWithStats.reduce((sum, match) =>
      sum + ((match.is_home_match ? match.away_corners : match.home_corners) || 0), 0);

    const averagePossession = matchesWithStats.length > 0 ? possessionSum / matchesWithStats.length : 0;
    const averageTotalShots = matchesWithStats.length > 0 ? totalShotsSum / matchesWithStats.length : 0;
    const averageShotsOnTarget = matchesWithStats.length > 0 ? shotsOnTargetSum / matchesWithStats.length : 0;
    const averageCorners = matchesWithStats.length > 0 ? cornersSum / matchesWithStats.length : 0;
    const averageShotsFaced = matchesWithStats.length > 0 ? shotsFacedSum / matchesWithStats.length : 0;
    const averageCornersConceded = matchesWithStats.length > 0 ? cornersConcededSum / matchesWithStats.length : 0;

    return {
      totalMatches,
      wins,
      draws,
      losses,
      goalsScored,
      goalsConceded,
      cleanSheets,
      attendedMatches,
      averageAttendance: averageCrowd,
      averageHomeAttendance,
      averageAwayAttendance,
      winPercentage,
      pointsPerGame,
      goalDifference,
      cupMatches: cupMatches.length,
      cupWins,
      cupDraws,
      cupLosses,
      cupGoalsScored,
      cupGoalsConceded,
      allCompetitiveMatches: allCompetitiveMatches.length,
      averagePossession,
      averageTotalShots,
      averageShotsOnTarget,
      averageCorners,
      averageShotsFaced,
      averageCornersConceded
    };
  };

  const stats = calculateStats();

  const renderContent = () => {
    if (stats.totalMatches === 0) {
      return (
        <Card variant="spursAccent" padding="lg" clickable={false}>
          <p className="spurs-text">
            No completed matches available for statistics calculation.
          </p>
        </Card>
      );
    }

    return (
      <Card variant="spursAccent" padding="lg" clickable={false}>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* League Record Section */}
          <div className="space-y-3">
            <h3 className="font-semibold spurs-text">League Record</h3>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Total Matches:</span>
                <span className="font-medium">{stats.totalMatches}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Wins:</span>
                <span className="font-medium text-green-600 dark:text-green-400">{stats.wins}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Draws:</span>
                <span className="font-medium text-yellow-600 dark:text-yellow-400">{stats.draws}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Losses:</span>
                <span className="font-medium text-red-600 dark:text-red-400">{stats.losses}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Win %:</span>
                <span className="font-medium">{stats.winPercentage.toFixed(1)}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Points/Game:</span>
                <span className="font-medium">{stats.pointsPerGame.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* Goals Section */}
          <div className="space-y-3">
            <h3 className="font-semibold spurs-text">Goals</h3>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Goals Scored:</span>
                <span className="font-medium text-green-600 dark:text-green-400">{stats.goalsScored}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Goals Conceded:</span>
                <span className="font-medium text-red-600 dark:text-red-400">{stats.goalsConceded}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Goal Difference:</span>
                <span className={`font-medium ${stats.goalDifference >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                  {stats.goalDifference > 0 ? '+' : ''}{stats.goalDifference}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Clean Sheets:</span>
                <span className="font-medium">{stats.cleanSheets}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Goals/Game:</span>
                <span className="font-medium">
                  {stats.totalMatches > 0 ? (stats.goalsScored / stats.totalMatches).toFixed(2) : '0.00'}
                </span>
              </div>
            </div>
          </div>

          {/* Match Stats Section */}
          <div className="space-y-3">
            <h3 className="font-semibold spurs-text">Match Stats</h3>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Avg Possession:</span>
                <span className="font-medium">{stats.averagePossession.toFixed(1)}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Avg Total Shots:</span>
                <span className="font-medium">{stats.averageTotalShots.toFixed(1)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Avg Shots Faced:</span>
                <span className="font-medium">{stats.averageShotsFaced.toFixed(1)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Avg Shots on Target:</span>
                <span className="font-medium">{stats.averageShotsOnTarget.toFixed(1)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Avg Corners:</span>
                <span className="font-medium">{stats.averageCorners.toFixed(1)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Avg Corners Conceded:</span>
                <span className="font-medium">{stats.averageCornersConceded.toFixed(1)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Shot Accuracy:</span>
                <span className="font-medium">
                  {stats.averageTotalShots > 0 ? `${((stats.averageShotsOnTarget / stats.averageTotalShots) * 100).toFixed(1)}%` : '0.0%'}
                </span>
              </div>
            </div>
          </div>

          {/* Attendance Section */}
          <div className="space-y-3">
            <h3 className="font-semibold spurs-text">My Attendance</h3>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Games I Attended:</span>
                <span className="font-medium">
                  {stats.allCompetitiveMatches > 0 ? `${stats.attendedMatches}/${stats.allCompetitiveMatches}` : '0/0'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">My Attendance %:</span>
                <span className="font-medium">
                  {stats.allCompetitiveMatches > 0 ? `${((stats.attendedMatches / stats.allCompetitiveMatches) * 100).toFixed(1)}%` : '0.0%'}
                </span>
              </div>
            </div>

            <h3 className="font-semibold spurs-text pt-2">Crowd Attendance</h3>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Average Attendance:</span>
                <span className="font-medium">{formatAttendance(stats.averageAttendance)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Average Home Attendance:</span>
                <span className="font-medium">{formatAttendance(stats.averageHomeAttendance)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Average Away Attendance:</span>
                <span className="font-medium">{formatAttendance(stats.averageAwayAttendance)}</span>
              </div>
            </div>
          </div>
        </div>
      </Card>
    );
  };

  return (
    <div className="mb-8">
      {/* Header with title and expand/collapse button */}
      <div className="flex justify-between items-center mb-4">
        <h2 className="spurs-text font-bold">Season Statistics</h2>
        <Button
          variant="spurs"
          size="xs"
          onClick={() => setIsExpanded(!isExpanded)}
          aria-label={isExpanded ? 'Collapse statistics' : 'Expand statistics'}
        >
          {isExpanded ? (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={4} d="M19 9l-7 7-7-7" />
            </svg>
          ) : (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={4} d="M9 5l7 7-7 7" />
            </svg>
          )}
        </Button>
      </div>

      {isExpanded && renderContent()}
    </div>
  );
}
