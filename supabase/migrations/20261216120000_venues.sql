-- Grounds organizers have added, shared so the next organizer picks one instead of typing it.
--
-- * One row per ground in a district; names that differ only in letter case or spacing are the same ground.
-- * Any signed-in user reads district and name. Who added a ground is not readable by clients.
-- * Rows are written only by `add_venue`. `tournaments.venue` stays plain text, so existing tournaments and older
--   app versions are unaffected.
-- * Error codes: 42501 not signed in, 22023 invalid input, EV001 daily limit reached.

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  district text not null check (district = btrim(district) and char_length(district) between 2 and 60),
  name text not null check (name = btrim(name) and char_length(name) between 2 and 80),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index venues_district_name_key on public.venues (district, lower(name));
create index venues_created_by_idx on public.venues (created_by, created_at);

alter table public.venues enable row level security;
revoke all on public.venues from public, anon, authenticated;
grant select (id, district, name) on public.venues to authenticated;
create policy "venues: signed-in users can read" on public.venues for select to authenticated using (true);

-- Saves a ground. A ground already listed is left as it is, so a repeat is fine.
create function public.add_venue(p_district text, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_district text := btrim(p_district);
  v_name text := btrim(regexp_replace(p_name, '\s+', ' ', 'g'));
begin
  if v_uid is null then
    raise exception 'Sign in to add a ground' using errcode = '42501';
  end if;
  if exists (select 1 from public.venues where district = v_district and lower(name) = lower(v_name)) then
    return;
  end if;
  if (select count(*) from public.venues where created_by = v_uid and created_at > now() - interval '1 day') >= 30 then
    raise exception 'You have added too many grounds today' using errcode = 'EV001';
  end if;
  insert into public.venues (district, name, created_by) values (v_district, v_name, v_uid) on conflict do nothing;
exception when check_violation or not_null_violation then
  raise exception 'Enter a district and a ground name' using errcode = '22023';
end;
$$;
revoke all on function public.add_venue(text, text) from public, anon;
grant execute on function public.add_venue(text, text) to authenticated;

-- Start the list with the grounds of tournaments already published.
insert into public.venues (district, name, created_by)
select city, btrim(regexp_replace(venue, '\s+', ' ', 'g')), owner_id
from public.tournaments
where deleted_at is null and char_length(btrim(regexp_replace(venue, '\s+', ' ', 'g'))) >= 2
order by created_at
on conflict do nothing;
