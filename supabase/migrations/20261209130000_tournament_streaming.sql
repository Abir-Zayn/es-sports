-- Tournament live streaming (docs/specs/streaming-mobile-app-spec.md §4). One stream per tournament.
--
-- * `tournament_streams` holds what viewers may see: the YouTube / Facebook links, the live flag, the match the
--   overlay follows and the overlay settings. Any signed-in user reads it, and it is in the Realtime publication
--   so the "LIVE" banner appears without a refresh.
-- * `tournament_stream_tokens` holds the overlay token on its own, with no grants and no policies, so neither a
--   select nor a Realtime change payload can leak it. Only get_tournament_stream_admin (owner, or the scorer of a
--   match in the tournament) and get_public_overlay_snapshot (by token) read it.
-- * Writes go through the functions below (security definer, search_path pinned, begin_tournament_change first).
-- * Facebook Groups are refused by the functions (22023) and again by a table check.
-- * Error codes: 42501 not signed in / not allowed / tournament closed, 22023 invalid input, P0002 not set up.

create extension if not exists pgcrypto with schema extensions;

create table public.tournament_streams (
  tournament_id uuid primary key references public.tournaments (id) on delete cascade,
  youtube_url text,
  facebook_url text,
  is_live boolean not null default false,
  active_match_id uuid references public.matches (id) on delete set null,
  overlay_state jsonb not null default jsonb_build_object(
    'color', 'blue', 'flashes', true, 'milestones', true, 'active_graphic', null, 'graphic_expires_at', null
  ),
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint youtube_url_valid check (youtube_url is null or (
    youtube_url ~* '^https://(www\.|m\.)?(youtube\.com|youtu\.be)/' and char_length(youtube_url) <= 500
  )),
  constraint facebook_url_valid check (facebook_url is null or (
    facebook_url ~* '^https://(www\.|m\.|web\.)?(facebook\.com|fb\.watch)/'
    and facebook_url !~* 'facebook\.com/groups(/|$|\?|#)'
    and char_length(facebook_url) <= 500
  )),
  constraint live_requires_url check (not is_live or youtube_url is not null or facebook_url is not null)
);

create index tournament_streams_active_match_idx on public.tournament_streams (active_match_id)
  where active_match_id is not null;
create index tournament_streams_updated_by_idx on public.tournament_streams (updated_by) where updated_by is not null;

create trigger tournament_streams_set_updated_at before update on public.tournament_streams
  for each row execute function public.set_updated_at();

create table public.tournament_stream_tokens (
  tournament_id uuid primary key references public.tournament_streams (tournament_id) on delete cascade,
  overlay_token text not null unique default encode(extensions.gen_random_bytes(24), 'hex')
    check (overlay_token ~ '^[0-9a-f]{48}$'),
  rotated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Owner: save links and the live flag
-- ---------------------------------------------------------------------------

create function public.upsert_tournament_stream(
  p_tournament uuid, p_youtube_url text, p_facebook_url text, p_is_live boolean
) returns public.tournament_streams
language plpgsql security definer set search_path = '' as $$
declare
  v_yt text := nullif(btrim(p_youtube_url), '');
  v_fb text := nullif(btrim(p_facebook_url), '');
  v_row public.tournament_streams;
begin
  if public.begin_tournament_change(p_tournament) is distinct from 'owner' then
    raise exception 'Only the tournament owner can manage streaming' using errcode = '42501';
  end if;
  if exists (select 1 from public.tournaments where id = p_tournament and (closed_at is not null or deleted_at is not null)) then
    raise exception 'This tournament is closed' using errcode = '42501';
  end if;
  if v_fb ~* 'facebook\.com/groups(/|$|\?|#)' then
    raise exception 'Facebook Group streaming is not supported. Use a Facebook Page or Profile link.' using errcode = '22023';
  end if;
  if v_yt is not null and (v_yt !~* '^https://(www\.|m\.)?(youtube\.com|youtu\.be)/' or v_yt ~ '\s' or char_length(v_yt) > 500) then
    raise exception 'Enter a YouTube link that starts with https://youtube.com or https://youtu.be' using errcode = '22023';
  end if;
  if v_fb is not null and (v_fb !~* '^https://(www\.|m\.|web\.)?(facebook\.com|fb\.watch)/' or v_fb ~ '\s' or char_length(v_fb) > 500) then
    raise exception 'Enter a Facebook link that starts with https://facebook.com or https://fb.watch' using errcode = '22023';
  end if;
  if coalesce(p_is_live, false) and v_yt is null and v_fb is null then
    raise exception 'Add a YouTube or Facebook link before going live' using errcode = '22023';
  end if;
  insert into public.tournament_streams as s (tournament_id, youtube_url, facebook_url, is_live, updated_by)
  values (p_tournament, v_yt, v_fb, coalesce(p_is_live, false), (select auth.uid()))
  on conflict (tournament_id) do update
    set youtube_url = excluded.youtube_url, facebook_url = excluded.facebook_url, is_live = excluded.is_live,
        updated_by = excluded.updated_by
  returning s.* into v_row;
  insert into public.tournament_stream_tokens (tournament_id) values (p_tournament) on conflict (tournament_id) do nothing;
  return v_row;
end;
$$;

-- Owner: new overlay token, for a leaked overlay URL. Allowed on a closed tournament too, since it only revokes.
create function public.rotate_tournament_overlay_token(p_tournament uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_token text;
begin
  if public.begin_tournament_change(p_tournament) is distinct from 'owner' then
    raise exception 'Only the tournament owner can manage streaming' using errcode = '42501';
  end if;
  update public.tournament_stream_tokens
     set overlay_token = encode(extensions.gen_random_bytes(24), 'hex'), rotated_at = now()
   where tournament_id = p_tournament
  returning overlay_token into v_token;
  if v_token is null then
    raise exception 'Streaming is not set up for this tournament' using errcode = 'P0002';
  end if;
  return v_token;
end;
$$;

-- ---------------------------------------------------------------------------
-- Owner or the match scorer: which match the overlay follows and what it shows
-- ---------------------------------------------------------------------------

-- p_overlay_state may hold only some keys; they are merged over the saved state and the result is validated.
create function public.set_tournament_overlay_state(p_tournament uuid, p_active_match_id uuid, p_overlay_state jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_role text := public.begin_tournament_change(p_tournament);
  v_state jsonb;
begin
  if p_active_match_id is not null
    and not exists (select 1 from public.matches where id = p_active_match_id and tournament_id = p_tournament) then
    raise exception 'This match is not in the tournament' using errcode = '22023';
  end if;
  if v_role is distinct from 'owner'
    and not (p_active_match_id is not null and public.can_score_match(p_active_match_id)) then
    raise exception 'Only the tournament owner or this match''s scorer can control the overlay' using errcode = '42501';
  end if;
  if exists (select 1 from public.tournaments where id = p_tournament and (closed_at is not null or deleted_at is not null)) then
    raise exception 'This tournament is closed' using errcode = '42501';
  end if;
  if p_overlay_state is null or jsonb_typeof(p_overlay_state) <> 'object' or exists (
    select 1 from jsonb_object_keys(p_overlay_state) k
    where k not in ('color', 'flashes', 'milestones', 'active_graphic', 'graphic_expires_at')
  ) then
    raise exception 'Overlay settings are not valid' using errcode = '22023';
  end if;
  select overlay_state || p_overlay_state into v_state from public.tournament_streams where tournament_id = p_tournament;
  if v_state is null then
    raise exception 'Streaming is not set up for this tournament' using errcode = 'P0002';
  end if;
  if coalesce(v_state ->> 'color', '') not in ('blue', 'yellow')
    or jsonb_typeof(v_state -> 'flashes') is distinct from 'boolean'
    or jsonb_typeof(v_state -> 'milestones') is distinct from 'boolean'
    or (jsonb_typeof(v_state -> 'active_graphic') is distinct from 'null'
      and coalesce(v_state ->> 'active_graphic', '') not in ('Lineup', 'Player card', 'Over summary', 'Points table'))
    or jsonb_typeof(v_state -> 'graphic_expires_at') not in ('null', 'string') then
    raise exception 'Overlay settings are not valid' using errcode = '22023';
  end if;
  if jsonb_typeof(v_state -> 'graphic_expires_at') = 'string' then
    begin
      perform (v_state ->> 'graphic_expires_at')::timestamptz;
    exception when others then
      raise exception 'Overlay settings are not valid' using errcode = '22023';
    end;
  end if;
  update public.tournament_streams
     set overlay_state = v_state, active_match_id = coalesce(p_active_match_id, active_match_id),
         updated_by = (select auth.uid())
   where tournament_id = p_tournament;
  return v_state;
end;
$$;

-- Owner, or the scorer of p_match when it belongs to the tournament: the stream with its overlay token.
-- Null when streaming is not set up.
create function public.get_tournament_stream_admin(p_tournament uuid, p_match uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in to manage streaming' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.tournament_staff
    where tournament_id = p_tournament and user_id = (select auth.uid()) and role = 'owner'
  ) and not (p_match is not null
    and exists (select 1 from public.matches where id = p_match and tournament_id = p_tournament)
    and public.can_score_match(p_match)) then
    raise exception 'Only the tournament owner or this match''s scorer can see the overlay link' using errcode = '42501';
  end if;
  return (
    select jsonb_build_object('tournament_id', s.tournament_id, 'youtube_url', s.youtube_url,
      'facebook_url', s.facebook_url, 'is_live', s.is_live, 'active_match_id', s.active_match_id,
      'overlay_state', s.overlay_state, 'overlay_token', k.overlay_token, 'updated_at', s.updated_at)
    from public.tournament_streams s join public.tournament_stream_tokens k using (tournament_id)
    where s.tournament_id = p_tournament
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants, row level security, Realtime
-- ---------------------------------------------------------------------------

revoke all on function public.upsert_tournament_stream(uuid, text, text, boolean),
  public.rotate_tournament_overlay_token(uuid), public.set_tournament_overlay_state(uuid, uuid, jsonb),
  public.get_tournament_stream_admin(uuid, uuid) from public, anon;
grant execute on function public.upsert_tournament_stream(uuid, text, text, boolean),
  public.rotate_tournament_overlay_token(uuid), public.set_tournament_overlay_state(uuid, uuid, jsonb),
  public.get_tournament_stream_admin(uuid, uuid) to authenticated;

revoke all on public.tournament_streams, public.tournament_stream_tokens from anon;
revoke insert, update, delete, truncate on public.tournament_streams from authenticated;
revoke all on public.tournament_stream_tokens from authenticated;

alter table public.tournament_streams enable row level security;
alter table public.tournament_stream_tokens enable row level security;

create policy "tournament_streams: signed-in users can read"
  on public.tournament_streams for select to authenticated using (true);

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tournament_streams'
  ) then
    alter publication supabase_realtime add table public.tournament_streams;
  end if;
end $$;
