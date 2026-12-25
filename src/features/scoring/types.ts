import type { TeamInfo } from '@/types/cricket';

/**
 * The two sides of a scored match. The codes are slots, not team names: `KK` is always side a (team A of a
 * friendly) and `CS` side b. The real names, colours and players are in `MatchSetup.teams`.
 */
export type TeamCode = 'KK' | 'CS';
/** A match of one innings each has two; a Test has up to four. */
export type InningsNumber = 1 | 2 | 3 | 4;
/** `innings` (a win by an innings and runs) and `draw` (time ran out) only happen in a Test. */
/** `awarded` and `abandoned` are matches the scorer called off: given to one side, or shared. */
export type ResultType = 'runs' | 'wickets' | 'tie' | 'innings' | 'draw' | 'awarded' | 'abandoned';
/** The scorer called the match off. `winner` is the side given the win, or null for a draw. */
export type CalledOff = { winner: TeamCode | null };
/** `profileId` links the player to an app account, so a finished match can update their career. */
export type ScorerPlayer = { id: string; name: string; role: string; profileId?: string | null };
export type ScorerTeam = { team: TeamInfo; players: ScorerPlayer[] };
export type MatchSetup = {
  /** Header line, e.g. "Friendly · Kings vs Strikers". */
  title: string;
  teams: Record<TeamCode, ScorerTeam>;
  /** How many players each side fields. Null for a friendly: each side fields its own playing XI, whatever its size. */
  playersPerSide: number | null;
  /** True when the toss and the playing sides were settled before scoring (a friendly), so setup only asks for openers. */
  preset: boolean;
  /** Accounts besides the creator allowed to score this match (stored in `match_scorers`). */
  scorerIds?: string[];
  tossWinner: TeamCode;
  decision: 'bat' | 'bowl';
  playingXi: Record<TeamCode, string[]>;
  strikerId: string;
  nonStrikerId: string;
  bowlerId: string;
  recordShots: boolean;
  /** Overs an innings, or overs a day in a Test. */
  oversLimit: number;
  /** Days of a Test match, two innings each. Null or missing for a match of one innings each. */
  matchDays?: number | null;
  /** The most overs one player may bowl, when the creator of a friendly set a limit. */
  oversPerBowler?: number | null;
  /** The fewest overs a player who bowls should bowl, when the tournament's owner set a minimum. */
  minOversPerBowler?: number | null;
  /** A six off the bat is out (short-pitch cricket). Missing means off. */
  shortPitch?: boolean;
  /** Where the match is played; null or missing when skipped. */
  venue?: string | null;
  /** Tournament name when this match belongs to a tournament. */
  tournamentName?: string | null;
  /** ISO timestamp of when the match started, when already recorded. */
  startedAt?: string | null;
};
export type Batter = ScorerPlayer & { runs: number; balls: number; fours: number; sixes: number; out: boolean;
  /** Left the crease hurt, not out. They may bat again unless a bench player replaced them (`ScoreState.replaced`). */
  retired?: boolean };
export type Bowler = ScorerPlayer & { balls: number; runs: number; wickets: number; maidens: number };
export type Dismissal = 'Bowled' | 'Caught' | 'LBW' | 'Run out' | 'Stumped' | 'Caught & bowled' | 'Hit wicket' | 'Six out';
export type DeliveryInput = {
  kind: 'runs' | 'wide' | 'no-ball' | 'bye' | 'leg-bye' | 'wicket' | 'dead';
  /** Runs off the bat, or completed extras in addition to a wide/no-ball penalty. */
  runs: number;
  dismissal?: Dismissal;
  outId?: string;
  nextBatterId?: string;
  fielderId?: string;
};
export type Delivery = DeliveryInput & {
  id: string;
  total: number;
  label: string;
  legal: boolean;
  batterId: string;
  bowlerId: string;
  ball: string;
  /** Shot direction in wagon-wheel degrees; a tapped pitch zone is stored as that zone's centre angle. */
  angle?: number;
};
export type OverResult = { number: number; runs: number; deliveries: Delivery[]; bowlerId: string };
/** A finished innings: its total, and every player's figures for the career rollup and result card. */
export type InningsResult = {
  team: TeamCode; runs: number; wickets: number; balls: number; declared: boolean;
  batters: Record<string, Batter>; bowlers: Record<string, Bowler>;
  /** Scoring shots with a recorded direction. */
  shots: ShotRecord[];
  /** The batters still in when the innings ended, so a not-out who never faced still counts as having batted. */
  atCrease: string[];
};
export type ShotRecord = { batterId: string; runs: number; angle: number };
export type ScoreState = {
  innings: InningsNumber;
  battingTeam: TeamCode;
  bowlingTeam: TeamCode;
  teams: Record<TeamCode, TeamInfo>;
  playingXi: Record<TeamCode, string[]>;
  batters: Record<string, Batter>;
  bowlers: Record<string, Bowler>;
  strikerId: string;
  nonStrikerId: string;
  bowlerId: string;
  runs: number;
  wickets: number;
  balls: number;
  /** Overs an innings, or overs a day in a Test. */
  oversLimit: number;
  /** Days of a Test match, or null for a match of one innings each. */
  matchDays: number | null;
  /** The day of the Test being played, and the overs already used on it. */
  day: number;
  dayOvers: number;
  /** The batting side closed this innings itself. */
  declared: boolean;
  /** The last day of a Test ended before the match was decided. */
  timeUp: boolean;
  /** The most overs one player may bowl, or null for no limit. */
  oversPerBowler: number | null;
  /** The fewest overs a player who bowls should bowl, or null for no minimum. */
  minOversPerBowler: number | null;
  /** A six off the bat is out, and the bowler takes the wicket. Missing in states saved before the rule. */
  shortPitch?: boolean;
  target: number | null;
  freeHit: boolean;
  awaitingBowler: boolean;
  complete: boolean;
  /** The innings ended with wickets in hand, because the only batters left were too hurt to bat. */
  allOut?: boolean;
  /** Players replaced by someone from the bench, in any innings. They take no further part in the match. */
  replaced: string[];
  currentOver: Delivery[];
  lastOver: OverResult | null;
  /** Scoring shots of this innings with a recorded direction, oldest first. */
  shots: ShotRecord[];
  /** The innings before this one, oldest first. */
  pastInnings: InningsResult[];
};
export type ShotDraft = { deliveryId: string; runs: number; batter: string; ball: string };
export type OverlaySettings = { flashes: boolean; milestones: boolean; color: 'blue' | 'yellow' };
