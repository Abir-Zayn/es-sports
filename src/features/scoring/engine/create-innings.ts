import { t } from '@/i18n';

import { battingFirst, otherTeam, teamCodes } from '@/features/scoring/setup-defaults';
import type { MatchSetup, ScoreState, TeamCode } from '../types';

export const MIN_SIDE = 2;
export const MAX_SIDE = 16;

export function createInnings(setup: MatchSetup, previous?: ScoreState): ScoreState {
  if (previous && (!previous.complete || previous.innings !== 1)) throw new Error(t('scoring.errors.finishFirstInnings'));
  const battingTeam = previous ? previous.bowlingTeam : battingFirst(setup);
  const bowlingTeam = otherTeam(battingTeam);
  const size = setup.playersPerSide;
  const known = (code: TeamCode, id: string) => setup.teams[code].players.some((p) => p.id === id);
  if (teamCodes.some((code) => {
    const ids = setup.playingXi[code];
    return ids.length < MIN_SIDE || ids.length > MAX_SIDE || (size !== null && ids.length !== size)
      || new Set(ids).size !== ids.length || !ids.every((id) => known(code, id));
  })) {
    throw new Error(size === null ? t('scoring.errors.setupIncomplete') : t('scoring.errors.selectPlayersCount', { size }));
  }
  if (setup.strikerId === setup.nonStrikerId ||
      !setup.playingXi[battingTeam].includes(setup.strikerId) ||
      !setup.playingXi[battingTeam].includes(setup.nonStrikerId) ||
      !setup.playingXi[bowlingTeam].includes(setup.bowlerId)) {
    throw new Error(t('scoring.errors.chooseOpeners'));
  }
  const players = (code: TeamCode) => setup.teams[code].players.filter((p) => setup.playingXi[code].includes(p.id));
  return {
    innings: previous ? 2 : 1, battingTeam, bowlingTeam, playingXi: setup.playingXi,
    teams: { KK: setup.teams.KK.team, CS: setup.teams.CS.team },
    batters: Object.fromEntries(players(battingTeam).map((p) => [p.id, { ...p, runs: 0, balls: 0, fours: 0, sixes: 0, out: false }])),
    bowlers: Object.fromEntries(players(bowlingTeam).map((p) => [p.id, { ...p, balls: 0, runs: 0, wickets: 0, maidens: 0 }])),
    strikerId: setup.strikerId, nonStrikerId: setup.nonStrikerId, bowlerId: setup.bowlerId,
    runs: 0, wickets: 0, balls: 0, oversLimit: setup.oversLimit,
    // Outside friendlies the usual rule holds: a fifth of the innings each, or the owner's minimum if that is more.
    oversPerBowler: setup.oversPerBowler ?? (setup.preset ? null : Math.max(Math.ceil(setup.oversLimit / 5), setup.minOversPerBowler ?? 0)),
    minOversPerBowler: setup.minOversPerBowler ?? null, freeHit: false,
    target: previous ? previous.runs + 1 : null,
    awaitingBowler: false, complete: false, currentOver: [], lastOver: null, shots: [],
    previousInnings: previous ? {
      team: previous.battingTeam, runs: previous.runs, wickets: previous.wickets, balls: previous.balls,
      batters: previous.batters, bowlers: previous.bowlers, shots: previous.shots,
      atCrease: [previous.strikerId, previous.nonStrikerId],
    } : null,
  };
}
