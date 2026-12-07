import { gql } from '@/lib/graphql';
import { supabase } from '@/lib/supabase';

import { watchNotifications } from '../notifications-channel';
import { fetchNotifications, markNotificationsRead, toAppNotification } from '../notifications-repository';
import type { NotificationRow } from '../types';

const mockRemoveChannel = jest.fn();
const mockSubscribe = jest.fn();
const mockOn = jest.fn();

jest.mock('@/lib/graphql', () => ({
  ...jest.requireActual('@/lib/graphql'),
  gql: jest.fn(),
}));
jest.mock('@/lib/supabase', () => ({
  supabase: {
    channel: jest.fn(),
    removeChannel: (...args: unknown[]) => mockRemoveChannel(...args),
  },
}));

const query = jest.mocked(gql) as unknown as jest.Mock;
const channel = jest.mocked(supabase.channel) as unknown as jest.Mock;
const NOW = Date.parse('2026-11-02T12:00:00Z');
const at = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString();

const collection = (rows: unknown[]) => ({ edges: rows.map((node) => ({ node })) });

const row = (over: Partial<NotificationRow> = {}): NotificationRow => ({
  id: 'n-1',
  user_id: 'u-1',
  kind: 'invite',
  title: 'Team ownership invitation',
  message: 'You were invited to take ownership of a team.',
  data: { invitation_id: 'inv-1', tournament_id: 't-1', team_id: 'team-1', status: 'pending' },
  read_at: null,
  created_at: at(-20),
  ...over,
});

beforeEach(() => {
  query.mockReset();
  channel.mockReset();
  mockRemoveChannel.mockReset();
  mockSubscribe.mockReset();
  mockOn.mockReset();
});

describe('notifications repository', () => {
  it('maps invite and invite_response notifications and reconciles cancelled/expired invitations', async () => {
    query.mockImplementation(async (document: string) => {
      if (document.includes('notificationsCollection')) {
        return {
          notificationsCollection: collection([
            row({ id: 'n-open', data: { invitation_id: 'inv-open', tournament_id: 't-1', team_id: 'team-1', status: 'pending' } }),
            row({ id: 'n-cancelled', data: { invitation_id: 'inv-cancelled', tournament_id: 't-1', team_id: 'team-1', status: 'pending' } }),
            row({
              id: 'n-reply',
              kind: 'invite_response',
              title: 'Invitation accepted',
              message: 'Your invitation was accepted.',
              data: { invitation_id: 'inv-done', tournament_id: 't-1', team_id: 'team-1', status: 'accepted' },
              read_at: at(-5),
            }),
          ]),
        };
      }
      if (document.includes('invitationsCollection')) {
        return {
          invitationsCollection: collection([
            { id: 'inv-open', kind: 'team_owner', status: 'pending', expires_at: at(60), tournament_id: 't-1', team_id: 'team-1' },
            { id: 'inv-cancelled', kind: 'team_owner', status: 'cancelled', expires_at: at(60), tournament_id: 't-1', team_id: 'team-1' },
          ]),
        };
      }
      throw new Error(`unexpected query ${document}`);
    });

    const list = await fetchNotifications(NOW);
    expect(list).toHaveLength(3);
    expect(list[0]).toMatchObject({
      id: 'n-open',
      kind: 'invite',
      isRead: false,
      meta: { invite: { invitationId: 'inv-open', status: 'pending' } },
    });
    expect(list[1]).toMatchObject({
      id: 'n-cancelled',
      kind: 'invite',
      meta: { invite: { invitationId: 'inv-cancelled', status: 'cancelled' } },
    });
    expect(list[2]).toMatchObject({
      id: 'n-reply',
      kind: 'invite_response',
      isRead: true,
      meta: { invite: { invitationId: 'inv-done', status: 'accepted' } },
    });
  });

  it('reads the JSON payload pg_graphql sends as a string', async () => {
    query.mockResolvedValueOnce({ notificationsCollection: collection([row({ kind: 'system', data: '{"type":"scorer_assigned","match_id":"m1"}' as never })]) });
    const [item] = await fetchNotifications(NOW);
    expect(item.meta.scorerAssignment).toEqual({ matchId: 'm1' });
  });

  it('runs mark_notifications_read with the ids, or null for all', async () => {
    query.mockResolvedValue({ mark_notifications_read: '' });
    await markNotificationsRead(['n-1']);
    expect(query).toHaveBeenLastCalledWith(expect.stringContaining('mark_notifications_read'), { ids: ['n-1'] });
    await markNotificationsRead(null);
    expect(query).toHaveBeenLastCalledWith(expect.stringContaining('mark_notifications_read'), { ids: null });
  });
});

describe('watchNotifications channel', () => {
  it('shares one Realtime channel per userId and removes it when the last listener unmounts', () => {
    const fakeChannel = {
      on: (...args: unknown[]) => {
        mockOn(...args);
        return fakeChannel;
      },
      subscribe: (cb: (status: string) => void) => {
        mockSubscribe();
        cb('SUBSCRIBED');
        return fakeChannel;
      },
    };
    channel.mockReturnValue(fakeChannel);

    const stopA = watchNotifications('u-1', jest.fn());
    const stopB = watchNotifications('u-1', jest.fn());
    expect(channel).toHaveBeenCalledTimes(1);

    stopA();
    expect(mockRemoveChannel).not.toHaveBeenCalled();
    stopB();
    expect(mockRemoveChannel).toHaveBeenCalledWith(fakeChannel);
  });
});


describe('scorer assignment notices', () => {
  const row = (data: Record<string, unknown>) => ({
    id: 'n1', user_id: 'u', kind: 'system', title: 'You are the scorer', message: 'Asha chose you to score A vs B.',
    data, read_at: null, created_at: '2026-11-02T10:00:00Z',
  });

  it('carries the match id so opening the notice can open the scorer', () => {
    const item = toAppNotification(row({ type: 'scorer_assigned', match_id: 'm1' }) as never, {}, Date.parse('2026-11-02T10:05:00Z'));
    expect(item.kind).toBe('system');
    expect(item.meta.scorerAssignment).toEqual({ matchId: 'm1' });
  });

  it('is a plain notice when there is no match id', () => {
    expect(toAppNotification(row({ type: 'scorer_assigned' }) as never).meta.scorerAssignment).toBeUndefined();
  });
});
