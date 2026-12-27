import Link from 'next/link';
import LegacyNumberBadge from '@/components/spurs-women/LegacyNumberBadge';
import { PlayerWithStats } from '@/lib/data/players';

interface PlayerRowProps {
  player: PlayerWithStats;
}

export default function PlayerRow({ player }: PlayerRowProps) {
  const fullName = `${player.first_name || ''} ${player.last_name}`.trim();
  const stats = player.player_stats;

  const getJerseyNumber = () => {
    // Use squad_number from player data
    // Hide jersey number column if no number is available
    return player.squad_number;
  };

  const getQuickStats = () => {
    if (!stats) return '';
    const goals = stats.goals || 0;
    const assists = stats.assists || 0;
    const yellowCards = stats.yellow_cards || 0;
    const redCards = stats.red_cards || 0;
    const rating = stats.player_rating ? stats.player_rating.toFixed(1) : '';

    const parts = [];
    if (goals > 0) parts.push(`${goals} ⚽️`);
    if (assists > 0) parts.push(`${assists} 👟`);
    // yellow_cards and red_cards are independently entered, so a player can have both
    // (a second yellow leading to a red, or an earlier caution plus an unrelated straight
    // red) - show both rather than letting the red silently swallow the yellow.
    // A sent-off player's minute_off is the red-card minute, not a substitution
    // (see "Data conventions" in reference/spurs-women/player-stats-research-job.md),
    // so it's shown against the card rather than with the substitution arrow.
    // A second-yellow dismissal is recorded as 2 yellows + 1 red and shown as
    // 🟨🟨🟥, distinct from an earlier caution plus a separate straight red
    // (1 yellow + 1 red, 🟨🟥).
    const sentOff = redCards > 0 && !!stats.minute_off;
    if (redCards > 0) {
      const cards = `${'🟨'.repeat(Math.min(yellowCards, 2))}🟥`;
      parts.push(sentOff ? `${cards} ${stats.minute_off}'` : cards);
    } else if (yellowCards > 0) {
      parts.push('🟨');
    }
    if (rating) parts.push(rating);

    // Add substitution minutes if player was subbed on or off
    if (stats.minute_on && stats.was_substitute) {
      parts.push(`→ ${stats.minute_on}'`);
    }
    if (stats.minute_off && !sentOff && (stats.started || stats.was_substitute)) {
      parts.push(`← ${stats.minute_off}'`);
    }

    return parts.join(' • ');
  };

  return (
    <Link href={`/spurs-women/players/${player.id}`} className="block spurs-inset-focus">
      <div className="flex items-center gap-3 p-3 border-b border-[var(--spurs-divider)] last:border-b-0 hover:bg-[var(--spurs-row-hover-bg)] transition-colors cursor-pointer">
        {getJerseyNumber() && (
          <div className="w-8 text-center font-mono text-sm text-[var(--spurs-dark-text)]">{getJerseyNumber()}</div>
        )}

        {/* Player Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-medium text-[var(--spurs-dark-text)] truncate">{fullName}</span>
            {player.legacy_number != null && <LegacyNumberBadge number={player.legacy_number} size="sm" />}
          </div>
          <div className="text-sm text-[var(--spurs-dark-accent)] truncate">
            {player.position || '—'} • {player.nationality || '—'}
          </div>
        </div>

        {/* Quick Stats */}
        <div className="text-sm text-[var(--spurs-dark-text)] text-right min-w-0">{getQuickStats()}</div>

        {/* Player of Match Badge */}
        {stats?.player_of_the_match && (
          <div className="ml-2">
            <div
              className="w-6 h-6 bg-[var(--spurs-dark-accent)] rounded-full flex items-center justify-center"
              title="Player of Match"
            >
              <svg className="w-3 h-3 text-[var(--spurs-dark-bg-1)]" fill="currentColor" viewBox="0 0 20 20">
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
              </svg>
            </div>
          </div>
        )}
      </div>
    </Link>
  );
}
