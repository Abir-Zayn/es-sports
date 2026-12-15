import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button, Card, Text } from '@/components/ui';
import { formatDate } from '@/i18n';
import { spacing, useTheme } from '@/theme';

import { fetchMyTournaments, myTournamentsKey, RESTORE_DAYS, type MyTournament } from '../data/tournament-repository';
import { tournamentErrorText } from '../data/tournament-errors';
import { statusColors } from '../real/overview/overview-cards';
import { dateRange, overviewStatus } from '../real/overview/overview-status';
import { ConfirmSheet } from '../roster/components/confirm-sheet';
import { localDateKey, oversLabel } from './draft';
import { OrganizerCard } from './organizer-card';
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
    <OrganizerCard
      name={tournament.name}
      imageUri={tournament.profileUrl ?? tournament.coverUrl}
      detail={placeAndDate}
      badge={{ label: statusLabel, bg, ink }}
      format={format}
      openLabel={`Open ${tournament.name}`}
      onPress={onPress}
      onDelete={isOwner ? onDelete : undefined}
    />
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.md },
  details: { gap: spacing.xs },
});
