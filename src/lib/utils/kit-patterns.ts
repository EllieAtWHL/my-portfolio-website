// The kit patterns a team's shirt can have (WEB-378, WEB-381). Must match the
// check constraint on teams.kit_pattern (latest in
// supabase/migrations/20261228190000_add_more_kit_patterns.sql).
export const KIT_PATTERNS = [
  'plain',
  'stripes',
  'hoops',
  'halves',
  'sleeves',
  'sash',
  'centre_band',
  'centre_stripe',
  'chest_band',
] as const;

export type KitPattern = (typeof KIT_PATTERNS)[number];

export const KIT_PATTERN_LABELS: Record<KitPattern, string> = {
  plain: 'Plain',
  stripes: 'Stripes',
  hoops: 'Hoops',
  halves: 'Halves',
  sleeves: 'Contrasting sleeves',
  sash: 'Sash',
  centre_band: 'Centre band (broad vertical panel)',
  centre_stripe: 'Centre stripe (narrow vertical stripe)',
  chest_band: 'Chest band (one horizontal band)',
};
