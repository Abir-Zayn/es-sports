import { useRouter } from 'expo-router';
import Radio from 'lucide-react-native/icons/radio';

import { SettingsRow } from '@/components/ui';
import { useTranslation } from '@/i18n';

import type { TournamentStream } from '../types';
import { StreamStatusBadge } from './stream-status-badge';

/** The owner's way into Manage Streaming from the tournament overview, with the current status. */
export function ManageStreamingEntry({ tournamentId, stream }: { tournamentId: string; stream: TournamentStream | null | undefined }) {
  const router = useRouter();
  const { t } = useTranslation();
  return (
    <SettingsRow label={t('streaming.manage.entry')} icon={Radio} accessibilityRole="button"
      trailing={<StreamStatusBadge stream={stream} />}
      onPress={() => router.push({ pathname: '/tournament/stream', params: { tournamentId } })} />
  );
}
