import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import Trash from 'lucide-react-native/icons/trash';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AppBadge, AppIconTile, Button, Card, InitialsAvatar, Text } from '@/components/ui';
import { formatDate } from '@/i18n';
import { initialsOf } from '@/lib/initials';
import { dp, sizes, spacing, useTheme } from '@/theme';

import { fetchMyTournaments, myTournamentsKey, RESTORE_DAYS, type MyTournament } from '../data/tournament-repository';
import { tournamentErrorText } from '../data/tournament-errors';
import { statusColors } from '../real/overview/overview-cards';
import { dateRange, overviewStatus } from '../real/overview/overview-status';
import { ConfirmSheet } from '../roster/components/confirm-sheet';
import { localDateKey, oversLabel } from './draft';
import { useTournamentTrash } from './use-tournament-trash';

/** Tournaments this account runs, from the server. `heading` sets them apart when something else is listed above. */
export function MyTournamentsSection({ userId, heading }: { userId: string; heading?: string }) {
  const router = useRouter();
  const { colors } = useTheme();
  const [deleting, setDeleting] = useState<MyTournament | null>(null);
  const { remove } = useTournamentTrash(userId);
  const close = () => { setDeleting(null); remove.reset(); };
  const mine = useQuery({ queryKey: myTournamentsKey(userId), queryFn: () => fetchMyTournaments(userId), enabled: Boolean(userId) });
  if (!userId) return null;
  return (
    <View style={styles.stack}>
      {heading ? <Text variant="heading" accessibilityRole="header">{heading}</Text> : null}
      {mine.isPending ? <ActivityIndicator color={colors.link} accessibilityLabel="Loading your tournaments" /> : null}
      {mine.isError ? (
        <Card padding="tight" style={styles.stack}>
          <Text muted>Could not load your tournaments.</Text>
          <Button label="Try again" variant="secondary" onPress={() => void mine.refetch()} />
        </Card>
      ) : null}
      {mine.isSuccess && mine.data.length === 0 ? (
        <Card padding="tight" style={styles.details}>
          <Text variant="headlineMd">No tournaments yet</Text>
          <Text muted>Tournaments you organise or moderate will appear here.</Text>
        </Card>
      ) : null}
      {(mine.data ?? []).map((tournament) => (
        <TournamentRow
          key={tournament.id}
          tournament={tournament}
          onPress={() => router.push({ pathname: '/tournament/[id]', params: { id: tournament.id } })}
          onDelete={() => { remove.reset(); setDeleting(tournament); }}
        />
      ))}
      <ConfirmSheet
        visible={deleting !== null}
        title="Delete tournament?"
        message={deleting ? `${deleting.name} is hidden from everyone and moved to Recently deleted in your Profile. You can restore it for ${RESTORE_DAYS} days; after that it is deleted for good.` : ''}
        confirmLabel="Delete tournament"
        busy={remove.isPending}
        error={remove.isError ? tournamentErrorText(remove.error) : null}
        onConfirm={() => deleting && remove.mutate(deleting.id, { onSuccess: close })}
        onClose={close}
      />
    </View>
  );
}

type RowProps = {
  tournament: MyTournament;
  onPress: () => void;
  onDelete: () => void;
};

/** Name first, then where and when; the footer says how it stands today. The delete button floats over the card, so the whole card opens it. */
function TournamentRow({ tournament, onPress, onDelete }: RowProps) {
  const { colors } = useTheme();
  const isOwner = tournament.myRole === 'owner';
  const status = overviewStatus(tournament, localDateKey(new Date()));
  const statusLabel = status.kind === 'upcoming' ? status.detail : status.label;
  const { bg, ink } = statusColors(status.kind, colors);
  const placeAndDate = [tournament.city, dateRange(tournament.startDate, tournament.endDate, formatDate)].filter(Boolean).join(' · ');
  // Most people only run their own tournaments, so the role is named only when it is the exception.
  const format = [oversLabel(tournament.overs), `${tournament.teamsPlanned} teams`, isOwner ? '' : 'Moderator'].filter(Boolean).join(' · ');
  return (
    <Card padding="none">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${tournament.name}`}
        accessibilityHint={`${statusLabel}. ${placeAndDate}. ${format}.`}
        onPress={onPress}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <View style={styles.top}>
          <InitialsAvatar
            label={initialsOf(tournament.name)}
            imageUri={tournament.profileUrl ?? tournament.coverUrl}
            shape="square"
            size={dp(52)}
          />
          <View style={styles.info}>
            <Text variant="headlineMd" numberOfLines={2}>{tournament.name}</Text>
            <Text variant="caption" muted>{placeAndDate}</Text>
          </View>
        </View>
        <View style={[styles.footer, { borderTopColor: colors.border }, isOwner && styles.besideDelete]}>
          {/* The badge pins itself to the top of a row; the wrapper lets the row centre it. */}
          <View><AppBadge label={statusLabel} backgroundColor={bg} color={ink} /></View>
          <Text variant="caption" muted style={styles.format}>{format}</Text>
        </View>
      </Pressable>
      {isOwner ? (
        <View style={styles.delete}>
          <AppIconTile
            icon={Trash}
            size={DELETE_SIZE}
            iconSize={sizes.iconSmall}
            backgroundColor="transparent"
            iconColor={colors.textMuted}
            accessibilityLabel={`Delete ${tournament.name}`}
            onPress={onDelete}
          />
        </View>
      ) : null}
    </Card>
  );
}

const DELETE_SIZE = Math.max(48, sizes.iconButton);

const styles = StyleSheet.create({
  stack: { gap: spacing.md },
  details: { gap: spacing.xs },
  row: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.lg },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  info: { flex: 1, minWidth: 0, gap: dp(2) },
  footer: { minHeight: DELETE_SIZE, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
  besideDelete: { paddingEnd: DELETE_SIZE - spacing.sm },
  format: { flex: 1 },
  // Lines the icon, not its touch area, up with the card's padding.
  delete: { position: 'absolute', end: spacing.lg - (DELETE_SIZE - sizes.iconSmall) / 2, bottom: 0 },
  pressed: { transform: [{ scale: 0.95 }] },
});
