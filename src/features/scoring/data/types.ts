import type { AvatarTone } from '@/theme';

import type { Dismissal, InningsNumber, ResultType } from '../types';

/** Which team of a stored match: `a` or `b`. The scorer's own codes map to these (see `sides.ts`). */
export type Side = 'a' | 'b';
/** `forfeited` is a live match abandoned for 5 hours without a scoring update: no winner, no result. */
export type MatchStatus = 'scheduled' | 'live' | 'completed' | 'forfeited';
export type DeliveryKind = 'runs' | 'wide' | 'no-ball' | 'bye' | 'leg-bye' | 'wicket';

export type MatchRow = {
  id: string;
  /** The existing teams that play, for a friendly set up with them. */
  team_a_id?: string | null;
  team_b_id?: string | null;
  tournament_id: string | null;
  fixture_ref: string | null;
  created_by: string | null;
  title: string | null;
  team_a_name: string;
  team_a_short: string;
  team_a_tone: AvatarTone;
  team_a_image_url?: string | null;
  team_b_name: string;
  team_b_short: string;
  team_b_tone: AvatarTone;
  team_b_image_url?: string | null;
  /** Overs an innings, or overs a day in a Test. */
  overs_limit: number;
  /** Days of a Test match; null or missing for a match of one innings each. */
  match_days?: number | null;
  venue?: string | null;
  /** The most overs one player may bowl in a friendly; null or missing for no limit set. */
  overs_per_bowler?: number | null;
  /** The tournament's minimum when the match started; null or missing for none. */
  min_overs_per_bowler?: number | null;
  /** A six off the bat is out; missing in rows read before the column. */
  short_pitch?: boolean;
  status: MatchStatus;
  toss_winner_side: Side | null;
  toss_decision: 'bat' | 'bowl' | null;
  record_shots: boolean;
  started_at: string | null;
  completed_at: string | null;
  /** When it is due to start. Read for spectators only; null for a tournament match, whose fixture has the time. */
  scheduled_at?: string | null;
  /** The tournament fixture it was started from: the ground's own date and minutes after midnight. */
  tournament_fixtures?: { match_date: string; start_min: number }[];
  result_type: ResultType | null;
  /** Which side won; missing in rows read before the app asked for it. */
  winner_side?: Side | null;
  /** Id of the last guarded scoring write the match accepted, or null for none. */
  score_head?: string | null;
};

/** What the app writes when it starts a match. The database fills the rest. */
export type MatchInsert = Omit<MatchRow, 'tournament_id' | 'created_by' | 'completed_at' | 'scheduled_at' | 'tournament_fixtures' | 'result_type' | 'winner_side' | 'score_head'>;

export type PlayerRow = {
  match_id: string;
  key: string;
  side: Side;
  name: string;
  role: string | null;
  in_playing_xi: boolean;
  sort_order: number;
  /** The app account this player is, or null for a guest. */
  profile_id: string | null;
};

export type EventKind = 'innings_start' | 'delivery' | 'bowler' | 'swap_ends' | 'declare' | 'stumps'
  /** `out_key` leaves; `next_batter_key` or `bowler_key` comes on. */
  | 'replace';

export type BallEventInsert = {
  id: string;
  match_id: string;
  innings: InningsNumber;
  kind: EventKind;
  striker_key?: string | null;
  non_striker_key?: string | null;
  bowler_key?: string | null;
  delivery_kind?: DeliveryKind | null;
  runs?: number | null;
  total_runs?: number | null;
  is_legal?: boolean | null;
  dismissal?: Dismissal | null;
  out_key?: string | null;
  next_batter_key?: string | null;
  fielder_key?: string | null;
  angle?: number | null;
};

/** A stored event as read back, in `seq` order. */
export type BallEventRow = Required<BallEventInsert> & { seq: number; voided_at: string | null };

/** The final result written when the match ends. In a Test the totals cover both innings of a side; null for a side that never batted. */
export type ResultUpdate = {
  status: 'completed';
  completed_at: string;
  team_a_runs: number | null;
  team_a_wickets: number | null;
  team_a_balls: number | null;
  team_b_runs: number | null;
  team_b_wickets: number | null;
  team_b_balls: number | null;
  winner_side: Side | null;
  result_type: ResultType;
  result_margin: number | null;
  result_summary: string;
};
