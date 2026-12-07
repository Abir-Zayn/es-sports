import { useMutation } from '@tanstack/react-query';
import { StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { spacing, useThemedStyles, type Palette } from '@/theme';

import { GROUPS } from '../create/draft';
import { setRoundGroups } from '../data/rounds-repository';
import { tournamentErrorText } from '../data/tournament-errors';
import { ChoiceChips } from '../schedule-builder/components/choice-chips';

type Props = {
  tournamentId: string; round: number; groups: number; size: number; advance: number;
  onChanged: () => void; onClose: () => void;
};

/** Opened by the edit icon: change how many groups the round has. Saving redraws the groups at random. */
export function GroupCountEditor({ tournamentId, round, groups, size, advance, onChanged, onClose }: Props) {
  const styles = useThemedStyles(createStyles);
  const max = Math.min(GROUPS.max, Math.floor(size / GROUPS.perGroupMin));
  const save = useMutation({
    mutationFn: (next: number) => setRoundGroups(tournamentId, round, next, Math.max(1, Math.min(advance, Math.floor(size / next) - 1))),
    onSuccess: () => { onChanged(); onClose(); },
  });
  return (
    <View style={styles.gap}>
      <ChoiceChips label="Number of groups" value={groups} onChange={(n) => n !== groups && save.mutate(n)}
        choices={Array.from({ length: Math.max(0, max - 1) }, (_, i) => ({ value: i + 2, label: String(i + 2), spoken: `${i + 2} groups` }))} />
      <Text muted>Changing the number of groups redraws the teams at random.</Text>
      {save.error ? <Text accessibilityRole="alert" style={styles.error}>{tournamentErrorText(save.error)}</Text> : null}
      <Button label="Cancel" variant="secondary" size="compact" loading={save.isPending} onPress={onClose} />
    </View>
  );
}

const createStyles = (colors: Palette) => StyleSheet.create({
  gap: { gap: spacing.md },
  error: { color: colors.danger },
});
