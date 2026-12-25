import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { sizes, spacing, typography, useThemedStyles, type Palette } from '@/theme';

import { byVotes, fanPick, voteShare } from '../awards';
import type { Hall, HallFilter, HallPick, HallPlayer } from '../types';
import { NomineeRow } from './nominee-row';

type Props = {
  hall: Hall; /** By points for the figures' pick, by votes for the fans'. */ filter: HallFilter; photos: Record<string, string>; viewerId: string;
  onVote: (playerId: string, vote: boolean) => void; onOpen: (player: HallPlayer) => void;
};

/** The nominees: the race while the period is on, the ballot for the 7 days after it, then how people voted. */
export function NomineeList({ hall, filter, photos, viewerId, onVote, onOpen }: Props) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const { status, players } = hall;
  const leader = fanPick(players);
  const voting = status === 'voting';
  const showShares = filter !== 'system' && (voting || (status === 'final' && leader !== null));
  // While people vote, the order by votes is the one the list opened with, so no row moves from under a finger.
  const [opened] = useState(() => byVotes(players).map(({ id }) => id));
  const byOpened = () => [...players].sort((a, b) => opened.indexOf(a.id) - opened.indexOf(b.id));
  const rows = filter === 'voted' && voting ? byOpened() : filter === 'voted' || (filter === 'all' && status === 'final') ? byVotes(players) : players;
  const tagsOf = ({ id }: HallPlayer): HallPick[] => [...(id === players[0]?.id ? ['system' as const] : []), ...(id === leader?.id ? ['voted' as const] : [])];
  const [title, note] = voting ? [t('hallOfFame.ballotTitle'), t('hallOfFame.ballotNote')]
    : filter === 'system' ? [t('hallOfFame.pointsTitle'), null] : status === 'running' || !leader ? [t('hallOfFame.runningTitle'), status === 'running' ? t('hallOfFame.runningNote') : null]
      : [t('hallOfFame.resultsTitle'), null];
  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        {note ? <Text muted>{note}</Text> : null}
      </View>
      <Card padding="none" style={styles.card}>
        {rows.map((player, i) => (
          <View key={player.id} style={i > 0 && styles.divider}>
            <NomineeRow player={player} place={i + 1} tags={tagsOf(player)} photo={photos[player.id]} own={player.id === viewerId} lead={player.id === leader?.id}
              share={showShares ? voteShare(player, players) : undefined} onVote={voting ? (vote) => onVote(player.id, vote) : undefined}
              onOpen={() => onOpen(player)} />
          </View>
        ))}
      </Card>
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    section: { gap: spacing.md },
    head: { gap: spacing.xs },
    title: typography.headlineLg,
    card: { paddingHorizontal: sizes.cardPaddingTight, paddingVertical: spacing.xs },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  });
