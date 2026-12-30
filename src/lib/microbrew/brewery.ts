// The shared Brewery board: its job spaces and the Brewmaster's path.
// Checked against the printed 2-player Brewery card (Microbrew Misc.pdf).
//
// Each space holds at most one player's brewer. Brew is the only job with two
// spaces. The Brewmaster isn't a brewer: it sits on one of Manage, Flush or
// Advertise *as well as* whoever's brewer is there (see BoardState.brewmaster).

import type { BrewmasterSpace, PlayerIndex } from './game';

export type JobId = 'mash' | 'brew' | 'bottle' | 'serve' | 'flush' | 'advertise' | 'manage' | 'break';

export type SpaceId = 'mash' | 'brew-1' | 'brew-2' | 'bottle' | 'serve' | 'flush' | 'advertise' | 'manage' | 'break';

export interface JobSpace {
  id: SpaceId;
  job: JobId;
}

/** In the order they're printed, reading the card left to right, top to bottom. */
export const JOB_SPACES: readonly JobSpace[] = [
  { id: 'mash', job: 'mash' },
  { id: 'brew-1', job: 'brew' },
  { id: 'brew-2', job: 'brew' },
  { id: 'bottle', job: 'bottle' },
  { id: 'flush', job: 'flush' },
  { id: 'advertise', job: 'advertise' },
  { id: 'break', job: 'break' },
  { id: 'manage', job: 'manage' },
  { id: 'serve', job: 'serve' },
];

export const JOB_LABELS: Record<JobId, string> = {
  mash: 'Mash',
  brew: 'Brew',
  bottle: 'Bottle',
  serve: 'Serve',
  flush: 'Flush',
  advertise: 'Advertise',
  manage: 'Manage',
  break: 'Break',
};

/** One-line summaries, shown on the Brewery. */
export const JOB_SUMMARIES: Record<JobId, string> = {
  mash: 'Refill every empty Copper slot from the tin',
  brew: 'Swap one token along the lines, as often as it can',
  bottle: 'Pour a Copper column into a recipe',
  serve: 'Sell a fermented beer to a customer',
  flush: 'Discards back to the tin, then swap hops for malts',
  advertise: '$4 per loyal customer: win a thirsty customer',
  manage: 'Pay for Overtime, 3 Recipes, Hire Staff or Upgrade',
  break: 'Earn $1 and every customer is thirsty again',
};

export const jobOf = (space: SpaceId): JobId => JOB_SPACES.find((s) => s.id === space)!.job;

/** A space's name: its job, plus which one for Brew's two spaces ("Brew space 2"). */
export function spaceLabel(space: SpaceId): string {
  return space.startsWith('brew-') ? `Brew space ${space.slice(-1)}` : JOB_LABELS[jobOf(space)];
}

export type SpaceOccupancy = Record<SpaceId, PlayerIndex | null>;

export function emptySpaces(): SpaceOccupancy {
  return Object.fromEntries(JOB_SPACES.map((space) => [space.id, null])) as SpaceOccupancy;
}

/** Printed as arrows on the Brewery card: Manage -> Flush -> Advertise -> Manage. */
export const BREWMASTER_NEXT: Record<BrewmasterSpace, BrewmasterSpace> = {
  manage: 'flush',
  flush: 'advertise',
  advertise: 'manage',
};
