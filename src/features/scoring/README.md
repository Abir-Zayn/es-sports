# Scorer UI preview

The six screens follow the uploaded references in `design/scorer/`:

| Reference | Route beneath `/scorer/[id]` |
| --- | --- |
| 25 Match setup | `/` |
| 26 Ball entry pad | `/pad` |
| 26b Shot direction | `/shot` |
| 27 Wicket sheet | `/wicket` |
| 28 End of over | `/over` |
| 29 Stream overlay | `/overlay` |

Open **Match → Info → Scorer panel · preview**. Setup starts a new first innings at 0/0; **Try the reference match** opens the 142/4 sample chase.

Screen files compose smaller components and stay below 200 lines. Routes only export screens, and the scorer layout owns the session provider. No new native dependencies were added.

`engine/` contains pure scoring functions. The session reducer keeps immutable undo snapshots, delivery IDs, shot directions, and audit references. It prevents duplicate events, protects completed overs/innings, and enforces the bowler limit (a fifth of the overs, or what a friendly's creator set, if anything). Tests cover extras, strike changes, wickets, free hits, chase completion, idempotency, and undo.

## Replacing a player

`engine/replace-player.ts`: an injured batter leaves without a wicket, and either a bench player takes their place for the rest of the match or a teammate comes in and they may return. A bowler changed mid-over is a normal `bowler` event; an injured one replaced from the bench is a `replace` event. `ScoreState.playingXi` follows the change, `match_players.in_playing_xi` stays the starting side, and `came_on` marks who came on.

## Calling off a match

The scorer can end a match that will not be played any further, before or after its first ball, as a draw or a win for one side. `ScorerSession.calledOff` holds it; it is saved as the match result (`awarded` or `abandoned`), never as a ball, and *Resume match* reopens it. `forfeited` is different: the server sets it after 5 idle hours and it is final.

## Saving matches

Migration `supabase/migrations/20261029181703_matches.sql` adds `matches`, `match_players`, `match_scorers` and the append-only `ball_events` log. `matches.tournament_id` is nullable (no tournaments table yet, so no foreign key). Teams and players are a per-match snapshot. Anyone signed in can read; only the creator and assigned scorers can write (`can_score_match`).

How it fits together (all under `data/`):

- The reducer records every accepted change in `audit`. `use-match-sync.ts` follows that trail and turns each entry into one write (`event-rows.ts`). The first innings creates the match row and squads; every ball, bowler choice and strike swap becomes a `ball_events` row; a chosen shot direction updates `angle`.
- Writes go through a per-account, per-match outbox (`outbox.ts`, `outbox-store.ts`). Each change is written to `Documents/scoring-outbox/<user>/<match>.json` before it is sent and removed once the server accepts it; an ordered queue (`sync-queue.ts`) sends with bounded retries. Event ids are made on the device and inserts ignore duplicates, so a retry cannot count a ball twice. The pad shows Saved / Saving / Not saved (tap to retry).
- Undo never deletes. `void_events_from` sets `voided_at` on the ball and on anything after it (a bowler chosen after the last ball of an over).
- Opening a scorer route loads the match and replays saved events that are not voided through the same reducer (`replay.ts`). Changes left unsent by an earlier run are sent first: the outbox compares the server's live events with what it expected (`resumeIndex`) and carries on from there, or stops with a conflict (keep or discard) when the server has scoring this phone never wrote. Unsent changes are also sent at start-up, sign-in and on return to the foreground, only for the signed-in account. A route id that is a uuid opens that match. Any other id is a fixture reference: it resumes the newest live match you scored from that fixture, otherwise a new one starts.
- When the chase ends, `match-result.ts` works out the winner, margin and summary and writes them with both team totals. Undoing that last ball puts the match back to live and clears the result. Level scores are a tie; super overs are not scored.
- "Try the reference match" is a local demo and is never saved.

Friendly matches (`/match/friendly/setup`) save the teams, toss, and optional assigned scorer before scoring starts. The creator or the assigned scorer can reopen eligible scheduled and live matches from the setup screen. Once the exclusive-scorer migration is applied, a friendly with an assigned scorer is writable only by that scorer; without an assignment, its creator scores. The engine works for 2 to 16 a side (all out at side size - 1), and the two sides of a friendly may differ in size.

Test matches (`/match/test/setup`) are friendlies with `matchDays` (1 to 4) set, so saving, resuming, handover and deleting work the same way. `oversLimit` then means overs a day. The rules live in `engine/match-days.ts` (day count, stumps, declaring) and `engine/match-outcome.ts` (lead, target, follow-on, result). Every earlier innings is kept in `pastInnings`; read them through `engine/innings-list.ts`. A finished Test picks a Player of the Match over all innings, but its figures stay out of career stats.

Not done yet: spectator screens reading live data, opening a match with no connection (unsent changes are kept on the phone, but the scorer needs the server to open a match), and a tournaments table. Hosted overlay links, automatic stream animations and advanced scoring cases also remain. The overlay Copy button is disabled until a real hosted link exists.

The panel supports the displayed dismissal choices on legal balls. A dismissal combined with a wide/no-ball, no-ball byes, penalty runs, DLS, and exceptional dismissals need additional entry flows before production use.
