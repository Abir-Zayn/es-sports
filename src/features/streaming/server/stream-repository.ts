// A tournament's live stream: the links viewers watch and the overlay the scorer drives. Reads come from the
// `tournament_streams` table (any signed-in user); writes and the overlay token go through the RPCs in
// supabase/migrations/20261209130000_tournament_streaming.sql.
import { traceApi, traceFlow } from '@/lib/api-log';
import type { Json } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';

import type { OverlayState, TournamentStream, TournamentStreamAdmin } from '../types';
import { overlayChannel } from '../utils/overlay-url';

export const streamKey = (tournamentId: string) => ['tournament-stream', tournamentId] as const;
export const streamAdminKey = (tournamentId: string, matchId?: string | null) =>
  ['tournament-stream-admin', tournamentId, matchId ?? null] as const;

export const DEFAULT_OVERLAY_STATE: OverlayState = {
  color: 'blue', flashes: true, milestones: true, active_graphic: null, graphic_expires_at: null,
};

type StreamRow = {
  tournament_id: string; youtube_url: string | null; facebook_url: string | null; is_live: boolean;
  active_match_id: string | null; overlay_state: Json; updated_at: string;
};

function toOverlayState(value: unknown): OverlayState {
  const raw = value && typeof value === 'object' && !Array.isArray(value) ? (value as Partial<OverlayState>) : {};
  return { ...DEFAULT_OVERLAY_STATE, ...raw };
}

export function toStream(row: StreamRow): TournamentStream {
  return {
    tournamentId: row.tournament_id, youtubeUrl: row.youtube_url, facebookUrl: row.facebook_url, isLive: row.is_live,
    activeMatchId: row.active_match_id, overlayState: toOverlayState(row.overlay_state), updatedAt: row.updated_at,
  };
}

const COLUMNS = 'tournament_id, youtube_url, facebook_url, is_live, active_match_id, overlay_state, updated_at';

/** The stream viewers see, or null when the owner has not set one up. */
export async function fetchStream(tournamentId: string): Promise<TournamentStream | null> {
  const { data, error } = await traceApi('stream.fetch', { tournamentId }, () =>
    supabase.from('tournament_streams').select(COLUMNS).eq('tournament_id', tournamentId).maybeSingle());
  if (error) throw error;
  return data ? toStream(data) : null;
}

/** Owner, or the scorer of `matchId`: the stream with its overlay token. Null when streaming is not set up. */
export async function fetchStreamAdmin(tournamentId: string, matchId?: string | null): Promise<TournamentStreamAdmin | null> {
  const { data, error } = await traceApi('stream.admin', { tournamentId, matchId }, () =>
    supabase.rpc('get_tournament_stream_admin', { p_tournament: tournamentId, ...(matchId ? { p_match: matchId } : {}) }));
  if (error) throw error;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const row = data as StreamRow & { overlay_token: string };
  return { ...toStream(row), overlayToken: row.overlay_token };
}

export type StreamDraft = { youtubeUrl: string | null; facebookUrl: string | null; isLive: boolean };

export async function saveStream(tournamentId: string, draft: StreamDraft): Promise<TournamentStream> {
  const { data, error } = await traceApi('stream.save', { tournamentId, isLive: draft.isLive }, () =>
    supabase.rpc('upsert_tournament_stream', {
      p_tournament: tournamentId, p_youtube_url: draft.youtubeUrl, p_facebook_url: draft.facebookUrl, p_is_live: draft.isLive,
    }));
  if (error) throw error;
  return toStream(data as StreamRow);
}

export async function rotateOverlayToken(tournamentId: string): Promise<string> {
  const { data, error } = await traceApi('stream.rotate', { tournamentId }, () =>
    supabase.rpc('rotate_tournament_overlay_token', { p_tournament: tournamentId }));
  if (error) throw error;
  return data;
}

/** Saves the overlay settings (only the keys given) and makes `matchId` the match the overlay follows. */
export async function saveOverlayState(tournamentId: string, matchId: string, patch: Partial<OverlayState>): Promise<OverlayState> {
  const { data, error } = await traceApi('stream.overlay', { tournamentId, matchId }, () =>
    supabase.rpc('set_tournament_overlay_state', {
      p_tournament: tournamentId, p_active_match_id: matchId, p_overlay_state: patch as Json,
    }));
  if (error) throw error;
  return toOverlayState(data);
}

/**
 * Tells the overlay page at essportsbd.com to refetch now. Best effort: the page also polls every few seconds,
 * so a failed send only delays the update, and it never throws into scoring.
 */
export async function broadcastOverlayRefresh(token: string): Promise<boolean> {
  if (typeof supabase.channel !== 'function') return false;
  const channel = supabase.channel(overlayChannel(token));
  try {
    const result = await channel.httpSend('refresh', { at: Date.now() });
    if (!result.success) traceFlow('stream.broadcast failed', { status: result.status, error: result.error });
    return result.success;
  } catch (error) {
    traceFlow('stream.broadcast failed', { message: String((error as Error)?.message ?? error) });
    return false;
  } finally {
    void supabase.removeChannel(channel);
  }
}
