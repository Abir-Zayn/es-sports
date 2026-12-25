import X from 'lucide-react-native/icons/x';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIconTile, SlideUpModal, Text } from '@/components/ui';
import { dp, radius, sizes, spacing, useThemedStyles, type Palette } from '@/theme';

/** Room left above a full sheet, so the screen behind stays visible and the sheet reads as a sheet. */
const FILL_TOP_GAP = dp(96);

const stay = () => undefined;

type Props = {
  visible: boolean;
  title: string;
  /** Left out for a step that must be answered: no close button, and Back does nothing. */
  onClose?: () => void;
  /**
   * Runs from near the top down to the keyboard (or the bottom), for content that scrolls, like search
   * results. Without it the sheet is only as tall as its content.
   */
  fill?: boolean;
  children: ReactNode;
};

/**
 * A bottom sheet over a dimmed screen: a title with a close button, then the content. It rises above the
 * keyboard on both platforms, so a field being typed in is never hidden. Back closes it when it can be closed.
 */
export function Sheet({ visible, title, onClose, fill = false, children }: Props) {
  const styles = useThemedStyles(createStyles);
  return (
    <SlideUpModal visible={visible} onClose={onClose ?? stay}>
      {/* A Modal is its own window on Android, so the screen's keyboard handling does not reach it. */}
      <KeyboardAvoidingView style={styles.overlay} behavior="padding">
        <SafeAreaView edges={['bottom']} style={[styles.sheet, fill && styles.fill]} accessibilityViewIsModal>
          <View style={styles.header}>
            <Text variant="heading" accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            {onClose ? (
              <AppIconTile icon={X} size={sizes.iconButton} borderRadius={radius.pill} accessibilityLabel={`Close ${title.toLowerCase()}`} onPress={onClose} />
            ) : null}
          </View>
          {children}
        </SafeAreaView>
      </KeyboardAvoidingView>
    </SlideUpModal>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    overlay: { flex: 1, justifyContent: 'flex-end' },
    sheet: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      paddingHorizontal: sizes.gutter,
      paddingVertical: spacing.xl,
      gap: spacing.md,
      maxHeight: '85%',
    },
    fill: { flex: 1, maxHeight: undefined, marginTop: FILL_TOP_GAP },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
    title: { flex: 1 },
  });
