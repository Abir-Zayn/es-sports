import { toTournamentError } from '@/features/tournament/data/tournament-errors';
import { traceApi } from '@/lib/api-log';
import { supabase } from '@/lib/supabase';

import type { Hall, HallKind, HallPlace } from './types';

/** What `hall_of_fame` returns. */
type HallRow = {
  starts_on: string; ends_on: string; vote_until: string; status: Hall['status']; has_older: boolean;
  players: { id: string; name: string; team_name: string | null; points: number; average: number | null; runs: number; wickets: number; votes: number; voted: boolean }[];
  teams: { id: string; name: string; logo_url: string | null; matches: number; wins: number; runs: number; wickets: number }[];
};

const placeArgs = ({ division, areaId }: HallPlace) => (areaId ? { p_area_id: areaId } : division ? { p_division: division } : {});

/** One award period for one place. `back` counts periods: 0 is the running one, 1 the last finished one. */
export async function fetchHall(kind: HallKind, back: number, place: HallPlace): Promise<Hall> {
  const { data, error } = await traceApi('hallOfFame.read', { kind, back }, () =>
    supabase.rpc('hall_of_fame', { p_kind: kind, p_back: back, ...placeArgs(place) }));
  if (error) throw toTournamentError(error);
  const row = data as unknown as HallRow;
  return {
    startsOn: row.starts_on, endsOn: row.ends_on, voteUntil: row.vote_until, status: row.status, hasOlder: row.has_older,
    players: row.players.map((p) => ({
      id: p.id, name: p.name, team: p.team_name ?? '', points: p.points, average: p.average, runs: p.runs, wickets: p.wickets,
      votes: p.votes, voted: p.voted,
    })),
    teams: row.teams.map((team) => ({
      id: team.id, name: team.name, logoUrl: team.logo_url, matches: team.matches, wins: team.wins, runs: team.runs, wickets: team.wickets,
    })),
  };
}

/** Votes for a nominee, or takes the vote back. Safe to repeat. */
export async function saveVote(kind: HallKind, startsOn: string, place: HallPlace, playerId: string, vote: boolean): Promise<void> {
  const { error } = await traceApi('hallOfFame.vote', { kind, vote }, () =>
    supabase.rpc('vote_hall_player', { p_kind: kind, p_starts_on: startsOn, p_profile: playerId, p_vote: vote, ...placeArgs(place) }));
  if (error) throw toTournamentError(error);
}
