import { render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '@/theme';
import type { Fixture, FixtureSide } from '@/types/cricket';

import { FixtureTile } from '../fixture-tile';

const side = (name: string, short: string, score = '', overs?: string): FixtureSide => ({
  team: { short, name, tone: 'blue' },
  score,
  ...(overs ? { overs } : {}),
  emphasised: false,
});

const fixtureOf = (state: Fixture['state'], sides: [FixtureSide, FixtureSide], note: string): Fixture => ({
  id: 'm1',
  state,
  title: 'Chattogram Premier League, Match 9',
  date: '2026-10-26',
  day: 'Mon, 26 Oct',
  time: '3:00 PM',
  sides,
  note,
});

const show = async (fixture: Fixture) =>
  await render(
    <ThemeProvider>
      <FixtureTile fixture={fixture} onPress={jest.fn()} />
    </ThemeProvider>,
  );

describe('a forfeited match tile', () => {
  it('carries the Forfeited badge and its note, and no LIVE badge', async () => {
    await show(fixtureOf('forfeited', [side('Chattogram Strikers', 'CS'), side('Halishahar Hawks', 'HH')], 'Forfeited (No winner)'));

    expect(screen.getByText('Forfeited')).toBeTruthy();
    expect(screen.getByText('Forfeited (No winner)')).toBeTruthy();
    expect(screen.queryByText('LIVE')).toBeNull();
  });

  it('shows no scores, so nothing on it reads as a result', async () => {
    await show(fixtureOf('forfeited', [side('Chattogram Strikers', 'CS', '120/3', '15'), side('Halishahar Hawks', 'HH', '64/2', '9')], 'Forfeited (No winner)'));

    expect(screen.queryByText(/120\/3/)).toBeNull();
    expect(screen.queryByText(/64\/2/)).toBeNull();
    expect(screen.getByLabelText(/Chattogram Strikers versus Halishahar Hawks\. Forfeited \(No winner\)$/)).toBeTruthy();
  });
});

describe('the other match states', () => {
  it('still badges a live match as LIVE with both scores', async () => {
    await show(fixtureOf('live', [side('Chattogram Strikers', 'CS', '120/3', '15'), side('Halishahar Hawks', 'HH', '64/2', '9')], 'Hawks need 57 runs'));

    expect(screen.getByText('LIVE')).toBeTruthy();
    expect(screen.getByText('120/3(15)')).toBeTruthy();
  });

  it('still shows a result note and both scores for a finished match', async () => {
    await show(fixtureOf('result', [side('Chattogram Strikers', 'CS', '176/6', '20'), side('Halishahar Hawks', 'HH', '158/9', '20')], 'Strikers won by 18 runs'));

    expect(screen.getByText('Strikers won by 18 runs')).toBeTruthy();
    expect(screen.getByText('176/6(20)')).toBeTruthy();
    expect(screen.queryByText('Forfeited')).toBeNull();
  });
});
