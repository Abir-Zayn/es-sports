import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { Alert } from 'react-native';

import { useLedger } from '@/features/profile/career-ledger';
import { ThemeProvider } from '@/theme';

import { TestScorer } from '../__fixtures__/test-match';
import { EndOfOverScreen } from '../over-screen';
import { ScorerPadScreen } from '../pad-screen';
import { MatchResultScreen } from '../result-screen';
import { useScorer } from '../scorer-provider';
import { scorerReducer, type ScorerAction } from '../session-reducer';
import { ScorerSetupScreen } from '../setup-screen';

const mockReplace = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/profile/profile-photos', () => ({ fetchProfilePhotos: jest.fn().mockResolvedValue({}) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: mockReplace, dismissTo: jest.fn(), canGoBack: () => true }) }));
jest.mock('../handover/components/handover-section', () => ({ HandoverSection: () => null }));
jest.mock('../scorer-provider', () => ({ useScorer: jest.fn(), localEventId: () => `id-${Math.random()}` }));

/** Shows one scoring screen on a live session, so its buttons change the real score. */
function Harness({ scorer, screen: Screen }: { scorer: TestScorer; screen: () => React.ReactNode }) {
  const [session, setSession] = useState(scorer.session);
  jest.mocked(useScorer).mockReturnValue({
    ...session, dispatch: (action: ScorerAction) => setSession((current) => scorerReducer(current, action)),
    matchId: 'm', savedId: 'm', fixtureRef: 'friendly-m', sync: { status: 'idle', pending: 0, error: null },
  } as unknown as ReturnType<typeof useScorer>);
  return <Screen />;
}
const show = (scorer: TestScorer, Screen: () => React.ReactNode) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })}>
    <ThemeProvider><Harness scorer={scorer} screen={Screen} /></ThemeProvider>
  </QueryClientProvider>,
);
/** Presses the confirming button of the alert just shown. */
const confirm = async (label: string) => {
  await fireEvent.press(screen.getByRole('button', { name: label }));
  jest.mocked(Alert.alert).mock.calls.at(-1)?.[2]?.find((button) => button.text === label)?.onPress?.();
};

describe('scoring a Test match', () => {
  beforeEach(() => { mockReplace.mockClear(); jest.spyOn(Alert, 'alert').mockImplementation(() => undefined); });
  afterEach(() => jest.restoreAllMocks());

  it('shows the day, and declares only after asking', async () => {
    await show(new TestScorer().start('KK').overs(2, 2), ScorerPadScreen);
    expect(screen.getByText('Day 1 of 2')).toBeTruthy();
    expect(screen.getByText('2 of 10 overs today')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Declare' }));
    expect(Alert.alert).toHaveBeenLastCalledWith('Declare the innings?', 'Kings will stop batting at 24/0.', expect.anything());
    expect(screen.queryByText('Innings complete')).toBeNull();
    await confirm('Declare');
    expect(await screen.findByText('Innings complete')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Set up the next innings' }));
    expect(mockReplace).toHaveBeenCalled();
  });

  it('moves to the next day, and warns that ending the last day draws the match', async () => {
    await show(new TestScorer().start('KK').runs(1), ScorerPadScreen);
    await confirm('End day');
    expect(await screen.findByText('Day 2 of 2')).toBeTruthy();
    await confirm('End day');
    expect(Alert.alert).toHaveBeenLastCalledWith('End day 2?', 'This is the last day, so the match ends here as a draw.', expect.anything());
    expect(await screen.findByText('Match drawn')).toBeTruthy();
    expect(screen.queryByText('Day 2 of 2')).toBeNull();
    expect(screen.getByRole('button', { name: 'Match summary' })).toBeTruthy();
  });

  it('stops asking for runs once the chase is won', async () => {
    const chase = () => new TestScorer().start('KK').runs(4).do({ type: 'declare' }).start('CS').runs(1).do({ type: 'declare' })
      .start('KK').do({ type: 'declare' }).start('CS');
    const view = await show(chase(), ScorerPadScreen);
    expect(screen.getByText(/^RRR/)).toBeTruthy();
    await view.unmount();
    await show(chase().runs(6), ScorerPadScreen);
    expect(screen.getByText('Strikers won by 3 wickets')).toBeTruthy();
    expect(screen.queryByText(/^Need|RRR/)).toBeNull();
  });

  it('switches shot directions off from the words beside the switch', async () => {
    await show(new TestScorer({ recordShots: true }).start('KK'), ScorerPadScreen);
    await fireEvent.press(screen.getByText('Record shot direction'));
    expect(screen.getByText('Skipped for now · switch back on anytime')).toBeTruthy();
  });

  it('says it is stumps when an over ends the day', async () => {
    await show(new TestScorer({ oversLimit: 1 }).start('KK').overs(1), EndOfOverScreen);
    expect(screen.getByText('Stumps on day 1. The next over starts day 2.')).toBeTruthy();
  });

  it('offers the follow-on and switches who bats', async () => {
    await show(new TestScorer({ oversLimit: 30 }).start('KK').overs(3, 6).do({ type: 'declare' }).start('CS').runs(6).allOut(), ScorerSetupScreen);
    expect(screen.getByText('Kings lead by 102 runs')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start innings 3' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Choose Striker: A\d Player$/ })).toBeTruthy();
    await fireEvent(screen.getByRole('switch', { name: 'Enforce the follow-on' }), 'valueChange', true);
    expect(await screen.findByRole('button', { name: /^Choose Striker: B\d Player$/ })).toBeTruthy();
  });

  it('summarises both innings of each side and leaves careers alone', async () => {
    const played = new TestScorer().start('KK').runs(6, 4).allOut().start('CS').runs(2).allOut().start('KK').runs(6).allOut().start('CS').runs(1).allOut();
    const Result = () => { const ledger = useLedger(); return ledger.length === 0 ? <MatchResultScreen /> : null; };
    await show(played, Result);
    expect(screen.getByText('Kings won by 13 runs')).toBeTruthy();
    expect(screen.getByText('10 & 6')).toBeTruthy();
    expect(screen.getByText('2 & 1')).toBeTruthy();
    // The summary compares the innings in pairs, so the 2nd innings is named in the worm, the wickets and the stands.
    expect(screen.getAllByText('Kings · 2nd innings')).toHaveLength(3);
    await fireEvent.press(screen.getByRole('tab', { name: 'Innings' }));
    expect(screen.getAllByText('Kings · 2nd innings')).toHaveLength(1);
    expect(screen.queryByRole('tab', { name: 'Careers' })).toBeNull();
    expect(screen.getByText('Player of the match')).toBeTruthy();
  });
});
