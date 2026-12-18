import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { avatarGradients, dp, fontWeight, radius, sp, spacing, type TeamTone } from '@/theme';

export type MatchIntroHudProps = {
  teamAName: string;
  teamBName: string;
  toneA: TeamTone;
  toneB: TeamTone;
  /** Formatted match date, e.g. "18 Dec 2026". */
  dateLabel: string;
  /** Formatted venue/location; null when the user skipped it. */
  locationLabel: string | null;
  /** Formatted overs, e.g. "20 overs" or "2 days · 40 overs a day". */
  oversLabel: string;
  /** Optional tournament stage/match line (e.g. "Match 1 · Semi-final"). */
  stageLabel?: string | null;
};

/**
 * Geometric sports-broadcast HUD card displaying team names, match date, optional location,
 * overs, and tournament stage.
 */
export const MatchIntroHud = memo(function MatchIntroHud({
  teamAName,
  teamBName,
  toneA,
  toneB,
  dateLabel,
  locationLabel,
  oversLabel,
  stageLabel,
}: MatchIntroHudProps) {
  const { t } = useTranslation();
  const [lightA] = avatarGradients[toneA];
  const [lightB] = avatarGradients[toneB];

  const rows: { key: string; label: string; value: string }[] = [
    { key: 'date', label: t('scoring.intro.matchDate'), value: dateLabel },
    ...(locationLabel ? [{ key: 'location', label: t('scoring.intro.location'), value: locationLabel }] : []),
    { key: 'overs', label: t('scoring.intro.overs'), value: oversLabel },
    ...(stageLabel ? [{ key: 'stage', label: t('scoring.intro.stage'), value: stageLabel }] : []),
  ];

  return (
    <View style={styles.frame}>
      {/* Left & right luminous corner accent rails matching the broadcast frame */}
      <View style={[styles.cornerLeft, { borderColor: lightA }]} pointerEvents="none" />
      <View style={[styles.cornerRight, { borderColor: lightB }]} pointerEvents="none" />

      {/* Team A vs Team B header strip */}
      <View style={styles.headerBar}>
        <View style={[styles.sideAccent, { backgroundColor: lightA }]} />
        <Text style={[styles.teamName, styles.teamLeft]} numberOfLines={2}>
          {teamAName}
        </Text>
        <View style={styles.headerDivider} />
        <Text style={[styles.teamName, styles.teamRight]} numberOfLines={2}>
          {teamBName}
        </Text>
        <View style={[styles.sideAccent, { backgroundColor: lightB }]} />
      </View>

      {/* Broadcast details rows */}
      <View style={styles.rows}>
        {rows.map((row, index) => (
          <View key={row.key} style={[styles.row, index === rows.length - 1 && styles.rowLast]}>
            <Text style={styles.rowText} numberOfLines={2}>
              <Text style={styles.rowLabel}>{row.label.toUpperCase()}: </Text>
              <Text style={styles.rowValue}>{row.value}</Text>
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(148, 179, 224, 0.34)',
    backgroundColor: 'rgba(8, 17, 36, 0.84)',
    overflow: 'hidden',
  },
  cornerLeft: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: dp(26),
    height: dp(26),
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderTopLeftRadius: radius.md,
  },
  cornerRight: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: dp(26),
    height: dp(26),
    borderTopWidth: 2,
    borderRightWidth: 2,
    borderTopRightRadius: radius.md,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
    backgroundColor: 'rgba(15, 29, 58, 0.9)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 179, 224, 0.24)',
  },
  sideAccent: {
    width: dp(4),
    alignSelf: 'stretch',
    borderRadius: radius.pill,
  },
  teamName: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: sp(16),
    lineHeight: sp(20),
    fontWeight: fontWeight.heading,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  teamLeft: {
    textAlign: 'left',
  },
  teamRight: {
    textAlign: 'right',
  },
  headerDivider: {
    width: 1,
    height: dp(24),
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    transform: [{ rotate: '18deg' }],
  },
  rows: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
  },
  row: {
    paddingVertical: spacing.sm + dp(2),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(148, 179, 224, 0.22)',
    alignItems: 'center',
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  rowText: {
    textAlign: 'center',
    fontSize: sp(13),
    lineHeight: sp(18),
  },
  rowLabel: {
    color: '#93B4E0',
    fontSize: sp(12),
    lineHeight: sp(17),
    fontWeight: fontWeight.heading,
    letterSpacing: 0.9,
  },
  rowValue: {
    color: '#FFFFFF',
    fontSize: sp(13),
    lineHeight: sp(18),
    fontWeight: fontWeight.heading,
  },
});
