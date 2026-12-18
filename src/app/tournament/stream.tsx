import { useLocalSearchParams } from 'expo-router';

import { ManageStreamScreen } from '@/features/streaming';

export { ErrorBoundary } from 'expo-router';

export default function TournamentStreamRoute() {
  const { tournamentId = '' } = useLocalSearchParams<{ tournamentId: string }>();
  return <ManageStreamScreen tournamentId={tournamentId} />;
}
