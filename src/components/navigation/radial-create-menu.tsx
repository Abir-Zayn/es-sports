import Plus from 'lucide-react-native/icons/plus';
import { useEffect, useState, type ComponentType } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Text } from '@/components/ui';
import { useTranslation, type TranslationKey } from '@/i18n';
import { palettes, shadows, spacing, typography, useTheme } from '@/theme';

import { CREATE_CENTRE_FROM_BAR_BOTTOM, CREATE_SIZE } from './bottom-nav';
import { CupIcon, FriendlyIcon, TestIcon } from './create-icons';

export type CreateChoice = 'tournament' | 'friendly' | 'test';

// The scrim is always black: 10% at the top (90% see-through) deepening to 90% at the bottom, where the actions sit.
const SCRIM_TOP_OPACITY = 0.1;
const SCRIM_BOTTOM_OPACITY = 0.9;
const ACTION_SIZE = 60;
const ICON_SIZE = 38;
const RADIUS = 112;
// Angles from the + button, in degrees: up-left, straight up, up-right.
// The three icons are full-colour artwork drawn at one size so they read as a set.
const actions: { choice: CreateChoice; labelKey: TranslationKey; icon: ComponentType<{ size?: number }>; angle: number }[] = [
  { choice: 'tournament', labelKey: 'nav.createTournament', icon: CupIcon, angle: 140 },
  { choice: 'friendly', labelKey: 'nav.friendlyMatch', icon: FriendlyIcon, angle: 90 },
  { choice: 'test', labelKey: 'nav.testMatch', icon: TestIcon, angle: 40 },
];
const CLOSE_MS = 180;
const spring = { damping: 16, stiffness: 180, mass: 0.8 };
const labelColor = palettes.dark.text;

type Props = { open: boolean; onChoose: (choice: CreateChoice) => void; onClose: () => void };

/**
 * The raised + button's menu: a dark scrim over the whole screen, the + turning into a close button in place, and
 * the three choices fanning out above it. Tapping the scrim or Back closes it.
 */
export function RadialCreateMenu({ open, onChoose, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(0);
  // Stays mounted through the closing animation, then unmounts so it never blocks touches.
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    if (open) {
      progress.value = reduceMotion ? 1 : withSpring(1, spring);
      return undefined;
    }
    progress.value = reduceMotion ? 0 : withTiming(0, { duration: CLOSE_MS, easing: Easing.in(Easing.cubic) });
    const timer = setTimeout(() => setMounted(false), reduceMotion ? 0 : CLOSE_MS);
    return () => clearTimeout(timer);
  }, [open, reduceMotion, progress]);

  useEffect(() => {
    if (!open) return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => subscription.remove();
  }, [open, onClose]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, progress.value) }));
  const closeStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${progress.value * 45}deg` }] }));
  if (!mounted) return null;

  // Same spot as the raised + in the docked BottomNav (sits flush at bottom: 0 with insets.bottom padding).
  const centreFromBottom = insets.bottom + CREATE_CENTRE_FROM_BAR_BOTTOM;

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, scrimStyle]}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="scrim" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#000000" stopOpacity={SCRIM_TOP_OPACITY} />
              <Stop offset="1" stopColor="#000000" stopOpacity={SCRIM_BOTTOM_OPACITY} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#scrim)" />
        </Svg>
        <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel={t('nav.dismissCreateMenu')} onPress={onClose} />
      </Animated.View>
      <View pointerEvents="box-none" style={[styles.anchor, { bottom: centreFromBottom }]}>
        {actions.map((action, index) => (
          <RadialAction key={action.choice} {...action} label={t(action.labelKey)} index={index} progress={progress} onPress={() => onChoose(action.choice)} />
        ))}
        <Pressable accessibilityRole="button" accessibilityLabel={t('nav.closeCreateMenu')} onPress={onClose}
          style={[styles.close, { backgroundColor: colors.primary }]}>
          <Animated.View style={closeStyle}>
            <Plus size={24} color={colors.primaryText} strokeWidth={2.5} />
          </Animated.View>
        </Pressable>
      </View>
    </View>
  );
}

type ActionProps = (typeof actions)[number] & { label: string; index: number; progress: SharedValue<number>; onPress: () => void };

function RadialAction({ label, icon: Icon, angle, index, progress, onPress }: ActionProps) {
  const { colors } = useTheme();
  const radians = (angle * Math.PI) / 180;
  const dx = Math.cos(radians) * RADIUS;
  const dy = -Math.sin(radians) * RADIUS;
  // Each choice trails the one before slightly.
  const style = useAnimatedStyle(() => {
    const t = Math.max(0, Math.min(1.2, progress.value * (1 + index * 0.08) - index * 0.08));
    return { opacity: Math.min(1, t), transform: [{ translateX: dx * t }, { translateY: dy * t }, { scale: 0.6 + 0.4 * t }] };
  });
  return (
    <Animated.View style={[styles.action, style]}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
        style={({ pressed }) => [styles.actionButton, { backgroundColor: colors.surface }, pressed && styles.pressed]}>
        <Icon size={ICON_SIZE} />
      </Pressable>
      {/* Two lines: the first word over the rest. The accessibility label keeps the full name on one line. */}
      <Text style={styles.label} numberOfLines={2}>{label.replace(' ', '\n')}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // A zero-size point at the + button's centre; everything is placed around it.
  anchor: { position: 'absolute', left: 0, right: 0, height: 0, alignItems: 'center' },
  close: {
    position: 'absolute', top: -CREATE_SIZE / 2, width: CREATE_SIZE, height: CREATE_SIZE, borderRadius: CREATE_SIZE / 2,
    alignItems: 'center', justifyContent: 'center',
    ...shadows.primary,
  },
  action: { position: 'absolute', top: -ACTION_SIZE / 2, width: 140, alignItems: 'center', gap: spacing.xs },
  actionButton: { width: ACTION_SIZE, height: ACTION_SIZE, borderRadius: ACTION_SIZE / 2, alignItems: 'center', justifyContent: 'center', ...shadows.card },
  label: { ...typography.labelMd, color: labelColor, textAlign: 'center' },
  pressed: { transform: [{ scale: 0.95 }] },
});
