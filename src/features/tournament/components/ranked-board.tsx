import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import Users from 'lucide-react-native/icons/users';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeInRight } from 'react-native-reanimated';

import { Button, Text } from '@/components/ui';
import { fetchProfilePhotos } from '@/features/profile/profile-photos';
import { spacing } from '@/theme';
import type { StatLeader } from '@/types/cricket';

import type { RankedCategory } from '../data/player-stats';
import { StatLeaderboard } from './stat-leaderboard';
import { StatSpotlight } from './stat-spotlight';
import { StatMessage } from './stat-status';

/** Players shown before "Show all": the top three plus seven rows. */
export const TOP_COUNT = 10;
/** One page of the photo query; players past it show their initials. */
const PHOTO_LIMIT = 200;

type Props = { board: RankedCategory };

/**
 * One leaderboard: its qualifying rule, the top three, the rest of the top ten, and every other qualifier
 * behind "Show all". Tapping a player opens their profile. Give it `key={board.id}` so a new category starts collapsed.
 */
export function RankedBoard({ board }: Props) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const open = (leader: StatLeader) =>
    leader.id && router.push({ pathname: '/player/[id]', params: { id: leader.id, name: leader.name } });
  const shown = expanded ? board.leaders : board.leaders.slice(0, TOP_COUNT);
  const ids = shown.slice(0, PHOTO_LIMIT).flatMap((leader) => (leader.id ? [leader.id] : []));
  // A missing photo is not an error: the player shows as initials.
  const photos = useQuery({
    queryKey: ['profile-photos', ids], queryFn: () => fetchProfilePhotos(ids), enabled: ids.length > 0, staleTime: 5 * 60_000, placeholderData: keepPreviousData,
  });
  const hidden = board.leaders.length - shown.length;

  return (
    <Animated.View entering={FadeInRight.duration(220)} style={styles.gap}>
      {board.note ? <Text variant="caption" muted>{board.note}</Text> : null}
      {board.leaders.length === 0 ? (
        <StatMessage icon={Users} message="Nobody qualifies for this list yet." />
      ) : (
        <>
          <StatSpotlight leaders={shown} unit={board.unit} secondaryHeading={board.secondaryHeading} photos={photos.data} onPressPlayer={open} />
          {shown.length > 3 ? (
            <StatLeaderboard leaders={shown.slice(3)} unit={board.unit} secondaryHeading={board.secondaryHeading} photos={photos.data}
              onPressPlayer={open} />
          ) : null}
          {hidden > 0 ? (
            <Button label={`Show all ${board.leaders.length} players`} variant="secondary" onPress={() => setExpanded(true)} />
          ) : null}
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({ gap: { gap: spacing.md } });
