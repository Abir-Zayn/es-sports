import { z } from 'zod';

import { SQUAD_LIMITS, defaultSquadRules, sideFormats, squadRulesProblem } from './squad-formats';

/** Labels for tournaments published before the format choice was removed. New tournaments are always round robin;
 * the owner eliminates teams by hand from the teams screen. */
export const competitionFormats = [
  { value: 'league-knockout', label: 'League + knockout', detail: 'A league stage, then the race to the final.' },
  { value: 'league', label: 'Round robin', detail: 'Every team plays every other team.' },
  { value: 'knockout', label: 'Single elimination', detail: 'A team is eliminated after one loss.' },
] as const;
/** Overs per side: any whole number in this range. */
export const OVERS = { min: 4, max: 50, default: 20 } as const;
/** Nobody bowls two overs in a row, so one bowler can bowl at most half of them. */
export const mostOversPerBowler = (overs: number): number => Math.floor(overs / 2);
/** Where the minimum starts when it is turned on: a quarter of the overs, so 5 of 20. */
export const defaultMinOvers = (overs: number): number => Math.ceil(overs / 4);
export const oversLabel = (overs: number): string => `${overs} overs`;
/** Drafts saved before custom overs held one of three formats. */
const legacyOvers: Record<string, number> = { T10: 10, T20: 20, ODI: 50 };

function upgradeLegacyDraft(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null || 'overs' in raw || !('matchFormat' in raw)) return raw;
  const { matchFormat, ...rest } = raw as Record<string, unknown>;
  return { ...rest, overs: typeof matchFormat === 'string' ? legacyOvers[matchFormat] ?? OVERS.default : OVERS.default };
}
/** Teams a new tournament plans for. Tournaments published earlier may have 4. */
export const TEAMS = { min: 6, max: 48, default: 8 } as const;
/** Groups the teams split into; 1 is a single round robin. Each group needs at least 2 teams. */
export const GROUPS = { min: 1, max: 8, perGroupMin: 2 } as const;

/** Any team count in TEAMS with at least 2 teams per group (uneven groups are allowed). */
export function teamRange(groups: number): { min: number; max: number } {
  const count = Math.max(1, groups);
  return { min: Math.max(TEAMS.min, GROUPS.perGroupMin * count), max: TEAMS.max };
}
/** Clamps `teams` into the allowed range for `groups`. */
export function fitTeams(teams: number, groups: number): number {
  const { min, max } = teamRange(groups);
  return Math.min(max, Math.max(min, teams));
}

/** What the teams and groups add up to, e.g. "2 groups of 4. 12 group matches." Teams spread over the groups as evenly as they can. */
export function groupSummary(teams: number, groups: number): string {
  const size = Math.floor(teams / groups);
  const larger = teams % groups;
  const games = (n: number) => (n * (n - 1)) / 2;
  const matches = larger * games(size + 1) + (groups - larger) * games(size);
  if (groups === 1) return `Every team plays every other team: ${matches} matches.`;
  return `${groups} groups of ${larger > 0 ? `${size} or ${size + 1}` : size}: ${matches} group matches.`;
}

/** Older drafts may hold a knockout format or fewer than 6 teams; every draft is now a round robin of 6 to 48. */
function upgradeDraft(raw: unknown): unknown {
  const upgraded = upgradeLegacyDraft(raw);
  if (typeof upgraded !== 'object' || upgraded === null) return upgraded;
  const { teams } = upgraded as { teams?: unknown };
  // Drafts saved with 4 teams move up to the new minimum.
  return { ...upgraded, competition: 'league', ...(typeof teams === 'number' && teams < TEAMS.min ? { teams: TEAMS.min } : {}) };
}
export const draftSchema = z.preprocess(upgradeDraft, z.object({
  version: z.literal(1),
  name: z.string().max(80),
  city: z.string().max(60),
  venue: z.string().max(80),
  startDate: z.string().max(10),
  endDate: z.string().max(10).default(''),
  coverUri: z.string().max(3_000_000).default(''),
  profileUri: z.string().max(3_000_000).default(''),
  overs: z.number().int().min(OVERS.min).max(OVERS.max).default(OVERS.default),
  /** The fewest overs a player who bowls should bowl; null for no minimum. */
  minOversPerBowler: z.number().int().min(1).max(OVERS.max / 2).nullable().default(null),
  /** A six off the bat is out in every match. */
  shortPitch: z.boolean().default(false),
  competition: z.enum(['league-knockout', 'league', 'knockout']).default('league'),
  teams: z.number().int().min(TEAMS.min).max(TEAMS.max),
  groups: z.number().int().min(GROUPS.min).max(GROUPS.max).default(GROUPS.min),
  ball: z.enum(['Tennis', 'Leather']),
  sideFormat: z.enum(sideFormats).default('standard_11'),
  playersPerSide: z.number().int().min(SQUAD_LIMITS.sideMin).max(SQUAD_LIMITS.sideMax).default(defaultSquadRules.playersPerSide),
  minSquad: z.number().int().min(SQUAD_LIMITS.sideMin).max(SQUAD_LIMITS.squadMax).default(defaultSquadRules.minSquad),
  maxSquad: z.number().int().min(SQUAD_LIMITS.sideMin).max(SQUAD_LIMITS.squadMax).default(defaultSquadRules.maxSquad),
  /** Off: squads are exactly one side. On: maxSquad is the side plus the bench. */
  hasBench: z.boolean().default(false),
  /** Both optional: empty means open from now, and until the rosters are locked. */
  registrationOpens: z.string().max(10).default(''),
  registrationDeadline: z.string().max(10).default(''),
}));
export type TournamentDraft = z.output<typeof draftSchema>;
export type DraftErrors = Partial<Record<keyof TournamentDraft, string>>;
export const emptyDraft: TournamentDraft = {
  version: 1, name: '', city: '', venue: '', startDate: '', endDate: '', coverUri: '', profileUri: '',
  overs: OVERS.default, minOversPerBowler: null, shortPitch: false, competition: 'league', teams: TEAMS.default, groups: GROUPS.min, ball: 'Tennis',
  sideFormat: 'custom', playersPerSide: 11, minSquad: 11, maxSquad: 11, hasBench: false, registrationOpens: '', registrationDeadline: '',
};

export function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function isDateKey(value: string): boolean {
  return formatDate(value) !== 'Choose a date';
}

export function formatDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return 'Choose a date';
  const date = new Date(`${value}T12:00:00`);
  if (!Number.isFinite(date.getTime()) || localDateKey(date) !== value) return 'Choose a date';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function validateDraft(draft: TournamentDraft, today = localDateKey(new Date())): DraftErrors {
  const errors: DraftErrors = {};
  if (draft.name.trim().length < 3) errors.name = 'Enter a tournament name of at least 3 characters.';
  if (draft.city.trim().length < 2) errors.city = 'Select the district.';
  if (draft.venue.trim().length < 2) errors.venue = 'Enter the ground or venue.';
  if (formatDate(draft.startDate) === 'Choose a date' || draft.startDate < today) errors.startDate = 'Choose today or a future start date.';
  if (formatDate(draft.endDate) === 'Choose a date') errors.endDate = 'Choose an end date.';
  else if (draft.endDate < draft.startDate) errors.endDate = 'End date must be on or after the start date.';
  if (fitTeams(draft.teams, draft.groups) !== draft.teams) {
    const { min, max } = teamRange(draft.groups);
    errors.teams = `With ${draft.groups} groups, choose between ${min} and ${max} teams (at least ${GROUPS.perGroupMin} per group).`;
  }
  const squad = squadRulesProblem(draft);
  if (squad) errors.maxSquad = squad;
  return { ...errors, ...registrationErrors(draft) };
}

export function registrationErrors({ registrationOpens: opens, registrationDeadline: deadline, startDate }: Pick<TournamentDraft, 'registrationOpens' | 'registrationDeadline' | 'startDate'>): DraftErrors {
  if (opens && !isDateKey(opens)) return { registrationOpens: 'Choose a valid opening date.' };
  if (!deadline) return {};
  if (!isDateKey(deadline)) return { registrationDeadline: 'Choose a valid deadline.' };
  if (opens && deadline < opens) return { registrationDeadline: 'The deadline must be on or after registrations open.' };
  if (isDateKey(startDate) && deadline > startDate) return { registrationDeadline: 'Registrations must close by the start date.' };
  return {};
}
