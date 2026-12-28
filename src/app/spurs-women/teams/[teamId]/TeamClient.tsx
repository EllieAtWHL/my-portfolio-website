'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Card } from '@/components/Card';
import { ErrorState } from '@/components/ErrorState';
import FilteredMatchList from '@/components/spurs-women/FilteredMatchList';
import MatchFilterControls from '@/components/spurs-women/MatchFilterControls';
import PlayerTable from '@/components/spurs-women/PlayerTable';
import { Skeleton } from '@/components/spurs-women/Skeleton';
import SpursTabButton from '@/components/spurs-women/SpursTabButton';
import { useRetryableAsync } from '@/hooks/useRetryableAsync';
import { useFilteredMatches } from '@/hooks/useFilteredMatches';
import { getMatchesForTeam, getPlayersForTeam, TeamPlayers } from '@/lib/data/teams';
import { Match } from '@/lib/data/matches';
import TeamPill from '@/components/spurs-women/TeamPill';
import TeamShirt from '@/components/spurs-women/TeamShirt';
import { Team, Stadium } from '@/lib/data/stadiums';
import { getMatchResult, MatchResult } from '@/lib/utils/match-result';

interface TeamClientProps {
  team: Team;
  teamId: string;
  stadiums?: Stadium[];
}

interface TeamPageData {
  matches: Match[];
  players: TeamPlayers;
}

const INITIAL_DATA: TeamPageData = { matches: [], players: { current: [], former: [] } };

// Ranks a team's home stadiums by how many of the team's matches were played there
// (rather than the stadium's all-time match count, which would include other teams' visits).
function sortStadiumsByMatchCount(stadiums: Stadium[], matches: Match[]) {
  const matchCountByStadiumId = new Map<string, number>();
  matches.forEach((match) => {
    matchCountByStadiumId.set(match.stadium_id, (matchCountByStadiumId.get(match.stadium_id) ?? 0) + 1);
  });

  return stadiums
    .map((stadium) => ({ stadium, matchCount: matchCountByStadiumId.get(stadium.id) ?? 0 }))
    .sort((a, b) => b.matchCount - a.matchCount);
}

// Extra-time results count (a tie won after extra time is a win); a penalty
// shootout doesn't (still a draw) - see match-result.ts.
function computeMatchRecord(matches: Match[]) {
  const results = matches.map(getMatchResult).filter((result) => result !== null);
  const count = (result: MatchResult) => results.filter((r) => r === result).length;

  return { played: results.length, wins: count('W'), draws: count('D'), losses: count('L') };
}

export default function TeamClient({ team, teamId, stadiums = [] }: TeamClientProps) {
  const {
    data,
    loading: isLoading,
    hasError,
    retry: retryFetchData,
  } = useRetryableAsync<TeamPageData>(
    async () => {
      const [matches, players] = await Promise.all([getMatchesForTeam(teamId), getPlayersForTeam(teamId)]);
      return { matches: matches || [], players: players || { current: [], former: [] } };
    },
    INITIAL_DATA,
    [teamId],
    'Error loading team data:'
  );
  const { matches, players } = data;
  const { filteredMatches, onFilteredMatchesChange } = useFilteredMatches(matches);
  const [activeTab, setActiveTab] = useState<'current' | 'former'>('current');

  const record = computeMatchRecord(matches);
  const rankedStadiums = sortStadiumsByMatchCount(stadiums, matches);

  return (
    <main id="main-content" className="p-4 pb-footer-clearance">
      <div className="max-w-6xl mx-auto">
        {/* The shirt stands in for a club badge, which the fan site can't use. */}
        <div className="mb-8 flex flex-col items-center gap-3">
          <TeamShirt
            primaryColor={team.primary_color}
            secondaryColor={team.secondary_color}
            kitPattern={team.kit_pattern}
            size={96}
          />
          <TeamPill
            teamName={team.name}
            primaryColor={team.primary_color}
            secondaryColor={team.secondary_color}
            className="inline-flex items-center justify-center px-4 py-2 rounded-full text-lg font-medium transition-colors"
          />
        </div>

        {/* Home Stadium(s) */}
        {stadiums.length > 0 && (
          <div className="mb-8">
            <h2 className="spurs-text font-bold mb-4">{stadiums.length > 1 ? 'Home Stadiums' : 'Home Stadium'}</h2>
            <Card variant="spursAccent" padding="md" hover={false}>
              <ul className="space-y-3">
                {rankedStadiums.map(({ stadium, matchCount }) => (
                  <li
                    key={stadium.id}
                    className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-x-3 gap-y-1"
                  >
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <Link
                        href={`/spurs-women/stadiums/${stadium.slug}`}
                        className="spurs-text font-medium hover:underline"
                      >
                        {stadium.name}
                      </Link>
                      {stadium.city && stadium.country && (
                        <span className="spurs-text text-sm opacity-75">
                          &middot; {stadium.city}, {stadium.country}
                        </span>
                      )}
                    </span>
                    {!isLoading && (
                      <span className="spurs-text text-sm opacity-75 whitespace-nowrap">
                        {matchCount} match{matchCount === 1 ? '' : 'es'} involving {team.name}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        )}

        {/* Players Section */}
        {isLoading ? (
          <div className="mb-8">
            <h2 className="spurs-text font-bold mb-4">Players</h2>
            <Card variant="spursAccent" padding="md" hover={false}>
              <div className="flex gap-4 mb-4" role="status" aria-label="Loading players">
                <Skeleton className="h-8 w-28 rounded-full bg-[var(--spurs-surface-dark-raised)]" />
                <Skeleton className="h-8 w-28 rounded-full bg-[var(--spurs-surface-dark-raised)]" />
              </div>
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Skeleton key={index} className="h-10 rounded-[var(--corner-sm)] bg-[var(--spurs-surface-dark)]" />
                ))}
              </div>
            </Card>
          </div>
        ) : (
          (players.current.length > 0 || players.former.length > 0) && (
            <div className="mb-8">
              <h2 className="spurs-text font-bold mb-4">Players</h2>
              <Card variant="spursAccent" padding="md" hover={false}>
                {/* Tabs */}
                <div className="flex gap-4 mb-4">
                  {(
                    [
                      { key: 'current', label: 'Current', count: players.current.length },
                      { key: 'former', label: 'Former', count: players.former.length },
                    ] as const
                  ).map((tab) => (
                    <SpursTabButton
                      key={tab.key}
                      isActive={activeTab === tab.key}
                      onClick={() => setActiveTab(tab.key)}
                      disabled={tab.count === 0}
                    >
                      {tab.label} ({tab.count})
                    </SpursTabButton>
                  ))}
                </div>

                {/* Tab Content. Another club's roster swaps the stats (which only
                  count matches against Spurs) for her Tottenham spell(s) and,
                  on the Former tab, where she plays now (WEB-344). Keyed by tab
                  there so a sort on Current Club doesn't carry over to the
                  Current tab, which hides that column. */}
                <PlayerTable
                  key={team.is_tottenham ? undefined : activeTab}
                  players={activeTab === 'current' ? players.current : players.former}
                  showStats={team.is_tottenham}
                  showSpursSpell={!team.is_tottenham}
                  showCurrentClub={!team.is_tottenham && activeTab === 'former'}
                />
              </Card>
            </div>
          )
        )}

        <div className="grid gap-8">
          <div className="lg:col-span-2">
            <h2 className="spurs-text font-bold mb-4">Matches involving {team.name}</h2>

            {hasError ? (
              <ErrorState
                message="Couldn't load matches for this team. Please try again."
                onRetry={retryFetchData}
                cardVariant="spursAccent"
              />
            ) : isLoading ? (
              <div className="grid gap-4 md:grid-cols-2" role="status" aria-label="Loading matches">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="rounded-[var(--card-radius)] bg-[var(--spurs-surface-dark)] h-32" />
                ))}
              </div>
            ) : matches.length === 0 && !team.is_tottenham ? (
              // A club that's only in players' club histories (WEB-337).
              <Card variant="spursAccent" padding="md" hover={false}>
                <p className="spurs-text">Tottenham haven&apos;t played {team.name}.</p>
              </Card>
            ) : (
              <>
                {record.played > 0 && (
                  <Card variant="spursAccent" padding="md" hover={false} className="mb-4">
                    <p className="spurs-text">
                      <strong>{team.is_tottenham ? 'Overall record:' : 'Head-to-head vs Tottenham:'}</strong>{' '}
                      {team.is_tottenham ? (
                        <span>
                          Wins: {record.wins} &middot; Draws: {record.draws} &middot; Losses: {record.losses}
                        </span>
                      ) : (
                        <span>
                          Tottenham wins: {record.wins} &middot; Draws: {record.draws} &middot; {team.name} wins:{' '}
                          {record.losses}
                        </span>
                      )}
                    </p>
                  </Card>
                )}

                <MatchFilterControls
                  matches={matches}
                  onFilteredMatchesChange={onFilteredMatchesChange}
                  showCompetitionFilter={true}
                  showVenueFilter={true}
                  showAttendedFilter={true}
                  showResultFilter={true}
                  showMonthFilter={false}
                />

                <FilteredMatchList
                  matches={filteredMatches}
                  emptyMessage="No matches found for this team."
                  gridClassName="grid gap-4 md:grid-cols-2"
                />
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
