import { MIN_SIDE } from '@/features/scoring/engine/create-innings';
import { t } from '@/i18n';
import { normalisePhone, phoneProblem } from '@/lib/phone';
import { countLabel } from '@/lib/score-text';

import type { FriendlyMatchSetup, FriendlyPlayer, FriendlySide, FriendlyTeamSquad } from '../types';

/** Overs a side: any whole number in this range, the same ceiling the database enforces. */
export const OVERS_MIN = 1;
export const OVERS_MAX = 50;
/** One-tap shortcuts; any other number is typed or stepped to. */
export const OVERS_OPTIONS = [1, 2, 3, 4, 6, 8, 10, 12, 15, 20] as const;
export const DAYS_OPTIONS = [1, 2, 3, 4] as const;
export const DAY_OVERS_OPTIONS = [10, 15, 20, 30, 40, 50, 60, 70, 80, 90] as const;
/** Most players a friendly side may field, and most that can be added to its squad. */
export const SQUAD_MAX = 16;
/** Fewest and most players a side may field. A Test needs 4 to 10; anyone beyond that is on the bench. */
export const playingLimits = (matchType: FriendlyMatchSetup['matchType']) =>
  (matchType === 'test' ? { min: 4, max: 10 } : { min: MIN_SIDE, max: SQUAD_MAX });
export const sides: readonly FriendlySide[] = ['teamA', 'teamB'];
export const otherSide = (side: FriendlySide): FriendlySide => (side === 'teamA' ? 'teamB' : 'teamA');

/** Short code for a team avatar: the initials of up to three words, or the first letters of one word. */
export function shortName(name: string, fallback: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return fallback;
  const code = words.length === 1 ? words[0].slice(0, 2) : words.slice(0, 3).map((w) => w[0]).join('');
  return code.toUpperCase();
}

const team = (tone: FriendlyTeamSquad['tone']): FriendlyTeamSquad => ({ name: '', short: '', tone, players: [] });

export function newFriendly(id: string, scorerId: string, now: Date, matchType: FriendlyMatchSetup['matchType'] = 'friendly'): FriendlyMatchSetup {
  const test = matchType === 'test';
  return {
    id, matchType, overs: test ? 40 : 6, days: test ? 2 : null, location: { city: '', venue: '' }, oversPerBowler: null, teamA: team('blue'), teamB: team('yellow'),
    assignedScorerId: scorerId, toss: null, status: 'draft', createdAt: now.toISOString(),
  };
}

/** Changes the length of the match; the limit per bowler the user asked for is kept as far as the overs allow. */
export const withOvers = (setup: FriendlyMatchSetup, overs: number, limit = setup.oversPerBowler): FriendlyMatchSetup =>
  ({ ...setup, overs, oversPerBowler: limit && Math.min(limit, overs) });

const everyone = (setup: FriendlyMatchSetup) => [...setup.teamA.players, ...setup.teamB.players];
const playingCount = (squad: FriendlyTeamSquad) => squad.players.filter((p) => p.playing).length;

/** Why this person cannot join this squad, or null. One person plays for one side only. */
export function joinProblem(setup: FriendlyMatchSetup, side: FriendlySide, who: { userId: string | null; phone: string | null }): string | null {
  if (setup[side].players.length >= SQUAD_MAX) return t('friendly.rules.squadFull', { max: SQUAD_MAX });
  const clash = everyone(setup).find((p) => (who.userId !== null && p.userId === who.userId) || (who.phone !== null && p.phone === who.phone));
  if (clash) return t('friendly.rules.alreadyInMatch', { name: clash.name });
  return null;
}

/** Adds a player to a squad: playing until someone benches them, or on the bench of a full side. Throws a message to show. */
export function addPlayer(setup: FriendlyMatchSetup, side: FriendlySide, input: { id: string; name: string; role: string; userId?: string | null; phone?: string; avatarUrl?: string | null }): FriendlyMatchSetup {
  const name = input.name.trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 40) throw new Error(t('friendly.rules.playerNameLength'));
  const phoneError = phoneProblem(input.phone ?? '');
  if (phoneError) throw new Error(phoneError);
  const phone = normalisePhone(input.phone ?? '') || null;
  const userId = input.userId ?? null;
  const problem = joinProblem(setup, side, { userId, phone });
  if (problem) throw new Error(problem);
  const squad = setup[side];
  const player: FriendlyPlayer = { id: input.id, name, role: input.role, userId, phone, avatarUrl: input.avatarUrl ?? null,
    playing: playingCount(squad) < playingLimits(setup.matchType).max };
  return { ...setup, [side]: { ...squad, players: [...squad.players, player] } };
}

export function removePlayer(setup: FriendlyMatchSetup, side: FriendlySide, playerId: string): FriendlyMatchSetup {
  const squad = setup[side];
  const players = squad.players.filter((p) => p.id !== playerId);
  const removed = squad.players.find((p) => p.id === playerId);
  // A scorer who leaves the match hands scoring back to the creator.
  const assignedScorerId = removed?.userId && removed.userId === setup.assignedScorerId ? '' : setup.assignedScorerId;
  return { ...setup, assignedScorerId, [side]: { ...squad, players } };
}

/** Moves a player between the playing side and the bench. Throws when the side is already full. */
export function togglePlaying(setup: FriendlyMatchSetup, side: FriendlySide, playerId: string): FriendlyMatchSetup {
  const squad = setup[side];
  const player = squad.players.find((p) => p.id === playerId);
  if (!player) return setup;
  const { max } = playingLimits(setup.matchType);
  if (!player.playing && playingCount(squad) >= max) {
    throw new Error(t('friendly.rules.lineupFull', { count: max }));
  }
  return { ...setup, [side]: { ...squad, players: squad.players.map((p) => (p.id === playerId ? { ...p, playing: !p.playing } : p)) } };
}

export function renameTeam(setup: FriendlyMatchSetup, side: FriendlySide, name: string): FriendlyMatchSetup {
  // A renamed side is no longer that existing team, so the link goes.
  return { ...setup, [side]: { ...setup[side], teamId: undefined, name, short: shortName(name, side === 'teamA' ? 'A' : 'B') } };
}

export type FriendlyProblems = Partial<Record<'teamA' | 'teamB' | 'format' | 'scorer', string>>;

/** Everything that stops the toss, by the part of the form it belongs to. Empty when the match can start. */
export function friendlyProblems(setup: FriendlyMatchSetup, creatorId: string): FriendlyProblems {
  const problems: FriendlyProblems = {};
  const { min } = playingLimits(setup.matchType);
  for (const side of sides) {
    const squad = setup[side];
    const name = squad.name.trim();
    const playing = playingCount(squad);
    if (name.length < 2 || name.length > 30) problems[side] = t('friendly.rules.teamNameLength');
    else if (playing < min) problems[side] = t('friendly.rules.pickPlayers', { required: min, playing });
  }
  if (!problems.teamB && setup.teamA.name.trim().toLowerCase() === setup.teamB.name.trim().toLowerCase()) {
    problems.teamB = t('friendly.rules.differentNames');
  }
  const bowlers = Math.min(playingCount(setup.teamA), playingCount(setup.teamB));
  const limit = setup.oversPerBowler;
  if (limit !== null && bowlers >= MIN_SIDE && bowlers * limit < setup.overs) {
    problems.format = t('friendly.rules.bowlerLimitTooLow', { players: bowlers, limitText: countLabel(limit, 'over'), overs: countLabel(setup.overs, 'over') });
  }
  const scorer = setup.assignedScorerId;
  if (scorer && scorer !== creatorId && !everyone(setup).some((p) => p.userId === scorer)) {
    problems.scorer = t('friendly.rules.scorerInvalid');
  }
  return problems;
}
