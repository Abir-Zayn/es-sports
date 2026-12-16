import { memo, useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Modal, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { prefersReducedMotion } from '@/lib/reduce-motion';
import { useThemedStyles, type Palette } from '@/theme';

import { SnackbarHost } from './snackbar';

const OPEN_MS = 240;
const CLOSE_MS = 180;

type Props = { visible: boolean; onClose: () => void; children: ReactNode };

/** Keeps the last open content while the sheet slides away, since callers clear it the moment they close. */
const HeldContent = memo(function HeldContent({ children }: Props) { return children; }, (_, next) => !next.visible);

/**
 * A see-through window for a bottom sheet: the dim fades while the sheet slides up, and both reverse on close. Only
 * opacity and translation move, on the native driver, so nothing is laid out or rendered per frame.
 */
export function SlideUpModal(props: Props) {
  // iOS cannot present a sheet while another is still leaving, and some choices open the next sheet at once.
  return Platform.OS === 'android' ? <AndroidSlideUp {...props} /> : <IosSlideUp {...props} />;
}

function IosSlideUp({ visible, onClose, children }: Props) {
  const s = useThemedStyles(styles);
  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <View style={[s.fill, s.dim]}>{children}</View>
    <SnackbarHost />
  </Modal>;
}

function AndroidSlideUp(props: Props) {
  const { visible, onClose } = props;
  const s = useThemedStyles(styles);
  const { height } = useWindowDimensions();
  const [progress] = useState(() => new Animated.Value(0));
  // Stays mounted through the closing slide.
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (!mounted) return undefined;
    const animation = Animated.timing(progress, {
      toValue: visible ? 1 : 0, duration: prefersReducedMotion() ? 0 : visible ? OPEN_MS : CLOSE_MS,
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic), useNativeDriver: true,
    });
    animation.start(({ finished }) => { if (finished && !visible) setMounted(false); });
    return () => animation.stop();
  }, [visible, mounted, progress]);

  if (!mounted) return null;
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [height, 0] });
  return <Modal visible transparent animationType="none" onRequestClose={onClose}>
    <Animated.View style={[StyleSheet.absoluteFill, s.dim, { opacity: progress }]} />
    <Animated.View style={[s.fill, { transform: [{ translateY }] }]} pointerEvents={visible ? 'auto' : 'none'}>
      <HeldContent {...props} />
    </Animated.View>
    {visible ? <SnackbarHost /> : null}
  </Modal>;
}

const styles = (c: Palette) => StyleSheet.create({
  fill: { flex: 1 },
  dim: { backgroundColor: c.overlay },
});
