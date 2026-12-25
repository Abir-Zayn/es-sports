import { Stack, useLocalSearchParams } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';

import { AmbientBackground } from '@/components/ui';
import { ScorerProvider } from '@/features/scoring/scorer-provider';
import { pageAnimation } from '@/lib/page-animation';
import { useTheme } from '@/theme';

export default function ScorerLayout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  return <ScorerProvider key={id} matchId={id ?? 'm12'}>
    <Stack
      screenLayout={({ route, children }) =>
        route.name === 'intro' || route.name === 'shot' ? children : <AmbientBackground>{children}</AmbientBackground>
      }
      screenOptions={({ route }) => ({
        headerShown: false, contentStyle: { backgroundColor: colors.background }, animation: pageAnimation(route.params, reduceMotion),
      })}
    >
      <Stack.Screen name="intro" options={{ animation: reduceMotion ? 'none' : 'fade', contentStyle: { backgroundColor: '#050B18' } }} />
      <Stack.Screen name="shot" options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} />
    </Stack>
  </ScorerProvider>;
}
