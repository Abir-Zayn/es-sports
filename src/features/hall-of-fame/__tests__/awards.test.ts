import { fanPick, voteShare, withVote } from '../awards';
import type { Hall, HallPlayer } from '../types';

const player = (id: string, votes: number, voted = false): HallPlayer =>
  ({ id, name: id, team: 'T', points: 10, average: null, runs: 10, wickets: 0, votes, voted });
const hall = (players: HallPlayer[]): Hall =>
  ({ startsOn: '2026-12-01', endsOn: '2026-12-31', voteUntil: '2027-01-07', status: 'voting', hasOlder: false, players, teams: [] });

it('gives the fan pick to the most votes, level votes to the better placed, and nobody without votes', () => {
  expect(fanPick([player('Jarif', 1), player('Karim', 3)])?.id).toBe('Karim');
  expect(fanPick([player('Jarif', 2), player('Karim', 2)])?.id).toBe('Jarif');
  expect(fanPick([player('Jarif', 0)])).toBeNull();
});

it('shares out the votes as percentages', () => {
  const players = [player('Jarif', 1), player('Karim', 3)];
  expect(players.map((p) => voteShare(p, players))).toEqual([25, 75]);
  expect(voteShare(player('Jarif', 0), [player('Jarif', 0)])).toBe(0);
});

it('counts a vote once and takes it back', () => {
  const voted = withVote(hall([player('Jarif', 1), player('Karim', 0)]), 'Karim', true);
  expect(voted.players.map((p) => [p.votes, p.voted])).toEqual([[1, false], [1, true]]);
  expect(withVote(voted, 'Karim', true)).toEqual(voted);
  expect(withVote(voted, 'Karim', false).players[1]).toMatchObject({ votes: 0, voted: false });
});
