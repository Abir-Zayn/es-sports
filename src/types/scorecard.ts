import type { TeamInfo } from './cricket';

export type BowlerLine = { name: string; overs: string; maidens: number; runs: number; wickets: number };

export type BatterLine = {
  name: string;
  /** How they were out, or "not out". */
  how: string;
  notOut: boolean;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
};

export type FallOfWicket = { score: string; over: string; name: string };

export type Partnership = { wicket: string; pair: string; runs: number; live?: boolean };

export type Innings = {
  id: string;
  team: TeamInfo;
  score: string;
  /** Tab subtitle, e.g. "20 ov · 1st innings". */
  summary: string;
  batters: BatterLine[];
  extras: number;
  extrasDetail: string;
  total: string;
  totalOvers: string;
  yetToBat: string[];
  fallOfWickets: FallOfWicket[];
  bowlers: BowlerLine[];
  partnerships: Partnership[];
};

export type OverSummary = {
  number: number;
  bowler: string;
  /** e.g. "to Imran & Rafi · in progress". */
  to: string;
  runs: number;
  score: string;
  /** "0".."6", "W", "Wd", "Nb", "Lb", "B", or "" for a ball not yet bowled. */
  balls: string[];
  inProgress?: boolean;
};

/** One scoring shot: runs and its direction in degrees clockwise from the right-hand (off) side of the wheel; the left-hand side is leg. */
export type Shot = { runs: number; angle: number };

/** The side a batter's shots belong to, for the shot map's team switch. */
export type ShotMapTeam = { key: string; name: string; short: string };

/** One batter's directed shots. `score` is the runs with * when not out, e.g. "18*"; `team` may be absent. */
export type WagonBatter = { id: string; name: string; line: string; shots: Shot[]; score?: string; team?: ShotMapTeam };
