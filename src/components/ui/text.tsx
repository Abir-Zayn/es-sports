import { createContext, useContext } from 'react';
import { Platform, StyleSheet, Text as RNText, type TextProps, type TextStyle } from 'react-native';

import { useLocale } from '@/i18n';
import { typography, useTheme, type TypographyVariant } from '@/theme';

type Props = TextProps & {
  variant?: TypographyVariant;
  muted?: boolean;
};

/**
 * Some phones (OnePlus, Oppo) swap in their own font, and text then misses its own measured width by a hair: the last
 * word wraps to a line that is cut off. A trailing hair space is measured but never wraps, so it leaves that room.
 */
const SPARE_WIDTH = Platform.OS === 'android' ? '\u200A' : null;
const InsideText = createContext(false);

/** Android clips Bangla vowel marks and splits conjuncts when letterSpacing is non-zero. */
function banglaSafeStyle(variant: TypographyVariant, style: TextProps['style']): TextStyle {
  const flat = StyleSheet.flatten([typography[variant], style]) ?? typography[variant];
  const fontSize = typeof flat.fontSize === 'number' ? flat.fontSize : typography[variant].fontSize ?? 14;
  const lineHeight = typeof flat.lineHeight === 'number' ? flat.lineHeight : 0;
  return {
    letterSpacing: 0,
    textTransform: 'none',
    lineHeight: Math.max(lineHeight, Math.ceil(fontSize * 1.45)),
  };
}

export function Text({ variant = 'body', muted = false, style, children, ...rest }: Props) {
  const { colors } = useTheme();
  const locale = useLocale();
  const nested = useContext(InsideText);
  const bnFix = locale === 'bn' ? banglaSafeStyle(variant, style) : null;
  const text = <RNText {...rest} style={[typography[variant], { color: muted ? colors.textMuted : colors.text }, style, bnFix]}>
    {children}{nested ? null : SPARE_WIDTH}
  </RNText>;
  return nested ? text : <InsideText value>{text}</InsideText>;
}
