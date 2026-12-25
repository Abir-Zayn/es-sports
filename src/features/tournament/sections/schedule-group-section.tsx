import { StyleSheet, View } from 'react-native';

import { FixtureTile } from '@/components/match/fixture-tile';
import { Text } from '@/components/ui';
import { shareFixture } from '@/features/match/utils/share-match';
import { useOpenMatch } from '@/features/match/utils/use-match-routes';
import { spacing, typography, useThemedStyles, type Palette } from '@/theme';
import type { Fixture } from '@/types/cricket';

import type { ScheduleGroup } from '../schedule';

type Props = {
  group: ScheduleGroup;
  showTitle: boolean;
  showBadge?: boolean;
  badgeLabel?: string;
  /** False for fixtures that have no match page yet (a published schedule before scoring starts). */
  openable?: boolean;
  /** A badge for one fixture only, e.g. "Cancelled"; overrides the group badge. */
  badgeFor?: (fixture: Fixture) => string | null;
  matchIdFor?: (fixture: Fixture) => string | undefined;
};

/** A forfeited match has no result and is not live, so it opens on Info. */
const openState = (state: Fixture['state']) => (state === 'live' ? 'live' : state === 'result' ? 'result' : 'upcoming');

/** Live now, Upcoming or Results: month headings over flat bars (a live match has no month heading). */
export function ScheduleGroupSection({ group, showTitle, showBadge = false, badgeLabel, openable = true, badgeFor, matchIdFor }: Props) {
  const openMatch = useOpenMatch();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.group}>
      {showTitle ? (
        <Text accessibilityRole="header" style={styles.title}>
          {group.title}
        </Text>
      ) : null}
      {group.slices.map(({ key, heading, fixtures }) => (
        <View key={key} style={styles.slice}>
          {heading ? <Text style={styles.heading}>{heading}</Text> : null}
          {fixtures.map((fixture) => (
            <FixtureTile
              key={fixture.id}
              fixture={fixture}
              showBadge={showBadge || Boolean(badgeFor?.(fixture))}
              badgeLabel={badgeFor?.(fixture) ?? badgeLabel}
              // Live and finished matches are shared from their own page, which has the full score.
              onShare={fixture.state === 'upcoming' && !badgeFor?.(fixture) ? () => void shareFixture(fixture) : undefined}
              onPress={openable && (!matchIdFor || matchIdFor(fixture)) ? () => openMatch(matchIdFor?.(fixture) ?? fixture.id, openState(fixture.state)) : undefined}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    group: { gap: spacing.md },
    title: { ...typography.labelUppercase, color: colors.textMuted },
    slice: { gap: spacing.md },
    heading: { ...typography.headlineMd, color: colors.text },
  });
