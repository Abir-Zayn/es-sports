import CalendarDays from 'lucide-react-native/icons/calendar-days';
import ClipboardList from 'lucide-react-native/icons/clipboard-list';
import MapPin from 'lucide-react-native/icons/map-pin';
import type { ComponentType, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppBadge, AppIconTile, Card, InitialsAvatar, SectionHeader, Text } from '@/components/ui';
import { initialsOf } from '@/lib/initials';
import { dp, radius, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import type { PersonRecord } from '../../data/tournament-repository';
import type { OverviewStatus } from './overview-status';

type Icon = ComponentType<{ size?: number; color?: string }>;

/** A title over its card; every Overview block below the status is one. */
export function OverviewSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={sectionStyle}>
      <SectionHeader title={title} flush />
      {children}
    </View>
  );
}
const sectionStyle = { gap: spacing.md };

/** Fill and text colour for each status, wherever a tournament's status is shown. Only one being played gets colour. */
export const statusColors = (kind: OverviewStatus['kind'], colors: Palette) => ({
  upcoming: { bg: colors.surfaceRaised, ink: colors.text },
  live: { bg: colors.primarySoft, ink: colors.link },
  ended: { bg: colors.surfaceRaised, ink: colors.textMuted },
  closed: { bg: colors.surfaceRaised, ink: colors.textMuted },
}[kind]);

/** The countdown as a headline with its status, then dates, venue and registration as icon rows. */
export function StatusCard({ status, dates, venue, registration }: { status: OverviewStatus; dates: string; venue: string; registration: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const chip = statusColors(status.kind, colors);
  const line = (glyph: Icon, label: string, text: string) => (
    <View style={styles.row} accessible accessibilityLabel={`${label}: ${text}`}>
      <AppIconTile icon={glyph} iconColor={colors.textMuted} />
      <View style={styles.rowText}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{text}</Text>
      </View>
    </View>
  );
  return (
    <Card padding="tight" style={styles.status}>
      <View style={styles.statusRow} accessible accessibilityLabel={`${status.label}. ${status.detail}`}>
        <Text style={styles.headline}>{status.detail}</Text>
        <AppBadge label={status.label} backgroundColor={chip.bg} color={chip.ink} dot={status.kind === 'live'} />
      </View>
      {line(CalendarDays, 'Dates', dates)}
      {line(MapPin, 'Venue', venue)}
      {registration ? line(ClipboardList, 'Registration', registration) : null}
    </Card>
  );
}

/** "3 of 4 joined" with a bar; full when every planned team is in. */
export function TeamsProgress({ joined, planned }: { joined: number | null; planned: number }) {
  const styles = useThemedStyles(createStyles);
  const share = joined == null || planned <= 0 ? 0 : Math.min(1, joined / planned);
  const full = joined != null && joined >= planned;
  return (
    <Card padding="tight" style={styles.progress}>
      <View style={styles.progressText}>
        <Text style={styles.value}>{joined == null ? `${planned} planned` : `${joined} of ${planned} joined`}</Text>
        {full ? <Text style={styles.label}>All teams are in</Text> : null}
      </View>
      <View style={styles.track} accessible accessibilityRole="progressbar" accessibilityLabel="Teams joined"
        accessibilityValue={{ min: 0, max: planned, now: joined ?? 0 }}>
        <View style={[styles.fill, { width: `${Math.round(share * 100)}%` }]} />
      </View>
    </Card>
  );
}

/** One staff member in a `SettingsGroup`: their own photo (not a tournament image), name and role. */
export function PersonRow({ person, role }: { person: PersonRecord; role: string }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.row, styles.person]} accessible accessibilityLabel={`${person.name}, ${role}`}>
      <InitialsAvatar label={initialsOf(person.name)} imageUri={person.avatarUrl} size={sizes.avatar} />
      <View style={styles.rowText}>
        <Text style={styles.value} numberOfLines={1}>{person.name}</Text>
        <Text style={styles.label}>{role}</Text>
      </View>
    </View>
  );
}

const createStyles = (colors: Palette) => StyleSheet.create({
  status: { gap: spacing.lg },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  headline: { ...typography.headlineLg, color: colors.text, flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowText: { flex: 1, minWidth: 0, gap: dp(2) },
  label: { ...typography.bodySm, color: colors.textMuted },
  value: { ...typography.bodyMd, color: colors.text },
  progress: { gap: spacing.md },
  progressText: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  track: { height: dp(8), borderRadius: radius.pill, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.primary },
  person: { paddingHorizontal: sizes.cardPaddingTight, paddingVertical: spacing.md },
});
