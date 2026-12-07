import { useMutation, useQueryClient } from '@tanstack/react-query';
import Pencil from 'lucide-react-native/icons/pencil';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppIconTile, Button, Card, Text } from '@/components/ui';
import { useOpenTeam } from '@/features/team';
import { dp, sizes, spacing, useThemedStyles, type Palette } from '@/theme';

import { GROUPS } from '../create/draft';
import { drawRound, isDrawn, moveRoundTeam, swapRoundTeams, type RoundView } from '../data/rounds-repository';
import { tournamentErrorText } from '../data/tournament-errors';
import { tournamentKey, type EnteredTeam, type TournamentRecord } from '../data/tournament-repository';
import { ChoiceChips } from '../schedule-builder/components/choice-chips';
import { groupName, splitIntoGroups } from './group-teams';
import { GroupCountEditor } from './group-count-editor';
import { GroupDragBoard } from './group-drag-board';
import { TeamsGroup } from './teams-group';

type Props = {
  tournament: TournamentRecord; teams: EnteredTeam[]; round: RoundView;
  /** The owner may draw, redraw or drag teams between groups: the round is the latest and none of its matches has started. */
  canChange: boolean;
};

/** One group round's teams by group. The owner draws the groups (in round 0 once every team has joined), then may drag teams between groups or redraw. */
export function GroupsSection({ tournament: t, teams: entered, round, canChange }: Props) {
  const styles = useThemedStyles(createStyles);
  const openTeam = useOpenTeam();
  const client = useQueryClient();
  // Groups shown before the server confirms a swap or move, so a dropped team lands at once. Cleared once fresh data arrives.
  const [optimistic, setOptimistic] = useState<ReadonlyMap<string, number>>(new Map());
  const [dragNote, setDragNote] = useState<string | null>(null);
  const teams = entered.filter((e) => round.teamIds.includes(e.team.id))
    .map((e) => ({ ...e, group: optimistic.get(e.team.id) ?? round.groupOf.get(e.team.id) ?? null }));
  const size = round.round === 0 ? t.teamsPlanned : round.teamIds.length;
  const perGroup = Math.floor(size / round.groups);
  const groups = isDrawn(round) ? splitIntoGroups(teams, round.groups) : null;
  const smallestGroup = groups ? Math.min(...groups.map((g) => g.length)) : perGroup;
  const maxAdvance = Math.max(1, smallestGroup - 1);
  const [advance, setAdvance] = useState(round.advance ?? Math.max(1, Math.min(2, maxAdvance)));
  const safeAdvance = Math.min(advance, maxAdvance);
  const [editingGroups, setEditingGroups] = useState(false);
  // Rounds live under the tournament key, so this refreshes them too.
  const refresh = () => void client.invalidateQueries({ queryKey: tournamentKey(t.id) });
  const draw = useMutation({ mutationFn: () => drawRound(t.id, round.round, safeAdvance), onSuccess: refresh });
  const groupOf = (id: string) => teams.find((e) => e.team.id === id)?.group ?? null;
  const place = (moves: [string, number | null][]) => setOptimistic((cur) => {
    const next = new Map(cur);
    for (const [id, g] of moves) if (g != null) next.set(id, g);
    return next;
  });
  // Wait for the refetch before dropping the optimistic groups, so the team does not jump back for a frame.
  const settle = async () => {
    await client.invalidateQueries({ queryKey: tournamentKey(t.id) });
    setOptimistic(new Map());
  };
  const swap = useMutation({
    mutationFn: ([a, b]: [string, string]) => swapRoundTeams(t.id, round.round, a, b),
    onMutate: ([a, b]) => { setDragNote(null); place([[a, groupOf(b)], [b, groupOf(a)]]); },
    onError: () => setOptimistic(new Map()),
    onSettled: settle,
  });
  const move = useMutation({
    mutationFn: ([teamId, targetGroup]: [string, number]) => moveRoundTeam(t.id, round.round, teamId, targetGroup),
    onMutate: ([teamId, targetGroup]) => { setDragNote(null); place([[teamId, targetGroup]]); },
    onError: () => setOptimistic(new Map()),
    onSettled: settle,
  });
  const full = teams.length === size;
  const error = draw.error ?? swap.error ?? move.error;

  return (
    <View style={styles.gap}>
      {groups && canChange ? (
        <GroupDragBoard groups={groups} onOpen={openTeam}
          onSwap={(a, b) => swap.mutate([a, b])}
          onMove={(teamId, g) => {
            const from = groupOf(teamId);
            // The server keeps at least 2 teams in a group; say so now rather than showing the move and undoing it.
            if (from != null && (groups[from]?.length ?? 0) <= GROUPS.perGroupMin) {
              return setDragNote(`${groupName(from)} needs at least ${GROUPS.perGroupMin} teams. Drop the team on a team in ${groupName(g)} to swap them instead.`);
            }
            move.mutate([teamId, g]);
          }} />
      ) : groups ? groups.map((members, g) => (
        <TeamsGroup key={g} title={groupName(g)} teams={members} onOpen={openTeam} />
      )) : null}
      {dragNote ? <Text muted accessibilityLiveRegion="polite">{dragNote}</Text> : null}
      {round.advance && groups ? <Text muted>{`Top ${round.advance} of each group go through to the next stage.`}</Text> : null}
      {canChange && full && round.groups > 1 ? (
        <Card style={styles.gap}>
          <View style={styles.header}>
            <View style={styles.grow}>
              <ChoiceChips label="Next Round teams" value={safeAdvance} onChange={setAdvance}
                choices={Array.from({ length: maxAdvance }, (_, i) => ({ value: i + 1, label: String(i + 1), spoken: `Top ${i + 1} of each group` }))} />
            </View>
            <AppIconTile icon={Pencil} size={dp(32)} iconSize={sizes.iconSmall} accessibilityLabel="Edit number of groups" onPress={() => setEditingGroups((on) => !on)} />
          </View>
          {editingGroups ? (
            <GroupCountEditor tournamentId={t.id} round={round.round} groups={round.groups} size={size} advance={safeAdvance}
              onChanged={refresh} onClose={() => setEditingGroups(false)} />
          ) : null}
          <Button label={groups ? 'Redraw groups' : 'Draw groups'} loading={draw.isPending} onPress={() => draw.mutate()} />
          {error ? <Text accessibilityRole="alert" style={styles.error}>{tournamentErrorText(error)}</Text> : null}
        </Card>
      ) : null}
    </View>
  );
}

const createStyles = (colors: Palette) => StyleSheet.create({
  gap: { gap: spacing.md },
  grow: { flex: 1, gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingBottom: spacing.lg },
  error: { color: colors.danger },
});
