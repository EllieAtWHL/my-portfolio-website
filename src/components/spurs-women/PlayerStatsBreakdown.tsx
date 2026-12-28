import { useId, type ReactNode } from 'react';
import Link from 'next/link';
import { Card } from '@/components/Card';
import type { PlayerMatchAppearance } from '@/lib/data/players';
import type { Season } from '@/lib/data/seasons';
import { formatDateForCard } from '@/lib/utils/date';
import {
  formatStat,
  getPlayerRates,
  MIN_MINUTES_FOR_RATES,
  playerMilestones,
  seasonBreakdown,
  splitByCompetitionType,
  summarisePlayerStats,
  teamRecordWithPlayer,
  type PlayerStatsSummary,
} from '@/lib/utils/player-stats';

// The player page's stats sections (WEB-375). Every figure comes from
// src/lib/utils/player-stats.ts, the same functions behind the players list.

// A titled card, and a landmark named by its title.
export function StatSection({ title, children }: { title: string; children: ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <Card variant="spursAccent" padding="md" hover={false}>
        <h3 id={headingId} className="spurs-text font-bold mb-4">
          {title}
        </h3>
        {children}
      </Card>
    </section>
  );
}

function StatTile({ value, label, detail }: { value: string | number; label: string; detail?: string }) {
  return (
    <div>
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-sm opacity-75">{label}</div>
      {detail && <div className="text-xs opacity-75 mt-1">{detail}</div>}
    </div>
  );
}

const TILE_GRID = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 text-center spurs-text';
const TH = 'py-3 px-2 sm:px-4 spurs-text font-semibold';
const TD = 'py-3 px-2 sm:px-4 spurs-text';
const ROW = 'border-b border-[var(--spurs-table-row-border)]';

const SUMMARY_COLUMNS: { key: keyof PlayerStatsSummary; label: string; title?: string }[] = [
  { key: 'appearances', label: 'Apps', title: 'Appearances' },
  { key: 'starts', label: 'Starts' },
  { key: 'sub_appearances', label: 'Sub', title: 'Sub appearances' },
  { key: 'minutes', label: 'Mins', title: 'Minutes played' },
  { key: 'goals', label: 'Goals' },
  { key: 'assists', label: 'Assists' },
];

function SummaryTable({
  caption,
  rows,
}: {
  caption: string;
  rows: { key: string; label: string; summary: PlayerStatsSummary }[];
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-[var(--spurs-table-border)]">
            <th scope="col" className={`text-left ${TH}`}>
              <span className="sr-only">{caption}</span>
            </th>
            {SUMMARY_COLUMNS.map(({ key, label, title }) => (
              <th key={key} scope="col" className={`text-center ${TH}`}>
                {title ? (
                  <abbr title={title} className="no-underline">
                    {label}
                  </abbr>
                ) : (
                  label
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ key, label, summary }) => (
            <tr key={key} className={`${ROW} last:border-b-0`}>
              <th scope="row" className={`text-left whitespace-nowrap ${TH}`}>
                {label}
              </th>
              {SUMMARY_COLUMNS.map(({ key: column }) => (
                <td key={column} className={`text-center ${TD}`}>
                  {summary[column]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The figures that follow the page's match filters. */
export function FilteredPlayerStats({ appearances }: { appearances: PlayerMatchAppearance[] }) {
  const summary = summarisePlayerStats(appearances);
  const rates = getPlayerRates(summary);
  const record = teamRecordWithPlayer(appearances);
  const split = splitByCompetitionType(appearances);
  const unusedDetail = summary.unused_subs > 0 ? `+ ${summary.unused_subs} as unused sub` : undefined;

  return (
    <div className="space-y-6 mb-6">
      <StatSection title="Overview">
        <div className={TILE_GRID}>
          <StatTile value={summary.appearances} label="Appearances" detail={unusedDetail} />
          <StatTile value={summary.minutes} label="Minutes" />
          <StatTile
            value={summary.goals}
            label="Goals"
            detail={
              summary.hat_tricks > 0
                ? `incl. ${summary.hat_tricks} hat-trick${summary.hat_tricks === 1 ? '' : 's'}`
                : undefined
            }
          />
          <StatTile value={summary.assists} label="Assists" />
          <StatTile value={summary.player_of_the_match} label="Player of the Match" />
          <StatTile value={summary.full_matches} label="Full Matches" detail="Started, not taken off" />
          <StatTile value={summary.subbed_off} label="Subbed Off" />
          <StatTile value={summary.captain} label="Captain" />
          <StatTile value={summary.yellow_cards} label="Yellow Cards" />
          <StatTile value={summary.red_cards} label="Red Cards" />
        </div>
      </StatSection>

      <StatSection title="Per Minute">
        <div className={TILE_GRID}>
          <StatTile value={formatStat(rates.average_minutes)} label="Avg Mins per App" />
          <StatTile value={formatStat(rates.minutes_per_goal)} label="Mins per Goal" />
          <StatTile value={formatStat(rates.goals_per_90, 2)} label="Goals per 90" />
          <StatTile value={formatStat(rates.assists_per_90, 2)} label="Assists per 90" />
          <StatTile value={formatStat(rates.goal_contributions_per_90, 2)} label="G+A per 90" />
        </div>
        <p className="spurs-text text-sm opacity-75 mt-4">
          Rates need at least {MIN_MINUTES_FOR_RATES} minutes, so a short cameo doesn&apos;t skew them.
          {summary.minutes_missing > 0 &&
            ` ${summary.minutes_missing} ${summary.minutes_missing === 1 ? 'appearance has' : 'appearances have'} no minutes recorded, so ${summary.minutes_missing === 1 ? "it's" : "they're"} left out of the minute-based figures.`}
        </p>
      </StatSection>

      {split.length > 0 && (
        <StatSection title="By Competition">
          <SummaryTable
            caption="Competition"
            rows={[
              ...split.map(({ type, label, summary: rowSummary }) => ({
                key: type ?? 'other',
                label,
                summary: rowSummary,
              })),
              ...(split.length > 1 ? [{ key: 'total', label: 'Total', summary }] : []),
            ]}
          />
        </StatSection>
      )}

      {record.played > 0 && (
        <StatSection title="Team Record When She Played">
          <div className={TILE_GRID}>
            <StatTile value={record.played} label="Played" />
            <StatTile value={`${record.wins}-${record.draws}-${record.losses}`} label="Won-Drawn-Lost" />
            <StatTile
              value={record.win_percentage == null ? '-' : `${Math.round(record.win_percentage)}%`}
              label="Win Rate"
            />
            {summary.clean_sheets > 0 && (
              <StatTile value={summary.clean_sheets} label="Clean Sheets" detail="Opponent didn't score" />
            )}
            {summary.saves > 0 && <StatTile value={summary.saves} label="Saves" />}
          </div>
        </StatSection>
      )}
    </div>
  );
}

/** Career-wide figures, which ignore the match filters. */
export function CareerPlayerStats({
  appearances,
  seasons,
}: {
  appearances: PlayerMatchAppearance[];
  seasons: Season[];
}) {
  const bySeason = seasonBreakdown(appearances, seasons);
  const milestones = playerMilestones(appearances);
  if (bySeason.length === 0) return null;

  return (
    <div className="mt-6 space-y-6">
      <div>
        <h2 className="spurs-text font-bold">Career</h2>
        <p className="spurs-text text-sm opacity-75">
          Every match she&apos;s played for Tottenham, whatever the filters above.
        </p>
      </div>

      <StatSection title="Season by Season">
        <SummaryTable
          caption="Season"
          rows={[
            ...bySeason.map(({ season_id, season_name, summary }) => ({ key: season_id, label: season_name, summary })),
            ...(bySeason.length > 1
              ? [{ key: 'total', label: 'Total', summary: summarisePlayerStats(appearances) }]
              : []),
          ]}
        />
      </StatSection>

      {milestones.length > 0 && (
        <StatSection title="Milestones">
          <ul className="spurs-text">
            {milestones.map(({ label, row: { match } }) => {
              const opponent = match.is_home_match ? match.away_team : match.home_team;
              return (
                <li
                  key={`${label}-${match.id}`}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 border-b border-[var(--spurs-table-border)] last:border-b-0 last:pb-0 first:pt-0"
                >
                  <span className="font-semibold">{label}</span>
                  <span className="text-sm">
                    <Link href={`/spurs-women/matches/${match.id}`} className="spurs-text hover:underline">
                      {opponent?.name || 'Unknown'} ({match.is_home_match ? 'H' : 'A'})
                    </Link>
                    <span className="opacity-75">
                      {' '}
                      · {formatDateForCard(match.date)}
                      {match.competitions?.name && ` · ${match.competitions.name}`}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </StatSection>
      )}
    </div>
  );
}
