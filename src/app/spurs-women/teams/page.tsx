import { Metadata } from 'next';
import { Card } from '@/components/Card';
import { getTeamsWithMatchCounts, TeamWithMatchCount } from '@/lib/data';
import Link from 'next/link';
import TeamPill from '@/components/spurs-women/TeamPill';
import TeamShirt from '@/components/spurs-women/TeamShirt';
import { getTeamColor } from '@/lib/utils/team-colors';
import { generatePageMetadata } from '@/lib/metadata';

export async function generateMetadata(): Promise<Metadata> {
  return generatePageMetadata(
    'Teams - Tottenham Hotspur Women',
    'Browse all teams that have played against Tottenham Hotspur Women'
  );
}

export default async function TeamsPage() {
  let teams: TeamWithMatchCount[] = [];

  try {
    teams = await getTeamsWithMatchCounts();
  } catch (error) {
    console.error('Error fetching teams:', error);
  }

  // Only teams Spurs have played (or have a fixture against). teams also
  // holds clubs that are only in players' club histories (WEB-337), which
  // aren't Spurs opponents; their own pages stay reachable from player pages.
  teams = teams.filter((team) => (team.match_count ?? 0) > 0).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <main id="main-content" className="container mx-auto px-4 py-8 pb-footer-clearance">
      <h1 className="spurs-text font-bold mb-8 text-center">Teams</h1>

      {teams.length === 0 ? (
        <Card variant="spursAccent" padding="md">
          <p className="text-center spurs-text">No team information available at the moment.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {teams.map((team) => (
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
                    {`${team.match_count} match${team.match_count === 1 ? '' : 'es'}`}
                  </p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
