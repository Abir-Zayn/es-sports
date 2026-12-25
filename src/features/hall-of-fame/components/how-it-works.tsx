import ChartColumn from 'lucide-react-native/icons/chart-column';
import Heart from 'lucide-react-native/icons/heart';
import Users from 'lucide-react-native/icons/users';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { Sheet } from '@/features/tournament/roster/components/sheet';
import { useTranslation } from '@/i18n';
import { dp, radius, sizes, spacing, typography, useThemedStyles, type Palette } from '@/theme';

import { BOARD } from './board-colors';

const POINTS = [
  { value: 'hallOfFame.howRun', unit: 'hallOfFame.howRunUnit' },
  { value: 'hallOfFame.howWicket', unit: 'hallOfFame.howWicketUnit' },
  { value: 'hallOfFame.howAverage', unit: 'hallOfFame.howAverageUnit' },
] as const;
/** In the colours they have on the board. */
const WINNERS = [
  { icon: ChartColumn, color: BOARD.electric, name: 'hallOfFame.systemPick', why: 'hallOfFame.howMostPoints' },
  { icon: Heart, color: BOARD.ember, name: 'hallOfFame.fanPick', why: 'hallOfFame.howMostVotes' },
] as const;

/** The way to an award in three steps, from the first match to the two winners; then how teams win. */
function Rules() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const step = (number: number, title: string, note: string | null, more?: ReactNode) => (
    <View style={styles.step}>
      <View style={styles.rail}>
        <View style={styles.number}><Text style={styles.numberText}>{number}</Text></View>
        {number < 3 ? <View style={styles.line} /> : null}
      </View>
      <View style={[styles.words, number < 3 && styles.apart]}>
        <View accessible style={styles.text}>
          <Text style={styles.name}>{title}</Text>
          {note ? <Text muted>{note}</Text> : null}
        </View>
        {more}
      </View>
    </View>
  );
  return (
    <View>
      {step(1, t('hallOfFame.howPlay'), t('hallOfFame.howPlayNote'), (
        <View style={styles.tiles}>
          {POINTS.map(({ value, unit }) => (
            <View key={value} accessible style={styles.tile}>
              <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>{t(value)}</Text>
              <Text muted style={styles.small}>{t(unit)}</Text>
            </View>
          ))}
        </View>
      ))}
      {step(2, t('hallOfFame.howVote'), t('hallOfFame.howVoteNote'))}
      {step(3, t('hallOfFame.howWin'), null, (
        <View style={styles.tiles}>
          {WINNERS.map(({ icon: Icon, color, name, why }) => (
            <View key={name} accessible style={[styles.tile, styles.winner]}>
              <Icon size={sizes.icon} color={color} strokeWidth={1.75} />
              <Text style={[styles.winnerName, { color }]}>{t(name)}</Text>
              <Text style={[styles.small, styles.why]}>{t(why)}</Text>
            </View>
          ))}
        </View>
      ))}
      <View accessible style={styles.teams}>
        <View style={styles.rail}><Users size={sizes.icon} color={styles.teamIcon.color} strokeWidth={1.75} /></View>
        <View style={[styles.words, styles.text]}>
          <Text style={styles.name}>{t('hallOfFame.howTeams')}</Text>
          <Text muted>{t('hallOfFame.howTeamsNote')}</Text>
        </View>
      </View>
    </View>
  );
}

/** How the winners are picked: written out while the board is empty, one tap away once it is not. */
export function HowItWorks({ open }: { open: boolean }) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(false);
  if (open) {
    return (
      <View style={styles.section}>
        <Text style={styles.heading} accessibilityRole="header">{t('hallOfFame.howTitle')}</Text>
        <Rules />
      </View>
    );
  }
  return (
    <>
      <Button label={t('hallOfFame.howTitle')} variant="ghost" onPress={() => setShown(true)} />
      <Sheet visible={shown} title={t('hallOfFame.howTitle')} onClose={() => setShown(false)}>
        <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}><Rules /></ScrollView>
      </Sheet>
    </>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    step: { flexDirection: 'row', gap: spacing.md },
    rail: { width: dp(28), alignItems: 'center' },
    number: { width: dp(28), height: dp(28), borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceRaised },
    numberText: { ...typography.labelMd, fontWeight: '500' },
    /** Joins one step to the next. */
    line: { flex: 1, width: dp(2), marginVertical: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.border },
    words: { flex: 1, minWidth: 0, gap: spacing.md, paddingTop: dp(2) },
    apart: { paddingBottom: spacing.xl },
    text: { gap: dp(2) },
    name: typography.headlineMd,
    tiles: { flexDirection: 'row', gap: spacing.sm },
    tile: { flex: 1, minWidth: 0, gap: dp(2), padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceRaised },
    value: { ...typography.headlineMd, fontVariant: ['tabular-nums'] },
    small: typography.bodySm,
    winner: { backgroundColor: BOARD.top },
    winnerName: { ...typography.bodyMd, fontWeight: '500', marginTop: spacing.xs },
    why: { color: BOARD.ink },
    teams: {
      flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl, paddingTop: spacing.lg,
      borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border,
    },
    teamIcon: { color: colors.textMuted },
  });

const styles = StyleSheet.create({
  section: { gap: spacing.lg },
  heading: typography.headlineLg,
  // A small phone, or large text, scrolls.
  scroll: { flexShrink: 1 },
});
