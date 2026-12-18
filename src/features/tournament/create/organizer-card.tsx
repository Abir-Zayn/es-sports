import Trash from 'lucide-react-native/icons/trash';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIconTile, Card, InitialsAvatar, Text } from '@/components/ui';
import { initialsOf } from '@/lib/initials';
import { dp, radius, sizes, spacing, typography, useTheme, type Palette } from '@/theme';

import type { OverviewStatus } from '../real/overview/overview-status';

type Status = 'draft' | OverviewStatus['kind'];

/** The same yellow in both themes: the palette's amber is a brown in light mode. */
const IN_PROGRESS = '#EAB308';
const statusColor = (status: Status, colors: Palette) => ({
  draft: colors.textMuted, upcoming: colors.info, live: IN_PROGRESS, ended: colors.success, closed: colors.success,
}[status]);

type Props = {
  name: string;
  imageUri?: string | null;
  /** Where and when. */
  detail: string;
  status: { kind: Status; label: string };
  /** Overs, teams and the like, beside the status. */
  format: string;
  openLabel: string;
  onPress: () => void;
  /** Omit when this account may not delete it. */
  onDelete?: () => void;
};

/**
 * One tournament on the Organizer desk, draft or published. Name first, then where and when; the footer says how it
 * stands. The delete button floats over the card, so the whole card opens it.
 */
export function OrganizerCard({ name, imageUri, detail, status, format, openLabel, onPress, onDelete }: Props) {
  const { colors } = useTheme();
  const tint = statusColor(status.kind, colors);
  return (
    <Card padding="none">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={openLabel}
        accessibilityHint={`${status.label}. ${detail}. ${format}.`}
        onPress={onPress}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <View style={styles.top}>
          <InitialsAvatar label={initialsOf(name)} imageUri={imageUri} shape="square" size={dp(52)} />
          <View style={styles.info}>
            <Text variant="headlineMd" numberOfLines={2}>{name}</Text>
            <Text variant="caption" muted>{detail}</Text>
          </View>
        </View>
        <View style={[styles.footer, { borderTopColor: colors.border }, onDelete && styles.besideDelete]}>
          <View style={styles.status}>
            <View style={[styles.ring, { borderColor: tint }]}><View style={[styles.core, { backgroundColor: tint }]} /></View>
            <Text style={styles.statusLabel}>{status.label}</Text>
          </View>
          <Text variant="caption" muted style={styles.format}>{format}</Text>
        </View>
      </Pressable>
      {onDelete ? (
        <View style={styles.delete}>
          <AppIconTile
            icon={Trash}
            size={DELETE_SIZE}
            iconSize={sizes.iconSmall}
            backgroundColor="transparent"
            iconColor={colors.textMuted}
            accessibilityLabel={`Delete ${name}`}
            onPress={onDelete}
          />
        </View>
      ) : null}
    </Card>
  );
}

const DELETE_SIZE = Math.max(48, sizes.iconButton);

const styles = StyleSheet.create({
  row: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.lg },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  info: { flex: 1, minWidth: 0, gap: dp(2) },
  footer: { minHeight: DELETE_SIZE, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
  besideDelete: { paddingEnd: DELETE_SIZE - spacing.sm },
  status: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  ring: { width: dp(16), height: dp(16), borderRadius: radius.pill, borderWidth: dp(2), alignItems: 'center', justifyContent: 'center' },
  core: { width: dp(8), height: dp(8), borderRadius: radius.pill },
  statusLabel: typography.labelSm,
  format: { flex: 1 },
  // Lines the icon, not its touch area, up with the card's padding.
  delete: { position: 'absolute', end: spacing.lg - (DELETE_SIZE - sizes.iconSmall) / 2, bottom: 0 },
  pressed: { transform: [{ scale: 0.95 }] },
});
