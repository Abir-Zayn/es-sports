import { AppBadge } from '@/components/ui';
import { useTranslation, type TranslationKey } from '@/i18n';
import { useTheme } from '@/theme';

import type { StreamStatus, TournamentStream } from '../types';
import { streamStatus } from '../utils/stream-form';

const LABELS: Record<StreamStatus, TranslationKey> = {
  live: 'streaming.status.live', configured: 'streaming.status.configured', notSetUp: 'streaming.status.notSetUp',
};

/** Live / Configured / Not set up. */
export function StreamStatusBadge({ stream }: { stream: TournamentStream | null | undefined }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const status = streamStatus(stream);
  return status === 'live'
    ? <AppBadge label={t(LABELS.live)} dot backgroundColor={colors.dangerSoft} color={colors.dangerSoftText} />
    : <AppBadge label={t(LABELS[status])} color={colors.textMuted} />;
}
