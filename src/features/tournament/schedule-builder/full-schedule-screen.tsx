import { useLocalSearchParams, useRouter } from 'expo-router';
import Check from 'lucide-react-native/icons/check';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import Pencil from 'lucide-react-native/icons/pencil';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIconTile, Button, Text } from '@/components/ui';
import { isUuid } from '@/features/scoring/data/uuid';
import { radius, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import { capabilitiesOf, roleIn } from '../roster/permissions';
import { repoFor } from '../roster/roster-source';
import { useMe, useRoster } from '../roster/use-roster';
import { EditMatchSheet } from './components/edit-match-sheet';
import { ScheduleOverview } from './components/schedule-overview';
import type { ScheduleSetup } from './schedule-builder';
import { useSetup } from './schedule-builder-screen';
import { tournamentDays } from './slots';
import type { ScheduledMatch, ScheduleTeam } from './types';
import { useScheduleBuilder } from './use-schedule-builder';

/**
 * The whole schedule on its own page, by day or by group, including the matches being drawn before they are
 * published. The owner taps Edit, then a match, to change its day or time.
 */
export function FullScheduleScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const me = useMe();
  const params = useLocalSearchParams<{ tournamentId?: string }>();
  const tournamentId = params.tournamentId && isUuid(params.tournamentId) ? params.tournamentId : `draft:${me.id}`;
  const setup = useSetup(tournamentId, me.id);
  const roster = useRoster(tournamentId, me, undefined, repoFor(tournamentId));
  const [editMode, setEditMode] = useState(false);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/tournament/schedule'));
  const isOwner = roster.data ? capabilitiesOf(roleIn(roster.data, me.id)).manageSchedule : false;
  const ready = !setup.pending && !roster.isPending && Boolean(setup.setup);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <AppIconTile icon={ChevronLeft} size={sizes.iconButton} borderRadius={radius.pill} accessibilityLabel="Back" onPress={goBack} />
        <View style={styles.titles}>
          <Text accessibilityRole="header" style={styles.title}>Full schedule</Text>
          {setup.name ? <Text muted numberOfLines={1} style={styles.subtitle}>{setup.name}</Text> : null}
        </View>
        {isOwner && ready ? (
          <AppIconTile icon={editMode ? Check : Pencil} size={sizes.iconButton} borderRadius={radius.pill}
            backgroundColor={editMode ? colors.primary : undefined} iconColor={editMode ? colors.primaryText : undefined}
            accessibilityLabel={editMode ? 'Done editing match times' : 'Edit match times'} onPress={() => setEditMode((on) => !on)} />
        ) : null}
      </View>
      {!ready || !setup.setup ? (
        setup.failed || roster.isError ? (
          <View style={styles.message}>
            <Text muted>Could not load the schedule.</Text>
            <Button label="Try again" variant="secondary" onPress={() => { setup.retry(); void roster.refetch(); }} />
          </View>
        ) : <ActivityIndicator color={colors.link} accessibilityLabel="Loading schedule" style={styles.status} />
      ) : (
        <FullScheduleBody tournamentId={tournamentId} setup={setup.setup} bottomInset={insets.bottom}
          teams={(roster.data?.teams ?? []).map(({ id, name, short }) => ({ id, name, short }))}
          isOwner={isOwner} editMode={editMode} />
      )}
    </View>
  );
}

type BodyProps = { tournamentId: string; setup: ScheduleSetup; teams: ScheduleTeam[]; isOwner: boolean; editMode: boolean; bottomInset: number };

function FullScheduleBody({ tournamentId, setup, teams, isOwner, editMode, bottomInset }: BodyProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const days = tournamentDays(setup.startDate, setup.endDate);
  // The builder page under this one owns the unpublished edits; leaving this page keeps them.
  const builder = useScheduleBuilder({ tournamentId, teams, competition: setup.competition, overs: setup.overs, days, isOwner, plan: setup.plan, ownsEdits: false });
  const [editing, setEditing] = useState<ScheduledMatch | null>(null);
  const { saved, publish, dirty } = builder;
  const matches = builder.matches.filter((m) => !m.cancelled);

  if (saved.isPending) return <ActivityIndicator color={colors.link} accessibilityLabel="Loading schedule" style={styles.status} />;

  return (
    <>
      {isOwner && dirty ? (
        <View style={styles.banner}>
          <Text variant="caption" muted>Changes are not published yet. Teams see them once you publish.</Text>
          {builder.publishError ? <Text accessibilityRole="alert" style={{ color: colors.dangerSoftText }}>{builder.publishError}</Text> : null}
          <Button label={saved.data?.publishedAt ? 'Publish changes' : 'Publish schedule'} loading={publish.isPending}
            disabled={builder.outOfDate || matches.length === 0} onPress={() => publish.mutate()} />
        </View>
      ) : null}
      <ScheduleOverview matches={matches} venue={setup.venue ?? ''} groupIds={setup.plan?.groupIds ?? null} bottomInset={bottomInset}
        onEdit={isOwner && editMode ? setEditing : undefined} />
      <EditMatchSheet match={editing} days={days} onClose={() => setEditing(null)}
        onSave={(date, startMin) => (editing ? builder.move(editing.id, date, startMin) : Promise.resolve(null))} />
    </>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: sizes.gutter, paddingVertical: spacing.md },
    titles: { flex: 1, minWidth: 0 },
    title: typography.headlineLg,
    subtitle: typography.bodySm,
    status: { paddingVertical: spacing.xxl },
    message: { alignItems: 'center', gap: spacing.md, padding: spacing.xl },
    banner: { gap: spacing.sm, paddingHorizontal: sizes.gutter, paddingBottom: spacing.md },
  });
