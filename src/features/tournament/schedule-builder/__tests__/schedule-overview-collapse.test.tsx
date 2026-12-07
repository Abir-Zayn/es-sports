import { fireEvent, render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '@/theme';
import { ScheduleOverview } from '../components/schedule-overview';
import type { ScheduledMatch } from '../types';

const side = (name: string) => ({ kind: 'team' as const, team: { id: name, name, short: name } });
const match = (n: number, date: string): ScheduledMatch => ({
  id: `m${n}`, number: n, stage: 'League', round: 0, date, startMin: 540 + n, home: side(`Home ${n}`), away: side(`Away ${n}`),
});

it('opens only the first day from today; the chevron shows and hides a day', async () => {
  // Far-future days, so the first one is the next playing day whatever today is.
  const matches = [match(1, '2099-12-09'), match(2, '2099-12-09'), match(3, '2099-12-10')];
  await render(<ThemeProvider><ScheduleOverview matches={matches} venue="" groupIds={null} bottomInset={0} /></ThemeProvider>);

  expect(screen.getByText('(2)')).toBeTruthy();
  expect(screen.getByText(/Home 1/)).toBeTruthy();
  expect(screen.queryByText(/Home 3/)).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: 'Show matches on Thursday, 10 Dec' }));
  expect(screen.getByText(/Home 3/)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Hide matches on Wednesday, 9 Dec' }));
  expect(screen.queryByText(/Home 1/)).toBeNull();
});
