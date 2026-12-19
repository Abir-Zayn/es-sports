-- Verification for the web shop (migration 20261219073544). Run as an administrator; everything rolls back.
-- Any failed assertion raises an exception that starts with FAIL.
-- Users: 1 is an admin, 2 is a buyer, 3 is another signed-in user.
begin;

insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select ('f7a00000-0000-4000-8000-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated',
  'authenticated', 'shop-test-' || n || '@example.invalid', '{"provider":"email","providers":[]}'::jsonb,
  jsonb_build_object('full_name', 'Shop test ' || n), now(), now()
from generate_series(1, 3) n;
insert into admin.users (user_id) values ('f7a00000-0000-4000-8000-000000000001');

do $$
begin
  if has_function_privilege('anon', 'shop.place_order(jsonb, text, text, text, text, text)', 'execute')
    or has_function_privilege('anon', 'admin.update_order_status(uuid, text, text)', 'execute')
    or has_table_privilege('authenticated', 'shop.orders', 'insert, update, delete')
    or has_table_privilege('authenticated', 'admin.users', 'select')
    or not has_table_privilege('anon', 'shop.products', 'select') then
    raise exception 'FAIL grants: orders change only through functions, admin.users is closed, products are public';
  end if;
end $$;

create temporary table t (key text primary key, value text);
grant all on t to authenticated, anon;

-- Admin lists a jersey with two sizes; a non-admin cannot.
select set_config('request.jwt.claims', '{"sub":"f7a00000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$
declare v_id uuid;
begin
  v_id := admin.save_product(null, 'Test Jersey', 'jersey', 'Breathable', 500, array['https://example.com/a.jpg'], true,
    '[{"size":"M","stock":2},{"size":"L","stock":1}]');
  insert into t values ('product', v_id::text);
  begin
    perform admin.save_product(null, 'Bad', 'hat', '', 100, '{}', true, '[{"size":"M","stock":1}]');
    raise exception 'FAIL: unknown category saved';
  exception when sqlstate '22023' then null;
  end;
end $$;

select set_config('request.jwt.claims', '{"sub":"f7a00000-0000-4000-8000-000000000003","role":"authenticated"}', true);
do $$
begin
  perform admin.save_product(null, 'Sneaky', 'shoe', '', 100, '{}', true, '[{"size":"42","stock":1}]');
  raise exception 'FAIL: non-admin saved a product';
exception when sqlstate '42501' then null;
end $$;

-- Anyone can browse it.
reset role;
set local role anon;
do $$
begin
  if (select count(*) from shop.products where id = (select value::uuid from t where key = 'product')) <> 1
    or (select count(*) from shop.product_sizes where product_id = (select value::uuid from t where key = 'product')) <> 2 then
    raise exception 'FAIL: anon should see the published product and both sizes';
  end if;
end $$;

-- Buyer orders: stock is enforced, price comes from the database, phone is normalised.
reset role;
select set_config('request.jwt.claims', '{"sub":"f7a00000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
do $$
declare
  v_pid text := (select value from t where key = 'product');
  v_res jsonb;
begin
  begin
    perform shop.place_order(jsonb_build_array(jsonb_build_object('product_id', v_pid, 'size', 'M', 'quantity', 3)),
      'Test Buyer', '01712345678', 'House 1, Road 2, Dhanmondi', 'Dhaka');
    raise exception 'FAIL: ordered more than in stock';
  exception when sqlstate 'ES001' then null;
  end;
  begin
    perform shop.place_order(jsonb_build_array(jsonb_build_object('product_id', v_pid, 'size', 'M', 'quantity', 1)),
      'Test Buyer', '12345', 'House 1, Road 2, Dhanmondi', 'Dhaka');
    raise exception 'FAIL: bad phone accepted';
  exception when sqlstate '22023' then null;
  end;

  v_res := shop.place_order(jsonb_build_array(
      jsonb_build_object('product_id', v_pid, 'size', 'M', 'quantity', 1),
      jsonb_build_object('product_id', v_pid, 'size', 'M', 'quantity', 1),
      jsonb_build_object('product_id', v_pid, 'size', 'L', 'quantity', 1)),
    ' Test   Buyer ', '+880 1712-345678', 'House 1, Road 2, Dhanmondi', 'Dhaka', 'Call first');
  insert into t values ('order', v_res->>'order_id');
  if (v_res->>'total_bdt')::int <> 1500 then
    raise exception 'FAIL: total should be 3 x 500, got %', v_res->>'total_bdt';
  end if;
  if (select phone from shop.orders where id = (v_res->>'order_id')::uuid) <> '01712345678'
    or (select customer_name from shop.orders where id = (v_res->>'order_id')::uuid) <> 'Test Buyer'
    or (select count(*) from shop.order_items where order_id = (v_res->>'order_id')::uuid) <> 2 then
    raise exception 'FAIL: buyer should see their cleaned-up order with one line per size';
  end if;
  if (select sum(stock) from shop.product_sizes where product_id = v_pid::uuid) <> 0 then
    raise exception 'FAIL: stock should be used up';
  end if;
  begin
    perform admin.update_order_status((v_res->>'order_id')::uuid, 'confirmed');
    raise exception 'FAIL: buyer changed order status';
  exception when sqlstate '42501' then null;
  end;
end $$;

-- Another user sees nothing of it.
select set_config('request.jwt.claims', '{"sub":"f7a00000-0000-4000-8000-000000000003","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from shop.orders) or exists (select 1 from shop.order_items) then
    raise exception 'FAIL: another user can read the order';
  end if;
end $$;

-- Admin moves it forward, cannot go back, and cancelling returns the stock.
select set_config('request.jwt.claims', '{"sub":"f7a00000-0000-4000-8000-000000000001","role":"authenticated"}', true);
do $$
declare v_oid uuid := (select value::uuid from t where key = 'order');
begin
  if (select count(*) from shop.orders where id = v_oid) <> 1 then
    raise exception 'FAIL: admin cannot see the order';
  end if;
  perform admin.update_order_status(v_oid, 'confirmed');
  begin
    perform admin.update_order_status(v_oid, 'pending');
    raise exception 'FAIL: order moved backwards';
  exception when sqlstate 'ES004' then null;
  end;
  perform admin.update_order_status(v_oid, 'cancelled', 'Customer unreachable');
  if (select array_agg(stock order by sort_order) from shop.product_sizes
      where product_id = (select value::uuid from t where key = 'product')) is distinct from array[2, 1] then
    raise exception 'FAIL: cancelling should restore M=2, L=1';
  end if;
  if (select array_agg(to_status order by id) from admin.order_events where order_id = v_oid)
     is distinct from array['pending', 'confirmed', 'cancelled'] then
    raise exception 'FAIL: status history is incomplete';
  end if;
  begin
    perform admin.update_order_status(v_oid, 'delivered');
    raise exception 'FAIL: cancelled order reopened';
  exception when sqlstate 'ES004' then null;
  end;
end $$;

reset role;
select set_config('request.jwt.claims', '', true);
rollback;
