import Check from 'lucide-react-native/icons/check';
import ListFilter from 'lucide-react-native/icons/list-filter';
import Trophy from 'lucide-react-native/icons/trophy';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIconTile, Text } from '@/components/ui';
import { Sheet } from '@/features/tournament/roster/components/sheet';
import { useTranslation } from '@/i18n';
import { dp, radius, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import type { HallFilter } from '../types';
import { PICKS, usePickTint } from './pick-tag';

const OPTIONS = [
  { id: 'all', icon: Trophy, name: 'hallOfFame.allPicks', why: 'hallOfFame.allPicksNote' },
  { id: 'system', ...PICKS.system },
  { id: 'voted', ...PICKS.voted },
] as const;

type Props = { filter: HallFilter; onChange: (filter: HallFilter) => void };

/** A button in the top bar that opens the choice of winners to show: the figures', the fans' or both. In colour while it filters. */
export function PickFilter({ filter, onChange }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [open, setOpen] = useState(false);
  const tints = { all: { ink: colors.text, wash: colors.surface }, ...usePickTint() };
  const current = OPTIONS.find(({ id }) => id === filter) ?? OPTIONS[0];
  return (
    <>
      <AppIconTile icon={filter === 'all' ? ListFilter : current.icon} elevated backgroundColor={tints[filter].wash} iconColor={tints[filter].ink}
        accessibilityLabel={`${t('hallOfFame.filter')}, ${t(current.name)}`} onPress={() => setOpen(true)} />
      <Sheet visible={open} title={t('hallOfFame.filter')} onClose={() => setOpen(false)}>
        <View accessibilityRole="radiogroup" style={styles.options}>
          {OPTIONS.map(({ id, icon: Icon, name, why }) => {
            const on = id === filter;
            return (
              <Pressable key={id} accessibilityRole="radio" accessibilityLabel={`${t(name)}, ${t(why)}`} accessibilityState={{ checked: on }}
                onPress={() => { onChange(id); setOpen(false); }} style={({ pressed }) => [styles.option, on && styles.optionOn, pressed && styles.pressed]}>
                <View style={[styles.icon, { backgroundColor: tints[id].wash }]}><Icon size={dp(20)} color={tints[id].ink} /></View>
                <View style={styles.words}>
                  <Text style={styles.name}>{t(name)}</Text>
                  <Text muted style={styles.why}>{t(why)}</Text>
                </View>
                {on ? <Check size={dp(20)} color={colors.link} /> : null}
              </Pressable>
            );
          })}
        </View>
      </Sheet>
    </>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    options: { gap: spacing.sm },
    option: {
      minHeight: dp(68), flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, borderRadius: radius.md,
      borderWidth: 2, borderColor: 'transparent', backgroundColor: colors.surfaceRaised,
    },
    optionOn: { borderColor: colors.primary },
    pressed: { opacity: 0.6 },
    icon: { width: dp(40), height: dp(40), borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
    words: { flex: 1, minWidth: 0, gap: dp(2) },
    name: { ...typography.bodyMd, fontWeight: '500' },
    why: typography.bodySm,
  });
