import { useQuery } from '@tanstack/react-query';
import { StyleSheet, View } from 'react-native';

import { InitialsAvatar, Text } from '@/components/ui';
import { fetchProfilePhotos } from '@/features/profile/profile-photos';
import type { TopPlayer } from '@/features/scoring/result/top-players';
import { initialsOf } from '@/lib/initials';
import { dp, radius, spacing, typography, useThemedStyles, type Palette } from '@/theme';

/** One row per top player: photo | name, score · team | award. Linked players show their profile photo, others initials. */
export function TopPlayersCard({ players }: { players: TopPlayer[] }) {
  const s = useThemedStyles(styles);
  const ids = players.flatMap((p) => (p.profileId ? [p.profileId] : []));
  // A missing photo is not an error: the row falls back to initials.
  const photos = useQuery({
    queryKey: ['profile-photos', ids], queryFn: () => fetchProfilePhotos(ids), enabled: ids.length > 0, staleTime: 5 * 60_000,
  });
  if (players.length === 0) return null;
  return (
    <View style={s.list}>
      {players.map((p) => (
        <View key={p.title} style={s.row} accessible accessibilityLabel={`${p.title}: ${p.name}, ${p.figure}, ${p.team.name}`}>
          <InitialsAvatar label={initialsOf(p.name)} tone={p.team.tone} imageUri={p.profileId ? photos.data?.[p.profileId] : null} size={dp(44)} />
          <View style={s.info}>
            <Text style={s.name} numberOfLines={1}>{p.name}</Text>
            <Text muted style={s.meta} numberOfLines={1}>
              <Text style={s.figure}>{p.figure}</Text> · {p.team.name}
            </Text>
          </View>
          <Text style={s.award} numberOfLines={2}>{p.title}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = (c: Palette) => StyleSheet.create({
  list: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: c.surfaceRaised },
  info: { flex: 1, minWidth: 0, gap: dp(2) },
  name: { ...typography.labelMd, color: c.text },
  meta: typography.bodySm,
  figure: { ...typography.labelSm, color: c.text, fontVariant: ['tabular-nums'] },
  award: { ...typography.labelSm, maxWidth: dp(96), textAlign: 'right', color: c.text },
});
