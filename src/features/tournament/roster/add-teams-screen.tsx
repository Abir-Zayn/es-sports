import { useLocalSearchParams, useRouter } from 'expo-router';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import Plus from 'lucide-react-native/icons/plus';
import Search from 'lucide-react-native/icons/search';
import Shield from 'lucide-react-native/icons/shield';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIconTile, Button, ErrorSnackbar, Text } from '@/components/ui';
import { searchPlayers, suggestPlayers } from '@/features/match/server/search-players';
import { isUuid } from '@/features/scoring/data/uuid';
import { useLastShown } from '@/lib/use-last-shown';
import { dp, radius, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import { ActionSheet } from './components/action-sheet';
import { AddOwnTeamSheet } from './components/add-own-team-sheet';
import { SearchTeamsSheet } from './components/search-teams-sheet';
import { ConfirmSheet } from './components/confirm-sheet';
import { DetailsSection } from './components/details-section';
import { SquadAlertsSection } from './components/squad-alerts-section';
import { StaffSection } from './components/staff-section';
import { TeamSheet, type TeamSheetValues } from './components/team-sheet';
import { teamActions } from './components/team-actions';
import { TeamsSection } from './components/teams-section';
import { UserSearchSheet } from './components/user-search-sheet';
import { capabilitiesOf, roleIn, serverCapabilities } from './permissions';
import { repoFor } from './roster-source';
import { parseSetup, type SetupParams } from './setup';
import { ownerInviteMessage, shareText } from './share-invite';
import type { RosterTeam } from './types';
import { rosterErrorText, useMe, useRoster } from './use-roster';
import { useRosterActions } from './use-roster-actions';

type OpenSheet = { kind: 'add' } | { kind: 'team'; team: RosterTeam } | { kind: 'moderator' } | { kind: 'create-team' } | { kind: 'add-own' } | { kind: 'search' } | { kind: 'team-owner'; team: RosterTeam } | { kind: 'team-photos'; team: RosterTeam } | { kind: 'disband'; team: RosterTeam } | { kind: 'eliminate'; team: RosterTeam } | { kind: 'lock' } | null;

/** Staff, teams and registration of the tournament being set up. What each person may change depends on their role. */
export function AddTeamsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<SetupParams>();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const me = useMe();
  // A published tournament is named by its id. Before that, one is set up per account.
  const tournamentId = params.tournamentId && isUuid(params.tournamentId) ? params.tournamentId : `draft:${me.id}`;
  const repo = repoFor(tournamentId);
  const roster = useRoster(tournamentId, me, parseSetup(params), repo);
  const actions = useRosterActions(tournamentId, me.id, repo);
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const { busy, inviteModerator, inviteOwner, createTeam, disband, eliminate, lock, updateTeamImages } = actions;

  function open(next: OpenSheet) {
    actions.reset();
    setSheet(next);
  }
  const close = () => setSheet(null);
  const menuTeam = useLastShown(sheet?.kind === 'team' ? sheet.team : null);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/tournament/create'));
  const viewSquad = (team: RosterTeam) => router.push({ pathname: '/tournament/squad', params: { tournamentId, teamId: team.id } });

  const data = roster.data;
  const role = data ? roleIn(data, me.id) : null;
  const caps = data?.server ? serverCapabilities(capabilitiesOf(role)) : capabilitiesOf(role);
  const subtitle = data?.tournamentName ?? params.name;
  // A moderator search leaves out current staff. An owner search leaves out only yourself and that team's own owner or
  // waiting invitee: someone who owns or played for another team can still own this one.
  const staffIds = data ? data.staff.filter((m) => m.status !== 'declined').map((m) => m.user.id) : [];
  const ownerIds = sheet?.kind === 'team-owner' ? [me.id] : [];
  // A new team is created first, then gets its photos as an edit, so a failed upload is retried without a second team.
  function saveTeam({ short, ...photos }: TeamSheetValues) {
    if (sheet?.kind === 'team-photos') { updateTeamImages.mutate({ teamId: sheet.team.id, photos }, { onSuccess: close }); return; }
    createTeam.mutate({ name: photos.name ?? '', short }, {
      onSuccess: (next) => {
        const created = next.teams.find((t) => t.name.toLowerCase() === photos.name?.trim().toLowerCase());
        if (!created || (!photos.logoUri && !photos.coverUri)) { close(); return; }
        setSheet({ kind: 'team-photos', team: created });
        updateTeamImages.mutate({ teamId: created.id, photos: { logoUri: photos.logoUri, coverUri: photos.coverUri } }, { onSuccess: close });
      },
    });
  }
  const shareInvite = (team: RosterTeam) =>
    void shareText(ownerInviteMessage({ fromName: me.name, teamName: team.name, tournamentName: data?.tournamentName ?? '' }));

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <AppIconTile icon={ChevronLeft} size={sizes.iconButton} borderRadius={radius.pill} backgroundColor={colors.surface} elevated accessibilityLabel="Back" onPress={goBack} />
        <View style={styles.titles}>
          <Text accessibilityRole="header" style={styles.title}>
            Teams & staff
          </Text>
          {subtitle ? <Text muted numberOfLines={1} style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
      </View>
      {roster.isPending ? (
        <ActivityIndicator color={colors.link} accessibilityLabel="Loading teams" style={styles.status} />
      ) : roster.isError || !data ? (
        <View style={styles.failed}>
          <Text muted>Could not load the teams.</Text>
          <Button label="Try again" variant="secondary" onPress={() => void roster.refetch()} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}>
          <ErrorSnackbar message={actions.inlineError || (sheet === null && (inviteOwner.error || inviteModerator.error)) ? rosterErrorText(actions.inlineError ?? inviteOwner.error ?? inviteModerator.error) : null} />
          <TeamsSection roster={data} caps={caps} onOpen={viewSquad} onMore={(team) => open({ kind: 'team', team })} />
          {caps.seeSquadAlerts && data.locked ? <SquadAlertsSection events={data.audit} /> : null}
          <DetailsSection
            roster={data}
            caps={caps}
            busy={busy}
            error={actions.registrationError ? rosterErrorText(actions.registrationError) : null}
            onSchedule={() => router.push(data.server ? { pathname: '/tournament/schedule', params: { tournamentId } } : '/tournament/schedule')}
            onSetDeadline={(deadline) => actions.setDeadline.mutate(deadline)}
            onClose={() => actions.closeRegistration.mutate()}
            onReopen={() => actions.reopenRegistration.mutate()}
            onLock={() => open({ kind: 'lock' })}
          />
          <StaffSection
            roster={data}
            meId={me.id}
            caps={caps}
            busy={busy}
            onInvite={() => open({ kind: 'moderator' })}
            onRemove={(member) => actions.removeModerator.mutate(member.user.id)}
            onReinvite={(member) => inviteModerator.mutate(member.user)}
          />
        </ScrollView>
      )}
      {data && caps.manageTeams && data.teams.length < data.maxTeams ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
          {/* A draft has no server teams to search, so it goes straight to making one. */}
          <Button label="Add team" disabled={busy} onPress={() => open({ kind: data.server ? 'add' : 'create-team' })} />
        </View>
      ) : null}

      <ActionSheet visible={sheet?.kind === 'add'} title="Add team" onClose={close} actions={[
        { icon: Search, label: 'Search teams', onPress: () => open({ kind: 'search' }) },
        { icon: Shield, label: 'Add my team', onPress: () => open({ kind: 'add-own' }) },
        { icon: Plus, label: 'Create new team', onPress: () => open({ kind: 'create-team' }) },
      ]} />
      <ActionSheet visible={sheet?.kind === 'team'} title={menuTeam?.name ?? ''} onClose={close} actions={menuTeam ? teamActions(menuTeam, caps, {
        onEdit: (team) => open({ kind: 'team-photos', team }),
        onInviteOwner: (team) => open({ kind: 'team-owner', team }),
        onReinviteOwner: (team) => { close(); if (team.owner) inviteOwner.mutate({ teamId: team.id, user: team.owner.user }); },
        onShareInvite: (team) => { close(); shareInvite(team); },
        onCancelInvite: (team) => { close(); actions.cancelOwner.mutate(team.id); },
        // Eliminating notifies the team's owner, so it is confirmed; bringing a team back is not.
        onToggleEliminated: (team) => { if (!team.eliminated) open({ kind: 'eliminate', team }); else { close(); eliminate.mutate({ teamId: team.id, eliminated: false }); } },
        onRemove: (team) => open({ kind: 'disband', team }),
      }) : []} />
      <UserSearchSheet
        visible={sheet?.kind === 'moderator' || sheet?.kind === 'team-owner'}
        title={sheet?.kind === 'team-owner' ? `Owner for ${sheet.team.name}` : 'Invite moderator'}
        hint={
          sheet?.kind === 'team-owner'
            ? 'The owner runs the team: they invite the players and pick one team moderator.'
            : 'A moderator helps you add teams and invite team owners.'
        }
        excludeIds={sheet?.kind === 'team-owner' ? ownerIds : staffIds}
        search={searchPlayers}
        suggest={sheet?.kind === 'team-owner' ? suggestPlayers : undefined}
        inviting={inviteModerator.isPending || inviteOwner.isPending}
        error={inviteModerator.isError || inviteOwner.isError ? rosterErrorText(inviteModerator.error ?? inviteOwner.error) : null}
        onInvite={(user) => {
          if (sheet?.kind === 'team-owner') inviteOwner.mutate({ teamId: sheet.team.id, user }, { onSuccess: close });
          else inviteModerator.mutate(user, { onSuccess: close });
        }}
        onClose={close}
      />
      <AddOwnTeamSheet
        visible={sheet?.kind === 'add-own'}
        tournamentId={tournamentId}
        userId={me.id}
        takenIds={data?.teams.map((t) => t.id) ?? []}
        onCreateTeam={() => { close(); router.push('/team/create'); }}
        onClose={close}
      />
      <SearchTeamsSheet visible={sheet?.kind === 'search'} tournamentId={tournamentId} userId={me.id}
        takenIds={data?.teams.map((t) => t.id) ?? []} maxTeams={data?.maxTeams ?? 0} onClose={close} />
      <TeamSheet
        team={sheet?.kind === 'create-team' ? 'new' : sheet?.kind === 'team-photos' ? sheet.team : null}
        saving={createTeam.isPending || updateTeamImages.isPending}
        error={createTeam.isError || updateTeamImages.isError ? rosterErrorText(createTeam.error ?? updateTeamImages.error) : null}
        onSave={saveTeam}
        onClose={close}
      />
      <ConfirmSheet
        visible={sheet?.kind === 'disband'}
        title="Remove team?"
        message={
          sheet?.kind !== 'disband'
            ? ''
            : data?.server
              ? `${sheet.team.name} will leave the tournament and any owner request still waiting is cancelled. The team itself stays with its owner; a team made here with no owner yet is deleted.`
              : `${sheet.team.name} will be removed from the tournament, along with its owner and players. This cannot be undone.`
        }
        confirmLabel="Remove team"
        busy={disband.isPending}
        error={disband.isError ? rosterErrorText(disband.error) : null}
        onConfirm={() => sheet?.kind === 'disband' && disband.mutate(sheet.team.id, { onSuccess: close })}
        onClose={close}
      />
      <ConfirmSheet
        visible={sheet?.kind === 'eliminate'}
        title="Eliminate team?"
        message={sheet?.kind === 'eliminate' ? `${sheet.team.name} is knocked out of the tournament. Its results and squad stay visible, and you can bring it back later.` : ''}
        confirmLabel="Eliminate team"
        busy={eliminate.isPending}
        error={eliminate.isError ? rosterErrorText(eliminate.error) : null}
        onConfirm={() => sheet?.kind === 'eliminate' && eliminate.mutate({ teamId: sheet.team.id, eliminated: true }, { onSuccess: close })}
        onClose={close}
      />
      <ConfirmSheet
        visible={sheet?.kind === 'lock'}
        title="Lock all rosters?"
        message="Registration ends for every team. After this, each squad change needs a reason and alerts you and your moderators. This cannot be undone."
        confirmLabel="Lock rosters"
        busy={lock.isPending}
        error={lock.isError ? rosterErrorText(lock.error) : null}
        onConfirm={() => lock.mutate(undefined, { onSuccess: close })}
        onClose={close}
      />
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: sizes.gutter, paddingVertical: spacing.md },
    titles: { flex: 1, minWidth: 0 },
    title: typography.headlineLg,
    subtitle: typography.bodySm,
    content: { paddingHorizontal: sizes.gutter, paddingTop: spacing.sm, gap: spacing.xxl, maxWidth: dp(600), width: '100%', alignSelf: 'center' },
    footer: { paddingHorizontal: sizes.gutter, paddingTop: spacing.md, maxWidth: dp(600), width: '100%', alignSelf: 'center' },
    status: { paddingVertical: spacing.xxl },
    failed: { alignItems: 'center', gap: spacing.md, padding: spacing.xl },
    error: { color: colors.dangerSoftText },
  });
