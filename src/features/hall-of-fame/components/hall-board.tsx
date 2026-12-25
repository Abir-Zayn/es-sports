import Clock from 'lucide-react-native/icons/clock';
import { StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { tournamentErrorText } from '@/features/tournament/data/tournament-errors';
import { formatDate, useTranslation } from '@/i18n';
import { sizes, spacing, typography } from '@/theme';

import { picksOf } from '../awards';
import { periodName, voteOpens } from '../period';
import type { Hall, HallFilter, HallKind, HallPick, HallPlayer } from '../types';
import type { HallPeriod } from '../use-hall-of-fame';
import { BoardCarousel, type Slide } from './board-carousel';
import { BOARD } from './board-colors';
import { BoardSlide } from './board-slide';
import { BoardWinner } from './board-winner';
import { HonoursBoard } from './honours-board';
import { PICKS } from './pick-tag';

export const KINDS = ['month', 'season', 'year'] as const;
const TITLES = { month: 'hallOfFame.titleMonth', season: 'hallOfFame.titleSeason', year: 'hallOfFame.titleYear' } as const;

export type Spot = { kind: HallKind; pick: HallPick };
type Props = {
  halls: Record<HallKind, HallPeriod>;
  photos: Record<string, string>;
  filter: HallFilter;
  spot: Spot; onSpot: (spot: Spot) => void;
  /** The place chosen, when it is not the whole country. */
  placeName?: string; onCountry: () => void;
  onTournaments: () => void; onOpen: (player: HallPlayer) => void;
};

/** Who won the month, the season and the year, by the figures and by the fans' votes: one winner to a slide. */
export function HallBoard({ halls, photos, filter, spot, onSpot, placeName, onCountry, onTournaments, onOpen }: Props) {
  const { t } = useTranslation();

  /** What to say and offer when nobody won. */
  function empty(back: number) {
    const label = t(back === 0 ? 'hallOfFame.emptyRunning' : 'hallOfFame.emptyPast');
    if (placeName) return { label: `${label}. ${t('hallOfFame.emptyPlaceNote', { place: placeName })}`, action: t('leaderboard.showCountry'), onAction: onCountry };
    return { label: `${label}. ${t(back === 0 ? 'hallOfFame.emptyRunningNote' : 'hallOfFame.emptyPastNote')}`, action: t('leaderboard.seeTournaments'), onAction: onTournaments };
  }

  function statusOf(hall: Hall) {
    if (hall.status === 'voting') return t('hallOfFame.until', { date: formatDate(hall.voteUntil, 'd MMMM') });
    if (hall.status === 'final') return t('hallOfFame.closed');
    return t('hallOfFame.opens', { date: voteOpens(hall) });
  }

  function slide(kind: HallKind, pick: HallPick): Slide {
    const { data, error, refetch, back } = halls[kind];
    const won = !!data && data.players.length > 0;
    const status = won ? statusOf(data) : null;
    const title = t(TITLES[kind]);
    return {
      id: `${kind}-${pick}`, group: kind, color: PICKS[pick].color,
      label: won ? `${title}, ${t(PICKS[pick].name)}` : title,
      note: status ? (
        <View style={styles.status}>
          <Clock size={sizes.iconSmall} color={BOARD.inkMuted} />
          <Text style={styles.statusText}>{status}</Text>
        </View>
      ) : null,
      content: (
        <BoardSlide title={title} period={data ? periodName(kind, data) : ' '}
          loading={data || error ? undefined : t('hallOfFame.loading')} empty={data && !won ? empty(back) : undefined}>
          {error && !data ? (
            <View style={styles.error} accessibilityLiveRegion="polite">
              <Text style={styles.errorText}>{tournamentErrorText(error)}</Text>
              <Button label={t('common.retry')} variant="secondary" onPress={() => void refetch()} />
            </View>
          ) : null}
          {won ? <BoardWinner hall={data} pick={pick} photos={photos} onOpen={onOpen} /> : null}
        </BoardSlide>
      ),
    };
  }

  const spots = KINDS.flatMap((kind) => (filter === 'all' ? picksOf(halls[kind].data) : [filter]).map((pick): Spot => ({ kind, pick })));
  const exact = spots.findIndex(({ kind, pick }) => kind === spot.kind && pick === spot.pick);
  // The pick may be filtered out, or not exist yet: the award's first slide stands in.
  const index = exact >= 0 ? exact : spots.findIndex(({ kind }) => kind === spot.kind);
  return (
    <HonoursBoard>
      <BoardCarousel slides={spots.map(({ kind, pick }) => slide(kind, pick))} index={index} onIndex={(next) => onSpot(spots[next])} />
    </HonoursBoard>
  );
}

const styles = StyleSheet.create({
  error: { alignItems: 'center', gap: spacing.lg },
  errorText: { color: BOARD.ink, textAlign: 'center' },
  status: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  statusText: { ...typography.bodySm, color: BOARD.inkMuted, flexShrink: 1 },
});
