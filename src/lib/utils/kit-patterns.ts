// The kit patterns a team's shirt can have (WEB-378). Must match the check
// constraint on teams.kit_pattern (supabase/migrations/20261228150000_add_team_kit_pattern.sql).
export const KIT_PATTERNS = ['plain', 'stripes', 'hoops', 'halves', 'sleeves', 'sash'] as const;

export type KitPattern = (typeof KIT_PATTERNS)[number];

export const KIT_PATTERN_LABELS: Record<KitPattern, string> = {
  plain: 'Plain',
  stripes: 'Stripes',
  hoops: 'Hoops',
  halves: 'Halves',
  sleeves: 'Contrasting sleeves',
  sash: 'Sash',
};
