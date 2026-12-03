-- Tournament staff can search for any registered team and add it.
-- Zoned team (no owner): it joins at once; its matches already stay off the global leaderboard.
-- Regular team (has an owner): a 'team_entry' request goes to the team owner's notifications, and only the owner
-- can accept it. Accepting enters the team. Staff who own or administer the team still add it directly.
-- accept_invitation and cancel_invitation are the live definitions with the team_entry branch added.

alter table public.invitations drop constraint invitations_kind_check;
alter table public.invitations add constraint invitations_kind_check
  check (kind = any (array['tournament_moderator', 'team_owner', 'team_player', 'team_entry']));
alter table public.invitations drop constraint invitations_team_check;
alter table public.invitations add constraint invitations_team_check
  check ((kind = any (array['team_owner', 'team_player', 'team_entry'])) = (team_id is not null));

-- Returns 'added' when the team is now in the tournament, or 'requested' when its owner has to accept first.
create or replace function public.request_tournament_team(p_tournament uuid, p_team uuid)
returns text
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_staff text;
  v_role text;
  v_owner uuid;
  v_busy text;
  v_id uuid;
  v_tournament text;
  v_team text;
begin
  v_staff := public.begin_tournament_change(p_tournament);
  if v_staff is null then
    raise exception 'Only tournament staff can add teams' using errcode = '42501';
  end if;
  v_role := public.begin_team_change(p_team);
  if exists (select 1 from public.tournament_teams where tournament_id = p_tournament and team_id = p_team) then
    return 'added';
  end if;
  if exists (select 1 from public.teams where id = p_team and registered_at is null) then
    raise exception 'This team is still a draft. It needs 4 players and to be registered first.' using errcode = 'ET023';
  end if;
  select profile_id into v_owner from public.team_members where team_id = p_team and role = 'owner' limit 1;
  -- Staff who run the team, and zoned teams (nobody to ask), go straight in.
  if v_role in ('owner', 'admin') or v_owner is null then
    perform public.link_tournament_team(p_tournament, p_team, 'owner');
    return 'added';
  end if;
  v_busy := public.team_busy_reason(p_team, p_tournament);
  if v_busy is not null then raise exception '%', v_busy using errcode = 'ET023'; end if;
  update public.invitations set status = 'expired', resolved_at = now()
   where kind = 'team_entry' and tournament_id = p_tournament and status = 'pending' and expires_at <= now();
  if exists (select 1 from public.invitations
              where kind = 'team_entry' and tournament_id = p_tournament and team_id = p_team and status = 'pending') then
    return 'requested';
  end if;
  -- Open requests hold a place, so accepting one can never overfill the tournament.
  if (select count(*) from public.tournament_teams where tournament_id = p_tournament)
     + (select count(*) from public.invitations where kind = 'team_entry' and tournament_id = p_tournament and status = 'pending')
     >= (select teams_planned from public.tournaments where id = p_tournament) then
    raise exception 'This tournament is full' using errcode = 'ET001';
  end if;
  insert into public.invitations (kind, tournament_id, team_id, from_user, to_user, status, expires_at)
  values ('team_entry', p_tournament, p_team, v_uid, v_owner, 'pending', now() + interval '7 days') returning id into v_id;
  select name into v_tournament from public.tournaments where id = p_tournament;
  select name into v_team from public.teams where id = p_team;
  insert into public.notifications (user_id, kind, title, message, data)
  values (v_owner, 'invite', 'Tournament entry request',
    format('%s wants %s to join the tournament.', v_tournament, v_team),
    jsonb_build_object('invitation_id', v_id, 'tournament_id', p_tournament, 'team_id', p_team, 'status', 'pending',
      'invite_kind', 'team_entry'));
  return 'requested';
end;
$function$;
revoke all on function public.request_tournament_team(uuid, uuid) from public, anon;
grant execute on function public.request_tournament_team(uuid, uuid) to authenticated;

create or replace function public.accept_invitation(p_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_inv public.invitations;
begin
  if v_uid is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  select * into v_inv from public.invitations where id = p_id for update;
  if not found or v_inv.to_user is distinct from v_uid then raise exception 'Not allowed' using errcode = '42501'; end if;
  if v_inv.status = 'accepted' then return; end if;
  if v_inv.status <> 'pending' or v_inv.expires_at <= now() then raise exception 'Invitation not open' using errcode = 'EI001'; end if;
  if v_inv.kind = 'tournament_moderator' then
    perform 1 from public.tournaments where id = v_inv.tournament_id for update;
    insert into public.tournament_staff (tournament_id, user_id, role)
    values (v_inv.tournament_id, v_uid, 'moderator') on conflict (tournament_id, user_id) do nothing;
  elsif v_inv.kind = 'team_player' then
    perform 1 from public.teams where id = v_inv.team_id for update;
    if not (public.team_member_role(v_inv.team_id, v_inv.from_user) in ('owner', 'admin')
            or exists (select 1 from public.tournament_teams tt join public.tournament_staff s on s.tournament_id = tt.tournament_id
                        where tt.team_id = v_inv.team_id and s.user_id = v_inv.from_user)) then
      raise exception 'The sender can no longer add members to this team' using errcode = 'EI003';
    end if;
    if (select count(*) from public.team_members where team_id = v_inv.team_id) >= 16 then
      raise exception 'This team already has 16 players' using errcode = 'ET021';
    end if;
    insert into public.team_members (team_id, profile_id, role)
    values (v_inv.team_id, v_uid, 'player') on conflict (team_id, profile_id) do nothing;
  elsif v_inv.kind = 'team_entry' then
    -- Strict: only the team's current owner enters it, and only while the sender still runs the tournament.
    perform 1 from public.tournaments where id = v_inv.tournament_id and closed_at is null and deleted_at is null for update;
    if not found then raise exception 'This tournament is no longer open' using errcode = 'EI003'; end if;
    perform 1 from public.teams where id = v_inv.team_id for update;
    if not exists (select 1 from public.team_members where team_id = v_inv.team_id and profile_id = v_uid and role = 'owner') then
      raise exception 'Only the team owner can accept this request' using errcode = '42501';
    end if;
    if not exists (select 1 from public.tournament_staff where tournament_id = v_inv.tournament_id and user_id = v_inv.from_user) then
      raise exception 'The sender can no longer add teams to this tournament' using errcode = 'EI003';
    end if;
    perform public.link_tournament_team(v_inv.tournament_id, v_inv.team_id, 'owner');
  else
    raise exception 'This kind of invitation is no longer used' using errcode = 'EI003';
  end if;
  update public.invitations set status = 'accepted', resolved_at = now() where id = p_id;
  update public.notifications set read_at = coalesce(read_at, now()), data = jsonb_set(data, '{status}', '"accepted"'::jsonb)
   where user_id = v_uid and kind = 'invite' and data ->> 'invitation_id' = p_id::text;
  insert into public.notifications (user_id, kind, title, message, data)
  values (v_inv.from_user, 'invite_response', 'Invitation accepted', 'Your invitation was accepted.',
    jsonb_build_object('invitation_id', p_id, 'tournament_id', v_inv.tournament_id, 'team_id', v_inv.team_id, 'status', 'accepted'));
end $function$;

-- Any owner or moderator of the tournament can withdraw an entry request, as with team owner invites.
create or replace function public.cancel_invitation(p_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_inv public.invitations;
begin
  if v_uid is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  select * into v_inv from public.invitations where id = p_id for update;
  if not found or (v_inv.from_user is distinct from v_uid and not (v_inv.kind in ('team_owner', 'team_entry') and exists (select 1 from public.tournament_staff where tournament_id = v_inv.tournament_id and user_id = v_uid and role in ('owner', 'moderator')))) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if v_inv.status = 'cancelled' then return; end if;
  if v_inv.status <> 'pending' or v_inv.expires_at <= now() then raise exception 'Invitation not open' using errcode = 'EI001'; end if;
  update public.invitations set status = 'cancelled', resolved_at = now() where id = p_id;
end $function$;
