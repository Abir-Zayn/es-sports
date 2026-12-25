import ChartColumn from 'lucide-react-native/icons/chart-column';
import Heart from 'lucide-react-native/icons/heart';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { InitialsAvatar, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { initialsOf } from '@/lib/initials';
import { dp, radius, spacing, typography } from '@/theme';

import { fanPick, voteShare } from '../awards';
import type { Hall, HallPlayer } from '../types';
import { BOARD } from './board-colors';
import { RING_INSET, SeamRing } from './seam-ring';

type Pick = { label: string; icon: typeof Heart; color: string; figure: string };
type Props = { hall: Hall; photos: Record<string, string>; onOpen: (player: HallPlayer) => void };

/** Who the figures chose and who the fans chose, side by side; one portrait when they agree or the fans have not chosen. */
export function BoardPicks({ hall, photos, onOpen }: Props) {
  const { t } = useTranslation();
  const [best] = hall.players;
  if (!best) return null;
  const running = hall.status === 'running';
  const fans = fanPick(hall.players);
  const system: Pick = {
    label: t(running ? 'hallOfFame.leading' : 'hallOfFame.systemPick'), icon: ChartColumn, color: BOARD.electric,
    figure: `${Math.round(best.points)} ${t('hallOfFame.points')}`,
  };
  const fan = (player: HallPlayer): Pick => ({
    label: t(hall.status === 'voting' ? 'hallOfFame.fanLeading' : 'hallOfFame.fanPick'), icon: Heart, color: BOARD.ember,
    figure: t('hallOfFame.share', { percent: voteShare(player, hall.players) }),
  });

  const portrait = (player: HallPlayer, picks: Pick[], label: string, large: boolean) => {
    const size = dp(large ? 112 : 104);
    return (
      <Pressable accessibilityRole="button" accessibilityHint={t('hallOfFame.openHint')} onPress={() => onOpen(player)}
        accessibilityLabel={[label, player.name, player.team, ...picks.map((pick) => pick.figure)].filter(Boolean).join(', ')}
        style={({ pressed }) => [styles.pick, large && styles.pickWide, pressed && styles.pressed]}>
        <View style={[styles.portrait, picks.length > 1 && styles.portraitTall]}>
          <SeamRing size={size} color={picks[0].color}>
            <InitialsAvatar label={initialsOf(player.name)} imageUri={photos[player.id]} size={size * RING_INSET} />
          </SeamRing>
          {/* On the ring rather than under the name, so the two sides line up however long the names are. */}
          <View style={[styles.plates, picks.length > 1 && styles.platesTall]}>
            {picks.map(({ icon: Icon, color, figure }) => (
              <View key={figure} style={[styles.plate, { backgroundColor: color }]}>
                <Icon size={dp(14)} color={BOARD.bottom} strokeWidth={2.25} />
                <Text style={styles.plateText} numberOfLines={1}>{figure}</Text>
              </View>
            ))}
          </View>
        </View>
        <View style={[styles.words, large && styles.wordsWide]}>
          <Text style={[styles.label, large && styles.start, { color: picks[0].color }]}>{label}</Text>
          <Text style={[styles.name, large && styles.start, large && styles.nameLarge]} numberOfLines={2}>{player.name}</Text>
          {player.team ? <Text style={[styles.team, large && styles.start]} numberOfLines={1}>{player.team}</Text> : null}
        </View>
      </Pressable>
    );
  };

  const agree = fans?.id === best.id;
  const alone = running || agree || !fans;
  return (
    <Animated.View entering={FadeIn.duration(260)} style={styles.row}>
      {alone
        ? portrait(best, agree && fans ? [system, fan(fans)] : [system], agree ? t('hallOfFame.bothPicks') : system.label, true)
        : portrait(best, [system], system.label, false)}
      {!alone && fans ? portrait(fans, [fan(fans)], fan(fans).label, false) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: spacing.md },
  pick: { flex: 1, minWidth: 0, alignItems: 'center', gap: spacing.md },
  /** One winner lies along the board, which keeps it short. */
  pickWide: { flexDirection: 'row', gap: spacing.lg },
  pressed: { transform: [{ scale: 0.95 }] },
  words: { alignSelf: 'stretch', alignItems: 'center', gap: dp(2) },
  wordsWide: { flex: 1, minWidth: 0, alignSelf: 'center', alignItems: 'flex-start' },
  start: { textAlign: 'left' },
  label: { ...typography.bodySm, textAlign: 'center' },
  name: { ...typography.headlineMd, color: BOARD.ink, textAlign: 'center' },
  nameLarge: typography.headlineLg,
  team: { ...typography.bodySm, color: BOARD.inkMuted, textAlign: 'center' },
  // The plates hang half over the ring; the padding is the half below it.
  portrait: { alignItems: 'center', paddingBottom: dp(14) },
  plates: { position: 'absolute', bottom: 0, flexDirection: 'row', gap: spacing.xs },
  portraitTall: { paddingBottom: dp(44) },
  platesTall: { flexDirection: 'column', alignItems: 'center' },
  plate: {
    minHeight: dp(28), flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: dp(10),
    borderRadius: radius.pill, borderWidth: 2, borderColor: BOARD.bottom,
  },
  plateText: { ...typography.labelMd, color: BOARD.bottom, fontVariant: ['tabular-nums'] },
});
