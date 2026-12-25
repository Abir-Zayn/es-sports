import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { StyleSheet, View } from 'react-native';

import { AppIconTile, Text } from '@/components/ui';
import { formatDate, useTranslation } from '@/i18n';
import { radius, sizes, spacing, typography } from '@/theme';

import type { HallKind } from '../types';

/** "December 2026", "Sep – Dec 2026" or "2026". */
export function periodName(kind: HallKind, startsOn: string, endsOn: string): string {
  if (kind === 'month') return formatDate(startsOn, 'MMMM yyyy');
  if (kind === 'year') return formatDate(startsOn, 'yyyy');
  return `${formatDate(startsOn, 'MMM')} – ${formatDate(endsOn, 'MMM yyyy')}`;
}

type Props = { label: string; onOlder?: () => void; onNewer?: () => void };

/** The period on show, with arrows to the ones before and after it. */
export function PeriodStepper({ label, onOlder, onNewer }: Props) {
  const { t } = useTranslation();
  const arrow = (icon: typeof ChevronLeft, name: string, onPress?: () => void) => (
    // Kept in place when there is nowhere to go, so the name stays centred.
    <View style={styles.arrow}>
      {onPress ? <AppIconTile icon={icon} size={sizes.iconButton} borderRadius={radius.pill} accessibilityLabel={name} onPress={onPress} /> : null}
    </View>
  );
  return (
    <View style={styles.row}>
      {arrow(ChevronLeft, t('hallOfFame.older'), onOlder)}
      <Text style={styles.label} accessibilityLiveRegion="polite">{label}</Text>
      {arrow(ChevronRight, t('hallOfFame.newer'), onNewer)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  arrow: { width: sizes.iconButton, height: sizes.iconButton },
  label: { ...typography.headlineMd, flex: 1, textAlign: 'center' },
});
