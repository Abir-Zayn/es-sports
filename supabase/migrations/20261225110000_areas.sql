-- Where players and teams are from: the 8 divisions, each with a list of areas (its main city's neighbourhoods and its
-- other larger towns). People pick from the list, so everyone in one place is stored as being in the same place.
--
-- * `area_id` on profiles and teams is the place. An area belongs to one division, so the two can never disagree.
-- * `area` and `district` stay as text for display and for older app versions; `district` now holds the division. A
--   trigger keeps them in step: a chosen area fills in both texts, and a place typed in an older app is looked up.
-- * A division has at most 30 areas. New ones are added here in the database, with no app update.

-- One spelling per place, for matching what was typed. Divisions and towns with a new official name answer to the old one.
create function public.location_key(p_text text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select case k
      when 'chittagong' then 'chattogram' when 'comilla' then 'cumilla' when 'barisal' then 'barishal'
      when 'jessore' then 'jashore' when 'bogra' then 'bogura'
      else nullif(k, '') end
  from (select regexp_replace(lower(p_text), '[[:space:][:punct:]]+', '', 'g') as k) x;
$$;

create table public.areas (
  id int generated always as identity primary key,
  division text not null check (division in
    ('Barishal', 'Chattogram', 'Dhaka', 'Khulna', 'Mymensingh', 'Rajshahi', 'Rangpur', 'Sylhet')),
  name text not null check (name = btrim(name) and char_length(name) between 2 and 40)
);
create unique index areas_place_key on public.areas (division, public.location_key(name));
alter table public.areas enable row level security;
revoke all on public.areas from public, anon, authenticated;
grant select on public.areas to authenticated;
create policy "areas: signed-in users can read" on public.areas for select to authenticated using (true);

create function public.check_area_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('areas:' || new.division, 0));
  if (select count(*) from public.areas where division = new.division and id <> new.id) >= 30 then
    raise exception '% already has 30 areas', new.division using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function public.check_area_limit() from public, anon, authenticated;
create trigger areas_limit before insert or update of division on public.areas
  for each row execute function public.check_area_limit();

insert into public.areas (division, name)
select v.division, unnest(v.names) from (values
  ('Dhaka', array['Monipur', 'Mirpur', 'Uttara', 'Dhanmondi', 'Mohammadpur', 'Gulshan', 'Banani', 'Badda', 'Rampura',
    'Khilgaon', 'Motijheel', 'Old Dhaka', 'Jatrabari', 'Bashundhara', 'Savar', 'Keraniganj', 'Gazipur', 'Narayanganj',
    'Narsingdi', 'Munshiganj', 'Manikganj', 'Tangail', 'Kishoreganj', 'Faridpur', 'Gopalganj', 'Madaripur', 'Rajbari',
    'Shariatpur']),
  ('Chattogram', array['Agrabad', 'Halishahar', 'Chawkbazar', 'Nasirabad', 'Pahartali', 'Ak Khan', 'Khulshi', 'Panchlaish',
    'Bakalia', 'Patenga', 'Bayazid', 'Chandgaon', 'Kotwali', 'Hathazari', 'Sitakunda', 'Patiya', 'Cox''s Bazar', 'Cumilla',
    'Feni', 'Noakhali', 'Lakshmipur', 'Chandpur', 'Brahmanbaria', 'Rangamati', 'Khagrachhari', 'Bandarban']),
  ('Rajshahi', array['Boalia', 'Rajpara', 'Motihar', 'Shah Makhdum', 'Kazla', 'Uposhahar', 'Paba', 'Bogura', 'Pabna',
    'Sirajganj', 'Natore', 'Naogaon', 'Joypurhat', 'Chapainawabganj']),
  ('Khulna', array['Khulna Sadar', 'Boyra', 'Khalishpur', 'Sonadanga', 'Daulatpur', 'Khan Jahan Ali', 'Rupsha', 'Jashore',
    'Kushtia', 'Satkhira', 'Bagerhat', 'Jhenaidah', 'Magura', 'Narail', 'Chuadanga', 'Meherpur']),
  ('Barishal', array['Barishal Sadar', 'Rupatali', 'Nathullabad', 'Kawnia', 'Amanatganj', 'Bhola', 'Patuakhali', 'Pirojpur',
    'Barguna', 'Jhalokathi']),
  ('Sylhet', array['Ambarkhana', 'Zindabazar', 'Uposhahar', 'Shahi Eidgah', 'Subid Bazar', 'Tilagarh', 'South Surma',
    'Moulvibazar', 'Sreemangal', 'Habiganj', 'Sunamganj']),
  ('Rangpur', array['Dhap', 'Jahaj Company More', 'Shapla Chattar', 'Modern More', 'Mahiganj', 'Tajhat', 'Dinajpur',
    'Saidpur', 'Nilphamari', 'Kurigram', 'Lalmonirhat', 'Gaibandha', 'Thakurgaon', 'Panchagarh']),
  ('Mymensingh', array['Ganginarpar', 'Charpara', 'Kewatkhali', 'Town Hall', 'Akua', 'Maskanda', 'Trishal', 'Bhaluka',
    'Muktagacha', 'Jamalpur', 'Sherpur', 'Netrokona'])
) v (division, names);

alter table public.profiles add column area_id int references public.areas (id);
alter table public.teams add column area_id int references public.areas (id);
create index profiles_area_idx on public.profiles (area_id) where area_id is not null;
create index teams_area_idx on public.teams (area_id) where area_id is not null;
grant update (area_id) on public.teams to authenticated;

create function public.sync_place() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.area_id is not null and (tg_op = 'INSERT' or new.area_id is distinct from old.area_id) then
    select a.name, a.division into new.area, new.district from public.areas a where a.id = new.area_id;
  elsif tg_op = 'UPDATE' and new.area_id is distinct from old.area_id then
    new.area := null;
    new.district := null;
  elsif tg_op = 'INSERT' or (new.area, new.district) is distinct from (old.area, old.district) then
    -- Typed in an older app. A place that is not listed keeps its text and has no area_id.
    new.area_id := (select a.id from public.areas a
      where a.division = initcap(public.location_key(new.district)) and public.location_key(a.name) = public.location_key(new.area));
    if new.area_id is not null then
      select a.name, a.division into new.area, new.district from public.areas a where a.id = new.area_id;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.sync_place() from public, anon, authenticated;
create trigger profiles_sync_place before insert or update of area, district, area_id on public.profiles
  for each row execute function public.sync_place();
create trigger teams_sync_place before insert or update of area, district, area_id on public.teams
  for each row execute function public.sync_place();

-- Renaming an area renames it wherever it is shown. (The text changes, so `sync_place` looks the new name up again.)
create function public.rename_area() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set area = new.name, district = new.division where area_id = new.id;
  update public.teams set area = new.name, district = new.division where area_id = new.id;
  return null;
end;
$$;
revoke all on function public.rename_area() from public, anon, authenticated;
create trigger areas_rename after update of name, division on public.areas
  for each row execute function public.rename_area();

-- Places typed before this list existed.
update public.profiles p set area_id = a.id from public.areas a
where a.division = initcap(public.location_key(p.district)) and public.location_key(a.name) = public.location_key(p.area);
update public.teams t set area_id = a.id from public.areas a
where a.division = initcap(public.location_key(t.district)) and public.location_key(a.name) = public.location_key(t.area);
