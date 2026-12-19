-- Web shop: customers buy kit (cash on delivery), admins list products and fulfil orders.
--
-- * Two schemas. `shop` holds what customers see and create: products, sizes, orders.
--   `admin` holds who is an admin, the order status history, and the admin-only functions.
--   Both must be added under Data API > Exposed schemas on the hosted project.
-- * Stock is kept per size. `shop.place_order` is the only way to create an order: it reads
--   prices from the database, locks the sizes being bought and takes the stock in one transaction.
-- * Order lines keep a copy of name, image, size and price, so later product edits or deletes
--   never change an order that was placed.
-- * Admins are rows in `admin.users`, added with SQL by the project owner.
-- * Error codes: 42501 not signed in or not an admin, 22023 invalid input, P0002 not found,
--   ES001 not enough stock, ES002 product unavailable, ES003 too many open orders,
--   ES004 status change not allowed.

create schema shop;
create schema admin;
grant usage on schema shop to anon, authenticated, service_role;
grant usage on schema admin to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Admins
-- ---------------------------------------------------------------------------

create table admin.users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text,
  created_at timestamptz not null default now()
);
alter table admin.users enable row level security;
revoke all on admin.users from public, anon, authenticated;

create function admin.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from admin.users where user_id = (select auth.uid()));
$$;
revoke all on function admin.is_admin() from public, anon;
grant execute on function admin.is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------------------

create table shop.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and char_length(name) between 2 and 120),
  category text not null check (category in ('jersey', 'shoe', 'trouser', 'others')),
  description text not null default '' check (char_length(description) <= 4000),
  price_bdt integer not null check (price_bdt > 0),
  image_urls text[] not null default '{}' check (cardinality(image_urls) <= 8),
  is_active boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_listing_idx on shop.products (category, created_at desc) where is_active;
create trigger products_set_updated_at before update on shop.products
  for each row execute function public.set_updated_at();

create table shop.product_sizes (
  product_id uuid not null references shop.products (id) on delete cascade,
  size text not null check (size = btrim(size) and char_length(size) between 1 and 20),
  stock integer not null check (stock >= 0),
  sort_order smallint not null default 0,
  primary key (product_id, size)
);

alter table shop.products enable row level security;
alter table shop.product_sizes enable row level security;
revoke all on shop.products, shop.product_sizes from public, anon, authenticated;
grant select on shop.products, shop.product_sizes to anon, authenticated;
grant insert, update, delete on shop.products, shop.product_sizes to authenticated;

create policy "products: anyone reads published" on shop.products
  for select to anon, authenticated using (is_active);
create policy "products: admins read all" on shop.products
  for select to authenticated using ((select admin.is_admin()));
create policy "products: admins insert" on shop.products
  for insert to authenticated with check ((select admin.is_admin()));
create policy "products: admins update" on shop.products
  for update to authenticated using ((select admin.is_admin())) with check ((select admin.is_admin()));
create policy "products: admins delete" on shop.products
  for delete to authenticated using ((select admin.is_admin()));

create policy "product sizes: anyone reads published" on shop.product_sizes
  for select to anon, authenticated
  using (exists (select 1 from shop.products p where p.id = product_id and p.is_active));
create policy "product sizes: admins read all" on shop.product_sizes
  for select to authenticated using ((select admin.is_admin()));
create policy "product sizes: admins insert" on shop.product_sizes
  for insert to authenticated with check ((select admin.is_admin()));
create policy "product sizes: admins update" on shop.product_sizes
  for update to authenticated using ((select admin.is_admin())) with check ((select admin.is_admin()));
create policy "product sizes: admins delete" on shop.product_sizes
  for delete to authenticated using ((select admin.is_admin()));

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------

create sequence shop.order_number_seq;

create table shop.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique
    default 'ES-' || lpad(nextval('shop.order_number_seq')::text, 6, '0'),
  user_id uuid references auth.users (id) on delete set null,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  customer_name text not null,
  phone text not null,
  address text not null,
  district text not null,
  notes text,
  payment_method text not null default 'cod' check (payment_method = 'cod'),
  subtotal_bdt integer not null default 0 check (subtotal_bdt >= 0),
  total_bdt integer not null default 0 check (total_bdt >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_user_idx on shop.orders (user_id, created_at desc);
create index orders_status_idx on shop.orders (status, created_at desc);
create trigger orders_set_updated_at before update on shop.orders
  for each row execute function public.set_updated_at();

create table shop.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references shop.orders (id) on delete cascade,
  product_id uuid references shop.products (id) on delete set null,
  product_name text not null,
  image_url text,
  size text not null,
  unit_price_bdt integer not null check (unit_price_bdt > 0),
  quantity integer not null check (quantity between 1 and 20),
  line_total_bdt integer generated always as (unit_price_bdt * quantity) stored
);
create index order_items_order_idx on shop.order_items (order_id);
create index order_items_product_idx on shop.order_items (product_id);

alter table shop.orders enable row level security;
alter table shop.order_items enable row level security;
revoke all on shop.orders, shop.order_items from public, anon, authenticated;
grant select on shop.orders, shop.order_items to authenticated;

create policy "orders: buyer or admin reads" on shop.orders
  for select to authenticated
  using ((select auth.uid()) = user_id or (select admin.is_admin()));
-- Visible exactly when the parent order is, through the orders policy above.
create policy "order items: follow the order" on shop.order_items
  for select to authenticated
  using (exists (select 1 from shop.orders o where o.id = order_id));

create table admin.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references shop.orders (id) on delete cascade,
  from_status text,
  to_status text not null,
  note text,
  actor_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index order_events_order_idx on admin.order_events (order_id, created_at);
alter table admin.order_events enable row level security;
revoke all on admin.order_events from public, anon, authenticated;
grant select on admin.order_events to authenticated;
create policy "order events: admins read" on admin.order_events
  for select to authenticated using ((select admin.is_admin()));

grant all on all tables in schema shop, admin to service_role;
grant all on all sequences in schema shop, admin to service_role;

-- ---------------------------------------------------------------------------
-- Customer: place an order
-- p_items: [{ "product_id": uuid, "size": text, "quantity": int }, ...]
-- ---------------------------------------------------------------------------

create function shop.place_order(
  p_items jsonb,
  p_customer_name text,
  p_phone text,
  p_address text,
  p_district text,
  p_notes text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_name text := btrim(regexp_replace(coalesce(p_customer_name, ''), '\s+', ' ', 'g'));
  v_phone text := regexp_replace(regexp_replace(coalesce(p_phone, ''), '[\s-]', '', 'g'), '^\+?88', '');
  v_address text := btrim(coalesce(p_address, ''));
  v_district text := btrim(coalesce(p_district, ''));
  v_notes text := nullif(btrim(coalesce(p_notes, '')), '');
  v_order_id uuid;
  v_order_number text;
  v_subtotal integer := 0;
  v_line record;
  v_product shop.products;
  v_stock integer;
begin
  if v_uid is null then
    raise exception 'Sign in to place an order' using errcode = '42501';
  end if;
  if char_length(v_name) not between 2 and 80 then
    raise exception 'Enter your full name' using errcode = '22023';
  end if;
  if v_phone !~ '^01[3-9][0-9]{8}$' then
    raise exception 'Enter a valid Bangladeshi mobile number (01XXXXXXXXX)' using errcode = '22023';
  end if;
  if char_length(v_address) not between 8 and 300 then
    raise exception 'Enter your full delivery address' using errcode = '22023';
  end if;
  if char_length(v_district) not between 2 and 60 then
    raise exception 'Enter your district' using errcode = '22023';
  end if;
  if char_length(coalesce(v_notes, '')) > 500 then
    raise exception 'Order note is too long' using errcode = '22023';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array'
     or jsonb_array_length(p_items) not between 1 and 20
     or exists (
       select 1 from jsonb_to_recordset(p_items) as i(product_id uuid, size text, quantity int)
       where i.product_id is null or i.size is null or i.quantity is null or i.quantity not between 1 and 20
     ) then
    raise exception 'Your cart is invalid. Refresh and try again' using errcode = '22023';
  end if;
  -- COD holds stock until an admin cancels, so cap unconfirmed orders per buyer.
  if (select count(*) from shop.orders where user_id = v_uid and status = 'pending') >= 5 then
    raise exception 'You have too many orders waiting for confirmation' using errcode = 'ES003';
  end if;

  -- Lock in a fixed order so two checkouts for the same sizes cannot deadlock.
  perform 1 from shop.product_sizes s
  where (s.product_id, s.size) in (
    select i.product_id, i.size from jsonb_to_recordset(p_items) as i(product_id uuid, size text)
  )
  order by s.product_id, s.size
  for update;

  insert into shop.orders (user_id, customer_name, phone, address, district, notes)
  values (v_uid, v_name, v_phone, v_address, v_district, v_notes)
  returning id, order_number into v_order_id, v_order_number;

  for v_line in
    select i.product_id, i.size, sum(i.quantity)::int as quantity
    from jsonb_to_recordset(p_items) as i(product_id uuid, size text, quantity int)
    group by i.product_id, i.size
    order by i.product_id, i.size
  loop
    v_product := null;
    v_stock := null;
    select * into v_product from shop.products where id = v_line.product_id and is_active;
    select stock into v_stock from shop.product_sizes
      where product_id = v_line.product_id and size = v_line.size;
    if v_product.id is null or v_stock is null then
      raise exception 'An item in your cart is no longer available' using errcode = 'ES002';
    end if;
    if v_stock < v_line.quantity then
      raise exception 'Only % left of % (size %)', v_stock, v_product.name, v_line.size
        using errcode = 'ES001';
    end if;

    update shop.product_sizes set stock = stock - v_line.quantity
      where product_id = v_line.product_id and size = v_line.size;
    insert into shop.order_items (order_id, product_id, product_name, image_url, size, unit_price_bdt, quantity)
    values (v_order_id, v_product.id, v_product.name, v_product.image_urls[1], v_line.size,
            v_product.price_bdt, v_line.quantity);
    v_subtotal := v_subtotal + v_product.price_bdt * v_line.quantity;
  end loop;

  update shop.orders set subtotal_bdt = v_subtotal, total_bdt = v_subtotal where id = v_order_id;
  insert into admin.order_events (order_id, to_status, actor_id) values (v_order_id, 'pending', v_uid);

  return jsonb_build_object('order_id', v_order_id, 'order_number', v_order_number, 'total_bdt', v_subtotal);
end;
$$;
revoke all on function shop.place_order(jsonb, text, text, text, text, text) from public, anon;
grant execute on function shop.place_order(jsonb, text, text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Admin: create or edit a product with its sizes in one step
-- p_sizes: [{ "size": text, "stock": int }, ...] in display order
-- ---------------------------------------------------------------------------

create function admin.save_product(
  p_id uuid,
  p_name text,
  p_category text,
  p_description text,
  p_price_bdt integer,
  p_image_urls text[],
  p_is_active boolean,
  p_sizes jsonb
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid;
begin
  if not (select admin.is_admin()) then
    raise exception 'Only admins can edit products' using errcode = '42501';
  end if;
  if jsonb_typeof(p_sizes) is distinct from 'array' or jsonb_array_length(p_sizes) = 0 then
    raise exception 'Add at least one size' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(coalesce(p_image_urls, '{}')) as u(url) where u.url !~ '^https://') then
    raise exception 'Image links must start with https://' using errcode = '22023';
  end if;

  if p_id is null then
    insert into shop.products (name, category, description, price_bdt, image_urls, is_active, created_by)
    values (btrim(p_name), p_category, btrim(coalesce(p_description, '')), p_price_bdt,
            coalesce(p_image_urls, '{}'), coalesce(p_is_active, true), (select auth.uid()))
    returning id into v_id;
  else
    update shop.products
    set name = btrim(p_name), category = p_category, description = btrim(coalesce(p_description, '')),
        price_bdt = p_price_bdt, image_urls = coalesce(p_image_urls, '{}'), is_active = coalesce(p_is_active, true)
    where id = p_id
    returning id into v_id;
    if v_id is null then
      raise exception 'Product not found' using errcode = 'P0002';
    end if;
  end if;

  delete from shop.product_sizes s
  where s.product_id = v_id
    and not exists (select 1 from jsonb_array_elements(p_sizes) e where btrim(e->>'size') = s.size);

  insert into shop.product_sizes (product_id, size, stock, sort_order)
  select v_id, btrim(e.value->>'size'), (e.value->>'stock')::int, (e.ord - 1)::smallint
  from jsonb_array_elements(p_sizes) with ordinality as e(value, ord)
  on conflict (product_id, size) do update set stock = excluded.stock, sort_order = excluded.sort_order;

  return v_id;
exception
  when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range then
    raise exception 'Check the name, category, price, sizes and stock' using errcode = '22023';
  when cardinality_violation then
    raise exception 'Each size can only be listed once' using errcode = '22023';
end;
$$;
revoke all on function admin.save_product(uuid, text, text, text, integer, text[], boolean, jsonb) from public, anon;
grant execute on function admin.save_product(uuid, text, text, text, integer, text[], boolean, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Admin: move an order along. Steps only go forward; any open order can be cancelled,
-- and cancelling puts its stock back.
-- ---------------------------------------------------------------------------

create function admin.update_order_status(p_order_id uuid, p_status text, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_steps constant text[] := array['pending', 'confirmed', 'shipped', 'delivered'];
  v_order shop.orders;
begin
  if not (select admin.is_admin()) then
    raise exception 'Only admins can update orders' using errcode = '42501';
  end if;

  select * into v_order from shop.orders where id = p_order_id for update;
  if v_order.id is null then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;
  if v_order.status in ('delivered', 'cancelled')
     or (p_status is distinct from 'cancelled'
         and coalesce(array_position(v_steps, p_status), 0) <= array_position(v_steps, v_order.status)) then
    raise exception 'Cannot change a % order to %', v_order.status, p_status using errcode = 'ES004';
  end if;

  if p_status = 'cancelled' then
    update shop.product_sizes s set stock = s.stock + i.quantity
    from shop.order_items i
    where i.order_id = p_order_id and s.product_id = i.product_id and s.size = i.size;
  end if;

  update shop.orders set status = p_status where id = p_order_id;
  insert into admin.order_events (order_id, from_status, to_status, note, actor_id)
  values (p_order_id, v_order.status, p_status, nullif(btrim(coalesce(p_note, '')), ''), (select auth.uid()));

  return jsonb_build_object('order_number', v_order.order_number, 'status', p_status);
end;
$$;
revoke all on function admin.update_order_status(uuid, text, text) from public, anon;
grant execute on function admin.update_order_status(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Account purge: drop the buyer's contact details from their orders. The order lines
-- and totals stay for the shop's records.
-- ---------------------------------------------------------------------------

create function shop.scrub_purged_buyer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update shop.orders
  set user_id = null, customer_name = 'Deleted customer', phone = '', address = '', notes = null
  where user_id = new.user_id;
  return new;
end;
$$;
revoke all on function shop.scrub_purged_buyer() from public, anon, authenticated;

create trigger lifecycle_scrub_shop_orders
  after update of purged_at on account_private.lifecycle
  for each row when (old.purged_at is null and new.purged_at is not null)
  execute function shop.scrub_purged_buyer();

-- ---------------------------------------------------------------------------
-- Product images: public read, admins write
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "product images: admins list"
  on storage.objects for select to authenticated
  using (bucket_id = 'product-images' and (select admin.is_admin()));
create policy "product images: admins upload"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (select admin.is_admin()));
create policy "product images: admins delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (select admin.is_admin()));
