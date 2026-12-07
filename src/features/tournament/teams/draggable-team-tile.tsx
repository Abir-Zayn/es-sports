import type { ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, useExclusiveGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { InitialsAvatar, Text } from '@/components/ui';
import { radius, spacing, typography, useThemedStyles, type Palette } from '@/theme';

import type { EnteredTeam } from '../data/tournament-repository';

type Props = {
  entry: EnteredTeam;
  groupLabel: string;
  /** The tile another team is being dropped on. */
  highlighted: boolean;
  tileRef: (view: ComponentRef<typeof View> | null) => void;
  onOpen: () => void;
  onStart: () => void;
  /** Finger position in window coordinates while dragging. */
  onHover: (x: number, y: number) => void;
  onDrop: (x: number, y: number) => void;
  /** Always called last, whether the drag ended on a target or was cancelled. */
  onRelease: () => void;
};

/** One team as a tile: tap opens it, hold then drag carries it to another group. */
export function DraggableTeamTile(props: Props) {
  const { entry, groupLabel, highlighted, tileRef, onOpen, onStart, onHover, onDrop, onRelease } = props;
  const styles = useThemedStyles(createStyles);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const lifted = useSharedValue(0);
  const pan = usePanGesture({
    activateAfterLongPress: 250,
    runOnJS: true,
    onActivate: () => { lifted.value = withSpring(1); onStart(); },
    onUpdate: (e) => { x.value = e.translationX; y.value = e.translationY; onHover(e.absoluteX, e.absoluteY); },
    onDeactivate: (e) => { if (!e.canceled) onDrop(e.absoluteX, e.absoluteY); },
    onFinalize: () => {
      x.value = withSpring(0); y.value = withSpring(0); lifted.value = withSpring(0);
      onRelease();
    },
  });
  const tap = useTapGesture({ runOnJS: true, onDeactivate: (e) => { if (!e.canceled) onOpen(); } });
  const gesture = useExclusiveGestures(pan, tap);

  const moving = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: 1 + lifted.value * 0.06 }],
    zIndex: lifted.value > 0 ? 10 : 0,
    elevation: lifted.value * 8,
    shadowOpacity: lifted.value * 0.2,
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[styles.slot, moving]}>
        <View ref={tileRef} collapsable={false} accessible accessibilityRole="button"
          accessibilityLabel={`${entry.team.name}, ${groupLabel}`}
          accessibilityHint="Opens the team. Hold and drag to move it to another group."
          style={[styles.tile, highlighted && styles.tileOn]}>
          <InitialsAvatar label={entry.team.shortName} tone={entry.team.tone} imageUri={entry.team.logoUrl ?? undefined} size={32} shape="square" />
          <Text style={styles.name} numberOfLines={1}>{entry.team.name}</Text>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

const createStyles = (colors: Palette) => StyleSheet.create({
  // Two tiles per row on a phone.
  slot: { flexBasis: '47%', flexGrow: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowRadius: 8 },
  tile: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, minHeight: 48,
    borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent', backgroundColor: colors.surfaceRaised,
  },
  tileOn: { borderColor: colors.primary },
  name: { ...typography.labelMd, flex: 1, minWidth: 0 },
});
