import { traceApi } from '@/lib/api-log';
import type { BallEventRow, MatchRow, PlayerRow } from '@/features/scoring/data/types';
import type { Database } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';

import type { PublicList } from '../types';

export type PublicMatchRow = Database['public']['Functions']['public_matches']['Returns'][number];

/** Scores and match lists for visitors without an account. This function is all they can read. */
export async function fetchPublicMatches(list: PublicList, signal?: AbortSignal): Promise<PublicMatchRow[]> {
  const { data, error } = await traceApi('guest.matches', { list }, () => {
    const query = supabase.rpc('public_matches', { p_list: list });
    return signal ? query.abortSignal(signal) : query;
  });
  if (error) throw error;
  return data ?? [];
}

export type PublicScorecard = { tournament_name: string | null; match: MatchRow; players: PlayerRow[]; events: BallEventRow[] };

/** A finished match with its ball log, players as names only. Null when there is no such match or it is not over. */
export async function fetchPublicScorecard(matchId: string, signal?: AbortSignal): Promise<PublicScorecard | null> {
  const { data, error } = await traceApi('guest.scorecard', { matchId }, () => {
    const query = supabase.rpc('public_scorecard', { p_match: matchId });
    return signal ? query.abortSignal(signal) : query;
  });
  if (error) throw error;
  return data as unknown as PublicScorecard | null;
}
