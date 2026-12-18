import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { Button, ErrorSnackbar, SearchField, Text } from '@/components/ui';
import { fetchTeamDirectory, teamDirectoryKey, type DirectoryTeam } from '@/features/team/data/team-lifecycle';
import { fetchBusyReasons } from '@/features/team/data/team-sync';
import { spacing, typography, useTheme } from '@/theme';

import { requestTeam } from '../roster-source';
import { rosterErrorText, rosterKey } from '../use-roster';
import { Sheet } from './sheet';
import { SlotMeter } from './slot-meter';
import { TeamResultRow, type AddOutcome } from './team-result-row';

const DEBOUNCE_MS = 300;

type Props = {
  visible: boolean;
  tournamentId: string;
  userId: string;
  /** Teams already in the tournament, left out of the results. */
  takenIds: string[];
  maxTeams: number;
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

function TeamSearch({ tournamentId, userId, takenIds, maxTeams }: Omit<Props, 'visible' | 'onClose'>) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState('');
  const [settled, setSettled] = useState('');
  // Teams handled in this search stay listed, so the person sees what happened to them.
  const [done, setDone] = useState<Record<string, AddOutcome>>({});
  const full = takenIds.length >= maxTeams;
  useEffect(() => {
    const timer = setTimeout(() => setSettled(query.trim()), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);
  const teams = useQuery({ queryKey: teamDirectoryKey(settled), queryFn: () => fetchTeamDirectory(settled) });
  const ids = (teams.data ?? []).map((team) => team.id);
  // A team still in an unfinished tournament or friendly cannot join; joining this one does not count.
  const busy = useQuery({ queryKey: ['team-busy', tournamentId, ids.join(',')], queryFn: () => fetchBusyReasons(ids, tournamentId), enabled: ids.length > 0 });
  const open = (teams.data ?? []).filter((team) => !takenIds.includes(team.id) || done[team.id]);
  const isBusy = (team: { id: string }) => Boolean(busy.data?.[team.id]);
  // Teams that can join come first.
  const results = [...open.filter((team) => !isBusy(team)), ...open.filter(isBusy)];
  const add = useMutation({
    mutationFn: (team: DirectoryTeam) => requestTeam(tournamentId, userId, team.id),
    onSuccess: ({ roster, outcome }, team) => {
      queryClient.setQueryData(rosterKey(tournamentId), roster);
      setDone((current) => ({ ...current, [team.id]: outcome }));
      AccessibilityInfo.announceForAccessibility(outcome === 'added' ? `${team.name} added` : `Request sent to ${team.name}`);
    },
  });
  return (
    <>
      <View style={styles.places}>
        <SlotMeter filled={takenIds.length} total={maxTeams} />
        <Text style={styles.count} muted>{takenIds.length} of {maxTeams}</Text>
      </View>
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
          : results.map((team) => (
            <TeamResultRow key={team.id} team={team} busyReason={busy.data?.[team.id]} outcome={done[team.id]}
              adding={add.isPending && add.variables.id === team.id} disabled={add.isPending || full} onAdd={() => add.mutate(team)} />
          ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  searchRow: { flexDirection: 'row' },
  places: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  count: { ...typography.labelSm, fontVariant: ['tabular-nums'] },
  list: { paddingBottom: spacing.lg },
  status: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxl },
});
