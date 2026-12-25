import { Pressable, StyleSheet, View } from 'react-native';

import { InitialsAvatar, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { initialsOf } from '@/lib/initials';
import { dp, radius, spacing, typography, useThemedStyles, type Palette } from '@/theme';

import { usePlayerPhotos } from '../data/player-photos';
import { fielders } from '../engine/score-delivery';
import type { ScoreState } from '../types';
import { ScorerRoleLabel } from './scorer-ui';

/** Every fielder in one column: photo (or initials), name and role. The chosen one is peach with a coral border. */
export function FielderPicker({ score, selected, onSelect }: { score: ScoreState; selected: string; onSelect: (id: string) => void }) {
  const s = useThemedStyles(styles);
  const { t } = useTranslation();
  const players = fielders(score);
  const photos = usePlayerPhotos(players.flatMap((p) => (p.profileId ? [p.profileId] : []))).data ?? {};
  return <View style={s.list}>{players.map((p) => {
    const chosen = selected === p.id;
    return <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={p.name} accessibilityState={{ selected: chosen }}
      onPress={() => onSelect(p.id)} style={({ pressed }) => [s.row, chosen && s.chosen, pressed && s.pressed]}>
      <InitialsAvatar label={initialsOf(p.name)} imageUri={p.profileId ? photos[p.profileId] : null} size={dp(40)} />
      <View style={s.text}>
        <Text style={s.name} numberOfLines={1}>{p.name}</Text>
        <Text muted style={s.role} numberOfLines={1}>{ScorerRoleLabel(p.role, t)}</Text>
      </View>
    </Pressable>;
  })}</View>;
}
const styles = (c: Palette) => StyleSheet.create({
  list: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: dp(60), paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent', backgroundColor: c.surfaceRaised },
  chosen: { borderColor: c.primary, backgroundColor: c.primarySoft },
  text: { flex: 1, minWidth: 0, gap: dp(2) },
  name: typography.labelMd, role: typography.bodySm,
  pressed: { transform: [{ scale: 0.98 }] },
});
