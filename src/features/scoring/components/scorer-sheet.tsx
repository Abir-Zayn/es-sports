import X from 'lucide-react-native/icons/x';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIconTile, SlideUpModal, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { radius, sizes, spacing, useThemedStyles, type Palette } from '@/theme';

export function ScorerSheet({ title, visible, onClose, children }: {
  title: string; visible: boolean; onClose: () => void; children: ReactNode;
}) {
  const s = useThemedStyles(styles);
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const closeLabel = t('common.close');
  return (
    <SlideUpModal visible={visible} onClose={onClose}>
      <View style={s.overlay}>
        <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, sizes.cardPaddingTight) }]} accessibilityViewIsModal>
          <View style={s.header}><Text variant="heading">{title}</Text><AppIconTile icon={X} accessibilityLabel={closeLabel} onPress={onClose} /></View>
          <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </View>
      </View>
    </SlideUpModal>
  );
}

const styles = (c: Palette) => StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '85%', backgroundColor: c.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: sizes.gutter, gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  content: { gap: spacing.lg, paddingBottom: spacing.sm },
});
