import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet } from 'react-native';
import { SafeAreaInsetsContext, type EdgeInsets } from 'react-native-safe-area-context';

import { radius, shadows, spacing, useThemedStyles, type Palette } from '@/theme';

import { Text } from './text';

type Snack = { id: number; message: string };

const SHOW_MS = 5000;
// Tests that mock safe-area-context leave the context out; read nothing instead of crashing.
const InsetsContext = SafeAreaInsetsContext ?? createContext<EdgeInsets | null>(null);
let current: Snack | null = null;
let nextId = 1;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

/** Shows a short message at the bottom of the screen; a new one replaces the one showing. */
export function showSnackbar(message: string) {
  clearTimeout(timer);
  current = { id: nextId++, message };
  AccessibilityInfo.announceForAccessibility(message);
  timer = setTimeout(hideSnackbar, SHOW_MS);
  emit();
}

export function hideSnackbar() {
  clearTimeout(timer);
  current = null;
  emit();
}

/** The message showing now, or null. */
export const currentSnackbar = () => current?.message ?? null;

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/**
 * Shows `message` in the snackbar whenever it becomes non-empty. Pass `trigger` (a mutation's error, say) so the
 * same text shows again after a second failure.
 */
export function useErrorSnackbar(message: string | null | undefined | false, trigger?: unknown) {
  useEffect(() => {
    if (message) showSnackbar(message);
  }, [message, trigger]);
}

/** Drop-in for an inline error line: renders nothing and shows `message` in the snackbar instead. */
export function ErrorSnackbar({ message, trigger }: { message: string | null | undefined | false; trigger?: unknown }) {
  useErrorSnackbar(message, trigger);
  return null;
}

/**
 * Draws the snackbar. Mounted once at the root, and again inside each Modal (a Modal is its own window, so the
 * root one would sit behind it). Tap to dismiss.
 */
export function SnackbarHost() {
  const styles = useThemedStyles(createStyles);
  // Context, not the hook: without a provider (a sheet in a test) it draws flush to the bottom instead of throwing.
  const bottomInset = useContext(InsetsContext)?.bottom ?? 0;
  const snack = useSyncExternalStore(subscribe, () => current);
  const [shown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!snack) return;
    shown.setValue(0);
    Animated.timing(shown, { toValue: 1, duration: 180, useNativeDriver: true }).start();
  }, [snack, shown]);
  if (!snack) return null;
  const translateY = shown.interpolate({ inputRange: [0, 1], outputRange: [24, 0] });
  return (
    <Animated.View pointerEvents="box-none" style={[styles.wrap, { bottom: bottomInset + spacing.lg, opacity: shown, transform: [{ translateY }] }]}>
      <Pressable onPress={hideSnackbar} accessibilityRole="alert" accessibilityLiveRegion="polite" accessibilityHint="Tap to dismiss" style={styles.bar}>
        <Text style={styles.text}>{snack.message}</Text>
      </Pressable>
    </Animated.View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    wrap: { position: 'absolute', left: spacing.lg, right: spacing.lg, alignItems: 'center' },
    bar: {
      ...shadows.card,
      width: '100%',
      maxWidth: 560,
      backgroundColor: colors.text,
      borderRadius: radius.md,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
    },
    text: { color: colors.background },
  });
