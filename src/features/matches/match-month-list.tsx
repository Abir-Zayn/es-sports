import { StyleSheet, View } from 'react-native';

import { FixtureTile } from '@/components/match/fixture-tile';
import { Text } from '@/components/ui';
import { useOpenMatch, type MatchState } from '@/features/match/utils/use-match-routes';
import { spacing, typography, useThemedStyles, type Palette } from '@/theme';
import type { Fixture, FixtureState } from '@/types/cricket';

import { groupMatchesByMonth } from './match-groups';

/** A forfeited match is over, so it opens its scorecard like any other result. */
const screenFor: Record<FixtureState, MatchState> = {
  live: 'live',
  upcoming: 'upcoming',
  result: 'result',
  forfeited: 'result',
};

type Props = {
  fixtures: Fixture[]; newestFirst: boolean;
  /** Replaces opening the match. */
  onOpen?: (fixture: Fixture) => void;
};

/** Month headings over flat match bars. */
export function MatchMonthList({ fixtures, newestFirst, onOpen }: Props) {
  const openMatch = useOpenMatch();
  const styles = useThemedStyles(createStyles);
  return (
    <>
      {groupMatchesByMonth(fixtures, newestFirst).map((slice) => (
        <View key={slice.key} style={styles.slice}>
          {slice.heading ? <Text style={styles.heading}>{slice.heading}</Text> : null}
          {slice.fixtures.map((fixture) => (
            <FixtureTile key={fixture.id} fixture={fixture} onPress={() => (onOpen ? onOpen(fixture) : openMatch(fixture.id, screenFor[fixture.state]))} />
          ))}
        </View>
      ))}
    </>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    slice: { gap: spacing.md },
    heading: { ...typography.headlineMd, color: colors.text },
  });
