import type { ComponentProps } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { SettingsRow } from '@/components/ui';
import { sizes } from '@/theme';

import { Sheet } from './sheet';

export type SheetAction = Pick<ComponentProps<typeof SettingsRow>, 'icon' | 'label' | 'destructive' | 'disabled'> & { onPress: () => void };

/** A short list of things to do, one per row. Each row opens its own sheet or closes this one. */
export function ActionSheet({ visible, title, actions, onClose }: { visible: boolean; title: string; actions: SheetAction[]; onClose: () => void }) {
  // iOS can only open the next sheet once this one is gone.
  if (!visible && Platform.OS === 'ios') return null;
  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      <View style={styles.rows}>
        {actions.map((action) => <SettingsRow key={action.label} {...action} />)}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  // Rows bring their own side padding; pulling them out lines their icons up with the title.
  rows: { marginHorizontal: -sizes.cardPaddingTight },
});
