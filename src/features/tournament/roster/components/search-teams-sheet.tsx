import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { Button, InitialsAvatar, SearchField, Text } from '@/components/ui';
import { fetchTeamDirectory, teamDirectoryKey } from '@/features/team/data/team-lifecycle';
import { fetchBusyReasons } from '@/features/team/data/team-sync';
import { sizes, spacing, typography, useTheme } from '@/theme';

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
  const results = (teams.data ?? []).filter((team) => !takenIds.includes(team.id));
  const ids = results.map((team) => team.id);
  // A team still in an unfinished tournament or friendly cannot join; joining this one does not count.
  const busy = useQuery({ queryKey: ['team-busy', tournamentId, ids.join(',')], queryFn: () => fetchBusyReasons(ids, tournamentId), enabled: ids.length > 0 });
  const add = useMutation({
    mutationFn: (teamId: string) => requestTeam(tournamentId, userId, teamId),
    onSuccess: ({ roster, outcome }, teamId) => {
      queryClient.setQueryData(rosterKey(tournamentId), roster);
      if (outcome === 'requested') setRequested((current) => [...current, teamId]);
    },
  });
  return (
    <>
      <Text muted>Find any registered team. A team with an owner joins once its owner accepts your request; a team without one joins now.</Text>
      {/* SearchField grows along its parent's main axis; a row makes that its width, not its height. */}
      <View style={styles.searchRow}>
        <SearchField value={query} onChangeText={setQuery} placeholder="Search by team name or short name" accessibilityLabel="Search teams" />
      </View>
      {add.isError ? <Text accessibilityRole="alert" style={{ color: colors.dangerSoftText }}>{rosterErrorText(add.error)}</Text> : null}
      <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
        {teams.isPending ? <ActivityIndicator color={colors.link} accessibilityLabel="Searching teams" />
          : teams.isError ? <Text muted>Could not search teams. Check your connection and try again.</Text>
          : results.length === 0 ? <Text muted>{settled ? `No team matches "${settled}".` : 'No teams to add yet.'}</Text>
          : results.map((team) => {
            const reason = busy.data?.[team.id];
            const sent = requested.includes(team.id);
            return (
              <View key={team.id} style={styles.row}>
                <InitialsAvatar label={team.shortName} tone={team.tone} imageUri={team.logoUrl ?? undefined} size={sizes.avatar} shape="square" />
                <View style={styles.names}>
                  <Text style={styles.name} numberOfLines={1}>{team.name}</Text>
                  <Text style={[styles.detail, reason ? { color: colors.dangerSoftText } : null]} muted={!reason} numberOfLines={2}>
                    {reason ?? (sent ? 'Request sent. Waiting for the team owner.' : `${team.members} players`)}
                  </Text>
                </View>
                <Button label={sent ? 'Requested' : 'Add'} size="compact" variant={sent ? 'secondary' : 'primary'}
                  disabled={sent || add.isPending || Boolean(reason) || busy.isLoading}
                  loading={add.isPending && add.variables === team.id}
                  accessibilityLabel={reason ? `${team.name} cannot be added: ${reason}` : sent ? `Request sent to ${team.name}` : `Add ${team.name}`}
                  onPress={() => add.mutate(team.id)} />
              </View>
            );
          })}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  searchRow: { flexDirection: 'row' },
  list: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  names: { flex: 1, minWidth: 0, gap: 2 },
  name: typography.bodyMd,
  detail: typography.bodySm,
});
