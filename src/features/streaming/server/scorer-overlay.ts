// The scorer's side of the public overlay: find the overlay token of the match's tournament, tell the overlay page
// to refetch after each synced ball, and save the graphics and settings the scorer picks.
import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';

import { traceFlow } from '@/lib/api-log';
import { supabase } from '@/lib/supabase';

import type { OverlayState, TournamentStreamAdmin } from '../types';
import { broadcastOverlayRefresh, fetchStreamAdmin, saveOverlayState } from './stream-repository';

export type ScorerOverlay = { tournamentId: string; admin: TournamentStreamAdmin } | null;

/** Null for a friendly, a tournament without streaming, or a match this account may not score. */
export async function fetchScorerOverlay(matchId: string): Promise<ScorerOverlay> {
  const { data, error } = await supabase.from('matches').select('tournament_id').eq('id', matchId).maybeSingle();
  if (error) throw error;
  const tournamentId = data?.tournament_id ?? null;
  if (!tournamentId) return null;
  const admin = await fetchStreamAdmin(tournamentId, matchId);
  return admin ? { tournamentId, admin } : null;
}

export const scorerOverlayKey = (matchId: string) => ['scorer-overlay', matchId] as const;

/** The overlay link and settings for the scoring screen. */
export function useScorerOverlay(matchId: string) {
  return useQuery({ queryKey: scorerOverlayKey(matchId), queryFn: () => fetchScorerOverlay(matchId), enabled: matchId.length > 0, retry: false });
}

// shortcut: a token is reused for a minute, so a rotation reaches the push channel up to a minute late (the page
// still polls). Read it per broadcast if owners rotate during play.
const TOKEN_TTL_MS = 60_000;
const tokens = new Map<string, { at: number; token: Promise<string | null> }>();

function tokenFor(matchId: string): Promise<string | null> {
  const hit = tokens.get(matchId);
  if (hit && Date.now() - hit.at < TOKEN_TTL_MS) return hit.token;
  const token = fetchScorerOverlay(matchId).then((overlay) => overlay?.admin.overlayToken ?? null, () => {
    tokens.delete(matchId);
    return null;
  });
  tokens.set(matchId, { at: Date.now(), token });
  return token;
}

export function resetOverlayTokens() { tokens.clear(); }

/**
 * Once the outbox has sent everything (pending drops to 0), tells the overlay page to refetch the score. Plain
 * effect, no query client, so it runs inside the scorer provider anywhere. Never throws into scoring.
 */
export function useOverlayBroadcast(matchId: string, pending: number) {
  const previous = useRef(pending);
  useEffect(() => {
    const was = previous.current;
    previous.current = pending;
    if (!(was > 0 && pending === 0) || !matchId) return;
    void tokenFor(matchId).then((token) => (token ? broadcastOverlayRefresh(token) : false))
      .catch((error: unknown) => traceFlow('overlay.broadcast failed', { message: String(error) }));
  }, [matchId, pending]);
}

const SAVE_DELAY_MS = 300;

/**
 * Saves overlay changes for a linked match: quick taps are merged into one write, then the overlay page is told
 * to refetch. `onError` gets the failed call's error. A no-op until the overlay is linked.
 */
export function useOverlayPublisher(matchId: string, overlay: ScorerOverlay, onError: (error: unknown) => void) {
  const pending = useRef<Partial<OverlayState>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const target = useRef(overlay);
  const errorRef = useRef(onError);
  useEffect(() => {
    target.current = overlay;
    errorRef.current = onError;
  });

  const flush = useCallback(() => {
    timer.current = undefined;
    const linked = target.current;
    const patch = pending.current;
    pending.current = {};
    if (!linked || Object.keys(patch).length === 0) return;
    saveOverlayState(linked.tournamentId, matchId, patch)
      .then(() => broadcastOverlayRefresh(linked.admin.overlayToken))
      .catch((error: unknown) => errorRef.current(error));
  }, [matchId]);

  useEffect(() => () => {
    if (timer.current) { clearTimeout(timer.current); flush(); }
  }, [flush]);

  return useCallback((patch: Partial<OverlayState>) => {
    if (!target.current) return;
    pending.current = { ...pending.current, ...patch };
    if (!timer.current) timer.current = setTimeout(flush, SAVE_DELAY_MS);
  }, [flush]);
}
