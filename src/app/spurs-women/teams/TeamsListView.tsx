import Link from 'next/link';
import { Card } from '@/components/Card';
import TeamPill from '@/components/spurs-women/TeamPill';
import TeamShirt from '@/components/spurs-women/TeamShirt';
import SpursSwitch from '@/components/spurs-women/SpursSwitch';
import type { TeamWithMatchCount } from '@/lib/data';
import { getTeamColor } from '@/lib/utils/team-colors';

const hasMatches = (team: TeamWithMatchCount) => (team.match_count ?? 0) > 0;

interface TeamsListViewProps {
  /** Every team, sorted by name. */
  teams: TeamWithMatchCount[];
  showAll: boolean;
  /** Leave out to render the switch disabled (the prerendered fallback). */
  onShowAllChange?: (showAll: boolean) => void;
}

// By default only teams Spurs have played (or have a fixture against), plus
// Spurs. teams also holds clubs that are only in players' club histories
// (WEB-337); the switch adds those too (WEB-383).
export default function TeamsListView({ teams, showAll, onShowAllChange }: TeamsListViewProps) {
  const shown = showAll ? teams : teams.filter(hasMatches);
  const hasOtherClubs = teams.some((team) => !hasMatches(team));

  return (
    <>
      {hasOtherClubs && (
        <div className="flex justify-center mb-6">
          <SpursSwitch checked={showAll} onChange={onShowAllChange}>
            Show all teams
          </SpursSwitch>
        </div>
      )}

      {shown.length === 0 ? (
        <Card variant="spursAccent" padding="md">
          <p className="text-center spurs-text">No team information available at the moment.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {shown.map((team) => (
            <Link key={team.id} href={`/spurs-women/teams/${team.id}`} className="block spurs-text">
              {/* The two-tone stripe is the card's own ::before (spurs-theme.css),
                  so it lifts with the card on hover (WEB-377). */}
              <Card
                variant="spursAccent"
                padding="md"
                clickable={true}
                className="team-card pl-[30px]"
                style={
                  {
                    '--team-stripe-top': getTeamColor(team.primary_color || undefined),
                    '--team-stripe-bottom': getTeamColor(team.secondary_color || undefined),
                  } as React.CSSProperties
                }
              >
                <div className="flex justify-between items-center gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <TeamShirt
                      primaryColor={team.primary_color}
                      secondaryColor={team.secondary_color}
                      kitPattern={team.kit_pattern}
                      size={32}
                      className="shrink-0"
                    />
                    <TeamPill
                      teamName={team.name}
                      primaryColor={team.primary_color}
                      secondaryColor={team.secondary_color}
                      className="inline-flex items-center justify-center px-2 py-1 rounded-full text-xs sm:px-3 sm:py-1 sm:text-sm font-medium transition-colors"
                    />
                  </div>
                  <p className="text-sm spurs-text opacity-75 shrink-0">
                    {hasMatches(team)
                      ? `${team.match_count} match${team.match_count === 1 ? '' : 'es'}`
                      : 'No matches v Spurs'}
                  </p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
