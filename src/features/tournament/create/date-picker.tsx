import CalendarDays from 'lucide-react-native/icons/calendar-days';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { Children, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIconTile, Button, SlideUpModal, Text } from '@/components/ui';
import { dp, radius, sizes, spacing, useThemedStyles, type Palette } from '@/theme';

import { formatDate, isDateKey, localDateKey } from './draft';
import { RowIcon, type Icon } from './settings-card';

/** Two dates side by side, split by a hairline: where a period starts and where it ends. */
export function DatePair({ children }: { children: [ReactNode, ReactNode] }) {
  const styles = useThemedStyles(createStyles);
  const [from, to] = Children.toArray(children);
  return <View style={styles.pair}>
    <View style={styles.half}>{from}</View>
    <View style={styles.split} />
    <View style={styles.half}>{to}</View>
  </View>;
}

export function DatePicker({ label = 'Start date', icon = CalendarDays, value, onChange, error, minimumDate, emptyLabel }: {
  label?: string; icon?: Icon; value: string; onChange: (value: string) => void; error?: string; minimumDate?: string;
  /** What having no date means, e.g. "Now". Makes the date optional: a chosen one can be cleared. */
  emptyLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => new Date());
  const styles = useThemedStyles(createStyles);
  const shown = isDateKey(value) ? formatDate(value) : emptyLabel ?? 'Choose a date';
  const today = localDateKey(new Date());
  const minimum = minimumDate && formatDate(minimumDate) !== 'Choose a date' && minimumDate > today ? minimumDate : today;
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const previousDisabled = localDateKey(first).slice(0, 7) <= minimum.slice(0, 7);
  function showCalendar() {
    setMonth(new Date(`${value && formatDate(value) !== 'Choose a date' && value >= minimum ? value : minimum}T12:00:00`));
    setOpen(true);
  }
  return <View>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${shown}`} onPress={showCalendar}
      style={({ pressed }) => [styles.field, pressed && styles.pressed]}>
      <RowIcon icon={icon} />
      <View style={styles.half}>
        <Text variant="caption" muted>{label}</Text>
        <Text muted={!isDateKey(value)}>{shown}</Text>
      </View>
    </Pressable>
    {error ? <Text variant="caption" style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : null}
    <SlideUpModal visible={open} onClose={() => setOpen(false)}>
      <View style={styles.overlay}>
        <SafeAreaView edges={['bottom']} style={styles.sheet} accessibilityViewIsModal>
          <View style={styles.month}>
            <AppIconTile icon={ChevronLeft} size={sizes.iconButton} accessibilityLabel="Previous month" onPress={previousDisabled ? undefined : () => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} />
            <Text variant="heading" accessibilityRole="header">{month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</Text>
            <AppIconTile icon={ChevronRight} size={sizes.iconButton} accessibilityLabel="Next month" onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} />
          </View>
          <ScrollView horizontal contentContainerStyle={styles.calendarScroll}>
            <View style={styles.grid}>
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <View key={`weekday-${index}`} style={styles.day}><Text muted>{day}</Text></View>)}
              {Array.from({ length: offset }, (_, index) => <View key={`empty-${index}`} style={styles.day} />)}
              {Array.from({ length: days }, (_, index) => {
                const day = index + 1;
                const key = localDateKey(new Date(month.getFullYear(), month.getMonth(), day));
                return <Pressable key={key} accessibilityRole="button" accessibilityLabel={formatDate(key)}
                  accessibilityState={{ selected: key === value, disabled: key < minimum }} disabled={key < minimum}
                  onPress={() => { onChange(key); setOpen(false); }}
                  style={({ pressed }) => [styles.day, key === value && styles.selected, key < minimum && styles.disabled, pressed && styles.pressed]}>
                  <Text style={key === value ? styles.selectedText : undefined}>{day}</Text>
                </Pressable>;
              })}
            </View>
          </ScrollView>
          <View style={styles.actions}>
            {emptyLabel && value ? <View style={styles.half}><Button label="Clear date" variant="ghost" onPress={() => { onChange(''); setOpen(false); }} /></View> : null}
            <View style={styles.half}><Button label="Cancel" variant="secondary" onPress={() => setOpen(false)} /></View>
          </View>
        </SafeAreaView>
      </View>
    </SlideUpModal>
  </View>;
}
const createStyles = (colors: Palette) => StyleSheet.create({
  pair: { flexDirection: 'row' }, half: { flex: 1, minWidth: 0 },
  split: { width: StyleSheet.hairlineWidth, marginVertical: spacing.md, backgroundColor: colors.border },
  field: { minHeight: dp(68), paddingHorizontal: spacing.lg, paddingVertical: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  error: { color: colors.dangerSoftText, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingTop: spacing.xl },
  month: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md },
  calendarScroll: { flexGrow: 1, justifyContent: 'center', paddingVertical: spacing.md },
  grid: { width: dp(336), flexDirection: 'row', flexWrap: 'wrap' }, day: { width: dp(48), height: dp(48), alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  selected: { backgroundColor: colors.primary }, selectedText: { color: colors.primaryText },
  disabled: { opacity: 0.3 }, pressed: { transform: [{ scale: 0.95 }] }, actions: { flexDirection: 'row', gap: spacing.sm, padding: spacing.lg },
});
