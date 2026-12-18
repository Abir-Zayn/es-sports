import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { Button, Text, TextField } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { radius, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import type { StreamDraft } from '../server/stream-repository';
import { validateStreamForm, type StreamForm, type StreamFormErrors } from '../utils/stream-form';

type Props = { initial: StreamForm; saving: boolean; onSave: (draft: StreamDraft) => void };

/** The owner's links and the Go live switch. Checks each field before anything is sent. */
export function StreamFormCard({ initial, saving, onSave }: Props) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<StreamFormErrors>({});
  const edit = (patch: Partial<StreamForm>) => {
    setForm((current) => ({ ...current, ...patch }));
    setErrors({});
  };
  const save = () => {
    const result = validateStreamForm(form);
    if (!result.ok) { setErrors(result.errors); return; }
    onSave(result.draft);
  };
  return (
    <View style={styles.card}>
      <TextField label={t('streaming.form.youtube')} placeholder={t('streaming.form.youtubePlaceholder')} value={form.youtube}
        onChangeText={(youtube) => edit({ youtube })} autoCapitalize="none" autoCorrect={false} keyboardType="url"
        error={errors.youtube ? t(errors.youtube) : undefined} />
      <Text variant="caption" muted>{t('streaming.form.youtubeHint')}</Text>
      <TextField label={t('streaming.form.facebook')} placeholder={t('streaming.form.facebookPlaceholder')} value={form.facebook}
        onChangeText={(facebook) => edit({ facebook })} autoCapitalize="none" autoCorrect={false} keyboardType="url"
        error={errors.facebook ? t(errors.facebook) : undefined} />
      <View style={styles.switchRow}>
        <View style={styles.switchText}>
          <Text style={styles.switchTitle}>{t('streaming.form.goLive')}</Text>
          <Text variant="caption" muted>{t('streaming.form.goLiveDetail')}</Text>
        </View>
        <Switch accessibilityLabel={t('streaming.form.goLive')} value={form.isLive} onValueChange={(isLive) => edit({ isLive })}
          trackColor={{ true: colors.primary, false: colors.border }} />
      </View>
      {errors.live ? <Text style={styles.error}>{t(errors.live)}</Text> : null}
      <Button label={saving ? t('common.saving') : t('common.save')} loading={saving} onPress={save} />
    </View>
  );
}

const createStyles = (c: Palette) => StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: c.surface },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  switchText: { flex: 1, gap: spacing.xs },
  switchTitle: typography.labelMd,
  error: { ...typography.bodyMd, color: c.dangerSoftText },
});
