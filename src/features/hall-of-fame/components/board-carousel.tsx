import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { dp, radius, sizes, spacing } from '@/theme';

import { BOARD } from './board-colors';

export type Slide = {
  id: string;
  /** Slides of one group sit together in the dots. */
  group: string;
  /** What a screen reader calls it. */
  label: string;
  /** Of its dot while on show. */
  color: string;
  content: ReactNode;
  /** Written beside the dots while on show. */
  note?: ReactNode;
};
type Props = { slides: Slide[]; /** Which one is on show. */ index: number; onIndex: (index: number) => void };

/** Awards to swipe through, one at a time, with a dot for each. As tall as the one on show. */
export function BoardCarousel({ slides, index, onIndex }: Props) {
  const { t } = useTranslation();
  // The page's gutters and the board's border are outside it.
  const width = useWindowDimensions().width - 2 * sizes.gutter - 2;
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [heights, setHeights] = useState<Record<string, number>>({});
  // Follows the tabs above. After a swipe it is already there.
  useEffect(() => { scroll.current?.scrollTo({ x: index * width, animated: true }); }, [index, width]);
  const step = (by: number) => onIndex(Math.min(slides.length - 1, Math.max(0, index + by)));

  return (
    <View>
      <ScrollView ref={scroll} testID="hall-carousel" horizontal pagingEnabled showsHorizontalScrollIndicator={false} overScrollMode="never"
        style={{ height: heights[slides[index]?.id] }} contentContainerStyle={styles.track}
        // An award that loads can add a slide before this one; stay on the same award.
        onContentSizeChange={() => scroll.current?.scrollTo({ x: index * width, animated: false })}
        onMomentumScrollEnd={({ nativeEvent }) => {
          const next = Math.round(nativeEvent.contentOffset.x / width);
          if (next !== index && slides[next]) onIndex(next);
        }}>
        {slides.map(({ id, content }, i) => (
          <View key={id} style={{ width }} accessibilityElementsHidden={i !== index} importantForAccessibility={i === index ? 'auto' : 'no-hide-descendants'}
            onLayout={({ nativeEvent: { layout } }) => setHeights((all) => (all[id] === layout.height ? all : { ...all, [id]: layout.height }))}>
            {content}
          </View>
        ))}
      </ScrollView>
      <View style={styles.foot}>
        <View style={styles.note}>{slides[index]?.note}</View>
        <View style={styles.dots} accessible accessibilityRole="adjustable" accessibilityLabel={t('hallOfFame.slides')}
          accessibilityValue={{ text: t('hallOfFame.slide', { name: slides[index]?.label ?? '', number: index + 1, total: slides.length }) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={({ nativeEvent }) => step(nativeEvent.actionName === 'increment' ? 1 : -1)}>
          {slides.map(({ id, group, color }, i) => (
            <View key={id} style={[styles.dot, i > 0 && slides[i - 1].group !== group && styles.apart, i === index && [styles.current, { backgroundColor: color }]]} />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { alignItems: 'flex-start' },
  foot: { minHeight: dp(20), flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginHorizontal: spacing.lg, marginBottom: spacing.lg },
  note: { flex: 1, minWidth: 0 },
  dots: { flexDirection: 'row', alignItems: 'center', gap: dp(6) },
  dot: { width: dp(6), height: dp(6), borderRadius: radius.pill, backgroundColor: BOARD.inkMuted, opacity: 0.45 },
  apart: { marginLeft: spacing.sm },
  current: { width: dp(18), opacity: 1 },
});
