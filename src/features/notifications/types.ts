import type { Tables } from '@/lib/database.types';

export type NotificationKind = 'invite' | 'invite_response' | 'system' | 'squad_alert' | 'match_update' | 'team_sync';
export type NotificationFilterTab = 'all' | 'invites' | 'squad_alerts' | 'match_updates';

/** The columns the app reads; `pushed_at` is server-only bookkeeping for `send-push`. */
export type NotificationRow = Omit<Tables<'notifications'>, 'pushed_at'>;

export type SquadAlertMeta = {
  tournamentId: string;
  tournamentName: string;
  teamId: string;
  teamName: string;
  playerName: string;
  action: 'removed' | 'added' | 'replaced';
  reason?: string;
  performedByName: string;
};

export type InviteStatus = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'expired';

export type InviteMeta = {
  invitationId: string;
  invitationKind: 'team-owner' | 'tournament-moderator' | 'player-squad' | 'team-entry';
  tournamentId?: string;
  tournamentName?: string;
  teamId?: string | null;
  teamName?: string;
  invitedByName?: string;
  status: InviteStatus;
};

export type MatchUpdateMeta = {
  matchId: string;
  matchLabel: string;
  headline: string;
  status: 'toss' | 'live' | 'completed';
};

/** A friendly whose scoring was handed to this account: opening the notice opens the scorer. */
export type ScorerAssignmentMeta = { matchId: string };
/** A request to add a finished tournament or friendly to a team's record, answered by the team owner. */
export type TeamSyncMeta = { syncId: string; teamId: string | null; status: 'pending' | 'accepted' | 'declined' | 'expired' };

export type AppNotification = {
  id: string;
  kind: NotificationKind;
  title: string;
  message: string;
  sentLabel: string;
  isRead: boolean;
  meta: {
    squadAlert?: SquadAlertMeta;
    invite?: InviteMeta;
    matchUpdate?: MatchUpdateMeta;
    scorerAssignment?: ScorerAssignmentMeta;
    teamSync?: TeamSyncMeta;
  };
};
