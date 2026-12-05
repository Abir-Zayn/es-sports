alter table public.teams add column account_archived_at timestamptz;
alter table public.tournaments add column account_archived_at timestamptz;
alter table public.matches add column scoring_halted_at timestamptz;

create function account_private.preserve_archive() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.account_archived_at is not null then return null; end if;
  return old;
end $$;
create trigger retain_archived_team before delete on public.teams
  for each row execute function account_private.preserve_archive();
create trigger retain_archived_tournament before delete on public.tournaments
  for each row execute function account_private.preserve_archive();

create or replace function public.begin_team_change(p_team uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare archived timestamptz;
begin
  if not account_private.app_access() then
    raise exception 'Sign in to change this team' using errcode = '42501';
  end if;
  select account_archived_at into archived from public.teams where id = p_team for update;
  if not found then raise exception 'This team could not be found' using errcode = 'P0002'; end if;
  if archived is not null then raise exception 'This team is archived' using errcode = 'EL004'; end if;
  return public.team_role(p_team);
end $$;

create or replace function public.can_score_match(p_match uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select account_private.app_access()) and coalesce((
    select m.scoring_halted_at is null and case
      when (m.fixture_ref like 'friendly-%' or m.fixture_ref like 'tournament-%')
        and exists (select from public.match_scorers s where s.match_id = m.id)
      then exists (select from public.match_scorers s where s.match_id = m.id and s.user_id = auth.uid())
      else m.created_by = auth.uid() or exists (
        select from public.match_scorers s where s.match_id = m.id and s.user_id = auth.uid()
      )
    end from public.matches m where m.id = p_match
  ), false);
$$;

create function account_private.scoring_matches(p_user uuid) returns setof uuid
language sql stable set search_path = '' as $$
  select m.id from public.matches m
  where m.status = 'live' and m.scoring_halted_at is null and (
    exists (select from public.match_scorers s where s.match_id = m.id and s.user_id = p_user)
    or (m.created_by = p_user and not exists (
      select from public.match_scorers s where s.match_id = m.id
        and (m.fixture_ref like 'friendly-%' or m.fixture_ref like 'tournament-%')
    ))
  );
$$;
revoke all on function account_private.scoring_matches(uuid) from public;

create function account_private.participating(p_user uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select from public.tournament_squads s join public.tournaments t on t.id = s.tournament_id
    where s.profile_id = p_user and t.deleted_at is null and t.closed_at is null
      and current_date between t.start_date and t.end_date
  ) or exists (
    select from public.match_players p join public.matches m on m.id = p.match_id
    where p.profile_id = p_user and m.tournament_id is not null and m.status = 'live'
      and m.scoring_halted_at is null
  );
$$;
revoke all on function account_private.participating(uuid) from public;

create function account_private.reassign_duties(p_user uuid) returns void
language plpgsql set search_path = '' as $$
declare entity_id uuid; successor uuid;
begin
  for entity_id in
    select t.id from public.tournaments t join public.tournament_staff s on s.tournament_id = t.id
    where s.user_id = p_user and s.role = 'owner' and t.closed_at is null and t.deleted_at is null
    order by t.id for update of t
  loop
    select user_id into successor from public.tournament_staff
      where tournament_id = entity_id and role = 'moderator' and account_private.discoverable(user_id)
      order by added_at, user_id limit 1;
    delete from public.tournament_staff where tournament_id = entity_id and user_id = p_user and role = 'owner';
    if successor is null then
      update public.tournaments set account_archived_at = now(), closed_at = now(), owner_id = null where id = entity_id;
    else
      update public.tournament_staff set role = 'owner' where tournament_id = entity_id and user_id = successor;
      update public.tournaments set owner_id = successor where id = entity_id;
    end if;
  end loop;
  for entity_id in
    select t.id from public.teams t join public.team_members m on m.team_id = t.id
    where m.profile_id = p_user and m.role = 'owner' and t.account_archived_at is null
    order by t.id for update of t
  loop
    select profile_id into successor from public.team_members
      where team_id = entity_id and role = 'admin' and account_private.discoverable(profile_id)
      order by joined_at, profile_id limit 1;
    update public.team_members set role = 'player' where team_id = entity_id and profile_id = p_user and role = 'owner';
    if successor is null then
      update public.teams set account_archived_at = now() where id = entity_id;
    else
      update public.team_members set role = 'owner' where team_id = entity_id and profile_id = successor;
    end if;
  end loop;
  for entity_id in select id from account_private.scoring_matches(p_user) as x(id) order by id
  loop
    perform pg_advisory_xact_lock(hashtextextended('score_match:' || entity_id::text, 0));
    update public.matches set scoring_halted_at = now()
      where id = entity_id and id in (select account_private.scoring_matches(p_user));
  end loop;
end $$;
revoke all on function account_private.reassign_duties(uuid) from public;

create function public.account_state() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare who uuid := auth.uid(); state account_private.lifecycle; started timestamptz;
  reactivated boolean := false;
begin
  started := account_private.session_started(who);
  if started is null then raise exception 'Sign in again' using errcode = '42501'; end if;
  select * into state from account_private.lifecycle where user_id = who for update;
  if found and started <= state.sessions_valid_after then
    raise exception 'Sign in again' using errcode = '42501';
  end if;
  if state.status = 'deactivated' then
    update account_private.lifecycle set status = 'active', deactivated_until = null where user_id = who;
    state.status := 'active';
    reactivated := true;
  end if;
  return jsonb_build_object('status', coalesce(state.status, 'active'), 'reactivated', reactivated,
    'remainingDays', case when state.status = 'pending_deletion'
      then greatest(0, ceil(extract(epoch from state.deletion_scheduled_at - clock_timestamp()) / 86400)) end,
    'participating', account_private.participating(who),
    'liveMatch', (select id from account_private.scoring_matches(who) as x(id) order by id limit 1),
    'ownedTeam', (select team_id from public.team_members where profile_id = who and role = 'owner' order by team_id limit 1),
    'ownedTournament', (select t.id from public.tournaments t join public.tournament_staff s on s.tournament_id = t.id
      where s.user_id = who and s.role = 'owner' and t.closed_at is null and t.deleted_at is null order by t.id limit 1));
end $$;

create function public.change_account(p_action text, p_days int default null, p_confirm text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := auth.uid(); state account_private.lifecycle; started timestamptz; changed timestamptz;
begin
  started := account_private.session_started(who);
  if started is null then raise exception 'Sign in again' using errcode = '42501'; end if;
  perform 1 from public.profiles where id = who for no key update;
  if not found then raise exception 'Account not available' using errcode = '42501'; end if;
  select * into state from account_private.lifecycle where user_id = who for update;
  changed := clock_timestamp();
  if started <= state.sessions_valid_after then raise exception 'Sign in again' using errcode = '42501'; end if;
  if p_action = 'restore' then
    if state.status is distinct from 'pending_deletion' or state.deletion_scheduled_at <= changed then
      raise exception 'The recovery period is over' using errcode = 'EL003';
    end if;
    update account_private.lifecycle set status = 'active', deletion_scheduled_at = null where user_id = who;
    return;
  end if;
  if p_action is null or p_action not in ('deactivate', 'delete') or not account_private.app_access() then
    raise exception 'Account action is not available' using errcode = '42501';
  end if;
  if p_action = 'deactivate' then
    if p_days is not null and p_days not in (7, 30, 90) then
      raise exception 'Choose an available duration' using errcode = '22023';
    end if;
    if account_private.participating(who) or exists (select account_private.scoring_matches(who)) then
      raise exception 'Finish your tournament or hand over scoring first' using errcode = 'EL002';
    end if;
  else
    if p_confirm is distinct from 'DELETE' then raise exception 'Confirmation required' using errcode = '22023'; end if;
    perform account_private.reassign_duties(who);
    update public.invitations set status = 'cancelled', resolved_at = now()
      where status = 'pending' and who in (from_user, to_user);
    update public.scorer_handover set status = 'cancelled', resolved_at = now()
      where status = 'pending' and who in (from_user, to_user, initiated_by);
    delete from public.tournament_squads s using public.tournaments t
      where s.profile_id = who and s.tournament_id = t.id and t.deleted_at is null
        and (t.closed_at is null or t.account_archived_at = now()) and t.end_date >= current_date;
  end if;
  delete from public.push_tickets where token in (select token from public.push_tokens where user_id = who);
  delete from public.push_tokens where user_id = who;
  insert into account_private.lifecycle (user_id, status, deactivated_until, deletion_scheduled_at, sessions_valid_after)
  values (who, case when p_action = 'deactivate' then 'deactivated' else 'pending_deletion' end,
    case when p_action = 'deactivate' then changed + make_interval(days => p_days) end,
    case when p_action = 'delete' then changed + interval '30 days' end, changed)
  on conflict (user_id) do update set status = excluded.status, deactivated_until = excluded.deactivated_until,
    deletion_scheduled_at = excluded.deletion_scheduled_at, sessions_valid_after = excluded.sessions_valid_after;
  delete from auth.sessions where user_id = who and created_at <= changed;
end $$;
revoke all on function public.account_state(), public.change_account(text, int, text) from public, anon;
grant execute on function public.account_state(), public.change_account(text, int, text) to authenticated;

select cron.schedule('reactivate-expired-accounts', '* * * * *', $$
  update account_private.lifecycle set status = 'active', deactivated_until = null
  where status = 'deactivated' and deactivated_until <= now();
$$);