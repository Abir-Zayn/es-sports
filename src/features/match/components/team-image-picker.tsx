import * as ImagePicker from 'expo-image-picker';
import Camera from 'lucide-react-native/icons/camera';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ErrorSnackbar, InitialsAvatar, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { dp, radius, sizes, spacing, typography, useThemedStyles, type Palette, type TeamTone } from '@/theme';

type Props = {
  label: string;
  uri?: string;
  /** Shown while there is no picture. */
  tone: TeamTone;
  /** Square size in px. */
  size?: number;
  onChange: (uri?: string, mimeType?: string) => void;
};
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 2 * 1024 * 1024;

export function TeamImagePicker({ label, uri, tone, size = dp(48), onChange }: Props) {
  const s = useThemedStyles(styles);
  const { t } = useTranslation();
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  async function pick() {
    if (busy.current) return;
    busy.current = true;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 });
      if (!mounted.current || result.canceled) return;
      const asset = result.assets[0];
      const mime = asset.mimeType ?? 'image/jpeg';
      if (!TYPES.includes(mime) || (asset.fileSize && asset.fileSize > MAX_BYTES)) {
        setError(t('friendly.image.invalidOrLarge'));
        return;
      }
      setError(null);
      onChange(asset.uri, mime);
    } catch {
      if (mounted.current) setError(t('friendly.image.openPhotosFailed'));
    } finally { busy.current = false; }
  }

  return <View style={s.wrap}>
    <Pressable accessibilityRole="button" accessibilityLabel={t(uri ? 'friendly.image.changeA11y' : 'friendly.image.addA11y', { label })}
      onPress={() => void pick()} style={({ pressed }) => [pressed && s.pressed]}>
      <View style={[s.button, { width: size, height: size, borderRadius: radius.pill }]}>
        <InitialsAvatar label={label} tone={tone} imageUri={uri} size={size} />
        {uri ? null : <View style={s.camera}><Camera size={sizes.icon} color="#FFFFFF" /></View>}
      </View>
    </Pressable>
    {uri ? <Text onPress={() => onChange(undefined, undefined)} accessibilityRole="button" accessibilityLabel={t('friendly.image.removeA11y', { label })} style={s.remove}>{t('friendly.image.remove')}</Text> : null}
    <ErrorSnackbar message={error} />
  </View>;
}

const styles = (c: Palette) => StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.xs },
  button: { overflow: 'hidden' },
  camera: { position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.95 }] },
  remove: { ...typography.labelSm, color: c.textMuted },
  error: { ...typography.bodySm, color: c.danger, maxWidth: dp(160), textAlign: 'center' },
});
