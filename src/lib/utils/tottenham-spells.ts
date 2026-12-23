import type { TottenhamSpell } from '@/lib/data/player-history';

function yearOf(date: string | null): string {
  return date ? date.slice(0, 4) : '?';
}

// "2019–2023", "2024–" while ongoing, "2021" for a spell inside one year, and
// "?" for an unrecorded join date. Several spells are comma-separated (WEB-344).
export function formatTottenhamSpells(spells: TottenhamSpell[] | undefined): string {
  return (spells ?? [])
    .map(({ joined_on, left_on }) => {
      const start = yearOf(joined_on);
      if (left_on === null) return `${start}–`;
      const end = yearOf(left_on);
      return start === end ? start : `${start}–${end}`;
    })
    .join(', ');
}

// Sorts by when her first Tottenham spell started. null for a player who never
// played for Spurs, so compareNullableNumbers keeps her last either way round.
// A first spell with no join date sorts by its end year instead, or first of
// all if it has neither.
export function tottenhamSpellSortKey(spells: TottenhamSpell[] | undefined): number | null {
  const first = spells?.[0];
  if (!first) return null;
  const date = first.joined_on ?? first.left_on;
  return date ? Number(date.slice(0, 4)) : 0;
}
