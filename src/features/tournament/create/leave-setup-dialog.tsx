import { Modal, StyleSheet, View } from 'react-native';

import { Button, ErrorSnackbar, Text } from '@/components/ui';
import { radius, shadows, sizes, spacing, useThemedStyles, type Palette } from '@/theme';

type Props = {
  visible: boolean;
  saving: boolean; saveFailed: boolean;
  discarding: boolean; discardFailed: boolean;
  /** Whether a draft was stored before this form opened, so Discard keeps that one. */
  hadDraft: boolean;
  onSave: () => void; onKeepEditing: () => void; onDiscard: () => void;
};

/** Asked when closing a setup with unsaved changes. */
export function LeaveSetupDialog({ visible, saving, saveFailed, discarding, discardFailed, hadDraft, onSave, onKeepEditing, onDiscard }: Props) {
  const styles = useThemedStyles(createStyles);
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onKeepEditing}>
    <View style={styles.overlay}>
      <View style={styles.dialog} accessibilityViewIsModal>
        <Text variant="heading">Keep this tournament?</Text>
        <ErrorSnackbar message={saveFailed ? 'Could not save. Please try again.' : null} />
        <ErrorSnackbar message={discardFailed ? 'Could not discard your changes. Please try again.' : null} />
        <Button label="Save draft and leave" loading={saving} disabled={discarding} onPress={onSave} />
        <Button label="Keep editing" variant="secondary" disabled={saving || discarding} onPress={onKeepEditing} />
        <Button label="Discard" variant="ghost" loading={discarding} disabled={saving}
          accessibilityHint={hadDraft ? 'Leaves without saving these changes' : 'Leaves without saving a draft'} onPress={onDiscard} />
      </View>
    </View>
  </Modal>;
}

const createStyles = (colors: Palette) => StyleSheet.create({
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', padding: spacing.xl },
  dialog: { padding: sizes.cardPadding, backgroundColor: colors.surface, borderRadius: radius.lg, ...shadows.card, gap: spacing.md, maxWidth: 480, width: '100%', alignSelf: 'center' },
});
