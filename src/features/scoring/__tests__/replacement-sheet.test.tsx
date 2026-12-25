import { fireEvent, render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '@/theme';

import { initialSetup } from '../__fixtures__/test-setup';
import { ReplacementSheet } from '../components/replacement-sheet';
import { createInnings } from '../engine/create-innings';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

const score = createInnings(initialSetup);
const show = (kind: 'batter' | 'bowler') => {
  const onConfirm = jest.fn();
  return render(<ThemeProvider><ReplacementSheet kind={kind} score={score} setup={initialSetup} onClose={jest.fn()} onConfirm={onConfirm} /></ThemeProvider>)
    .then(() => onConfirm);
};

it('replaces the batter who is hurt with a bench player', async () => {
  const onConfirm = await show('batter');
  await fireEvent.press(screen.getByText('Confirm replacement'));
  expect(onConfirm).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Rakib Hasan'));
  await fireEvent.press(screen.getByText('Rana Mia'));
  expect(screen.getByText('The bench player takes their place for the rest of the match.')).toBeTruthy();
  await fireEvent.press(screen.getByText('Confirm replacement'));
  expect(onConfirm).toHaveBeenCalledWith({ type: 'replace', outId: 'KK-1', inId: 'KK-11' });
});

it('changes the bowler to a teammate, or replaces an injured one from the bench', async () => {
  const onConfirm = await show('bowler');
  await fireEvent.press(screen.getByText('Akib Javed'));
  await fireEvent.press(screen.getByText('Confirm new bowler'));
  expect(onConfirm).toHaveBeenLastCalledWith({ type: 'bowler', playerId: 'CS-9' });
  await fireEvent.press(screen.getByText('Jahid Alam'));
  await fireEvent.press(screen.getByText('Confirm new bowler'));
  expect(onConfirm).toHaveBeenLastCalledWith({ type: 'replace', outId: 'CS-10', inId: 'CS-11' });
});
