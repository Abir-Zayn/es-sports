# esSports API reference

For the dev team and AI coding agents. It covers every server call the app makes: Postgres functions (RPC), direct table reads, GraphQL and edge functions. Signatures were read from the live Supabase database on 2026-12-09.

## How to call the server

- **Client:** `supabase` from `src/lib/supabase.ts`. Every call runs as the signed-in user, so row-level security (RLS) decides what they can read and write.
- **Writes go through functions.** Use `supabase.rpc('<name>', { p_…: … })`. Arguments are named and always start with `p_`. Functions are `security definer` and check permissions themselves (owner, staff, scorer, member).
- **Reads** use `.from('<table>').select(...)` under RLS, or GraphQL (see below).
- **Logging:** wrap calls in `traceApi('<area>.<action>', meta, fn)`. That produces the `[api] → …` and `[api] ✗ … code=…` lines in Metro.
- **Types:** `src/lib/database.types.ts` is generated from the database. Regenerate it after a migration changes a signature.

## Errors

A refusal arrives as a PostgREST error whose `code` is the function's `errcode` and whose `message` is the reason as plain text. Each feature turns codes into screen text with its own mapper:

| Area | Mapper |
|---|---|
| Tournament | `src/features/tournament/data/tournament-errors.ts` |
| Team | `src/features/team/data/team-errors.ts` |
| Invitations | `src/features/invitations/invitation-errors.ts` |
| Scoring | `src/features/scoring/data/scoring-errors.ts`, `outbox-errors.ts` |
| Handover | `src/features/scoring/handover/handover-errors.ts` |

Show the mapped text with the snackbar: `<ErrorSnackbar message={…} />` or `showSnackbar()` from `@/components/ui`. Don't put red text in the page. Keep inline text only for a field's own validation and for "Could not load / Try again" states.

| Code | Meaning |
|---|---|
| ED001 | The friendly can't be deleted (it's finished, or it isn't a friendly) |
| EFA01 | The match setup expired; start the toss again |
| EI001 | The invitation isn't open any more |
| EI002 | An invitation of that kind is already pending |
| EI003 | The sender can't make this invitation any more (lost ownership, team full, kind retired) |
| EI005 | The player can be invited again 30 minutes after the last invite |
| EI006 | The player has already been invited 4 times |
| EL001 | The account isn't available |
| EL002 | Finish your tournament or hand over scoring first (account change) |
| EL003 | The recovery period is over |
| EL004 | The team is archived |
| ESC01 | The match was changed on another device (scoring head moved) |
| ESH01–ESH05 | Handover: request closed / handover already under way / scorer changed / scorer active a moment ago / match finished |
| ET001 | The tournament is full |
| ET002 | The player is already in another team's squad in this tournament |
| ET004 | A match has started or is over, so it can't be changed this way |
| ET005 | The team has scheduled matches; cancel them or redraw first |
| ET006 | The schedule doesn't fit (message says why, e.g. "A team is in two matches at the same time") |
| ET007 | Both teams must be known before the match starts |
| ET012 | The scorer must be the tournament owner or a moderator with the scoring duty |
| ET013 | Deleted more than 3 days ago; can't be restored |
| ET014 | The tournament is closed |
| ET015 / ET016 | Groups: every team must join first / a match has started, so groups are locked |
| ET017 | Finish every match of this round first |
| ET020 | A team needs 4 players to register |
| ET021 | A team has at most 16 players, counting open invites |
| ET022 | The team is entered in a tournament; take it out first |
| ET023 | The team can't join (still a draft, or the message says why) |
| ET024 | Team sync not allowed yet (close the tournament first, or you didn't set up the friendly) |
| ET025 | The sync request expired or was already answered |
| EV001 | The account added 30 new grounds in a day. The create screen shows one message for any failed ground save |

## Functions (RPC)

"Owner" means the function calls `require_tournament_owner` and refuses anyone else. All other functions check access inside. Every function needs a signed-in user except `team_busy_reason`, which anonymous users can also call.

### Tournaments

| Function | Arguments | Returns | Errors |
|---|---|---|---|
| `create_tournament` | `p jsonb` | `uuid` | |
| `update_tournament` | `p_tournament, p_overs, p_start_date, p_end_date, p_registration_opens, p_registration_deadline, p_cover_url, p_profile_url` | void | ET006 |
| `delete_tournament` | `p_tournament` | void | |
| `restore_tournament` | `p_tournament` | void | ET013 |
| `close_tournament` | `p_tournament` | void | |
| `add_venue` | `p_district, p_name` | void | EV001 |
| `tournament_player_stats` | `p_tournament, p_since timestamptz` | table (batting and bowling figures per player) | |

### Teams in a tournament

| Function | Arguments | Returns | Errors |
|---|---|---|---|
| `add_tournament_team` | `p_tournament, p_team` | void | |
| `create_tournament_team` | `p_tournament, p_team, p_name, p_short_name, p_tone` | void | |
| `request_tournament_team` | `p_tournament, p_team` | `text` | ET001, ET023 |
| `remove_tournament_team` | `p_tournament, p_team` | void | ET005 |
| `rename_tournament_team` | `p_tournament, p_team, p_name` | void | |
| `update_tournament_team_profile` | `p_tournament, p_team, p_logo_url, p_tone` (null keeps the colour) | previous logo URL | |
| `set_tournament_team_eliminated` | `p_tournament, p_team, p_eliminated` | void | |
| `remove_tournament_moderator` | `p_tournament, p_user` | void | |
| `team_busy_reason` | `p_team, p_tournament` | `text` or null | |

### Schedule and fixtures

| Function | Arguments | Returns | Errors | Access |
|---|---|---|---|---|
| `publish_tournament_schedule` | `p_tournament, p jsonb` | void | ET004, ET006 | Owner |
| `add_tournament_fixtures` | `p_tournament, p jsonb` | void | ET006 | Owner |
| `reschedule_tournament_fixture` | `p_fixture, p_date, p_start_min` | void | ET004, ET006 | Owner |
| `cancel_tournament_fixture` | `p_fixture, p_reason` | void | ET004 | Owner |
| `set_schedule_grounds` | `p_tournament, p_grounds 1–10` | void | 22023 | Owner |
| `start_tournament_fixture` | `p_fixture, p_scorer, p_home_xi uuid[], p_away_xi uuid[]` | match `uuid` | ET007, ET012 | |
| `confirm_knockout_winner` | `p_fixture, p_winner` | void | ET004 | |

Payload `p` for publish and add: `{ mode, per_day, first_start_min, matches: [{ number, stage, round, match_date, start_min, home_team | home_label, away_team | away_label }] }`. Build it with `schedulePayload()` in `src/features/tournament/schedule-builder/schedule-server.ts`.

The schedule check (`tournament_schedule_problem`) enforces these rules:
- Every match falls on a tournament day and ends by 11:00 PM.
- Each side is a team or a placeholder.
- Every team in the schedule is entered in the tournament.
- A team isn't in two matches at once.
- A team plays at most 3 matches a day.
- **Any number of matches may share a time** (local grounds host several at once). Never add a ground limit back. `schedule_grounds` only sets how many matches the automatic draw puts in each time slot.

### Rounds and groups

| Function | Arguments | Returns | Errors |
|---|---|---|---|
| `draw_tournament_round` | `p_tournament, p_round, p_advance` | void | |
| `set_tournament_round_groups` | `p_tournament, p_round, p_groups, p_advance` | void | |
| `move_tournament_round_team` | `p_tournament, p_round, p_team, p_group` | void | |
| `swap_tournament_round_teams` | `p_tournament, p_round, p_team_a, p_team_b` | void | |
| `advance_tournament_round` | `p_tournament, p_from, p_teams uuid[], p_groups` | void | ET017 |

### Squads

| Function | Arguments | Returns | Errors |
|---|---|---|---|
| `set_tournament_squad` | `p_tournament, p_team, p_players uuid[]` | void | ET002 |
| `add_tournament_squad_player` | `p_tournament, p_team, p_profile` | void | ET002 |

### Matches and scoring

| Function | Arguments | Returns | Errors |
|---|---|---|---|
| `create_friendly_match` | `p_match jsonb, p_players jsonb, p_scorer` | `uuid` | ET023 |
| `delete_friendly_match` | `p_match` | void | ED001 |
| `abandon_friendly_matches` | `p_ids uuid[]` | ids abandoned | |
| `can_score_match` | `p_match` | `boolean` | |
| `append_ball_event` | `p_row jsonb, p_expected_head` | void | ESC01 |
| `void_ball_events_from` | `p_match, p_event, p_op, p_expected_head` | void | |
| `save_match_result` | `p_match, p_result jsonb, p_op, p_expected_head` | void | |
| `reopen_match` | `p_match, p_op, p_expected_head` | void | |

A **Test match** is created with `create_friendly_match` too: `p_match.match_days` (1 to 4) makes it a Test, `overs_limit` then means overs a day, and each side needs 4 to 10 playing. `p_match.venue` is optional. A Test can end in `result_type` `innings` or `draw`, and its figures are left out of career stats.

Scoring writes are protected against two devices writing at once. Pass the ball event the device last saw as `p_expected_head`, and a unique `p_op` so a retry is safe. ESC01 means another device moved the head; reload before writing again. Writes made offline wait in the outbox (`src/features/scoring/data/`).

### Scorer handover

| Function | Arguments | Returns | Errors |
|---|---|---|---|
| `offer_scorer_handover` | `p_match, p_to` | handover `uuid` | ESH02, ESH04, ESH05 |
| `accept_scorer_handover` | `p_id` | void | ESH01, ESH03, ESH04, ESH05 |
| `decline_scorer_handover` | `p_id` | void | ESH01 |
| `cancel_scorer_handover` | `p_id` | void | ESH01 |

"Take over scoring" is an offer to yourself followed by accept. If the accept fails, the offer is cancelled (`takeOverScoring` in `handover-repository.ts`).

### Teams (outside tournaments)

| Function | Arguments | Returns | Errors |
|---|---|---|---|
| `create_team` | `p_id, p_name, p_short_name, p_tone, p_logo_url, p_area, p_district` | `uuid` | |
| `register_team` | `p_team` | void | ET020 |
| `delete_team` | `p_team` | void | ET022 |
| `remove_team_member` | `p_team, p_profile` | void | |
| `transfer_team_ownership` | `p_team, p_profile` | void | |
| `set_team_member_availability` | `p_team, p_profile, p_availability` | void | |
| `request_team_sync` | `p_tournament, p_match` | number asked | ET024 |
| `respond_team_sync` | `p_sync, p_accept` | void | ET025 |

### Invitations

| Function | Arguments | Returns | Errors |
|---|---|---|---|
| `send_team_player_invite` | `p_team, p_to` | `uuid` | ET002, ET021, EI005, EI006 |
| `send_tournament_moderator_invite` | `p_tournament, p_to` | `uuid` | EI002, ET008 |
| `accept_invitation` | `p_id` | void | EI001, EI003, ET021 |
| `decline_invitation` | `p_id` | void | EI001 |
| `cancel_invitation` | `p_id` | void | EI001 |

### Account and push

| Function | Arguments | Returns | Errors |
|---|---|---|---|
| `account_state` | none | `jsonb` | |
| `change_account` | `p_action, p_days, p_confirm` | void | EL002, EL003 |
| `register_push_token` | `p_token, p_platform` | void | |

### Server only (edge functions and cron)

`claim_push_batch(p_limit)`, `due_account_purges()`, `prepare_account_purge(p_user)`, `account_purge_objects(p_user)` and `relink_purge_asset(p_user, p_from, p_to)` are called by the `send-push` and `purge-accounts` edge functions with the service key. Never call them from the app.

## Tables the app reads directly

All reads are filtered by RLS. The app never writes these tables directly; writes go through the functions above.

`matches`, `profiles`, `profile_private`, `tournaments`, `teams`, `team_members`, `match_scorers`, `match_players`, `invitations`, `ball_events`, `tournament_teams`, `tournament_staff`, `tournament_fixtures`, `tournament_standings`, `tournament_squads`, `tournament_rounds`, `tournament_round_teams`, `team_syncs`, `scorer_handover`, `push_tokens`, `player_match_figures`, `app_release_notes`, `venues` (only `id`, `district` and `name`).

Storage bucket: `avatars` (profile, team and tournament photos).

## GraphQL

- **Endpoint:** `POST {EXPO_PUBLIC_SUPABASE_URL}/graphql/v1` (pg_graphql 1.6.2, live since 2026-12-09).
- **Client:** `gql<T>(document, variables)` in `src/lib/graphql.ts`. It sends the publishable key and the user's access token, so the same RLS applies as for REST.
- **Collections** come back as `{ edges: [{ node }] }`; unwrap them with `nodesOf()`. JSON columns arrive as strings; parse them with `parseJsonColumn()`.
- **Pages** return up to 200 rows. The schema can't be browsed through the API, so write queries against `database.types.ts`.
- **Used by** notifications (`Notifications`, `LinkedInvitations`, the `mark_notifications_read` mutation) and profile photos (`ProfilePhotos`).

## Edge functions

| Function | Trigger | Does |
|---|---|---|
| `send-push` | pg_cron, every minute | Sends the batch `claim_push_batch` hands it through Expo push. Takes no input. A notification is never sent twice. |
| `purge-accounts` | cron | Deletes accounts whose recovery period is over, including their storage files. |

## Rules for changing the API

1. **Migrations:** add a new file in `supabase/migrations/`, and never edit an old one. Use `create or replace` for functions. End with `revoke all … from public, anon` and `grant execute … to authenticated`.
2. **Live database:** it has been ahead of `main` before. Run `npx supabase migration list --linked`, then `npx supabase db push --dry-run`, before applying anything. Apply migrations before merging app code that needs them (PIPELINE.md).
3. **New error codes:** add the code to the right mapper and to the table above.
4. **Typecheck:** run `npx tsc --noEmit` after regenerating `database.types.ts`.

## Known gaps

- `send_team_owner_invite` is called by `src/features/invitations/invitations-repository.ts` but no migration defines it and the live database doesn't have it, so that call fails. The live `accept_invitation` says "This kind of invitation is no longer used", which suggests the app call should be removed.
- `create_tournament` also takes `min_overs_per_bowler` (1 to half the overs, or null for no minimum). A trigger on `matches` copies it to each tournament match when the match is created.
- `ET008` (raised by `send_tournament_moderator_invite`) and `ET012` (raised by `start_tournament_fixture`) appear in live function code but in no migration file, so the live database is ahead of the repo for those functions. The app maps ET012 to "The scorer must be the tournament owner or a moderator who has the scoring duty."; ET008 has no mapping.
