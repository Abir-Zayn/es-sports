import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { dp, radius, spacing, typography, useThemedStyles, type Palette } from '@/theme';

import type { EnteredTeam } from '../data/tournament-repository';
import { DraggableTeamTile } from './draggable-team-tile';
import { dropTarget, type DropTarget, type Rect } from './drop-target';
import { groupName } from './group-teams';

type ViewRef = ComponentRef<typeof View>;
type Props = {
  groups: EnteredTeam[][];
  /** Dropped on a group's empty space: move the team there. */
  onMove: (teamId: string, group: number) => void;
  /** Dropped on a team of another group: the two swap groups. */
  onSwap: (teamId: string, otherId: string) => void;
  onOpen: (teamId: string) => void;
};

/** The owner's groups as team tiles. Hold a tile and drag it into another group to move it, or onto a team there to swap. */
export function GroupDragBoard({ groups, onMove, onSwap, onOpen }: Props) {
  const styles = useThemedStyles(createStyles);
  const groupViews = useRef<(ViewRef | null)[]>([]);
  const tileViews = useRef(new Map<string, ViewRef>());
  // Measured in window coordinates when a drag starts, so scrolling before it does not matter.
  const rects = useRef<{ groups: Rect[]; tiles: Map<string, Rect> }>({ groups: [], tiles: new Map() });
  const [dragGroup, setDragGroup] = useState<number | null>(null);
  const [target, setTarget] = useState<DropTarget | null>(null);

  const measure = () => {
    groupViews.current.forEach((v, g) => v?.measureInWindow((x, y, w, h) => { rects.current.groups[g] = { x, y, w, h }; }));
    tileViews.current.forEach((v, id) => v.measureInWindow((x, y, w, h) => { rects.current.tiles.set(id, { x, y, w, h }); }));
  };
  const targetAt = (x: number, y: number, from: number) =>
    dropTarget(rects.current.groups, rects.current.tiles, groups.map((m) => m.map((e) => e.team.id)), x, y, from);

  return (
    <View style={styles.board}>
      <Text muted>Hold a team and drag it into another group to move it.</Text>
      {groups.map((members, g) => (
        <View key={g} ref={(v) => { groupViews.current[g] = v; }} collapsable={false}
          style={[styles.group, target?.group === g && !target.teamId && styles.groupOn, dragGroup === g && styles.lifted]}>
          <Text accessibilityRole="header" style={styles.title}>{`${groupName(g)} (${members.length})`}</Text>
          <View style={styles.grid}>
            {members.map((entry) => (
              <DraggableTeamTile key={entry.team.id} entry={entry} groupLabel={groupName(g)} highlighted={target?.teamId === entry.team.id}
                tileRef={(v) => { if (v) tileViews.current.set(entry.team.id, v); else tileViews.current.delete(entry.team.id); }}
                onOpen={() => onOpen(entry.team.id)}
                onStart={() => { measure(); setDragGroup(g); }}
                onHover={(x, y) => {
                  const next = targetAt(x, y, g);
                  setTarget((cur) => (cur?.group === next?.group && cur?.teamId === next?.teamId ? cur : next));
                }}
                onDrop={(x, y) => {
                  const to = targetAt(x, y, g);
                  if (to?.teamId) onSwap(entry.team.id, to.teamId);
                  else if (to) onMove(entry.team.id, to.group);
                }}
                onRelease={() => { setDragGroup(null); setTarget(null); }} />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

const createStyles = (colors: Palette) => StyleSheet.create({
  board: { gap: spacing.md },
  group: {
    // Roomy so a dragged team has a large area to land in.
    gap: spacing.md, paddingVertical: spacing.xxl, paddingHorizontal: spacing.xxl, minHeight: dp(160), borderRadius: radius.lg, borderWidth: 2, borderColor: 'transparent',
    backgroundColor: colors.surface,
  },
  groupOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  // The dragged tile's group draws above its siblings so the tile is not hidden under the next group.
  lifted: { zIndex: 10, elevation: 10 },
  title: { ...typography.labelMd, color: colors.textMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
