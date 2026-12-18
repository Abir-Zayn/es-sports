-- A team or match side without a photo shows one of four colours instead of its letters, and teams lose their cover photo.
--
-- * Colours: 'green' and 'red' join 'blue' and 'yellow'. 'neutral' still means "not picked"; the app chooses for it.
-- * `update_tournament_team_profile` saves a tournament team's photo and colour. It replaces `update_tournament_team_images`.
-- * `teams.cover_url` is dropped. No team had one. Tournament covers are a different column and stay.
-- * Installed app versions still select `teams.cover_url` and call `update_tournament_team_images`, so both names keep
--   answering with "no cover". Drop `cover_url(teams)` and `update_tournament_team_images` once those versions are gone.

alter table public.teams drop constraint teams_tone_check,
  add constraint teams_tone_check check (tone in ('green', 'red', 'blue', 'yellow', 'neutral'));
alter table public.matches drop constraint matches_team_a_tone_check, drop constraint matches_team_b_tone_check,
  add constraint matches_team_a_tone_check check (team_a_tone in ('green', 'red', 'blue', 'yellow', 'neutral')),
  add constraint matches_team_b_tone_check check (team_b_tone in ('green', 'red', 'blue', 'yellow', 'neutral'));

create function public.update_tournament_team_profile(p_tournament uuid, p_team uuid, p_logo_url text, p_tone text default null)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_tournament_role text;
  v_team_role text;
  v_logo text := nullif(btrim(p_logo_url), '');
  v_old_logo text;
begin
  v_tournament_role := public.begin_tournament_change(p_tournament);
  v_team_role := public.begin_team_change(p_team);

  if (v_tournament_role is null or v_tournament_role not in ('owner', 'moderator'))
     and (v_team_role is null or v_team_role not in ('owner', 'admin')) then
    raise exception 'You are not allowed to update this team''s photos' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.tournament_teams
    where tournament_id = p_tournament and team_id = p_team
  ) then
    raise exception 'This team is not in the tournament' using errcode = 'P0002';
  end if;

  if v_logo is not null and v_logo !~ '^https://' then
    raise exception 'Images must be https links' using errcode = '22023';
  end if;

  select logo_url into v_old_logo from public.teams where id = p_team;
  update public.teams set logo_url = v_logo, tone = coalesce(p_tone, tone) where id = p_team;

  if v_old_logo is distinct from v_logo or p_tone is not null then
    update public.matches m
       set team_a_image_url = case when f.home_team_id = p_team then v_logo else m.team_a_image_url end,
           team_b_image_url = case when f.away_team_id = p_team then v_logo else m.team_b_image_url end,
           team_a_tone = case when f.home_team_id = p_team then coalesce(p_tone, m.team_a_tone) else m.team_a_tone end,
           team_b_tone = case when f.away_team_id = p_team then coalesce(p_tone, m.team_b_tone) else m.team_b_tone end
      from public.tournament_fixtures f
     where f.match_id = m.id
       and (f.home_team_id = p_team or f.away_team_id = p_team);
  end if;

  return v_old_logo;
end;
$$;
revoke all on function public.update_tournament_team_profile(uuid, uuid, text, text) from public, anon;
grant execute on function public.update_tournament_team_profile(uuid, uuid, text, text) to authenticated;

create or replace function public.update_tournament_team_images(p_tournament uuid, p_team uuid, p_logo_url text, p_cover_url text)
returns table (previous_logo_url text, previous_cover_url text)
language sql security invoker set search_path = '' as $$
  select public.update_tournament_team_profile(p_tournament, p_team, p_logo_url), null::text;
$$;

create or replace function account_private.shared_asset_urls() returns setof text
language sql stable set search_path = '' as $$
  select logo_url from public.teams where logo_url is not null
  union select cover_url from public.tournaments where cover_url is not null
  union select profile_url from public.tournaments where profile_url is not null
  union select team_a_image_url from public.matches where team_a_image_url is not null
  union select team_b_image_url from public.matches where team_b_image_url is not null;
$$;

create or replace function public.relink_purge_asset(p_user uuid, p_from text, p_to text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select from account_private.lifecycle where user_id = p_user and purged_at is not null) then
    raise exception 'Account purge not ready' using errcode = '42501';
  end if;
  update public.teams set logo_url = p_to where logo_url = p_from;
  update public.tournaments set cover_url = p_to where cover_url = p_from;
  update public.tournaments set profile_url = p_to where profile_url = p_from;
  update public.matches set team_a_image_url = p_to where team_a_image_url = p_from;
  update public.matches set team_b_image_url = p_to where team_b_image_url = p_from;
end $$;

alter table public.teams drop column cover_url;

-- PostgREST reads a function of the row like a column, so `select=cover_url` from an installed app still works.
create function public.cover_url(public.teams) returns text
language sql immutable set search_path = '' as $$ select null::text $$;
revoke all on function public.cover_url(public.teams) from public;
grant execute on function public.cover_url(public.teams) to anon, authenticated;

notify pgrst, 'reload schema';
