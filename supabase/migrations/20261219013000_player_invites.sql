-- Shareable player invite codes for Quick Add Player (Tournament squads, Friendly & Test matches).
--
-- * `player_invites` holds one-time invite codes generated when an organiser, team manager, or match creator
--   quick-adds a player who may not be on ES Sports yet.
-- * `referral_claims` records first-time new-user claims so the upcoming coin system can plug in without schema rework.
-- * All writes go through SECURITY DEFINER RPCs; `preview_player_invite` is granted to `anon` and `authenticated`
--   and exposes only non-sensitive preview fields (never phone numbers).
-- * Error codes: 42501 not signed in / not allowed, 22023 invalid input, P0002 not found,
--   EI001 expired/revoked, EI004 already claimed, EI005 cannot claim own invite, ET002 already in another squad.

create table public.player_invites (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  scope text not null check (scope in ('tournament_squad', 'friendly_match', 'test_match')),
  tournament_id uuid references public.tournaments (id) on delete cascade,
  team_id uuid references public.teams (id) on delete cascade,
  match_id uuid,
  match_player_key text,
  match_side text check (match_side is null or match_side in ('a', 'b')),
  team_name text not null,
  context_name text not null,
  guest_name text not null,
  guest_role text not null default 'Batter',
  guest_phone text,
  created_by uuid not null references public.profiles (id) on delete cascade,
  claimed_by uuid references public.profiles (id) on delete set null,
  claimed_at timestamptz,
  status text not null default 'pending' check (status in ('pending', 'claimed', 'revoked', 'expired')),
  expires_at timestamptz not null default (now() + interval '14 days'),
  created_at timestamptz not null default now(),
  constraint player_invites_tournament_scope_check
    check ((scope = 'tournament_squad') = (tournament_id is not null and team_id is not null)),
  constraint player_invites_match_scope_check
    check ((scope in ('friendly_match', 'test_match')) = (match_id is not null and match_player_key is not null and match_side is not null))
);

create index player_invites_tournament_team_idx
  on public.player_invites (tournament_id, team_id) where status = 'pending';
create index player_invites_match_key_idx
  on public.player_invites (match_id, match_player_key) where match_id is not null;
create index player_invites_created_by_idx
  on public.player_invites (created_by, created_at desc);
create index player_invites_claimed_by_idx
  on public.player_invites (claimed_by) where claimed_by is not null;

create table public.referral_claims (
  id uuid primary key default gen_random_uuid(),
  invite_id uuid not null references public.player_invites (id) on delete cascade,
  inviter_id uuid not null references public.profiles (id) on delete cascade,
  invitee_id uuid not null unique references public.profiles (id) on delete cascade,
  reward_status text not null default 'pending_coin_launch'
    check (reward_status in ('pending_coin_launch', 'credited', 'ineligible')),
  created_at timestamptz not null default now(),
  constraint referral_claims_no_self check (inviter_id <> invitee_id)
);

create index referral_claims_inviter_idx on public.referral_claims (inviter_id, created_at desc);

-- If a friend claims a Friendly/Test invite before toss saves the match, link their profile automatically on insert.
create or replace function public.attach_claimed_invite_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_claimed_by uuid;
begin
  if new.profile_id is null then
    select i.claimed_by into v_claimed_by
      from public.player_invites i
     where i.match_id = new.match_id
       and i.match_player_key = new.key
       and i.status = 'claimed'
       and i.claimed_by is not null
     order by i.claimed_at desc
     limit 1;
    if v_claimed_by is not null then
      new.profile_id := v_claimed_by;
    end if;
  end if;
  return new;
end $$;

create trigger match_players_attach_claimed_invite
  before insert on public.match_players
  for each row execute function public.attach_claimed_invite_profile();

create or replace function public.generate_player_invite_code()
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_code text;
  v_i int;
begin
  loop
    v_bytes := extensions.gen_random_bytes(8);
    v_code := '';
    for v_i in 0..7 loop
      v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, v_i) % 32) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.player_invites where code = v_code);
  end loop;
  return v_code;
end $$;

create or replace function public.create_player_invite(
  p_scope text,
  p_guest_name text,
  p_guest_role text default 'Batter',
  p_guest_phone text default null,
  p_tournament_id uuid default null,
  p_team_id uuid default null,
  p_match_id uuid default null,
  p_match_player_key text default null,
  p_match_side text default null,
  p_team_name text default null,
  p_context_name text default null
) returns table (
  id uuid,
  code text,
  team_name text,
  context_name text,
  guest_name text,
  guest_role text,
  expires_at timestamptz
) language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_guest_name text := trim(coalesce(p_guest_name, ''));
  v_guest_role text := coalesce(nullif(trim(coalesce(p_guest_role, '')), ''), 'Batter');
  v_guest_phone text := nullif(trim(coalesce(p_guest_phone, '')), '');
  v_team_name text;
  v_context_name text;
  v_tournament_role text;
  v_team_role text;
  v_max int;
  v_current int;
  v_existing public.player_invites;
  v_code text;
begin
  if v_uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if p_scope not in ('tournament_squad', 'friendly_match', 'test_match') then
    raise exception 'Invalid invite scope' using errcode = '22023';
  end if;
  if char_length(v_guest_name) < 1 or char_length(v_guest_name) > 40 then
    raise exception 'Player name must be between 1 and 40 characters' using errcode = '22023';
  end if;

  if p_scope = 'tournament_squad' then
    if p_tournament_id is null or p_team_id is null then
      raise exception 'Tournament and team are required' using errcode = '22023';
    end if;
    v_tournament_role := public.begin_tournament_change(p_tournament_id);
    v_team_role := public.begin_team_change(p_team_id);
    if v_tournament_role is distinct from 'owner' and (v_team_role is null or v_team_role not in ('owner', 'admin')) then
      raise exception 'Only the tournament owner or the team manager can invite players' using errcode = '42501';
    end if;
    if not exists (select 1 from public.tournament_teams where tournament_id = p_tournament_id and team_id = p_team_id) then
      raise exception 'This team is not in the tournament' using errcode = '22023';
    end if;
    select t.name, t.max_squad into v_context_name, v_max from public.tournaments t where t.id = p_tournament_id;
    select tm.name into v_team_name from public.teams tm where tm.id = p_team_id;
    select count(*) into v_current from public.tournament_squads where tournament_id = p_tournament_id and team_id = p_team_id;
    if v_current >= v_max then
      raise exception 'A squad has at most % players', v_max using errcode = '22023';
    end if;
  else
    if p_match_id is null or coalesce(trim(p_match_player_key), '') = '' or p_match_side not in ('a', 'b') then
      raise exception 'Match, player key and side are required' using errcode = '22023';
    end if;
    if exists (select 1 from public.matches m where m.id = p_match_id) then
      if not public.can_score_match(p_match_id) then
        raise exception 'Only the match creator or scorer can invite players' using errcode = '42501';
      end if;
    end if;
    select * into v_existing
      from public.player_invites pi
     where pi.created_by = v_uid
       and pi.match_id = p_match_id
       and pi.match_player_key = trim(p_match_player_key)
       and pi.status = 'pending'
       and pi.expires_at > now()
     limit 1;
    if found then
      return query
        select v_existing.id, v_existing.code, v_existing.team_name, v_existing.context_name,
               v_existing.guest_name, v_existing.guest_role, v_existing.expires_at;
      return;
    end if;
    v_team_name := coalesce(nullif(trim(coalesce(p_team_name, '')), ''), case when p_match_side = 'a' then 'Team A' else 'Team B' end);
    v_context_name := coalesce(
      nullif(trim(coalesce(p_context_name, '')), ''),
      case when p_scope = 'test_match' then 'Test Match' else 'Friendly Match' end
    );
  end if;

  v_code := public.generate_player_invite_code();
  return query
    insert into public.player_invites (
      code, scope, tournament_id, team_id, match_id, match_player_key, match_side,
      team_name, context_name, guest_name, guest_role, guest_phone, created_by
    ) values (
      v_code, p_scope, p_tournament_id, p_team_id, p_match_id, nullif(trim(coalesce(p_match_player_key, '')), ''), p_match_side,
      v_team_name, v_context_name, v_guest_name, v_guest_role, v_guest_phone, v_uid
    )
    returning player_invites.id, player_invites.code, player_invites.team_name, player_invites.context_name,
              player_invites.guest_name, player_invites.guest_role, player_invites.expires_at;
end $$;

create or replace function public.preview_player_invite(p_code text)
returns table (
  code text,
  scope text,
  inviter_name text,
  team_name text,
  context_name text,
  guest_name text,
  guest_role text,
  status text,
  expires_at timestamptz,
  claimed_by_me boolean
) language plpgsql security definer set search_path = '' as $$
declare
  v_code text := upper(regexp_replace(trim(coalesce(p_code, '')), '[^A-Za-z0-9]', '', 'g'));
  v_uid uuid := (select auth.uid());
begin
  if char_length(v_code) < 4 then
    return;
  end if;
  return query
    select
      pi.code,
      pi.scope,
      coalesce(nullif(trim(pr.full_name), ''), 'An ES Sports player') as inviter_name,
      pi.team_name,
      pi.context_name,
      pi.guest_name,
      pi.guest_role,
      case
        when pi.status = 'pending' and pi.expires_at <= now() then 'expired'
        else pi.status
      end as status,
      pi.expires_at,
      (v_uid is not null and pi.claimed_by = v_uid) as claimed_by_me
    from public.player_invites pi
    left join public.profiles pr on pr.id = pi.created_by
    where pi.code = v_code
    limit 1;
end $$;

create or replace function public.claim_player_invite(p_code text)
returns table (
  code text,
  scope text,
  team_name text,
  context_name text,
  guest_name text,
  guest_role text,
  tournament_id uuid,
  team_id uuid,
  match_id uuid
) language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_code text := upper(regexp_replace(trim(coalesce(p_code, '')), '[^A-Za-z0-9]', '', 'g'));
  v_inv public.player_invites;
  v_max int;
  v_member_role text;
  v_claimer_name text;
  v_account_created timestamptz;
begin
  if v_uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if char_length(v_code) < 4 then
    raise exception 'Invite code not found' using errcode = 'P0002';
  end if;

  select * into v_inv from public.player_invites where player_invites.code = v_code for update;
  if not found then
    raise exception 'Invite code not found' using errcode = 'P0002';
  end if;
  if v_inv.status = 'claimed' and v_inv.claimed_by = v_uid then
    return query
      select v_inv.code, v_inv.scope, v_inv.team_name, v_inv.context_name,
             v_inv.guest_name, v_inv.guest_role, v_inv.tournament_id, v_inv.team_id, v_inv.match_id;
    return;
  end if;
  if v_inv.status = 'claimed' then
    raise exception 'This invite code has already been used' using errcode = 'EI004';
  end if;
  if v_inv.status <> 'pending' or v_inv.expires_at <= now() then
    update public.player_invites set status = 'expired' where player_invites.id = v_inv.id and player_invites.status = 'pending';
    raise exception 'This invite code is no longer valid' using errcode = 'EI001';
  end if;
  if v_inv.created_by = v_uid then
    raise exception 'You cannot claim your own invite code' using errcode = 'EI005';
  end if;

  if v_inv.scope = 'tournament_squad' then
    perform public.begin_tournament_change(v_inv.tournament_id);
    perform public.begin_team_change(v_inv.team_id);
    if not exists (select 1 from public.tournament_teams where tournament_teams.tournament_id = v_inv.tournament_id and tournament_teams.team_id = v_inv.team_id) then
      raise exception 'This team is no longer in the tournament' using errcode = 'EI001';
    end if;
    if not exists (select 1 from public.tournament_squads where tournament_squads.tournament_id = v_inv.tournament_id and tournament_squads.team_id = v_inv.team_id and tournament_squads.profile_id = v_uid) then
      select max_squad into v_max from public.tournaments where tournaments.id = v_inv.tournament_id;
      if (select count(*) from public.tournament_squads where tournament_squads.tournament_id = v_inv.tournament_id and tournament_squads.team_id = v_inv.team_id) >= v_max then
        raise exception 'This squad is already full' using errcode = '22023';
      end if;
      select tm.role into v_member_role from public.team_members tm where tm.team_id = v_inv.team_id and tm.profile_id = v_uid;
      if v_member_role = 'staff' then
        raise exception 'Team staff cannot join the playing squad' using errcode = '22023';
      end if;
      if v_member_role is null then
        insert into public.team_members (team_id, profile_id, role) values (v_inv.team_id, v_uid, 'player');
      end if;
      begin
        insert into public.tournament_squads (tournament_id, team_id, profile_id, added_by)
        values (v_inv.tournament_id, v_inv.team_id, v_uid, v_inv.created_by);
      exception when unique_violation then
        raise exception 'You are already in another team''s squad in this tournament' using errcode = 'ET002';
      end;
    end if;
  else
    -- Friendly or Test match: attach profile_id if match already saved (trigger handles pre-save claims).
    if exists (select 1 from public.matches m where m.id = v_inv.match_id) then
      if not exists (
        select 1 from public.match_players mp
         where mp.match_id = v_inv.match_id and mp.profile_id = v_uid and mp.key <> v_inv.match_player_key
      ) then
        update public.match_players
           set profile_id = v_uid
         where match_players.match_id = v_inv.match_id
           and match_players.key = v_inv.match_player_key
           and match_players.profile_id is null;
      end if;
    end if;
  end if;

  update public.player_invites
     set status = 'claimed', claimed_by = v_uid, claimed_at = now()
   where player_invites.id = v_inv.id;

  -- Record new-user referral eligibility silently so the upcoming coin system has full history.
  select u.created_at into v_account_created from auth.users u where u.id = v_uid;
  if v_account_created is not null and v_account_created >= now() - interval '48 hours' then
    insert into public.referral_claims (invite_id, inviter_id, invitee_id, reward_status)
    values (v_inv.id, v_inv.created_by, v_uid, 'pending_coin_launch')
    on conflict (invitee_id) do nothing;
  end if;

  select coalesce(nullif(trim(pr.full_name), ''), v_inv.guest_name) into v_claimer_name
    from public.profiles pr where pr.id = v_uid;
  insert into public.notifications (user_id, kind, title, message, data)
  values (
    v_inv.created_by,
    'invite_response',
    'Player joined via invite',
    format('%s joined %s using your invite code.', v_claimer_name, v_inv.team_name),
    jsonb_build_object(
      'invite_id', v_inv.id,
      'scope', v_inv.scope,
      'tournament_id', v_inv.tournament_id,
      'team_id', v_inv.team_id,
      'match_id', v_inv.match_id,
      'status', 'accepted'
    )
  );

  return query
    select v_inv.code, v_inv.scope, v_inv.team_name, v_inv.context_name,
           v_inv.guest_name, v_inv.guest_role, v_inv.tournament_id, v_inv.team_id, v_inv.match_id;
end $$;

create or replace function public.revoke_player_invite(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_inv public.player_invites;
  v_allowed boolean := false;
begin
  if v_uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  select * into v_inv from public.player_invites where id = p_id for update;
  if not found then
    return;
  end if;
  if v_inv.created_by = v_uid then
    v_allowed := true;
  elsif v_inv.scope = 'tournament_squad' then
    v_allowed := exists (select 1 from public.tournaments t where t.id = v_inv.tournament_id and t.owner_id = v_uid)
              or exists (select 1 from public.team_members tm where tm.team_id = v_inv.team_id and tm.profile_id = v_uid and tm.role in ('owner', 'admin'));
  end if;
  if not v_allowed then
    raise exception 'Not allowed to revoke this invite' using errcode = '42501';
  end if;
  update public.player_invites set status = 'revoked' where id = p_id and status = 'pending';
end $$;

-- Permissions & RLS
revoke all on function public.generate_player_invite_code() from public, anon, authenticated;

revoke all on function public.create_player_invite(text, text, text, text, uuid, uuid, uuid, text, text, text, text) from public, anon;
grant execute on function public.create_player_invite(text, text, text, text, uuid, uuid, uuid, text, text, text, text) to authenticated;

revoke all on function public.preview_player_invite(text) from public;
grant execute on function public.preview_player_invite(text) to anon, authenticated;

revoke all on function public.claim_player_invite(text) from public, anon;
grant execute on function public.claim_player_invite(text) to authenticated;

revoke all on function public.revoke_player_invite(uuid) from public, anon;
grant execute on function public.revoke_player_invite(uuid) to authenticated;

revoke all on public.player_invites, public.referral_claims from anon;
revoke insert, update, delete, truncate on public.player_invites, public.referral_claims from authenticated;
grant select on public.player_invites, public.referral_claims to authenticated;

alter table public.player_invites enable row level security;
create policy "player_invites: creators, claimers, and managers can read"
  on public.player_invites for select to authenticated
  using (
    created_by = (select auth.uid())
    or claimed_by = (select auth.uid())
    or (
      scope = 'tournament_squad' and (
        exists (select 1 from public.tournaments t where t.id = tournament_id and t.owner_id = (select auth.uid()))
        or exists (select 1 from public.team_members tm where tm.team_id = player_invites.team_id and tm.profile_id = (select auth.uid()) and tm.role in ('owner', 'admin'))
      )
    )
  );

alter table public.referral_claims enable row level security;
create policy "referral_claims: participants can read"
  on public.referral_claims for select to authenticated
  using (inviter_id = (select auth.uid()) or invitee_id = (select auth.uid()));
