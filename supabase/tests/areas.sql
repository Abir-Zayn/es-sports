-- Verification for areas and the place of a profile or team. Run as an administrator; everything rolls back.
begin;
do $$
declare v record; v_id uuid := 'fda00000-0000-4000-8000-000000000001'; v_place text; v_mirpur int;
begin
  if (select count(distinct division) from public.areas) <> 8 then raise exception 'FAIL: not 8 divisions'; end if;
  for v in select division, count(*) as n from public.areas group by division loop
    if v.n not between 5 and 30 then raise exception 'FAIL: % has % areas', v.division, v.n; end if;
  end loop;
  begin
    insert into public.areas (division, name) select 'Dhaka', 'Extra ' || n from generate_series(1, 30) n;
    raise exception 'FAIL: more than 30 areas accepted';
  exception when check_violation then null; end;
  begin
    insert into public.areas (division, name) values ('Dhaka', 'MIRPUR ');
    raise exception 'FAIL: bad or repeated area accepted';
  exception when check_violation or unique_violation then null; end;
  if has_table_privilege('anon', 'public.areas', 'select') or has_table_privilege('authenticated', 'public.areas', 'insert, update, delete')
    or not has_column_privilege('authenticated', 'public.teams', 'area_id', 'update') then
    raise exception 'FAIL grants';
  end if;

  insert into auth.users (id, email, raw_user_meta_data) values (v_id, 'areas-test@example.invalid', '{}');
  insert into public.profiles (id) values (v_id) on conflict do nothing;
  select id into v_mirpur from public.areas where name = 'Mirpur';

  -- An older app types the place: it is matched, and an unlisted one keeps its text.
  update public.profiles set district = 'chittagong', area = 'ak  khan' where id = v_id
  returning concat_ws('/', district, area, area_id is not null) into v_place;
  if v_place <> 'Chattogram/Ak Khan/t' then raise exception 'FAIL typed: %', v_place; end if;
  update public.profiles set area = 'Nowhere' where id = v_id returning concat_ws('/', district, area, area_id is not null) into v_place;
  if v_place <> 'Chattogram/Nowhere/f' then raise exception 'FAIL unlisted: %', v_place; end if;
  -- The new app picks an area, and an unrelated save leaves it alone.
  update public.profiles set area_id = v_mirpur where id = v_id;
  update public.profiles set full_name = 'X', district = 'Dhaka', area = 'Mirpur' where id = v_id
  returning concat_ws('/', district, area, area_id = v_mirpur) into v_place;
  if v_place <> 'Dhaka/Mirpur/t' then raise exception 'FAIL picked: %', v_place; end if;
  -- A renamed area is renamed on the profile, which stays in it.
  update public.areas set name = 'Mirpur Town' where id = v_mirpur;
  select concat_ws('/', district, area, area_id = v_mirpur) into v_place from public.profiles where id = v_id;
  if v_place <> 'Dhaka/Mirpur Town/t' then raise exception 'FAIL renamed: %', v_place; end if;
  update public.profiles set area_id = null where id = v_id returning concat_ws('/', district, area, 'none') into v_place;
  if v_place <> 'none' then raise exception 'FAIL cleared: %', v_place; end if;
end $$;
rollback;
