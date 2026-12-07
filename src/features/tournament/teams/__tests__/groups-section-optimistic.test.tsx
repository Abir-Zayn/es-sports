import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '@/theme';
import { swapRoundTeams } from '../../data/rounds-repository';
import type { EnteredTeam, TournamentRecord } from '../../data/tournament-repository';
import { GroupsSection } from '../groups-section';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/team', () => ({ useOpenTeam: () => jest.fn() }));
// Drags need native gestures. The stub lists the teams by group and offers the drop that swaps Team 0 and Team 3.
jest.mock('../group-drag-board', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return {
    GroupDragBoard: ({ groups, onSwap }: { groups: { team: { name: string } }[][]; onSwap: (a: string, b: string) => void }) => (
      <>
        <Text>{groups.map((g) => g.map((e) => e.team.name).join(', ')).join(' | ')}</Text>
        <Pressable accessibilityRole="button" onPress={() => onSwap('t0', 't3')}><Text>Drop Team 0 on Team 3</Text></Pressable>
      </>
    ),
  };
});
// The server never answers, so anything that changed on screen changed optimistically.
jest.mock('../../data/rounds-repository', () => ({
  ...jest.requireActual('../../data/rounds-repository'), swapRoundTeams: jest.fn(() => new Promise(() => {})),
}));

it('shows a swap at once, before the server confirms it', async () => {
  const ids = ['t0', 't1', 't2', 't3', 't4', 't5'];
  const entered: EnteredTeam[] = ids.map((id, i) => ({
    team: { id, name: `Team ${i}`, shortName: `T${i}`, tone: 'neutral', logoUrl: null, area: null, district: null },
    owner: null, eliminated: false, group: i < 3 ? 0 : 1,
  }));
  const round = { round: 0, kind: 'groups' as const, groups: 2, advance: 1, teamIds: ids, groupOf: new Map(ids.map((id, i) => [id, i < 3 ? 0 : 1])), slots: [] };
  await render(<ThemeProvider><QueryClientProvider client={new QueryClient()}>
    <GroupsSection tournament={{ id: 'tour', teamsPlanned: 6 } as TournamentRecord} teams={entered} round={round} canChange />
  </QueryClientProvider></ThemeProvider>);

  expect(screen.getByText('Team 0, Team 1, Team 2 | Team 3, Team 4, Team 5')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Drop Team 0 on Team 3' }));

  expect(swapRoundTeams).toHaveBeenCalledWith('tour', 0, 't0', 't3');
  expect(screen.getByText('Team 1, Team 2, Team 3 | Team 0, Team 4, Team 5')).toBeTruthy();
});
