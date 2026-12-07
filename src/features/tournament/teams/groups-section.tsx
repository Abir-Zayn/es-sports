import { useMutation, useQueryClient } from '@tanstack/react-query';
import Pencil from 'lucide-react-native/icons/pencil';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppIconTile, Button, Card, Text } from '@/components/ui';
import { useOpenTeam } from '@/features/team';
import { spacing, typography, useThemedStyles, type Palette } from '@/theme';

import { GROUPS } from '../create/draft';
import { drawRound, isDrawn, moveRoundTeam, swapRoundTeams, type RoundView } from '../data/rounds-repository';
import { tournamentErrorText } from '../data/tournament-errors';
import { tournamentKey, type EnteredTeam, type TournamentRecord } from '../data/tournament-repository';
import { ChoiceChips } from '../schedule-builder/components/choice-chips';
import { groupName, splitIntoGroups } from './group-teams';
import { GroupCountEditor } from './group-count-editor';
import { TeamsGroup } from './teams-group';

type Props = {
  tournament: TournamentRecord; teams: EnteredTeam[]; round: RoundView;
  /** The owner may draw, redraw, swap or move: the round is the latest and none of its matches has started. */
  canChange: boolean;
};

/** One group round's teams by group. The owner draws the groups (in round 0 once every team has joined), then may swap, move or redraw. */
export function GroupsSection({ tournament: t, teams: entered, round, canChange }: Props) {
  const styles = useThemedStyles(createStyles);
  const openTeam = useOpenTeam();
  const client = useQueryClient();
  const teams = entered.filter((e) => round.teamIds.includes(e.team.id)).map((e) => ({ ...e, group: round.groupOf.get(e.team.id) ?? null }));
  const size = round.round === 0 ? t.teamsPlanned : round.teamIds.length;
  const perGroup = Math.floor(size / round.groups);
  const groups = isDrawn(round) ? splitIntoGroups(teams, round.groups) : null;
  const smallestGroup = groups ? Math.min(...groups.map((g) => g.length)) : perGroup;
  const maxAdvance = Math.max(1, smallestGroup - 1);
  const [advance, setAdvance] = useState(round.advance ?? Math.max(1, Math.min(2, maxAdvance)));
  const safeAdvance = Math.min(advance, maxAdvance);
  const [mode, setMode] = useState<'swap' | 'move' | null>(null);
  const [editingGroups, setEditingGroups] = useState(false);
  const [picked, setPicked] = useState<EnteredTeam | null>(null);
  // Rounds live under the tournament key, so this refreshes them too.
  const refresh = () => void client.invalidateQueries({ queryKey: tournamentKey(t.id) });
  const draw = useMutation({ mutationFn: () => drawRound(t.id, round.round, safeAdvance), onSuccess: refresh });
  const swap = useMutation({
    mutationFn: ([a, b]: [string, string]) => swapRoundTeams(t.id, round.round, a, b),
    onSettled: () => { setPicked(null); refresh(); },
  });
  const move = useMutation({
    mutationFn: ([teamId, targetGroup]: [string, number]) => moveRoundTeam(t.id, round.round, teamId, targetGroup),
    onSettled: () => { setPicked(null); refresh(); },
  });
  const full = teams.length === size;
  const error = draw.error ?? swap.error ?? move.error;
  const splitHeading = size % round.groups === 0
    ? `${round.groups} groups of ${perGroup}`
    : `${round.groups} groups (${perGroup}–${perGroup + 1} teams each)`;
  const pickedGroupSize = picked?.group != null && groups ? (groups[picked.group]?.length ?? 0) : 0;
  const canMovePicked = picked?.group != null && pickedGroupSize > GROUPS.perGroupMin;

  function pickForSwap(entry: EnteredTeam) {
    if (!picked || picked.team.id === entry.team.id) return setPicked(picked ? null : entry);
    if (picked.group === entry.group) return setPicked(entry);
    swap.mutate([picked.team.id, entry.team.id]);
  }

  function pickForMove(entry: EnteredTeam) {
    setPicked(picked?.team.id === entry.team.id ? null : entry);
  }

  function toggleMode(next: 'swap' | 'move') {
    setMode(mode === next ? null : next);
    setPicked(null);
  }

  return (
    <View style={styles.gap}>
      {groups ? groups.map((members, g) => (
        <TeamsGroup key={g} title={groupName(g)} teams={members} selectedId={mode ? picked?.team.id : undefined}
          onOpen={(id) => {
            const entry = members.find((m) => m.team.id === id);
            if (mode === 'swap' && entry) pickForSwap(entry);
            else if (mode === 'move' && entry) pickForMove(entry);
            else openTeam(id);
          }} />
      )) : (
        <Card style={styles.gap}>
          <Text style={styles.title}>{splitHeading}</Text>
          <Text muted>{full ? 'Every team has joined. The groups are drawn at random.' : `The draw opens once all ${size} teams have joined.`}</Text>
        </Card>
      )}
      {round.advance && groups ? <Text muted>{`Top ${round.advance} of each group go through to the next stage.`}</Text> : null}
      {canChange && full && round.groups > 1 ? (
        <Card style={styles.gap}>
          <View style={styles.header}>
            <View style={styles.grow}>
              <ChoiceChips label="Teams that go through from each group" value={safeAdvance} onChange={setAdvance}
                choices={Array.from({ length: maxAdvance }, (_, i) => ({ value: i + 1, label: String(i + 1), spoken: `Top ${i + 1} of each group` }))} />
            </View>
            <AppIconTile icon={Pencil} accessibilityLabel="Edit number of groups" onPress={() => setEditingGroups((on) => !on)} />
          </View>
          {editingGroups ? (
            <GroupCountEditor tournamentId={t.id} round={round.round} groups={round.groups} size={size} advance={safeAdvance}
              onChanged={refresh} onClose={() => setEditingGroups(false)} />
          ) : null}
          <Button label={groups ? 'Redraw groups' : 'Draw groups'} loading={draw.isPending} onPress={() => draw.mutate()} />
          {groups ? (
            <View style={styles.actions}>
              <View style={styles.grow}>
                <Button label={mode === 'swap' ? 'Done swapping' : 'Swap teams'} variant="secondary" onPress={() => toggleMode('swap')} />
              </View>
              <View style={styles.grow}>
                <Button label={mode === 'move' ? 'Done moving' : 'Move team'} variant="secondary" onPress={() => toggleMode('move')} />
              </View>
            </View>
          ) : null}
          {mode === 'swap' ? <Text muted accessibilityLiveRegion="polite">{picked ? `Now tap a team in another group to swap with ${picked.team.name}.` : 'Tap a team, then a team in another group to swap them.'}</Text> : null}
          {mode === 'move' && !picked ? <Text muted accessibilityLiveRegion="polite">Tap a team above, then choose which group to move it to.</Text> : null}
          {mode === 'move' && picked && !canMovePicked ? (
            <Text muted accessibilityLiveRegion="polite">{`${groupName(picked.group ?? 0)} already has the minimum of ${GROUPS.perGroupMin} teams. Pick a team from a larger group.`}</Text>
          ) : null}
          {mode === 'move' && picked && canMovePicked && groups ? (
            <ChoiceChips label={`Move ${picked.team.name} to`} value={null}
              onChange={(targetGroup) => move.mutate([picked.team.id, targetGroup])}
              choices={groups.flatMap((members, g) => (g === picked.group ? [] : [{
                value: g,
                label: `${groupName(g)} (${members.length})`,
                spoken: `Move ${picked.team.name} to ${groupName(g)}`,
              }]))} />
          ) : null}
          {error ? <Text accessibilityRole="alert" style={styles.error}>{tournamentErrorText(error)}</Text> : null}
        </Card>
      ) : null}
    </View>
  );
}

const createStyles = (colors: Palette) => StyleSheet.create({
  gap: { gap: spacing.md },
  actions: { flexDirection: 'row', gap: spacing.sm },
  grow: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  title: typography.headlineMd,
  error: { color: colors.danger },
});
