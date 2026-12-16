import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { useAuth } from '@/features/auth';
import { sizes, spacing, useTheme, useThemedStyles, type Palette } from '@/theme';

import { SectionPager } from '../components/section-pager';
import { TournamentCompactHeader } from '../components/tournament-compact-header';
import { TournamentSectionTabs } from '../components/tournament-section-tabs';
import { oversLabel } from '../create/draft';
import { tournamentErrorText } from '../data/tournament-errors';
import { fetchTournament, fetchTournamentStaff, tournamentKey } from '../data/tournament-repository';
import { tournamentSections, type TournamentSectionId } from '../sections';
import { RealKnockout } from '../knockout/real-knockout';
import { useTournamentRoutes } from '../use-tournament-routes';
import { RealTournamentMatches } from './real-tournament-matches';
import { RealTournamentOverview } from './real-tournament-overview';
import { RealTournamentStats } from './real-tournament-stats';
import { RealTournamentTable } from './real-tournament-table';
import { RealTournamentTeams } from './real-tournament-teams';

type Props = {
  id: string;
  /** The section to open on; tabs and swipes then switch in place, so the header stays still. */
  section: TournamentSectionId;
};

const initials = (name: string) => name.split(/\s+/).filter(Boolean).map((word) => word[0]).join('').slice(0, 3).toUpperCase() || 'T';

/** A published tournament, read from the server. The knockout tree is not built yet. */
export function RealTournamentScreen({ id, section: first }: Props) {
  const [section, setSection] = useState(first);
  const page = useRef<ComponentRef<typeof ScrollView>>(null);
  const openSection = (next: TournamentSectionId) => {
    if (next === section) return;
    page.current?.scrollTo({ y: 0, animated: false });
    setSection(next);
  };
  const { colors } = useTheme();
  const router = useRouter();
  const styles = useThemedStyles(createStyles);
  const { session } = useAuth();
  const { goBack } = useTournamentRoutes(id);
  const tournament = useQuery({ queryKey: tournamentKey(id), queryFn: () => fetchTournament(id) });
  const staff = useQuery({ queryKey: [...tournamentKey(id), 'staff'], queryFn: () => fetchTournamentStaff(id), enabled: tournament.data != null });
  const record = tournament.data;
  // A closed tournament is read-only, so staff lose their change buttons.
  const staffRole = staff.data?.find((member) => member.user.id === session?.user.id)?.role ?? null;
  const role = record?.closedAt ? null : staffRole;
  const manage = () => router.push({ pathname: '/tournament/add-teams', params: { tournamentId: id } });
  const schedule = () => router.push({ pathname: '/tournament/schedule', params: { tournamentId: id } });
  let body;
  if (tournament.isPending) body = <ActivityIndicator color={colors.link} accessibilityLabel="Loading tournament" />;
  else if (tournament.isError) {
    body = (
      <View style={styles.gap}>
        <Text muted>{tournamentErrorText(tournament.error)}</Text>
        <Button label="Try again" variant="secondary" onPress={() => void tournament.refetch()} />
      </View>
    );
  } else if (!record) body = <Text muted>This tournament could not be found.</Text>;
  else if (section === 'overview') body = <RealTournamentOverview tournament={record} staff={staff.data ?? []} canManage={role !== null} isOwner={staffRole === 'owner'} userId={session?.user.id ?? ''} onManage={manage} />;
  else if (section === 'teams') body = <RealTournamentTeams tournament={record} canManage={role !== null} isOwner={role === 'owner'} onManage={manage} />;
  else if (section === 'matches') body = <RealTournamentMatches tournament={record} canSchedule={role === 'owner'} canStart={role !== null} onSchedule={schedule} />;
  else if (section === 'table') body = <RealTournamentTable tournament={record} />;
  else if (section === 'stats') body = <RealTournamentStats tournament={record} />;
  else body = <RealKnockout tournament={record} isOwner={role === 'owner'} />;
  const format = record ? `${oversLabel(record.overs)}${record.closedAt ? ' · Completed' : ''}` : '';
  return (
    <ScrollView ref={page} style={styles.screen} contentContainerStyle={styles.content}>
      <TournamentCompactHeader short={initials(record?.name ?? '')} name={record?.name ?? 'Tournament'} tone="blue" format={format} onBack={goBack} />
      <TournamentSectionTabs selected={section} onSelect={openSection} />
      <SectionPager index={tournamentSections.findIndex((s) => s.id === section)} count={tournamentSections.length}
        onChange={(next) => openSection(tournamentSections[next].id)} style={styles.body}>
        {body}
      </SectionPager>
    </ScrollView>
  );
}

const createStyles = (colors: Palette) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, paddingBottom: spacing.xxl + spacing.xl },
  body: { paddingHorizontal: sizes.gutter, paddingTop: spacing.xl, gap: sizes.sectionGap },
  gap: { gap: spacing.md },
});
