import { useQuery } from '@tanstack/react-query';
import CloudOff from 'lucide-react-native/icons/cloud-off';
import Trophy from 'lucide-react-native/icons/trophy';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';
import type { StatMode } from '@/types/cricket';

import { RankedBoard } from '../components/ranked-board';
import { StatFilters } from '../components/stat-filters';
import { StatMessage, StatSkeleton } from '../components/stat-status';
import { rankPlayers, tournamentEconomyMinBalls } from '../data/player-stats';
import { fetchPlayerTotals, playerStatsKey } from '../data/player-stats-repository';
import { tournamentErrorText } from '../data/tournament-errors';
import type { TournamentRecord } from '../data/tournament-repository';
import { useTournamentMatchUpdates } from './use-tournament-match-updates';

const modeOptions: { id: StatMode; label: string }[] = [
  { id: 'bat', label: 'Batting' },
  { id: 'bowl', label: 'Bowling' },
];

type Props = { tournament: TournamentRecord };

/** Top players of a published tournament: batting or bowling, a category, the top three, then the rest. */
export function RealTournamentStats({ tournament }: Props) {
  useTournamentMatchUpdates(tournament.id, 'stats');
  const [mode, setMode] = useState<StatMode>('bat');
  const [categoryId, setCategoryId] = useState<Record<StatMode, string>>({ bat: 'runs', bowl: 'wickets' });
  const totals = useQuery({ queryKey: playerStatsKey(tournament.id), queryFn: () => fetchPlayerTotals(tournament.id), staleTime: 30_000 });
  const boards = useMemo(() => {
    const players = totals.data ?? [];
    return rankPlayers(players, { minEconomyBalls: tournamentEconomyMinBalls(players) });
  }, [totals.data]);

  if (totals.isPending) return <StatSkeleton label="Loading top players" />;
  if (totals.isError) {
    return <StatMessage icon={CloudOff} message={tournamentErrorText(totals.error)} action="Try again" onAction={() => void totals.refetch()} />;
  }
  if ((totals.data ?? []).length === 0) {
    return <StatMessage icon={Trophy} message="No match has finished yet. Top players appear here once results come in." />;
  }
  const categories = boards[mode];
  const board = categories.find((c) => c.id === categoryId[mode]) ?? categories[0];
  return (
    <View style={styles.gap}>
      <StatFilters modes={modeOptions} mode={mode} onMode={setMode} modeLabel="Stat type"
        categories={categories.map((c) => ({ id: c.id, label: c.label }))} category={board.id}
        onCategory={(id) => setCategoryId((current) => ({ ...current, [mode]: id }))} />
      <RankedBoard key={board.id} board={board} />
    </View>
  );
}

const styles = StyleSheet.create({ gap: { gap: spacing.lg } });
