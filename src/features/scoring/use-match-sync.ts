import { useEffect, useMemo, useRef, useState } from 'react';

import { auditToOp } from './data/event-rows';
import type { SavedMark } from './data/load-scorer';
import { resultKey } from './data/load-scorer';
import { sessionResult } from './data/match-result';
import { sideOf } from './data/sides';
import { buildMatchRows } from './data/match-rows';
import type { OutboxSnapshot } from './data/outbox';
import { outboxes } from './data/outboxes';
import { localEventId } from './local-id';
import type { ScorerSession } from './session-reducer';

export type SyncInfo = OutboxSnapshot & { retry: () => void };

type Args = { session: ScorerSession; userId: string; matchId: string; fixtureRef: string; saved: SavedMark };

/**
 * Saves every change the scorer accepts. It follows the session's audit trail, so the reducer stays the
 * single place that decides what counts as a ball. Writes go through the match's outbox, which keeps them on
 * the phone until the server has them; the match row is created with the first innings, and the result is
 * written when the chase ends or the match is called off (and cleared again if that is undone).
 */
export function useMatchSync({ session, userId, matchId, fixtureRef, saved }: Args): SyncInfo {
  const outbox = useMemo(() => outboxes.outboxFor(userId, matchId, fixtureRef), [userId, matchId, fixtureRef]);
  const [snapshot, setSnapshot] = useState<OutboxSnapshot>(() => outbox.status);
  const handled = useRef(saved.auditLength);
  const matchCreated = useRef(saved.matchExists);
  const startPending = useRef(saved.matchExists && saved.auditLength === 0);
  const storedResult = useRef(saved.resultKey);
  const storedRecordShots = useRef(session.setup.recordShots);

  // The outbox outlives this screen, so leaving only stops listening; unsent changes keep going out.
  useEffect(() => outbox.subscribe(setSnapshot), [outbox]);

  useEffect(() => {
    for (; handled.current < session.audit.length; handled.current++) {
      const event = session.audit[handled.current];
      if (event.type === 'start' && !matchCreated.current) {
        matchCreated.current = true;
        storedRecordShots.current = session.setup.recordShots;
        const rows = buildMatchRows(matchId, fixtureRef, session.setup, new Date());
        outbox.push({ kind: 'create', match: rows.match, players: rows.players, scorers: rows.scorers });
      } else if (event.type === 'start' && startPending.current) {
        startPending.current = false;
        storedRecordShots.current = session.setup.recordShots;
        outbox.push({ kind: 'start', recordShots: session.setup.recordShots, startedAt: new Date().toISOString(),
          tossWinner: sideOf[session.setup.tossWinner], tossDecision: session.setup.decision });
      } else if (event.type === 'start' && session.setup.recordShots !== storedRecordShots.current) {
        storedRecordShots.current = session.setup.recordShots;
        outbox.push({ kind: 'record-shots', recordShots: session.setup.recordShots });
      } else if (event.type === 'record-shots') {
        storedRecordShots.current = event.value;
        outbox.push({ kind: 'record-shots', recordShots: event.value });
      }
      const op = auditToOp(matchId, event);
      if (op) outbox.push({ kind: 'event', op });
    }
  }, [session.audit, session.setup, outbox, matchId, fixtureRef]);

  const { setup, score, calledOff } = session;
  // The setup only matters to a called-off match, so typing in the setup screen writes nothing.
  const result = useMemo(() => sessionResult({ setup, score, calledOff }), [setup, score, calledOff]);
  useEffect(() => {
    const key = resultKey(result);
    if (!outbox || key === storedResult.current) return;
    const hadResult = storedResult.current !== null;
    storedResult.current = key;
    if (result) {
      outbox.push({ kind: 'result', id: localEventId(), result: { status: 'completed', completed_at: new Date().toISOString(), ...result } });
    } else if (hadResult) {
      outbox.push({ kind: 'reopen', id: localEventId() });
    }
  }, [result, outbox]);

  return { ...snapshot, retry: () => { outbox.flush().catch(() => undefined); } };
}
