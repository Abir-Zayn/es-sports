import { t } from '@/i18n';

import { MIN_SIDE } from '../engine/create-innings';
import { newSession, type ScorerSession } from '../session-reducer';
import { sessionResult, storedCallOff, type MatchResult } from './match-result';
import { canScoreMatch, fetchEvents, fetchPlayers, fetchTournamentIntroMeta, findMatch, isUuid } from './match-repository';
import { FRIENDLY_REF_PREFIX, setupFromRows } from './match-rows';
import { outboxes } from './outboxes';
import { replayEvents } from './replay';
import { MatchForfeitedError } from './scoring-errors';
import { stagedSetup } from './staged-setups';
import { whenAllSaved } from './sync-queue';

/** What the save layer must know about the stored state a session was loaded from. */
export type SavedMark = {
  /** The match row already exists, so starting must not create it again. */
  matchExists: boolean;
  /** Audit entries that came from storage, and so must not be written again. */
  auditLength: number;
  /** The result already stored, as `resultKey` text, or null when the match is not stored as finished. */
  resultKey: string | null;
};
export type LoadedScorer = { userId: string; matchId: string; fixtureRef: string; session: ScorerSession; saved: SavedMark };

export const resultKey = (result: MatchResult | null): string | null =>
  result ? JSON.stringify(result) : null;

/** Opens the stored match for a scorer route, or prepares a fresh one that is created when scoring starts. */
export async function loadScorer(routeId: string, userId: string): Promise<LoadedScorer> {
  await whenAllSaved();
  // Changes an earlier visit left unsent go first, so the score read below is complete and nothing is overwritten.
  await outboxes.recover(userId, routeId);
  const match = await findMatch(routeId, userId);
  if (!match) {
    if (isUuid(routeId)) throw new Error(t('match.notFound'));
    const staged = stagedSetup(routeId);
    // A friendly is only known on the phone that set it up until its first ball; anything else unknown does not exist.
    if (!staged) throw new Error(t(routeId.startsWith(FRIENDLY_REF_PREFIX) ? 'scoring.errors.friendlyNotStarted' : 'match.notFound'));
    return {
      userId, matchId: staged.matchId, fixtureRef: routeId, session: newSession(staged.setup),
      saved: { matchExists: false, auditLength: 0, resultKey: null },
    };
  }
  // A forfeited match can never be scored again, so say that instead of the generic refusal.
  if (match.status === 'forfeited') throw new MatchForfeitedError();
  if (!(await canScoreMatch(match.id))) throw new Error(t('scoring.errors.onlyAssignedScorer'));
  const outbox = outboxes.outboxFor(userId, match.id, match.fixture_ref ?? routeId);
  await outbox.flush();
  const [players, events, tournamentMeta] = await Promise.all([
    fetchPlayers(match.id),
    fetchEvents(match.id),
    match.tournament_id && typeof fetchTournamentIntroMeta === 'function'
      ? fetchTournamentIntroMeta(match.tournament_id)
      : Promise.resolve(null),
  ]);
  if (match.status === 'scheduled' && (match.fixture_ref ?? '').startsWith(FRIENDLY_REF_PREFIX)) {
    const a = players.filter((player) => player.side === 'a' && player.in_playing_xi).length;
    const b = players.filter((player) => player.side === 'b' && player.in_playing_xi).length;
    if (a < MIN_SIDE || b < MIN_SIDE) throw new Error(t('scoring.errors.setupIncomplete'));
  }
  outbox.rebase(events.map((event) => event.id), match.score_head ?? null);
  const session = {
    ...replayEvents({ ...newSession(), setup: setupFromRows(match, players, tournamentMeta) }, events),
    calledOff: storedCallOff(match),
  };
  const stored = match.status === 'completed' ? resultKey(sessionResult(session)) : null;
  return {
    userId, matchId: match.id, fixtureRef: match.fixture_ref ?? routeId, session,
    saved: { matchExists: true, auditLength: session.audit.length, resultKey: stored },
  };
}
