import { calledOffText, formatMatchResult, storedCallOff } from '@/features/scoring/data/match-result';
import { setupFromRows } from '@/features/scoring/data/match-rows';
import { replayEvents } from '@/features/scoring/data/replay';
import { sideInnings, sideScoreText } from '@/features/scoring/engine/innings-list';
import { ballsLeft } from '@/features/scoring/engine/match-days';
import { matchOutcome, nextTarget, type Outcome } from '@/features/scoring/engine/match-outcome';
import { inningsSides } from '@/features/scoring/result/innings-sides';
import { daysLabel, standingText } from '@/features/scoring/result/standing';
import { topPlayersOf } from '@/features/scoring/result/top-players';
import type { BallEventRow, MatchRow, PlayerRow } from '@/features/scoring/data/types';
import { battingFirst, otherTeam, teamCodes } from '@/features/scoring/setup-defaults';
import { newSession } from '@/features/scoring/session-reducer';
import type { Batter, CalledOff, MatchSetup, ScoreState, TeamCode } from '@/features/scoring/types';
import { getLocale, translate, type Locale } from '@/i18n';

import type { LiveSide, WagonBatter } from '../types';
import { chaseLine, countLabel, nickname, oversText, runRate, type LiveMatchViewData, type LiveStatus } from './live-view';
import { matchCardsOf } from './match-cards';
import { stagedInfoOf } from './match-details';
import { oversOf, partnershipOf } from './over-rows';

/** "Halishahar Strikers won the toss and chose to bat", or null before the toss. */
export function tossLine(setup: MatchSetup, tossed: boolean, locale: Locale = getLocale()): string | null {
  if (!tossed) return null;
  const decision = translate(locale, setup.decision === 'bat' ? 'match.toss.decisionBat' : 'match.toss.decisionBowl');
  return translate(locale, 'match.toss.wonAndChose', { team: setup.teams[setup.tossWinner].team.name, decision });
}

/** Header lines from the stored title, e.g. "League 2026 · A vs B" gives the label "LEAGUE 2026". */
export function headerOf(
  setup: MatchSetup,
  status: LiveStatus,
  toss: string | null,
  locale: Locale = getLocale(),
): LiveMatchViewData['header'] {
  const title = translate(locale, 'match.vsTitle', { teamA: setup.teams.KK.team.name, teamB: setup.teams.CS.team.name });
  const [competition] = setup.title.split(' · ');
  const label = setup.matchDays
    ? translate(locale, 'testMatch.name')
    : setup.preset
    ? translate(locale, 'match.header.friendly')
    : competition && competition !== setup.title
      ? competition
      : translate(locale, 'match.header.match');
  return {
    label: `${label} · ${setup.matchDays ? daysLabel(setup.matchDays, locale) : countLabel(setup.oversLimit, 'over', locale)}`.toUpperCase(),
    title,
    subtitle: setup.title,
    status,
    toss,
  };
}

function side(setup: MatchSetup, code: TeamCode, score: ScoreState | null, batting: boolean, locale: Locale): LiveSide {
  const latest = score ? sideInnings(score, code).at(-1) : undefined;
  // A Test score covers two innings, so overs only make sense beside the one being batted.
  const overs = latest && (!setup.matchDays || batting)
    ? translate(locale, batting ? 'match.ovBatting' : 'match.ovShort', { overs: oversText(latest.balls) }) : '';
  return {
    team: setup.teams[code].team, batting, overs,
    score: (score && sideScoreText(score, code)) ?? translate(locale, 'match.yetToBat'),
  };
}

const batterLine = (b: Batter) => `${b.runs}${b.out ? '' : '*'} (${b.balls}) · ${b.fours}×4, ${b.sixes}×6`;

/** Every innings' batters with a recorded shot, tagged with the side they batted for, first innings first. */
function wagonBattersOf(score: ScoreState, setup: MatchSetup): WagonBatter[] {
  return inningsSides(score).flatMap((innings) => [...new Set(innings.shots.map((s) => s.batterId))].flatMap((id) => {
    const batter = innings.batters.find((b) => b.id === id);
    if (!batter) return [];
    const { name, short } = setup.teams[innings.code].team;
    return [{
      id: `${innings.id}:${id}`, name: batter.name, line: batterLine(batter), score: `${batter.runs}${batter.out ? '' : '*'}`,
      team: { key: innings.code, name, short },
      shots: innings.shots.filter((s) => s.batterId === id).map(({ runs, angle }) => ({ runs, angle })),
    }];
  }));
}

function summaryOf(setup: MatchSetup, score: ScoreState, status: LiveStatus, toss: string | null, locale: Locale): string {
  // A forfeited match has no result to read from the score, whatever was bowled.
  if (status === 'forfeited') return translate(locale, 'match.forfeited.noWinner');
  const result = formatMatchResult(score, locale);
  if (result) return result;
  if (status === 'completed') return translate(locale, 'match.matchComplete');
  const test = score.matchDays !== null;
  const team = (code: TeamCode) => setup.teams[code].team.name;
  if (score.target !== null) return chaseLine(team(score.battingTeam), score.target, score.runs, ballsLeft(score), locale);
  const next = score.complete ? nextTarget(score) : null;
  if (next !== null) return chaseLine(team(score.bowlingTeam), next, 0, test ? ballsLeft(score) : score.oversLimit * 6, locale);
  if (test) return `${translate(locale, 'testMatch.day', { day: score.day, days: score.matchDays ?? 1 })} · ${standingText(score, locale)}`;
  return toss ?? translate(locale, 'match.battingFirstSummary', { team: nickname(team(score.battingTeam)), overs: score.oversLimit });
}

/** When the match is due to start. A fixture's time is the ground's own clock, so it carries no time zone. */
function startsAtOf({ scheduled_at: scheduled, tournament_fixtures: fixtures }: MatchRow): string | null {
  const fixture = fixtures?.[0];
  if (!fixture) return scheduled ?? null;
  const two = (n: number) => String(n).padStart(2, '0');
  return `${fixture.match_date}T${two(Math.floor(fixture.start_min / 60))}:${two(fixture.start_min % 60)}:00`;
}

function outcomeOf(score: ScoreState | null, status: LiveStatus, calledOff: CalledOff | null): LiveMatchViewData['outcome'] {
  const outcome: Outcome | null = calledOff ? { type: calledOff.winner ? 'awarded' : 'abandoned', winner: calledOff.winner, margin: null }
    : score && status === 'completed' ? matchOutcome(score) : null;
  return outcome && { ...outcome, winner: outcome.winner === null ? null : outcome.winner === 'KK' ? 0 : 1 };
}

/** The spectator view of a saved match, replayed from its ball log with the scorer's own rules. */
export function buildLiveView(
  match: MatchRow,
  players: PlayerRow[],
  rows: BallEventRow[],
  locale: Locale = getLocale(),
): LiveMatchViewData {
  const setup = setupFromRows(match, players);
  const score = replayEvents({ ...newSession(), setup }, rows).score;
  const toss = tossLine(setup, match.toss_winner_side !== null, locale);
  const status: LiveStatus = match.status === 'forfeited' ? 'forfeited' : match.status === 'completed' ? 'completed' : score || match.status === 'live' ? 'live' : 'scheduled';
  const header = headerOf(setup, status, toss, locale);
  const unknown = translate(locale, 'match.unknownPlayer');
  const nameOf = (key: string | null) => setup.teams.KK.players.concat(setup.teams.CS.players).find((p) => p.id === key)?.name ?? unknown;
  const calledOff = storedCallOff(match);
  const result = calledOff ? calledOffText(calledOff, (code) => setup.teams[code].team.name, locale)
    : score && status !== 'forfeited' ? formatMatchResult(score, locale) : null;
  const cards = matchCardsOf({ match, players, rows, setup, score, status, result, nameOf, locale });
  const base = { source: 'stored' as const, tournamentId: match.tournament_id, header, startsAt: startsAtOf(match), outcome: outcomeOf(score, status, calledOff) };
  if (!score) {
    return {
      ...base,
      summary: status === 'forfeited' ? translate(locale, 'match.forfeited.noWinner') : (calledOff && result) ?? toss ?? translate(locale, 'match.yetToStart'),
      currentRunRate: '0.00', requiredRunRate: null,
      sides: [side(setup, 'KK', null, false, locale), side(setup, 'CS', null, false, locale)],
      crease: null, recentOvers: [], wagonBatters: [], stream: null, topPlayers: [], ...cards,
    };
  }
  const battingNow = (code: TeamCode) => status === 'live' && !score.complete && score.battingTeam === code;
  const [a, b] = teamCodes.map((code) => side(setup, code, score, battingNow(code), locale));
  const left = ballsLeft(score);
  const chasing = status === 'live' && !score.complete && left > 0 && score.target !== null;
  const batter = (id: string, onStrike: boolean) => {
    const x = score.batters[id];
    return { name: x?.name ?? nameOf(id), onStrike, runs: x?.runs ?? 0, balls: x?.balls ?? 0, fours: x?.fours ?? 0, sixes: x?.sixes ?? 0 };
  };
  const bowler = score.bowlers[score.bowlerId];
  return {
    ...base, sides: [a, b],
    summary: (calledOff && result) ?? summaryOf(setup, score, status, toss, locale),
    currentRunRate: runRate(score.runs, score.balls),
    requiredRunRate: chasing ? (((score.target ?? 0) - score.runs) / left * 6).toFixed(2) : null,
    crease: {
      batters: [batter(score.strikerId, true), batter(score.nonStrikerId, false)],
      partnership: partnershipOf(rows, score.innings, locale),
      bowler: bowler ? { name: bowler.name, overs: oversText(bowler.balls), maidens: bowler.maidens, runs: bowler.runs, wickets: bowler.wickets } : null,
    },
    recentOvers: oversOf(rows, score.innings, nameOf, score.complete || status === 'completed' || status === 'forfeited', locale),
    wagonBatters: wagonBattersOf(score, setup),
    stream: null,
    topPlayers: status === 'completed' ? topPlayersOf(score, locale) : [],
    ...cards,
  };
}

/** A friendly tossed on this phone whose first ball has not been bowled yet. */
export function stagedLiveView(setup: MatchSetup, locale: Locale = getLocale()): LiveMatchViewData {
  const toss = tossLine(setup, true, locale);
  const batting = setup.teams[battingFirst(setup)].team.name;
  return {
    source: 'staged', tournamentId: null, header: headerOf(setup, 'scheduled', toss, locale), startsAt: null, outcome: null,
    sides: [side(setup, 'KK', null, false, locale), side(setup, otherTeam('KK'), null, false, locale)],
    summary: setup.matchDays ? translate(locale, 'testMatch.battingFirst', { team: nickname(batting), daysText: daysLabel(setup.matchDays, locale) })
      : translate(locale, 'match.batFirstSummary', { team: nickname(batting), overs: setup.oversLimit }),
    currentRunRate: '0.00', requiredRunRate: null, crease: null, recentOvers: [], wagonBatters: [], stream: null, topPlayers: [],
    innings: [], overs: [], info: stagedInfoOf(setup, locale),
  };
}
