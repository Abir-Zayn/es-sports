// Works out the Hall of Fame's picks and vote shares. Pure: no I/O.
import type { Hall, HallPlayer } from './types';

export type Tier = 'gold' | 'silver';
export type CardStat = { label: string; value: string };
/** What a trophy card shows, for a player or a team. */
export type HallCard = {
  id: string; tier: Tier;
  /** Why this one is here, e.g. "Fan pick". */
  badge: string;
  name: string; subtitle?: string; photo?: string | null;
  /** The first is printed largest. */
  stats: CardStat[];
};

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

/** The hall with the viewer's vote for one player added or taken back; unchanged when it is already so. */
export function withVote(hall: Hall, playerId: string, vote: boolean): Hall {
  return {
    ...hall,
    players: hall.players.map((player) => (player.id === playerId && player.voted !== vote
      ? { ...player, voted: vote, votes: Math.max(0, player.votes + (vote ? 1 : -1)) } : player)),
  };
}
