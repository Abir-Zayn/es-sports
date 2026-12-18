import { t } from '@/i18n';
import { traceApi } from '@/lib/api-log';
import { supabase } from '@/lib/supabase';

export type PlayerInviteScope = 'tournament_squad' | 'friendly_match' | 'test_match';
export type PlayerInviteStatus = 'pending' | 'claimed' | 'revoked' | 'expired';

export type CreatedPlayerInvite = {
  id: string;
  code: string;
  teamName: string;
  contextName: string;
  guestName: string;
  guestRole: string;
  expiresAt: string;
};

export type PlayerInvitePreview = {
  code: string;
  scope: PlayerInviteScope;
  inviterName: string;
  teamName: string;
  contextName: string;
  guestName: string;
  guestRole: string;
  status: PlayerInviteStatus;
  expiresAt: string;
  claimedByMe: boolean;
};

export type ClaimedPlayerInvite = {
  code: string;
  scope: PlayerInviteScope;
  teamName: string;
  contextName: string;
  guestName: string;
  guestRole: string;
  tournamentId: string | null;
  teamId: string | null;
  matchId: string | null;
};

export type PendingTeamInvite = {
  id: string;
  code: string;
  guestName: string;
  guestRole: string;
  teamName: string;
  contextName: string;
  expiresAt: string;
};

export type CreatePlayerInviteInput = {
  scope: PlayerInviteScope;
  guestName: string;
  guestRole?: string;
  guestPhone?: string;
  tournamentId?: string;
  teamId?: string;
  matchId?: string;
  matchPlayerKey?: string;
  matchSide?: 'a' | 'b';
  teamName?: string;
  contextName?: string;
};

export const pendingTournamentInvitesKey = (tournamentId: string, teamId: string) =>
  ['player-invites', 'tournament', tournamentId, teamId] as const;

export function normalizeInviteCode(raw: string): string {
  return raw.trim().replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

export function formatInviteCode(raw: string): string {
  const clean = normalizeInviteCode(raw);
  return clean.length === 8 ? `${clean.slice(0, 4)}-${clean.slice(4)}` : clean;
}

const errorCodeOf = (error: unknown): string | null =>
  typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string' ? error.code : null;

const errorMessageOf = (error: unknown): string =>
  typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string' ? error.message : '';

export function playerInviteErrorText(error: unknown): string {
  switch (errorCodeOf(error)) {
    case 'P0002':
      return t('playerInvites.err.notFound');
    case 'EI001':
      return t('playerInvites.err.expired');
    case 'EI004':
      return t('playerInvites.err.alreadyClaimed');
    case 'EI005':
      return t('playerInvites.err.ownInvite');
    case 'ET002':
      return t('playerInvites.err.alreadyInTournament');
    case '42501':
      return t('playerInvites.err.forbidden');
    case '22023':
      return errorMessageOf(error) || t('playerInvites.err.invalid');
    default:
      return t('playerInvites.err.network');
  }
}

export async function createPlayerInvite(input: CreatePlayerInviteInput): Promise<CreatedPlayerInvite> {
  const { data, error } = await traceApi('playerInvites.create', { scope: input.scope }, () =>
    supabase.rpc('create_player_invite', {
      p_scope: input.scope,
      p_guest_name: input.guestName.trim(),
      p_guest_role: input.guestRole?.trim() || 'Batter',
      ...(input.guestPhone?.trim() ? { p_guest_phone: input.guestPhone.trim() } : {}),
      ...(input.tournamentId ? { p_tournament_id: input.tournamentId } : {}),
      ...(input.teamId ? { p_team_id: input.teamId } : {}),
      ...(input.matchId ? { p_match_id: input.matchId } : {}),
      ...(input.matchPlayerKey ? { p_match_player_key: input.matchPlayerKey } : {}),
      ...(input.matchSide ? { p_match_side: input.matchSide } : {}),
      ...(input.teamName ? { p_team_name: input.teamName.trim() } : {}),
      ...(input.contextName ? { p_context_name: input.contextName.trim() } : {}),
    }),
  );
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error(t('playerInvites.err.network'));
  return {
    id: row.id,
    code: row.code,
    teamName: row.team_name,
    contextName: row.context_name,
    guestName: row.guest_name,
    guestRole: row.guest_role,
    expiresAt: row.expires_at,
  };
}

export async function previewPlayerInvite(rawCode: string): Promise<PlayerInvitePreview | null> {
  const code = normalizeInviteCode(rawCode);
  if (code.length < 4) return null;
  const { data, error } = await traceApi('playerInvites.preview', { code }, () =>
    supabase.rpc('preview_player_invite', { p_code: code }),
  );
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return null;
  return {
    code: row.code,
    scope: row.scope as PlayerInviteScope,
    inviterName: row.inviter_name,
    teamName: row.team_name,
    contextName: row.context_name,
    guestName: row.guest_name,
    guestRole: row.guest_role,
    status: row.status as PlayerInviteStatus,
    expiresAt: row.expires_at,
    claimedByMe: row.claimed_by_me,
  };
}

export async function claimPlayerInvite(rawCode: string): Promise<ClaimedPlayerInvite> {
  const code = normalizeInviteCode(rawCode);
  const { data, error } = await traceApi('playerInvites.claim', { code }, () =>
    supabase.rpc('claim_player_invite', { p_code: code }),
  );
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error(t('playerInvites.err.notFound'));
  return {
    code: row.code,
    scope: row.scope as PlayerInviteScope,
    teamName: row.team_name,
    contextName: row.context_name,
    guestName: row.guest_name,
    guestRole: row.guest_role,
    tournamentId: row.tournament_id,
    teamId: row.team_id,
    matchId: row.match_id,
  };
}

export async function revokePlayerInvite(id: string): Promise<void> {
  const { error } = await traceApi('playerInvites.revoke', { id }, () =>
    supabase.rpc('revoke_player_invite', { p_id: id }),
  );
  if (error) throw error;
}

export async function fetchPendingTournamentInvites(tournamentId: string, teamId: string): Promise<PendingTeamInvite[]> {
  const { data, error } = await traceApi('playerInvites.listTournament', { tournamentId, teamId }, () =>
    supabase
      .from('player_invites')
      .select('id, code, guest_name, guest_role, team_name, context_name, expires_at')
      .eq('scope', 'tournament_squad')
      .eq('tournament_id', tournamentId)
      .eq('team_id', teamId)
      .eq('status', 'pending')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false }),
  );
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id,
    code: row.code,
    guestName: row.guest_name,
    guestRole: row.guest_role,
    teamName: row.team_name,
    contextName: row.context_name,
    expiresAt: row.expires_at,
  }));
}
