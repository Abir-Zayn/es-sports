-- Verification for team photos and colours (migrations 20261119160000 and 20261217100000).
--
-- Fixture accounts: 1 tournament owner, 2 tournament moderator, 3 team owner, 4 unrelated stranger.

begin;

insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select ('f9a00000-0000-4000-8000-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated',
  'authenticated', 'team-photos-test-' || n || '@example.invalid', '{"provider":"email","providers":[]}'::jsonb,
  jsonb_build_object('full_name', 'Team Photos ' || n), now(), now()
from generate_series(1, 4) n;
insert into public.profiles (id, full_name)
select id, 'Team Photos' from auth.users where email like 'team-photos-test-%' on conflict (id) do nothing;

do $$
begin
  if has_function_privilege('anon', 'public.update_tournament_team_profile(uuid, uuid, text, text)', 'execute')
    or not has_function_privilege('authenticated', 'public.update_tournament_team_profile(uuid, uuid, text, text)', 'execute')
    or has_function_privilege('anon', 'public.can_manage_team_media(text)', 'execute')
    or not has_function_privilege('authenticated', 'public.can_manage_team_media(text)', 'execute') then
    raise exception 'FAIL grants: functions must be authenticated only';
  end if;
end $$;

insert into public.tournaments (id, owner_id, name, city, venue, start_date, end_date, match_format, competition, teams_planned,
  ball, side_format, players_per_side, min_squad, max_squad)
values ('f9c00000-0000-4000-8000-000000000001', 'f9a00000-0000-4000-8000-000000000001', 'Photo Cup', 'Chattogram', 'Ground',
  current_date, current_date + 3, 'T20', 'league', 4, 'Tennis', 'gully_6', 6, 6, 8);
insert into public.tournament_staff (tournament_id, user_id, role) values
  ('f9c00000-0000-4000-8000-000000000001', 'f9a00000-0000-4000-8000-000000000001', 'owner'),
  ('f9c00000-0000-4000-8000-000000000001', 'f9a00000-0000-4000-8000-000000000002', 'moderator');

insert into public.teams (id, name, short_name, created_by) values
  ('f9b00000-0000-4000-8000-00000000000a', 'Alpha', 'ALP', 'f9a00000-0000-4000-8000-000000000003'),
  ('f9b00000-0000-4000-8000-00000000000b', 'Bravo', 'BRV', 'f9a00000-0000-4000-8000-000000000001'),
  ('f9b00000-0000-4000-8000-00000000000c', 'Outside', 'OUT', 'f9a00000-0000-4000-8000-000000000003');
insert into public.team_members (team_id, profile_id, role) values
  ('f9b00000-0000-4000-8000-00000000000a', 'f9a00000-0000-4000-8000-000000000003', 'owner'),
  ('f9b00000-0000-4000-8000-00000000000b', 'f9a00000-0000-4000-8000-000000000001', 'owner'),
  ('f9b00000-0000-4000-8000-00000000000c', 'f9a00000-0000-4000-8000-000000000003', 'owner');
insert into public.tournament_teams (tournament_id, team_id) values
  ('f9c00000-0000-4000-8000-000000000001', 'f9b00000-0000-4000-8000-00000000000a'),
  ('f9c00000-0000-4000-8000-000000000001', 'f9b00000-0000-4000-8000-00000000000b');

insert into public.matches (id, tournament_id, fixture_ref, team_a_name, team_a_short, team_a_tone, team_b_name, team_b_short,
  team_b_tone, overs_limit, status)
values ('f9d00000-0000-4000-8000-000000000001', 'f9c00000-0000-4000-8000-000000000001', 'tournament-p1',
  'Alpha', 'ALP', 'neutral', 'Bravo', 'BRV', 'neutral', 20, 'scheduled');
insert into public.tournament_fixtures (tournament_id, number, stage, round, home_team_id, away_team_id, match_date, start_min, match_id)
values ('f9c00000-0000-4000-8000-000000000001', 1, 'League', 0,
  'f9b00000-0000-4000-8000-00000000000a', 'f9b00000-0000-4000-8000-00000000000b',
  current_date, 540, 'f9d00000-0000-4000-8000-000000000001');

set local role authenticated;

do $$
declare
  t uuid := 'f9c00000-0000-4000-8000-000000000001';
  team_a uuid := 'f9b00000-0000-4000-8000-00000000000a';
  team_c uuid := 'f9b00000-0000-4000-8000-00000000000c';
  as_user text := '{"sub":"f9a00000-0000-4000-8000-00000000000%s","role":"authenticated"}';
  prev_logo text;
  code text;
begin
  -- Unrelated user is refused (42501) and cannot manage media.
  perform set_config('request.jwt.claims', format(as_user, 4), true);
  if public.can_manage_team_media(team_a::text) or public.can_manage_team_media('bad-uuid') then
    raise exception 'FAIL media: stranger or bad uuid allowed';
  end if;
  begin
    perform public.update_tournament_team_profile(t, team_a, 'https://example.com/a1.jpg', null);
  exception when others then code := sqlstate;
  end;
  if code is distinct from '42501' then raise exception 'FAIL auth: stranger gave %', code; end if;

  -- Tournament owner sets photo + colour and syncs the linked match.
  perform set_config('request.jwt.claims', format(as_user, 1), true);
  if not public.can_manage_team_media(team_a::text) then raise exception 'FAIL media: owner denied'; end if;
  prev_logo := public.update_tournament_team_profile(t, team_a, 'https://example.com/a1.jpg', 'green');
  if prev_logo is not null then raise exception 'FAIL initial prev must be null'; end if;
  if (select team_a_image_url from public.matches where id = 'f9d00000-0000-4000-8000-000000000001')
    is distinct from 'https://example.com/a1.jpg' then
    raise exception 'FAIL match sync: team_a_image_url not updated';
  end if;

  if (select tone from public.teams where id = team_a) <> 'green'
    or (select team_a_tone || '/' || team_b_tone from public.matches where id = 'f9d00000-0000-4000-8000-000000000001') <> 'green/neutral' then
    raise exception 'FAIL colour: not saved on the team and its side only';
  end if;

  -- Moderator replaces profile photo and receives previous URLs.
  perform set_config('request.jwt.claims', format(as_user, 2), true);
  if not public.can_manage_team_media(team_a::text) then raise exception 'FAIL media: moderator denied'; end if;
  prev_logo := public.update_tournament_team_profile(t, team_a, 'https://example.com/a2.jpg');
  if prev_logo is distinct from 'https://example.com/a1.jpg' then
    raise exception 'FAIL replace prev: %', prev_logo;
  end if;

  if (select tone from public.teams where id = team_a) <> 'green' then raise exception 'FAIL colour: lost without one given'; end if;

  -- Team owner clears the photo and standings exposes logo_url.
  perform set_config('request.jwt.claims', format(as_user, 3), true);
  prev_logo := public.update_tournament_team_profile(t, team_a, null, null);
  if prev_logo is distinct from 'https://example.com/a2.jpg' then
    raise exception 'FAIL clear prev: %', prev_logo;
  end if;
  if (select logo_url from public.tournament_standings where tournament_id = t and team_id = team_a) is not null then
    raise exception 'FAIL standings logo_url should be null after clear';
  end if;

  -- Non-https URL is refused (22023) and team outside tournament is P0002.
  perform set_config('request.jwt.claims', format(as_user, 1), true);
  code := null;
  begin
    perform public.update_tournament_team_profile(t, team_a, 'http://bad.example/a.jpg', null);
  exception when others then code := sqlstate;
  end;
  if code is distinct from '22023' then raise exception 'FAIL http url gave %', code; end if;

  code := null;
  begin
    perform public.update_tournament_team_profile(t, team_c, 'https://example.com/out.jpg', null);
  exception when others then code := sqlstate;
  end;
  if code is distinct from 'P0002' then raise exception 'FAIL outside team gave %', code; end if;

  code := null;
  begin
    perform public.update_tournament_team_profile(t, team_a, null, 'purple');
  exception when others then code := sqlstate;
  end;
  if code is distinct from '23514' then raise exception 'FAIL unknown colour gave %', code; end if;

  -- Installed app versions: the old call still saves the photo, and the dropped column reads as no cover.
  select previous_cover_url into prev_logo
    from public.update_tournament_team_images(t, team_a, 'https://example.com/a3.jpg', 'https://example.com/c1.jpg');
  if prev_logo is not null or (select logo_url from public.teams where id = team_a) is distinct from 'https://example.com/a3.jpg'
    or (select x.cover_url from public.teams x where x.id = team_a) is not null then
    raise exception 'FAIL installed app: old photo call or cover_url';
  end if;
end $$;

reset role;

do $$
begin
  if exists (select from information_schema.columns where table_schema = 'public' and table_name = 'teams' and column_name = 'cover_url') then
    raise exception 'FAIL cover: teams.cover_url still exists';
  end if;
end $$;
rollback;
