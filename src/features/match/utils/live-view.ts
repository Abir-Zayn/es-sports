import type { ResultType } from '@/features/scoring/types';
import type { TopPlayer } from '@/features/scoring/result/top-players';
import { getLocale, translate, type Locale } from '@/i18n';

import type { BowlerLine, Innings, LiveBatter, LiveSide, MatchInfoData, OverSummary, OversData, WagonBatter } from '../types';

export type LiveStatus = 'live' | 'completed' | 'scheduled' | 'forfeited';

/** Everything the spectator screens show for one match, whatever it was loaded from. */
export type LiveMatchViewData = {
  /** `stored` is a saved match, `staged` a friendly set up on this phone but not started. */
  source: 'stored' | 'staged';
  /** The tournament a stored match belongs to, for its live stream; null for a friendly. */
  tournamentId: string | null;
  header: {
    /** Uppercase line on the hero, e.g. "FRIENDLY · HALISHAHAR STRIKERS VS AGRABAD TIGERS". */
    label: string;
    title: string;
    subtitle: string;
    status: LiveStatus;
    /** e.g. "Halishahar Strikers won the toss and chose to bat", or null before the toss. */
    toss: string | null;
  };
  /** When it is due to start, as an ISO date and time; null when no time was set. */
  startsAt: string | null;
  /** How a completed match ended; `winner` indexes `sides`, null for a tie or draw. Null while it is on or forfeited. */
  outcome: { type: ResultType; winner: 0 | 1 | null; margin: number | null } | null;
  /** Team A first. */
  sides: [LiveSide, LiveSide];
  /** The line under the scores: the chase, the result, or what happens next. */
  summary: string;
  currentRunRate: string;
  /** Null outside a chase. */
  requiredRunRate: string | null;
  /** The batters in and the bowler, or null before the first ball. */
  crease: { batters: LiveBatter[]; partnership: string; bowler: BowlerLine | null } | null;
  /** Overs of the innings being shown, newest first; the first may still be in progress. */
  recentOvers: OverSummary[];
  /** Every batter with a recorded shot direction, for the wagon wheel. */
  wagonBatters: WagonBatter[];
  /** Full scorecard of every innings started, first innings first. */
  innings: Innings[];
  /** Overs of every innings started, for the Overs tab. */
  overs: OversData[];
  info: MatchInfoData;
  /** The player of the match once the match is over; empty before. */
  topPlayers: TopPlayer[];
  stream: { label: string; source: string } | null;
};

/** Six balls (or more with extras) shown for an over; balls still to come are empty strings. */
export function padOver(balls: string[], legal: number): string[] {
  return [...balls, ...Array.from({ length: Math.max(0, 6 - legal) }, () => '')];
}

/** The word a chase line uses for a team: the last word of its name, e.g. "Halishahar Strikers" → "Strikers". */
export function nickname(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words.at(-1) ?? name;
}

export const oversText = (balls: number) => `${Math.floor(balls / 6)}.${balls % 6}`;
export const runRate = (runs: number, balls: number) => (balls > 0 ? ((runs / balls) * 6).toFixed(2) : '0.00');

export function countLabel(count: number, unit: 'run' | 'ball' | 'over', locale: Locale = getLocale()): string {
  const key = unit === 'run'
    ? (count === 1 ? 'match.runOne' : 'match.runMany')
    : unit === 'over' ? (count === 1 ? 'friendly.form.overOne' : 'friendly.form.overMany')
    : (count === 1 ? 'match.ballOne' : 'match.ballMany');
  return translate(locale, key, { count });
}

/** "Strikers need 13 runs in 12 balls", or the line once the target is reached or the balls run out. */
export function chaseLine(
  team: string,
  target: number,
  runs: number,
  ballsLeft: number,
  locale: Locale = getLocale(),
): string {
  const need = Math.max(0, target - runs);
  const name = nickname(team);
  if (need === 0) return translate(locale, 'match.chaseReached', { team: name });
  return translate(locale, 'match.chaseNeed', {
    team: name,
    runsText: countLabel(need, 'run', locale),
    ballsText: countLabel(Math.max(0, ballsLeft), 'ball', locale),
  });
}
