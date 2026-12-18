import { fireEvent, render, screen } from '@testing-library/react-native';

import { initialSetup } from '@/features/scoring/__fixtures__/test-setup';
import { ThemeProvider } from '@/theme';

import { MatchStartIntroScreen } from '../intro-screen';
import type { MatchSetup } from '../types';

let mockSetup: MatchSetup = initialSetup;
let mockFixtureRef = '';
const mockReplace = jest.fn();

jest.mock('expo-image', () => ({
  Image: ({ source, testID }: { source: { uri: string }; testID?: string }) => {
    const { View } = jest.requireActual('react-native');
    return <View testID={testID ?? `image-${source.uri}`} />;
  },
}));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../scorer-provider', () => ({
  useScorer: () => ({ setup: mockSetup, fixtureRef: mockFixtureRef }),
}));
jest.mock('../use-scorer-routes', () => ({
  useScorerRoutes: () => ({ replace: mockReplace, back: jest.fn(), leave: jest.fn(), toPad: jest.fn(), push: jest.fn() }),
}));

const show = async () => render(<ThemeProvider><MatchStartIntroScreen /></ThemeProvider>);

beforeEach(() => {
  mockSetup = initialSetup;
  mockFixtureRef = '';
  mockReplace.mockClear();
});

describe('MatchStartIntroScreen', () => {
  it('shows Friendly Match, date, overs, team names, omits skipped location, and renders default flags when no team images exist', async () => {
    mockFixtureRef = 'friendly-123';
    mockSetup = {
      ...initialSetup,
      preset: true,
      oversLimit: 12,
      venue: null,
      startedAt: '2026-12-18T10:00:00.000Z',
      teams: {
        KK: { ...initialSetup.teams.KK, team: { name: 'Karnaphuli Kings', short: 'KK', tone: 'blue' } },
        CS: { ...initialSetup.teams.CS, team: { name: 'Chattogram Strikers', short: 'CS', tone: 'red' } },
      },
    };
    await show();
    expect(screen.getByText('Friendly Match')).toBeTruthy();
    expect(screen.getByText('Karnaphuli Kings')).toBeTruthy();
    expect(screen.getByText('Chattogram Strikers')).toBeTruthy();
    expect(screen.getByText('VS')).toBeTruthy();
    expect(screen.getByText(/18 Dec 2026/)).toBeTruthy();
    expect(screen.getByText(/12 overs/i)).toBeTruthy();
    expect(screen.queryByText(/LOCATION:/i)).toBeNull();
    expect(screen.getByTestId('intro-team-flag-left')).toBeTruthy();
    expect(screen.getByTestId('intro-team-flag-right')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Start Scoring' }));
    expect(mockReplace).toHaveBeenCalledWith('pad');
  });

  it('shows location when provided and renders team profile image when avatarUri exists', async () => {
    mockFixtureRef = 'friendly-456';
    mockSetup = {
      ...initialSetup,
      preset: true,
      oversLimit: 20,
      venue: 'MA Aziz Stadium',
      startedAt: '2026-12-18T10:00:00.000Z',
      teams: {
        KK: { ...initialSetup.teams.KK, team: { name: 'Kings', short: 'KI', tone: 'blue', avatarUri: 'https://example.com/kings.png' } },
        CS: { ...initialSetup.teams.CS, team: { name: 'Strikers', short: 'ST', tone: 'yellow' } },
      },
    };
    await show();
    expect(screen.getByText('Friendly Match')).toBeTruthy();
    expect(screen.getByText(/MA Aziz Stadium/)).toBeTruthy();
    expect(screen.getByTestId('intro-team-image-left')).toBeTruthy();
    expect(screen.getByTestId('intro-team-flag-right')).toBeTruthy();
  });

  it('shows Test Match badge and test format overs for a Test match', async () => {
    mockFixtureRef = 'friendly-test-1';
    mockSetup = {
      ...initialSetup,
      preset: true,
      matchDays: 3,
      oversLimit: 40,
      venue: 'Zahur Ahmed Stadium',
      startedAt: '2026-12-18T10:00:00.000Z',
    };
    await show();
    expect(screen.getByText('Test Match')).toBeTruthy();
    expect(screen.getByText(/3 days · 40 overs a day/i)).toBeTruthy();
    expect(screen.getByText(/Zahur Ahmed Stadium/)).toBeTruthy();
  });

  it('shows tournament name and stage for a Tournament match', async () => {
    mockFixtureRef = 'tournament-fix-1';
    mockSetup = {
      ...initialSetup,
      preset: false,
      title: 'Match 4 · Semi-final',
      tournamentName: 'Port City Cup',
      oversLimit: 15,
      venue: 'Main Ground, Chattogram',
      startedAt: '2026-12-18T10:00:00.000Z',
    };
    await show();
    expect(screen.getByText('Port City Cup')).toBeTruthy();
    expect(screen.getByText(/Match 4 · Semi-final/)).toBeTruthy();
    expect(screen.getByText(/Main Ground, Chattogram/)).toBeTruthy();
    expect(screen.getByText(/15 overs/i)).toBeTruthy();
  });
});
