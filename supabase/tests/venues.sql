-- Verification for shared grounds (migration 20261216120000). Run as an administrator; everything rolls back.
-- Any failed assertion raises an exception that starts with FAIL.
begin;

insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select ('f6a00000-0000-4000-8000-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated',
  'authenticated', 'venues-test-' || n || '@example.invalid', '{"provider":"email","providers":[]}'::jsonb,
  jsonb_build_object('full_name', 'Venues test ' || n), now(), now()
from generate_series(1, 2) n;
insert into public.profiles (id, full_name)
select id, 'Venues test' from auth.users where email like 'venues-test-%' on conflict (id) do nothing;

do $$
begin
  if has_function_privilege('anon', 'public.add_venue(text, text)', 'execute')
    or not has_function_privilege('authenticated', 'public.add_venue(text, text)', 'execute')
    or has_table_privilege('authenticated', 'public.venues', 'insert, update, delete')
    or has_any_column_privilege('anon', 'public.venues', 'select')
    or not has_column_privilege('authenticated', 'public.venues', 'name', 'select')
    or has_column_privilege('authenticated', 'public.venues', 'created_by', 'select') then
    raise exception 'FAIL grants: signed-in users read district and name only, and write through add_venue';
  end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"f6a00000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$
declare code text;
begin
  perform public.add_venue('Venue test district', '  Test   Ground ');
  perform public.add_venue('Venue test district', 'test ground');
  begin
    perform public.add_venue('Venue test district', ' x ');
    raise exception 'FAIL: a one-letter ground was saved';
  exception when others then
    get stacked diagnostics code = returned_sqlstate;
    if code <> '22023' then raise; end if;
  end;
end $$;

-- Another account finds the ground, once, with its spacing cleaned up.
select set_config('request.jwt.claims', '{"sub":"f6a00000-0000-4000-8000-000000000002","role":"authenticated"}', true);
do $$
declare code text;
begin
  if (select array_agg(name) from public.venues where district = 'Venue test district') is distinct from array['Test Ground'] then
    raise exception 'FAIL: another user should see the ground exactly once';
  end if;
  for i in 1..30 loop perform public.add_venue('Venue test district', 'Ground ' || i); end loop;
  perform public.add_venue('Venue test district', 'Ground 1');
  begin
    perform public.add_venue('Venue test district', 'Ground 31');
    raise exception 'FAIL: the daily limit was not enforced';
  exception when others then
    get stacked diagnostics code = returned_sqlstate;
    if code <> 'EV001' then raise; end if;
  end;
end $$;

select set_config('request.jwt.claims', '', true);
do $$
declare code text;
begin
  perform public.add_venue('Venue test district', 'No account');
  raise exception 'FAIL: a signed-out caller added a ground';
exception when others then
  get stacked diagnostics code = returned_sqlstate;
  if code <> '42501' then raise; end if;
end $$;

rollback;
