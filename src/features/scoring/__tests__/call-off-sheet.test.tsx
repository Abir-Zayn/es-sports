import { fireEvent, render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '@/theme';

import { initialSetup } from '../__fixtures__/test-setup';
import { CalledOffPage, CallOffButton } from '../components/call-off';

const mockScorer = { setup: initialSetup, dispatch: jest.fn(), calledOff: { winner: 'CS' }, sync: { status: 'idle' } };
const mockLeave = jest.fn();
jest.mock('../scorer-provider', () => ({ useScorer: () => mockScorer }));
jest.mock('../use-scorer-routes', () => ({ useScorerRoutes: () => ({ leave: mockLeave }) }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

beforeEach(() => { jest.clearAllMocks(); });

it('ends the match only after a result is chosen and confirmed', async () => {
  await render(<ThemeProvider><CallOffButton /></ThemeProvider>);
  await fireEvent.press(screen.getByText('Call off match'));
  await fireEvent.press(screen.getByText('End match'));
  expect(mockScorer.dispatch).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText(`${initialSetup.teams.CS.team.name} wins`));
  await fireEvent.press(screen.getByText('End match'));
  expect(mockScorer.dispatch).toHaveBeenCalledWith({ type: 'call-off', winner: 'CS' });
});

it('shows the result and lets the scorer resume', async () => {
  await render(<ThemeProvider><CalledOffPage /></ThemeProvider>);
  expect(screen.getByText(`Match abandoned · ${initialSetup.teams.CS.team.name} awarded the win`)).toBeTruthy();
  await fireEvent.press(screen.getByText('Resume match'));
  expect(mockScorer.dispatch).toHaveBeenCalledWith({ type: 'resume' });
});
