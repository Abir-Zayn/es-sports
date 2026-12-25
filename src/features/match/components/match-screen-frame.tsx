import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { dp, sizes, spacing, useThemedStyles, type Palette } from '@/theme';

import type { MatchTabId } from '../types';
import { useMatchRoutes } from '../utils/use-match-routes';
import { MatchCompactHeader } from './match-compact-header';
import { MatchTabs } from './match-tabs';

type Props = {
  matchId: string;
  tab: MatchTabId;
  /** The match's own title lines, blank until the match has loaded. */
  title?: string;
  subtitle?: string;
  /** Shows the LIVE chip; off while loading and once the match is over. */
  live?: boolean;
  /** Shares the match; absent until it has loaded. */
  onShare?: () => void;
  children: ReactNode;
};

/** Shared shell of the match's Scorecard, Overs, Wagon and Info screens: compact header, tabs, then content. */
export function MatchScreenFrame({ matchId, tab, title = '', subtitle = '', live = false, onShare, children }: Props) {
  const styles = useThemedStyles(createStyles);
  const { goBack } = useMatchRoutes(matchId);
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <MatchCompactHeader title={title} subtitle={subtitle} live={live} onBack={goBack} onShare={onShare} />
      <View style={styles.tabs}>
        <MatchTabs matchId={matchId} selected={tab} />
      </View>
      <View style={styles.body}>{children}</View>
    </ScrollView>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    screen: { flex: 1 },
    content: { paddingBottom: spacing.xxl + spacing.xl },
    tabs: { marginTop: dp(2) },
    body: { paddingHorizontal: sizes.gutter, paddingTop: spacing.xl, gap: sizes.sectionGap },
  });
