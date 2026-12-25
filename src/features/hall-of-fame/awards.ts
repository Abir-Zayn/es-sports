// Works out the Hall of Fame's picks and vote shares. Pure: no I/O.
import type { Hall, HallPick, HallPlayer } from './types';

const totalVotes = (players: HallPlayer[]) => players.reduce((sum, player) => sum + player.votes, 0);

/** The player's share of all votes, as a whole percentage; 0 before anyone has voted. */
export function voteShare(player: HallPlayer, players: HallPlayer[]): number {
  const total = totalVotes(players);
  return total > 0 ? Math.round((player.votes / total) * 100) : 0;
}

/** The nominee with the most votes; level votes go to the one with better figures. Nobody before the first vote. */
export function fanPick(players: HallPlayer[]): HallPlayer | null {
  return players.reduce<HallPlayer | null>((best, player) => (player.votes > (best?.votes ?? 0) ? player : best), null);
}

/** The winners a period has to show. Nobody is the most voted before the first vote, nor while the period runs. */
export const picksOf = (hall?: Hall): HallPick[] => (hall && hall.status !== 'running' && fanPick(hall.players) ? ['system', 'voted'] : ['system']);

/** The hall with the viewer's vote for one player added or taken back; unchanged when it is already so. */
export function withVote(hall: Hall, playerId: string, vote: boolean): Hall {
  return {
    ...hall,
    players: hall.players.map((player) => (player.id === playerId && player.voted !== vote
      ? { ...player, voted: vote, votes: Math.max(0, player.votes + (vote ? 1 : -1)) } : player)),
  };
}

/** The nominees by votes, for a finished vote. Level votes keep the order of their figures. */
export const byVotes = (players: HallPlayer[]) => [...players].sort((a, b) => b.votes - a.votes);
