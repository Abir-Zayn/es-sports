import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { supabase } from '@/lib/supabase';

import type { TournamentStream } from '../types';
import { fetchStream, fetchStreamAdmin, streamAdminKey, streamKey, toStream } from './stream-repository';

// A fresh channel name per subscription: Supabase reuses a channel by name, and one already subscribed rejects new listeners.
let opened = 0;

/**
 * The tournament's stream for viewers, kept live: when the owner saves links or turns Go Live on or off, the
 * Realtime change lands here within a second or two, without a refresh. Null id or no stream gives null.
 */
export function useTournamentStream(tournamentId: string | null | undefined) {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: streamKey(tournamentId ?? ''),
    queryFn: () => fetchStream(tournamentId ?? ''),
    enabled: Boolean(tournamentId),
  });

  useEffect(() => {
    if (!tournamentId || typeof supabase.channel !== 'function') return;
    opened += 1;
    const channel = supabase.channel(`tournament-stream:${tournamentId}:${opened}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'tournament_streams', filter: `tournament_id=eq.${tournamentId}` },
        (payload) => {
          const row = payload.eventType === 'DELETE' ? null : (payload.new as Parameters<typeof toStream>[0]);
          client.setQueryData<TournamentStream | null>(streamKey(tournamentId), row ? toStream(row) : null);
        })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [client, tournamentId]);

  return query;
}

/** Owner or scorer view with the overlay token. Disabled until both ids it needs are known. */
export function useTournamentStreamAdmin(tournamentId: string | null | undefined, matchId?: string | null, enabled = true) {
  return useQuery({
    queryKey: streamAdminKey(tournamentId ?? '', matchId),
    queryFn: () => fetchStreamAdmin(tournamentId ?? '', matchId),
    enabled: enabled && Boolean(tournamentId),
    retry: false,
  });
}
