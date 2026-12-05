alter table public.match_players add column anonymous_player_id uuid;
alter table public.match_players add constraint match_players_one_identity
  check (profile_id is null or anonymous_player_id is null);

do $$
declare item record;
begin
  for item in select conname, pg_get_constraintdef(oid) definition from pg_constraint
    where conrelid = 'public.ball_events'::regclass and confrelid = 'public.match_players'::regclass
  loop
    execute format('alter table public.ball_events drop constraint %I, add constraint %I %s on update cascade',
      item.conname, item.conname, item.definition);
  end loop;
end $$;

create or replace view public.player_match_figures with (security_invoker = true) as
with deliveries as (
  select e.*
  from public.ball_events e
  join public.matches m on m.id = e.match_id
  where m.status = 'completed' and e.voided_at is null and e.kind = 'delivery'
),
batting as (
  select match_id, striker_key as key,
    sum(case when delivery_kind in ('runs', 'no-ball', 'wicket') then runs else 0 end) as runs,
    count(*) filter (where delivery_kind <> 'wide') as balls_faced,
    count(*) filter (where delivery_kind in ('runs', 'no-ball') and runs = 4) as fours,
    count(*) filter (where delivery_kind in ('runs', 'no-ball') and runs = 6) as sixes
  from deliveries
  group by match_id, striker_key
),
at_crease as (
  select match_id, striker_key as key from deliveries
  union
  select match_id, non_striker_key from deliveries
),
dismissals as (
  select match_id, out_key as key, count(*) as outs
  from deliveries
  where delivery_kind = 'wicket' and out_key is not null
  group by match_id, out_key
),
bowling as (
  select match_id, bowler_key as key,
    count(*) filter (where is_legal) as balls_bowled,
    sum(case when delivery_kind in ('bye', 'leg-bye') then 0 else total_runs end) as runs_conceded,
    count(*) filter (where delivery_kind = 'wicket' and dismissal <> 'Run out') as wickets
  from deliveries
  group by match_id, bowler_key
)
select
  coalesce(p.profile_id, p.anonymous_player_id) as profile_id,
  p.match_id,
  p.key,
  m.completed_at,
  exists (select 1 from at_crease c where c.match_id = p.match_id and c.key = p.key) as batted,
  coalesce(b.runs, 0)::integer as runs,
  coalesce(b.balls_faced, 0)::integer as balls_faced,
  coalesce(b.fours, 0)::integer as fours,
  coalesce(b.sixes, 0)::integer as sixes,
  coalesce(d.outs, 0) = 0 as not_out,
  coalesce(w.balls_bowled, 0)::integer as balls_bowled,
  coalesce(w.runs_conceded, 0)::integer as runs_conceded,
  coalesce(w.wickets, 0)::integer as wickets
from public.match_players p
join public.matches m on m.id = p.match_id and m.status = 'completed'
left join batting b on b.match_id = p.match_id and b.key = p.key
left join dismissals d on d.match_id = p.match_id and d.key = p.key
left join bowling w on w.match_id = p.match_id and w.key = p.key
where coalesce(p.profile_id, p.anonymous_player_id) is not null and p.in_playing_xi;

create or replace function public.tournament_player_stats(p_tournament uuid default null, p_since timestamptz default null)
returns table (
  profile_id uuid, name text, team_name text, team_short text, matches int, innings int, runs int, balls_faced int,
  fours int, sixes int, outs int, highest int, highest_not_out boolean, highest_balls int, highest_overs int,
  balls_bowled int, runs_conceded int, wickets int, dots int, best_wickets int, best_runs int, best_overs int
)
language sql stable set search_path to '' as $function$
  with ms as (
    select m.id, m.team_a_name, m.team_a_short, m.team_b_name, m.team_b_short, m.completed_at, m.overs_limit,
      f.home_team_id, f.away_team_id
    from public.matches m
    join public.tournament_fixtures f on f.match_id = m.id and f.tournament_id = m.tournament_id and f.status = 'scheduled'
    join public.tournaments t on t.id = m.tournament_id
    where m.status = 'completed'
      and m.tournament_id is not null
      and (case when p_tournament is null then t.deleted_at is null else m.tournament_id = p_tournament end)
      and (p_since is null or m.completed_at >= p_since)
  ), d as (
    select e.match_id, e.striker_key, e.non_striker_key, e.bowler_key, e.delivery_kind, e.runs, e.total_runs,
      e.is_legal, e.dismissal, e.out_key
    from public.ball_events e join ms on ms.id = e.match_id
    where e.voided_at is null and e.kind = 'delivery'
  ), bat as (
    select match_id, striker_key as key,
      sum(case when delivery_kind in ('runs', 'no-ball', 'wicket') then runs else 0 end)::int as runs,
      count(*) filter (where delivery_kind <> 'wide')::int as balls,
      count(*) filter (where delivery_kind in ('runs', 'no-ball') and runs = 4)::int as fours,
      count(*) filter (where delivery_kind in ('runs', 'no-ball') and runs = 6)::int as sixes
    from d group by match_id, striker_key
  ), crease as (
    select match_id, striker_key as key from d union select match_id, non_striker_key from d
  ), dismissed as (
    select match_id, out_key as key, count(*)::int as n
    from d where delivery_kind = 'wicket' and out_key is not null group by match_id, out_key
  ), bowl as (
    select match_id, bowler_key as key,
      count(*) filter (where is_legal)::int as balls,
      sum(case when delivery_kind in ('bye', 'leg-bye') then 0 else total_runs end)::int as runs,
      count(*) filter (where delivery_kind = 'wicket' and dismissal is distinct from 'Run out')::int as wickets,
      count(*) filter (where is_legal and coalesce(total_runs, 0) = 0)::int as dots
    from d group by match_id, bowler_key
  ), per_match as (
    select coalesce(p.profile_id, p.anonymous_player_id) as profile_id,
      p.anonymous_player_id is not null as deleted,
      ms.completed_at, ms.overs_limit,
      case p.side when 'a' then ms.team_a_name else ms.team_b_name end as team_name,
      case p.side when 'a' then ms.team_a_short else ms.team_b_short end as team_short,
      exists (select 1 from crease c where c.match_id = p.match_id and c.key = p.key) as batted,
      coalesce(b.runs, 0) as runs, coalesce(b.balls, 0) as balls, coalesce(b.fours, 0) as fours, coalesce(b.sixes, 0) as sixes,
      coalesce(o.n, 0) = 0 as not_out,
      coalesce(w.balls, 0) as balls_bowled, coalesce(w.runs, 0) as runs_conceded, coalesce(w.wickets, 0) as wickets,
      coalesce(w.dots, 0) as dots
    from public.match_players p
    join ms on ms.id = p.match_id
    left join bat b on b.match_id = p.match_id and b.key = p.key
    left join dismissed o on o.match_id = p.match_id and o.key = p.key
    left join bowl w on w.match_id = p.match_id and w.key = p.key
    where coalesce(p.profile_id, p.anonymous_player_id) is not null and p.in_playing_xi
      and (p_tournament is not null
        or public.team_category(case p.side when 'a' then ms.home_team_id else ms.away_team_id end) = 'regular')
  )
  select pm.profile_id,
    case when bool_or(pm.deleted) then 'Deleted Player' else coalesce(nullif(btrim(pr.full_name), ''), 'Player') end,
    (array_agg(pm.team_name order by pm.completed_at desc))[1],
    (array_agg(pm.team_short order by pm.completed_at desc))[1],
    count(*)::int,
    count(*) filter (where pm.batted)::int,
    sum(pm.runs)::int, sum(pm.balls)::int, sum(pm.fours)::int, sum(pm.sixes)::int,
    count(*) filter (where pm.batted and not pm.not_out)::int,
    max(pm.runs) filter (where pm.batted),
    (array_agg(pm.not_out order by pm.runs desc, pm.balls, pm.not_out desc) filter (where pm.batted))[1],
    (array_agg(pm.balls order by pm.runs desc, pm.balls, pm.not_out desc) filter (where pm.batted))[1],
    (array_agg(pm.overs_limit order by pm.runs desc, pm.balls, pm.not_out desc) filter (where pm.batted))[1],
    sum(pm.balls_bowled)::int, sum(pm.runs_conceded)::int, sum(pm.wickets)::int, sum(pm.dots)::int,
    (array_agg(pm.wickets order by pm.wickets desc, pm.runs_conceded) filter (where pm.balls_bowled > 0))[1],
    (array_agg(pm.runs_conceded order by pm.wickets desc, pm.runs_conceded) filter (where pm.balls_bowled > 0))[1],
    (array_agg(pm.overs_limit order by pm.wickets desc, pm.runs_conceded) filter (where pm.balls_bowled > 0))[1]
  from per_match pm
  left join public.profiles pr on pr.id = pm.profile_id
  group by pm.profile_id, pr.full_name;
$function$;

create or replace function public.team_category(p_team uuid) returns text
language sql stable set search_path = '' as $$
  select case when exists (select from public.team_members where team_id = p_team and role = 'owner')
      or exists (select from public.teams where id = p_team and account_archived_at is not null)
    then 'regular' else 'zoned' end;
$$;

create function public.due_account_purges() returns setof uuid
language sql security definer set search_path = '' as $$
  update account_private.lifecycle l set purge_retry_at = now() + interval '10 minutes'
  where l.user_id in (
    select user_id from account_private.lifecycle
    where status = 'pending_deletion' and deletion_scheduled_at <= now()
      and (purge_retry_at is null or purge_retry_at <= now())
    order by purge_retry_at nulls first, deletion_scheduled_at, user_id
    limit 10 for update skip locked
  )
  returning l.user_id;
$$;

create function public.prepare_account_purge(p_user uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare state account_private.lifecycle; anonymous_id uuid := gen_random_uuid();
begin
  select * into state from account_private.lifecycle where user_id = p_user for update;
  if not found or state.status <> 'pending_deletion' or state.deletion_scheduled_at > clock_timestamp() then
    return false;
  end if;
  if state.purged_at is not null then return true; end if;
  update public.match_players set name = 'Deleted Player', profile_id = null,
    key = case when key = p_user::text then gen_random_uuid()::text else key end,
    anonymous_player_id = anonymous_id
    where profile_id = p_user or key = p_user::text;
  delete from public.notifications
    where user_id = p_user or data @> jsonb_build_object('profile_id', p_user)
      or data @> jsonb_build_object('user_id', p_user)
      or data->>'invitation_id' in (select id::text from public.invitations where p_user in (from_user, to_user));
  delete from public.profile_private where id = p_user;
  delete from public.tournament_squads where profile_id = p_user;
  update public.profiles set full_name = null, avatar_url = null, area = null,
    district = null, role = null, batting_style = null where id = p_user;
  update account_private.lifecycle set purged_at = clock_timestamp() where user_id = p_user;
  delete from auth.sessions where user_id = p_user;
  return true;
end $$;

create function account_private.shared_asset_urls() returns setof text
language sql stable set search_path = '' as $$
  select logo_url from public.teams where logo_url is not null
  union select cover_url from public.teams where cover_url is not null
  union select cover_url from public.tournaments where cover_url is not null
  union select profile_url from public.tournaments where profile_url is not null
  union select team_a_image_url from public.matches where team_a_image_url is not null
  union select team_b_image_url from public.matches where team_b_image_url is not null;
$$;
revoke all on function account_private.shared_asset_urls() from public;

create function public.account_purge_objects(p_user uuid)
returns table (bucket text, path text, shared_url text)
language sql stable security definer set search_path = '' as $$
  select o.bucket_id, o.name, (
    select url from account_private.shared_asset_urls() as x(url)
    where right(url, length('/object/public/' || o.bucket_id || '/' || o.name))
      = '/object/public/' || o.bucket_id || '/' || o.name
    limit 1
  )
  from storage.objects o
  where exists (select from account_private.lifecycle where user_id = p_user and purged_at is not null)
    and (o.owner_id = p_user::text or o.owner = p_user or
      (o.bucket_id = 'avatars' and (storage.foldername(o.name))[1] = p_user::text))
  order by o.bucket_id, o.name limit 50;
$$;

create function public.relink_purge_asset(p_user uuid, p_from text, p_to text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select from account_private.lifecycle where user_id = p_user and purged_at is not null) then
    raise exception 'Account purge not ready' using errcode = '42501';
  end if;
  update public.teams set logo_url = p_to where logo_url = p_from;
  update public.teams set cover_url = p_to where cover_url = p_from;
  update public.tournaments set cover_url = p_to where cover_url = p_from;
  update public.tournaments set profile_url = p_to where profile_url = p_from;
  update public.matches set team_a_image_url = p_to where team_a_image_url = p_from;
  update public.matches set team_b_image_url = p_to where team_b_image_url = p_from;
end $$;

revoke all on function public.due_account_purges(), public.prepare_account_purge(uuid),
  public.account_purge_objects(uuid), public.relink_purge_asset(uuid, text, text) from public, anon, authenticated;
grant execute on function public.due_account_purges(), public.prepare_account_purge(uuid),
  public.account_purge_objects(uuid), public.relink_purge_asset(uuid, text, text) to service_role;

select cron.schedule('purge-expired-accounts', '*/5 * * * *', $$
  select net.http_post(
    url := rtrim(u.decrypted_secret, '/') || '/functions/v1/purge-accounts',
    headers := jsonb_build_object('Content-Type', 'application/json', 'X-Purge-Secret', s.decrypted_secret),
    timeout_milliseconds := 60000
  )
  from vault.decrypted_secrets u cross join vault.decrypted_secrets s
  where u.name = 'account_purge_project_url' and s.name = 'account_purge_secret'
    and exists (select from account_private.lifecycle where status = 'pending_deletion'
      and deletion_scheduled_at <= now() and (purge_retry_at is null or purge_retry_at <= now()));
$$);