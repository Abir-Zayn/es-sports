import { render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '@/theme';

import { NomineeList } from '../components/nominee-list';
import type { Hall, HallFilter, HallPlayer } from '../types';

jest.mock('react-native-reanimated', () => require('@/features/match/__fixtures__/reanimated-stub'));

const player = (name: string, points: number, votes: number): HallPlayer =>
  ({ id: name, name, team: 'Alpha XI', points, average: null, runs: points, wickets: 0, votes, voted: false });
const hall = (status: Hall['status'], players: HallPlayer[]): Hall =>
  ({ startsOn: '2026-12-01', endsOn: '2026-12-31', voteUntil: '2027-01-07', status, players, teams: [] });
const list = (value: Hall, filter: HallFilter) => (
  <ThemeProvider><NomineeList hall={value} filter={filter} photos={{}} viewerId="Me" onVote={jest.fn()} onOpen={jest.fn()} /></ThemeProvider>
);
const names = () => screen.getAllByLabelText(/runs · 0 wkts/).map((row) => row.props.accessibilityLabel.split(',')[0]);

it('shows a player who joins the race while the list is open', async () => {
  const { rerender } = await render(list(hall('running', [player('Jarif', 90, 0)]), 'all'));
  await rerender(list(hall('running', [player('Karim', 120, 0), player('Jarif', 90, 0)]), 'all'));
  expect(names()).toEqual(['Karim', 'Jarif']);
});

it('keeps the rows in place while people vote', async () => {
  const { rerender } = await render(list(hall('voting', [player('Jarif', 90, 1), player('Karim', 70, 3)]), 'voted'));
  expect(names()).toEqual(['Karim', 'Jarif']);
  await rerender(list(hall('voting', [player('Jarif', 90, 5), player('Karim', 70, 3)]), 'voted'));
  expect(names()).toEqual(['Karim', 'Jarif']);
});

it('shows the viewer their own points when there are no shares', async () => {
  await render(list(hall('running', [player('Me', 90, 0)]), 'all'));
  expect(screen.getByText('90 pts')).toBeTruthy();
});
