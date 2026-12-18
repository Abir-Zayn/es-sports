import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIconTile, Button, Card, ErrorSnackbar, Text } from '@/components/ui';
import { useAuth } from '@/features/auth';
import { InviteShareSheet, playerInviteErrorText, type InviteSharePayload } from '@/features/invitations';
import { searchPlayers, suggestPlayers } from '@/features/match/server/search-players';
import { useTranslation } from '@/i18n';
import { dp, radius, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import { tournamentErrorText } from '../../data/tournament-errors';
import { UserSearchSheet } from '../../roster/components/user-search-sheet';
import { AddGuestSheet } from '../components/add-guest-sheet';
import { CandidateRow } from './candidate-row';
import { PendingInvitesCard } from './pending-invites-card';
import { canEditSquad, fetchServerSquad, serverSquadKey, squadSaveProblem, type ServerSquad } from './squad-server';
import { useServerSquadActions } from './use-server-squad-actions';

type Props = { tournamentId: string; teamId: string };

const sameIds = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((id) => b.includes(id));

/** A team's registered squad in a published tournament. The team owner or an admin picks it from the members. */
export function ServerSquadScreen({ tournamentId, teamId }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const meId = useAuth().session?.user.id ?? '';
  const squad = useQuery({
    queryKey: serverSquadKey(tournamentId, teamId),
    queryFn: () => fetchServerSquad(tournamentId, teamId, meId),
    enabled: Boolean(meId),
  });
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'));
  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <AppIconTile icon={ChevronLeft} size={sizes.iconButton} borderRadius={radius.pill} accessibilityLabel="Back" onPress={goBack} />
        <View style={styles.titles}>
          <Text accessibilityRole="header" style={styles.title} numberOfLines={1}>{squad.data?.teamName ?? 'Squad'}</Text>
          {squad.data ? <Text muted numberOfLines={1} style={styles.subtitle}>{squad.data.tournamentName}</Text> : null}
        </View>
      </View>
      {squad.isPending ? (
        <ActivityIndicator color={colors.link} accessibilityLabel="Loading squad" style={styles.status} />
      ) : squad.isError || !squad.data ? (
        <View style={styles.failed}>
          <Text muted>{squad.isError ? tournamentErrorText(squad.error) : 'This team is no longer in the tournament.'}</Text>
          {squad.isError ? <Button label="Try again" variant="secondary" onPress={() => void squad.refetch()} /> : null}
        </View>
      ) : (
        <SquadPicker squad={squad.data} tournamentId={tournamentId} teamId={teamId} meId={meId} />
      )}
    </View>
  );
}

function SquadPicker({ squad, tournamentId, teamId, meId }: { squad: ServerSquad; tournamentId: string; teamId: string; meId: string }) {
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const inviterName = squad.candidates.find((c) => c.profileId === meId)?.name ?? '';
  const [draft, setDraft] = useState<string[] | null>(null);
  const selected = draft ?? squad.selectedIds;
  const editable = canEditSquad(squad.myRole, squad.isOrganiser);
  const [finding, setFinding] = useState(false);
  const [quickAdding, setQuickAdding] = useState(false);
  const [shareInvite, setShareInvite] = useState<InviteSharePayload | null>(null);
  const dirty = draft !== null && !sameIds(draft, squad.selectedIds);
  const problem = squadSaveProblem(squad, selected);
  const { pendingInvites, save, add, quickInvite, revoke } = useServerSquadActions({
    tournamentId,
    teamId,
    editable,
    onSaved: () => setDraft(null),
    onAddedPlayers: (ids) => {
      setDraft((cur) => (cur ? [...cur, ...ids.filter((id) => !cur.includes(id))] : null));
      setFinding(false);
    },
    onInvited: (created) => {
      setQuickAdding(false);
      setShareInvite({
        code: created.code, inviterName, guestName: created.guestName,
        teamName: created.teamName, contextName: created.contextName,
      });
    },
  });
  const toggle = (id: string) => {
    save.reset();
    setDraft(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);
  };
  const short = Math.max(0, squad.minSquad - selected.length);
  const pastDeadline = Boolean(squad.registrationDeadline) && squad.registrationDeadline < new Date().toISOString().slice(0, 10);
  const full = selected.length >= squad.maxSquad;
  const squadMembers = squad.candidates.filter((candidate) => selected.includes(candidate.profileId));

  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}>
      <Card style={styles.summary}>
        <Text style={styles.count}>{`${selected.length}/${squad.maxSquad} players`}</Text>
        <Text variant="caption" muted>
          {short > 0 ? `Needs ${short} more to reach the minimum of ${squad.minSquad}.` : `At least ${squad.minSquad} players: ready.`}
        </Text>
        {editable && pastDeadline ? <Text variant="caption" muted>Registration has closed. Changes still save, and the organisers are told.</Text> : null}
        {editable ? null : <Text variant="caption" muted>Only the team owner or an admin can change the squad.</Text>}
      </Card>
      {editable ? (
        <View style={styles.addRow}>
          {squad.isOrganiser ? (
            <View style={styles.flex}>
              <Button label="Add players" disabled={full || save.isPending} onPress={() => { add.reset(); setFinding(true); }} />
            </View>
          ) : null}
          <View style={styles.flex}>
            <Button
              label={t('playerInvites.quickAdd')}
              variant={squad.isOrganiser ? 'secondary' : 'primary'}
              disabled={full || save.isPending}
              onPress={() => { quickInvite.reset(); setQuickAdding(true); }}
            />
          </View>
        </View>
      ) : null}
      {squadMembers.length === 0 ? (
        <Text muted>{squad.isOrganiser ? 'No players in the squad yet. Add players above.' : 'No players in the squad yet.'}</Text>
      ) : (
        <Card padding="none" style={styles.list}>
          {squadMembers.map((candidate) => (
            <CandidateRow
              key={candidate.profileId}
              candidate={candidate}
              inSquad
              disabled={!editable || save.isPending}
              showAction={editable}
              onToggle={() => toggle(candidate.profileId)}
            />
          ))}
        </Card>
      )}
      {editable ? (
        <PendingInvitesCard
          invites={pendingInvites.data ?? []}
          revokingId={revoke.isPending ? (revoke.variables ?? null) : null}
          onShare={(inv) => setShareInvite({ code: inv.code, inviterName, guestName: inv.guestName, teamName: inv.teamName, contextName: inv.contextName })}
          onRevoke={(inv) => revoke.mutate(inv.id)}
        />
      ) : null}
      {problem && dirty ? <Text accessibilityRole="alert" style={styles.error}>{problem}</Text> : null}
      <ErrorSnackbar message={save.isError ? tournamentErrorText(save.error) : revoke.isError ? playerInviteErrorText(revoke.error) : null} />
      {editable ? (
        <View style={styles.actions}>
          <Button label="Save squad" loading={save.isPending} disabled={!dirty || Boolean(problem)} onPress={() => save.mutate(selected)} />
          {dirty ? <Button label="Undo changes" variant="secondary" disabled={save.isPending} onPress={() => { save.reset(); setDraft(null); }} /> : null}
        </View>
      ) : null}
      <UserSearchSheet
        visible={finding}
        title={`Add players to ${squad.teamName}`}
        hint="They join the team and its squad straight away."
        actionLabel="Add"
        excludeIds={selected}
        bookedBy={squad.bookedBy}
        maxSelect={Math.max(0, squad.maxSquad - selected.length)}
        search={searchPlayers}
        suggest={suggestPlayers}
        inviting={add.isPending}
        error={add.isError ? tournamentErrorText(add.error) : null}
        onInviteMany={(users) => add.mutate(users.map((u) => u.id))}
        onClose={() => setFinding(false)}
      />
      <AddGuestSheet
        visible={quickAdding}
        locked={false}
        adding={quickInvite.isPending}
        error={quickInvite.isError ? playerInviteErrorText(quickInvite.error) : null}
        note={t('playerInvites.quickAddTournamentNote')}
        submitLabel={t('playerInvites.addAndInvite')}
        onAdd={(input) => quickInvite.mutate(input)}
        onClose={() => setQuickAdding(false)}
      />
      <InviteShareSheet invite={shareInvite} onClose={() => setShareInvite(null)} />
    </ScrollView>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: sizes.gutter, paddingVertical: spacing.md },
    titles: { flex: 1, minWidth: 0 },
    title: typography.headlineLg,
    subtitle: typography.bodySm,
    content: { paddingHorizontal: sizes.gutter, paddingTop: spacing.sm, gap: sizes.sectionGap, maxWidth: dp(600), width: '100%', alignSelf: 'center' },
    status: { paddingVertical: spacing.xxl },
    failed: { alignItems: 'center', gap: spacing.md, padding: spacing.xl },
    summary: { gap: spacing.sm },
    addRow: { flexDirection: 'row', gap: spacing.sm },
    flex: { flex: 1 },
    list: { paddingHorizontal: sizes.cardPaddingTight },
    count: { ...typography.headlineMd, fontVariant: ['tabular-nums'] },
    actions: { gap: spacing.sm },
    error: { color: colors.dangerSoftText },
  });
