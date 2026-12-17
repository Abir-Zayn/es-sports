import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { AppBadge, Button, ErrorSnackbar, InitialsAvatar, SearchField, Text } from '@/components/ui';
import { fetchTeamDirectory, teamDirectoryKey } from '@/features/team/data/team-lifecycle';
import { fetchBusyReasons } from '@/features/team/data/team-sync';
import { dp, spacing, typography, useTheme } from '@/theme';

import { requestTeam } from '../roster-source';
import { rosterErrorText, rosterKey } from '../use-roster';
import { Sheet } from './sheet';

const DEBOUNCE_MS = 300;

type Props = {
  visible: boolean;
  tournamentId: string;
  userId: string;
  /** Teams already in the tournament, left out of the results. */
  takenIds: string[];
  onClose: () => void;
};

/** Finds any registered team. Teams with an owner get a request they accept in their notifications; others join now. */
export function SearchTeamsSheet({ visible, onClose, ...body }: Props) {
  return (
    <Sheet visible={visible} title="Search teams" onClose={onClose} fill>
      {/* Mounted only while open, so every opening starts a fresh search. */}
      {visible ? <TeamSearch {...body} /> : null}
    </Sheet>
  );
}

function TeamSearch({ tournamentId, userId, takenIds }: Omit<Props, 'visible' | 'onClose'>) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState('');
  const [settled, setSettled] = useState('');
  const [requested, setRequested] = useState<string[]>([]);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(query.trim()), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);
  const teams = useQuery({ queryKey: teamDirectoryKey(settled), queryFn: () => fetchTeamDirectory(settled) });
  const ids = (teams.data ?? []).map((team) => team.id);
  // A team still in an unfinished tournament or friendly cannot join; joining this one does not count.
  const busy = useQuery({ queryKey: ['team-busy', tournamentId, ids.join(',')], queryFn: () => fetchBusyReasons(ids, tournamentId), enabled: ids.length > 0 });
  const open = (teams.data ?? []).filter((team) => !takenIds.includes(team.id));
  const isBusy = (team: { id: string }) => Boolean(busy.data?.[team.id]);
  // Teams that can join come first.
  const results = [...open.filter((team) => !isBusy(team)), ...open.filter(isBusy)];
  const add = useMutation({
    mutationFn: (teamId: string) => requestTeam(tournamentId, userId, teamId),
    onSuccess: ({ roster, outcome }, teamId) => {
      queryClient.setQueryData(rosterKey(tournamentId), roster);
      if (outcome === 'requested') setRequested((current) => [...current, teamId]);
    },
  });
  return (
    <>
      {/* SearchField grows along its parent's main axis; a row makes that its width, not its height. */}
      <View style={styles.searchRow}>
        <SearchField value={query} onChangeText={setQuery} placeholder="Search teams" />
      </View>
      <ErrorSnackbar message={add.isError ? rosterErrorText(add.error) : null} />
      <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {teams.isPending || busy.isLoading ? <ActivityIndicator color={colors.link} accessibilityLabel="Searching teams" style={styles.status} />
          : teams.isError ? (
            <View style={styles.status}>
              <Text muted>Could not load teams</Text>
              <Button label="Try again" size="compact" variant="secondary" onPress={() => void teams.refetch()} />
            </View>
          ) : results.length === 0 ? <View style={styles.status}><Text muted>No teams found</Text></View>
          : results.map((team) => {
            const reason = busy.data?.[team.id];
            const sent = requested.includes(team.id);
            const detail = [team.area, `${team.members} ${team.members === 1 ? 'player' : 'players'}`].filter(Boolean).join(' · ');
            return (
              <View key={team.id} style={styles.row}>
                <InitialsAvatar label={team.shortName} tone={team.tone} imageUri={team.logoUrl ?? undefined} size={dp(48)} />
                {/* The badge is all that shows; a screen reader also hears why the team is busy. */}
                <View style={styles.names} accessible accessibilityLabel={[team.name, reason ? `busy, ${reason}` : null, detail].filter(Boolean).join(', ')}>
                  <View style={styles.title}>
                    <Text style={styles.name} numberOfLines={1}>{team.name}</Text>
                    {reason ? <AppBadge label="Busy" backgroundColor={colors.dangerSoft} color={colors.dangerSoftText} /> : null}
                  </View>
                  <Text style={styles.detail} muted numberOfLines={1}>{detail}</Text>
                </View>
                {reason ? null : (
                  <Button label={sent ? 'Requested' : 'Add'} size="compact" variant={sent ? 'secondary' : 'primary'}
                    disabled={sent || add.isPending} loading={add.isPending && add.variables === team.id}
                    accessibilityLabel={sent ? `Request sent to ${team.name}` : `Add ${team.name}`} onPress={() => add.mutate(team.id)} />
                )}
              </View>
            );
          })}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  searchRow: { flexDirection: 'row' },
  list: { paddingBottom: spacing.lg },
  status: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: dp(72), paddingVertical: spacing.sm },
  names: { flex: 1, minWidth: 0, gap: dp(4) },
  title: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { ...typography.bodyMd, flexShrink: 1 },
  detail: typography.bodySm,
});
