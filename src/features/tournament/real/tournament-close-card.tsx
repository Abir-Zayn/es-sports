import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Flag from 'lucide-react-native/icons/flag';
import Trophy from 'lucide-react-native/icons/trophy';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppIconTile, Card, SettingsGroup, SettingsRow, Text } from '@/components/ui';
import { spacing, useTheme } from '@/theme';

import { tournamentErrorText } from '../data/tournament-errors';
import { fetchStandings, standingsKey } from '../data/standings-repository';
import { myTournamentsKey, tournamentKey, type TournamentRecord } from '../data/tournament-repository';
import { closeTournament } from '../data/tournament-writes';
import { ConfirmSheet } from '../roster/components/confirm-sheet';

/** A closed tournament's banner: the winner, from the top of the final table. Nothing while it is running. */
export function TournamentWinnerCard({ tournament: t }: { tournament: TournamentRecord }) {
  const { colors } = useTheme();
  const closed = Boolean(t.closedAt);
  const table = useQuery({ queryKey: standingsKey(t.id), queryFn: () => fetchStandings(t.id), enabled: closed });
  if (!closed) return null;
  const winner = table.data?.[0];
  return (
    <Card padding="tight" style={styles.card}>
      <AppIconTile icon={Trophy} backgroundColor={colors.primarySoft} iconColor={colors.link} />
      <View style={styles.copy}>
        <Text variant="heading">Tournament completed</Text>
        <Text muted>{winner && winner.played > 0 ? `Winner: ${winner.team.name} · ${winner.points} pts` : 'The final table is on the Table tab.'}</Text>
      </View>
    </Card>
  );
}

/** The owner's Close row for a running tournament, behind a confirmation. */
export function CloseTournamentRow({ tournament: t, userId }: { tournament: TournamentRecord; userId: string }) {
  const client = useQueryClient();
  const [asking, setAsking] = useState(false);
  const close = useMutation({
    mutationFn: () => closeTournament(t.id),
    onSuccess: () => {
      setAsking(false);
      void client.invalidateQueries({ queryKey: tournamentKey(t.id) });
      void client.invalidateQueries({ queryKey: myTournamentsKey(userId) });
    },
  });
  if (t.closedAt) return null;
  return (
    <>
      <SettingsGroup>
        <SettingsRow icon={Flag} label="Close tournament" destructive onPress={() => { close.reset(); setAsking(true); }} />
      </SettingsGroup>
      <ConfirmSheet
        visible={asking}
        title="Close tournament?"
        message="Play is over and the table becomes final. Teams, squads and the schedule can no longer be changed. A match still being scored can be finished."
        confirmLabel="Close tournament"
        busy={close.isPending}
        error={close.isError ? tournamentErrorText(close.error) : null}
        onConfirm={() => close.mutate()}
        onClose={() => setAsking(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  copy: { flex: 1, gap: spacing.xs },
});
