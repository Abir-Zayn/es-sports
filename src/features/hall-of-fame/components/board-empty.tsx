import Trophy from 'lucide-react-native/icons/trophy';
import { StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { dp, spacing, typography } from '@/theme';

import { BOARD } from './board-colors';
import { SeamRing } from './seam-ring';

type Props = { title: string; note: string; action: string; onAction: () => void };

/** The place on the board nobody has taken yet, and the way to take it. */
export function BoardEmpty({ title, note, action, onAction }: Props) {
  return (
    <View style={styles.box}>
      <SeamRing size={dp(132)} color={BOARD.gilt} open><Trophy size={dp(44)} color={BOARD.gilt} strokeWidth={1.5} /></SeamRing>
      <View style={styles.words}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.note}>{note}</Text>
      </View>
      <Button label={action} onPress={onAction} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: spacing.lg },
  words: { gap: spacing.xs },
  title: { ...typography.headlineLg, color: BOARD.ink, textAlign: 'center' },
  note: { ...typography.bodyMd, color: BOARD.inkMuted, textAlign: 'center' },
});
