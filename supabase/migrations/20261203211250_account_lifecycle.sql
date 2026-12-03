create schema if not exists account_private;
grant usage on schema account_private to authenticated;

create table account_private.lifecycle (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status text not null check (status in ('active', 'deactivated', 'pending_deletion')),
  deactivated_until timestamptz,
  deletion_scheduled_at timestamptz,
  sessions_valid_after timestamptz not null,
  purged_at timestamptz,
  purge_retry_at timestamptz,
  check (status = 'deactivated' or deactivated_until is null),
  check ((status = 'pending_deletion') = (deletion_scheduled_at is not null)),
  check (purged_at is null or status = 'pending_deletion')
);
create index account_deletion_due on account_private.lifecycle (deletion_scheduled_at, user_id)
  where status = 'pending_deletion';
create index account_deactivation_due on account_private.lifecycle (deactivated_until)
  where status = 'deactivated' and deactivated_until is not null;

create function account_private.discoverable(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (
    select from account_private.lifecycle l where l.user_id = p_user
      and (l.status = 'pending_deletion' or
        (l.status = 'deactivated' and (l.deactivated_until is null or l.deactivated_until > now())))
  );
$$;
revoke all on function account_private.discoverable(uuid) from public;
grant execute on function account_private.discoverable(uuid) to authenticated;

create function account_private.session_started(p_user uuid) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select created_at from auth.sessions
  where user_id = p_user and id = nullif(auth.jwt()->>'session_id', '')::uuid;
$$;
revoke all on function account_private.session_started(uuid) from public;

create function account_private.app_access() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from auth.users where id = auth.uid()) and not exists (
    select from account_private.lifecycle l where l.user_id = auth.uid() and (
      not account_private.discoverable(l.user_id)
      or account_private.session_started(l.user_id) is null
      or account_private.session_started(l.user_id) <= l.sessions_valid_after
    )
  );
$$;
revoke all on function account_private.app_access() from public;
grant execute on function account_private.app_access() to authenticated;

create function account_private.check_api_access() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.role() = 'authenticated'
    and coalesce(current_setting('request.path', true), '') not in ('/rpc/account_state', '/rpc/change_account')
    and not account_private.app_access()
  then
    raise exception 'Account access is unavailable' using errcode = '42501';
  end if;
end $$;
revoke all on function account_private.check_api_access() from public;
grant usage on schema account_private to authenticator, anon, service_role;
grant execute on function account_private.check_api_access() to authenticated, anon, service_role;
alter role authenticator set pgrst.db_pre_request = 'account_private.check_api_access';
notify pgrst, 'reload config';

create policy "profiles: account visibility" on public.profiles as restrictive
  for select to authenticated using (account_private.discoverable(id));

create policy "storage: active accounts" on storage.objects as restrictive
  for all to authenticated
  using ((select account_private.app_access()))
  with check ((select account_private.app_access()));

-- The PostgREST pre-request check does not run for Realtime or direct RLS reads.
do $$
declare item record;
begin
  for item in select tablename from pg_tables where schemaname = 'public' and rowsecurity
    and tablename <> 'app_release_notes'
  loop
    execute format('create policy "lifecycle: active accounts" on public.%I as restrictive for all to authenticated
      using ((select account_private.app_access())) with check ((select account_private.app_access()))', item.tablename);
  end loop;
end $$;

create function account_private.check_target() returns trigger
language plpgsql security definer set search_path = '' as $$
declare target uuid := (to_jsonb(new)->>tg_argv[0])::uuid;
begin
  perform 1 from public.profiles where id = target for no key update;
  if not account_private.discoverable(target) then
    raise exception 'This account is not available' using errcode = 'EL001';
  end if;
  return new;
end $$;
revoke all on function account_private.check_target() from public;

create trigger lifecycle_invite_target before insert or update of to_user, status on public.invitations
  for each row when (new.status = 'pending') execute function account_private.check_target('to_user');
create trigger lifecycle_handover_target before insert or update of to_user, status on public.scorer_handover
  for each row when (new.status = 'pending') execute function account_private.check_target('to_user');
create trigger lifecycle_scorer_target before insert or update of user_id on public.match_scorers
  for each row execute function account_private.check_target('user_id');
create trigger lifecycle_squad_target before insert or update of profile_id on public.tournament_squads
  for each row execute function account_private.check_target('profile_id');
create trigger lifecycle_push_target before insert or update of user_id on public.push_tokens
  for each row execute function account_private.check_target('user_id');

create or replace function public.claim_push_batch(p_limit int default 100)
returns table (notification_id uuid, token text, title text, message text, data jsonb)
language sql security definer set search_path = '' as $$
  with claimed as (
    update public.notifications n set pushed_at = now()
    where n.id in (
      select id from public.notifications where pushed_at is null order by created_at
      limit least(greatest(p_limit, 1), 500) for update skip locked
    )
    returning n.id, n.user_id, n.title, n.message, n.data
  )
  select c.id, t.token, c.title, c.message, c.data from claimed c
    join public.push_tokens t on t.user_id = c.user_id
    where account_private.discoverable(c.user_id);
$$;