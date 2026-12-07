import { formatSentLabel, isOpen } from '@/features/invitations';
import type { Json } from '@/lib/database.types';
import { gql, nodesOf, parseJsonColumn } from '@/lib/graphql';

import type { AppNotification, InviteMeta, InviteStatus, NotificationKind, NotificationRow, TeamSyncMeta } from './types';

const LIST_LIMIT = 50;

const NOTIFICATIONS = `query Notifications($limit: Int!) {
  notificationsCollection(first: $limit, orderBy: [{ created_at: DescNullsLast }]) {
    edges { node { id user_id kind title message data read_at created_at } }
  }
}`;
const LINKED_INVITATIONS = `query LinkedInvitations($ids: [UUID!]) {
  invitationsCollection(filter: { id: { in: $ids } }, first: 200) {
    edges { node { id kind status expires_at tournament_id team_id } }
  }
}`;
const MARK_READ = `mutation MarkNotificationsRead($ids: [UUID]) { mark_notifications_read(p_ids: $ids) }`;

type Collection<T> = { edges: { node: T }[] };

type LinkedInvitation = {
  id: string;
  kind: string;
  status: string;
  expires_at: string;
  tournament_id: string | null;
  team_id: string | null;
};

function asObject(value: Json): Record<string, Json | undefined> {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value;
  }
  return {};
}

function asString(value: Json | undefined): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function toInviteStatus(rawStatus: string | undefined, linked: LinkedInvitation | undefined, now: number): InviteStatus {
  if (linked) {
    if (linked.status === 'pending' && !isOpen({ status: linked.status, expiresAt: linked.expires_at }, now)) {
      return 'expired';
    }
    if (
      linked.status === 'accepted' ||
      linked.status === 'declined' ||
      linked.status === 'cancelled' ||
      linked.status === 'expired'
    ) {
      return linked.status;
    }
    return 'pending';
  }
  if (
    rawStatus === 'accepted' ||
    rawStatus === 'declined' ||
    rawStatus === 'cancelled' ||
    rawStatus === 'expired'
  ) {
    return rawStatus;
  }
  return 'pending';
}

function toNotificationKind(kind: string): NotificationKind {
  if (
    kind === 'invite' ||
    kind === 'invite_response' ||
    kind === 'system' ||
    kind === 'squad_alert' ||
    kind === 'match_update' ||
    kind === 'team_sync'
  ) {
    return kind;
  }
  return 'system';
}

export function toAppNotification(
  row: NotificationRow,
  invitationsById: Record<string, LinkedInvitation> = {},
  now = Date.now(),
): AppNotification {
  const kind = toNotificationKind(row.kind);
  const data = asObject(row.data);
  const invitationId = asString(data.invitation_id);
  const tournamentId = asString(data.tournament_id);
  const teamId = asString(data.team_id) ?? null;
  const rawStatus = asString(data.status);

  let invite: InviteMeta | undefined;
  if (kind === 'invite' || kind === 'invite_response') {
    const linked = invitationId ? invitationsById[invitationId] : undefined;
    const resolvedTeamId = linked ? linked.team_id : teamId;
    const invitationKind =
      linked?.kind === 'team_player' || asString(data.invite_kind) === 'team_player' ? 'player-squad'
        : linked?.kind === 'team_entry' || asString(data.invite_kind) === 'team_entry' ? 'team-entry'
        : linked?.kind === 'team_owner' || resolvedTeamId ? 'team-owner' : 'tournament-moderator';
    invite = {
      invitationId: invitationId ?? row.id,
      invitationKind,
      tournamentId: linked?.tournament_id ?? tournamentId ?? undefined,
      teamId: resolvedTeamId,
      status: toInviteStatus(rawStatus, linked, now),
    };
  }

  const matchId = asString(data.match_id);
  const scorerAssignment = kind === 'system' && asString(data.type) === 'scorer_assigned' && matchId ? { matchId } : undefined;
  const syncId = asString(data.sync_id);
  const syncStatus = asString(data.status);
  const teamSync: TeamSyncMeta | undefined = kind === 'team_sync' && syncId ? {
    syncId, teamId,
    status: syncStatus === 'accepted' || syncStatus === 'declined' || syncStatus === 'expired' ? syncStatus : 'pending',
  } : undefined;

  return {
    id: row.id,
    kind,
    title: row.title,
    message: row.message,
    sentLabel: formatSentLabel(row.created_at, now),
    isRead: row.read_at !== null,
    meta: { ...(invite ? { invite } : {}), ...(scorerAssignment ? { scorerAssignment } : {}), ...(teamSync ? { teamSync } : {}) },
  };
}

/** Fetches the signed-in user's notifications from Supabase, newest first, and reconciles open invite states. */
export async function fetchNotifications(now = Date.now()): Promise<AppNotification[]> {
  const data = await gql<{ notificationsCollection: Collection<NotificationRow> }>(NOTIFICATIONS, { limit: LIST_LIMIT });
  const rows = nodesOf(data.notificationsCollection).map((row) => ({ ...row, data: parseJsonColumn<Json>(row.data, {}) }));
  if (rows.length === 0) return [];

  const invitationIds = [
    ...new Set(
      rows.flatMap((row) => {
        if (row.kind !== 'invite') return [];
        const id = asString(asObject(row.data).invitation_id);
        return id ? [id] : [];
      }),
    ),
  ];

  let invitationsById: Record<string, LinkedInvitation> = {};
  if (invitationIds.length > 0) {
    try {
      const linked = await gql<{ invitationsCollection: Collection<LinkedInvitation> }>(LINKED_INVITATIONS, { ids: invitationIds });
      invitationsById = Object.fromEntries(nodesOf(linked.invitationsCollection).map((inv) => [inv.id, inv]));
    } catch {
      // Fall back to notification JSON payload if invitations lookup is unavailable.
    }
  }

  return rows.map((row) => toAppNotification(row, invitationsById, now));
}

/** Marks the given notification ids read, or all unread notifications when `ids` is omitted/null. */
export async function markNotificationsRead(ids?: string[] | null): Promise<void> {
  await gql(MARK_READ, { ids: ids && ids.length > 0 ? ids : null });
}

