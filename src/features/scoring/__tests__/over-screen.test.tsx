import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { ThemeProvider } from '@/theme';

import { initialSetup } from '../__fixtures__/test-setup';
import { createInnings } from '../engine/create-innings';
import { EndOfOverScreen } from '../over-screen';
import type { ScoreState } from '../types';

const mockDispatch = jest.fn();
let mockScore: ScoreState;
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('../scorer-provider', () => ({ useScorer: () => ({ score: mockScore, dispatch: mockDispatch }), localEventId: () => 'event' }));
jest.mock('../use-scorer-routes', () => ({ useScorerRoutes: () => ({ toPad: jest.fn(), replace: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));

/** Six overs, at least three each: Sohan (CS-7) has bowled one, Liton (CS-8) two and the latest over. */
function tightInnings(minOversPerBowler: number | null): ScoreState {
  const score = createInnings({ ...initialSetup, oversLimit: 6, minOversPerBowler });
  const balls: Record<string, number> = { 'CS-7': 6, 'CS-8': 12 };
  return { ...score, balls: 18, awaitingBowler: true, lastOver: { number: 3, runs: 0, deliveries: [], bowlerId: 'CS-8' },
    bowlers: Object.fromEntries(Object.entries(score.bowlers).map(([id, b]) => [id, { ...b, balls: balls[id] ?? 0 }])) };
}
const show = () => render(<ThemeProvider><EndOfOverScreen /></ThemeProvider>);

beforeEach(() => { mockDispatch.mockClear(); jest.spyOn(Alert, 'alert').mockImplementation(() => undefined).mockClear(); });

it('suggests the bowler who still owes overs, and starts without a question', async () => {
  mockScore = tightInnings(3);
  await show();
  expect(screen.getByText('2 to go')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Start over 4 · Sohan' }));
  expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({ playerId: 'CS-7' }));
  expect(Alert.alert).not.toHaveBeenCalled();
});

it('asks before a choice that leaves a bowler short, and still allows it', async () => {
  mockScore = tightInnings(3);
  await show();
  await fireEvent.press(screen.getByLabelText(/^Akib Javed/));
  await fireEvent.press(screen.getByRole('button', { name: 'Start over 4 · Akib' }));
  expect(mockDispatch).not.toHaveBeenCalled();
  const [title, message, buttons] = jest.mocked(Alert.alert).mock.calls[0];
  expect(title).toBe('Leave a bowler short?');
  expect(message).toContain('Sohan Ali');
  buttons?.find((b) => b.text === 'Bowl anyway')?.onPress?.();
  expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({ playerId: 'CS-9' }));
});

it('asks nothing when the tournament has no minimum', async () => {
  mockScore = tightInnings(null);
  await show();
  await fireEvent.press(screen.getByLabelText(/^Akib Javed/));
  await fireEvent.press(screen.getByRole('button', { name: 'Start over 4 · Akib' }));
  expect(Alert.alert).not.toHaveBeenCalled();
  expect(mockDispatch).toHaveBeenCalled();
});
