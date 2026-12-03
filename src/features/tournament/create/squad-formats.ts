/** How many play on each side, and how few and how many players a team's squad may have. */
export type SquadRules = { playersPerSide: number; minSquad: number; maxSquad: number };

// The presets are gone from the form (it always saves 'custom'); the others stay so older drafts and rows still parse.
export const sideFormats = ['gully_6', 'tapeball_8', 'local_10', 'standard_11', 'custom'] as const;
export type SideFormat = (typeof sideFormats)[number];

export const SQUAD_LIMITS = { sideMin: 6, sideMax: 11, squadMax: 16 } as const;

export const defaultSquadRules: SquadRules = { playersPerSide: 11, minSquad: 14, maxSquad: 16 };

/** Why these sizes do not work together, or null when they do. */
export function squadRulesProblem({ playersPerSide, minSquad, maxSquad }: SquadRules): string | null {
  const { sideMin, sideMax, squadMax } = SQUAD_LIMITS;
  if (!Number.isInteger(playersPerSide) || playersPerSide < sideMin || playersPerSide > sideMax) return `Choose ${sideMin} to ${sideMax} players a side.`;
  if (!Number.isInteger(minSquad) || minSquad < playersPerSide) return 'The smallest squad must cover a full side.';
  if (!Number.isInteger(maxSquad) || maxSquad < minSquad) return 'The largest squad cannot be smaller than the smallest.';
  if (maxSquad > squadMax) return `Squads are limited to ${squadMax} players.`;
  return null;
}

/** "6 a side · squads of 8 to 10". */
export function describeRules({ playersPerSide, minSquad, maxSquad }: SquadRules): string {
  return `${playersPerSide} a side · squads of ${minSquad} to ${maxSquad}`;
}
