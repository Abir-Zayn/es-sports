import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

import { supabase } from '@/lib/supabase';

const stateSchema = z.object({
  status: z.enum(['active', 'pending_deletion']),
  reactivated: z.boolean(),
  remainingDays: z.number().int().nonnegative().nullable(),
  participating: z.boolean(),
  liveMatch: z.uuid().nullable(),
  ownedTeam: z.uuid().nullable(),
  ownedTournament: z.uuid().nullable(),
});

export const durations = [7, 30, 90, null] as const;
export type Duration = typeof durations[number];
export type AccountAction = { type: 'deactivate'; days: Duration } | { type: 'delete'; confirmation: string } | { type: 'restore' };

async function withTimeout<T>(request: (signal: AbortSignal) => PromiseLike<T>, signal?: AbortSignal): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  signal?.addEventListener('abort', abort);
  const timer = setTimeout(abort, 15000);
  try {
    return await request(controller.signal);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}

export function isSessionRevokedError(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && 'code' in error && error.code === '42501');
}

export function isAccountActive(
  session: { user: { id: string } } | null | undefined,
  status: 'active' | 'pending_deletion' | undefined,
  error: unknown,
): boolean {
  if (!session || isSessionRevokedError(error)) return false;
  return status === 'active';
}

export function accountState(userId?: string) {
  return queryOptions({
    queryKey: ['account-state', userId],
    enabled: Boolean(userId),
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
    retry: false,
    queryFn: async ({ signal }) => {
      const { data, error } = await withTimeout((controller) => supabase.rpc('account_state').abortSignal(controller), signal);
      if (error) throw error;
      return stateSchema.parse(data);
    },
  });
}

export async function changeAccount(action: AccountAction) {
  const { error } = await withTimeout((signal) => supabase.rpc('change_account', {
    p_action: action.type,
    ...(action.type === 'deactivate' && action.days !== null ? { p_days: action.days } : {}),
    ...(action.type === 'delete' ? { p_confirm: action.confirmation } : {}),
  }).abortSignal(signal));
  if (error) throw error;
}
