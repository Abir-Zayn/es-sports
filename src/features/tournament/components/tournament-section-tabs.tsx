import { useEffect, useRef, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppTabs } from '@/components/ui';
import { prefersReducedMotion } from '@/lib/reduce-motion';
import { sizes, spacing, useThemedStyles, type Palette } from '@/theme';

import { tournamentSections, type TournamentSectionId } from '../sections';

type Props = { selected: TournamentSectionId; onSelect: (section: TournamentSectionId) => void };

/** Horizontally scrollable tournament navigation tabs: Overview, Matches, Table, Knockout, Stats, Groups. */
export function TournamentSectionTabs({ selected, onSelect }: Props) {
  const styles = useThemedStyles(createStyles);
  const strip = useRef<ComponentRef<typeof ScrollView>>(null);
  const width = useRef({ strip: 0, content: 0 });

  // Scrolls as far along as the tab is, which keeps it in view after a swipe picks one that was off screen.
  const reveal = (animated: boolean) => {
    const at = tournamentSections.findIndex((section) => section.id === selected) / (tournamentSections.length - 1);
    strip.current?.scrollTo({ x: at * Math.max(0, width.current.content - width.current.strip), animated });
  };
  useEffect(() => reveal(!prefersReducedMotion()), [selected]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={styles.bar}>
      <ScrollView
        ref={strip}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        onLayout={(e) => { width.current.strip = e.nativeEvent.layout.width; reveal(false); }}
        onContentSizeChange={(content) => { width.current.content = content; reveal(false); }}
      >
        <AppTabs tabs={[...tournamentSections]} selected={selected} onSelect={onSelect} outlined={false} />
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    bar: {
      marginTop: spacing.lg,
      paddingBottom: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    scrollContent: {
      paddingHorizontal: sizes.gutter,
    },
  });
