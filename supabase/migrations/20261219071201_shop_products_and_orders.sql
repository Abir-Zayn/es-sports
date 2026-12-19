-- 1. Shop products catalog
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 140),
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'gear' CHECK (
    category IN ('bats', 'balls', 'gloves', 'pads', 'jerseys', 'accessories', 'gear')
  ),
  price_bdt numeric(10, 2) NOT NULL CHECK (price_bdt > 0),
  compare_at_bdt numeric(10, 2) CHECK (compare_at_bdt IS NULL OR compare_at_bdt >= price_bdt),
  stock_qty integer NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  image_urls text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  is_featured boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS products_active_created_idx
  ON public.products (is_active, is_featured DESC, created_at DESC);

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "products: public read active or admin read all"
  ON public.products
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin());

CREATE POLICY "products: admin insert"
  ON public.products
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "products: admin update"
  ON public.products
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "products: admin delete"
  ON public.products
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- 2. Orders & Order Items
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text UNIQUE NOT NULL,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')
  ),
  subtotal_bdt numeric(10, 2) NOT NULL CHECK (subtotal_bdt > 0),
  coins_used integer NOT NULL DEFAULT 0 CHECK (coins_used >= 0),
  coin_discount_bdt numeric(10, 2) NOT NULL DEFAULT 0 CHECK (coin_discount_bdt >= 0),
  total_bdt numeric(10, 2) NOT NULL CHECK (total_bdt >= 0),
  reward_coins_earned integer NOT NULL DEFAULT 0 CHECK (reward_coins_earned >= 0),
  reward_credited_at timestamptz,
  shipping_name text NOT NULL CHECK (char_length(btrim(shipping_name)) BETWEEN 2 AND 100),
  shipping_phone text NOT NULL CHECK (char_length(btrim(shipping_phone)) BETWEEN 6 AND 30),
  shipping_address text NOT NULL CHECK (char_length(btrim(shipping_address)) BETWEEN 5 AND 300),
  shipping_district text,
  payment_method text NOT NULL DEFAULT 'cod' CHECK (
    payment_method IN ('cod', 'bkash', 'nagad', 'card')
  ),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS orders_user_created_idx
  ON public.orders (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS orders_status_created_idx
  ON public.orders (status, created_at DESC);

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "orders: owner or admin can read"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_admin());

CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  product_name text NOT NULL,
  unit_price_bdt numeric(10, 2) NOT NULL CHECK (unit_price_bdt > 0),
  quantity integer NOT NULL CHECK (quantity > 0),
  line_total_bdt numeric(10, 2) NOT NULL CHECK (line_total_bdt > 0)
);

CREATE INDEX IF NOT EXISTS order_items_order_idx
  ON public.order_items (order_id);

ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "order_items: owner or admin can read"
  ON public.order_items
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.id = order_items.order_id
        AND (o.user_id = (SELECT auth.uid()) OR public.is_admin())
    )
  );

-- 3. Atomic order placement RPC (enforces stock, DB pricing, min 200 Tk & max 50 coins)
CREATE OR REPLACE FUNCTION public.place_order(
  p_items jsonb,
  p_coins_to_use integer DEFAULT 0,
  p_shipping_name text DEFAULT '',
  p_shipping_phone text DEFAULT '',
  p_shipping_address text DEFAULT '',
  p_shipping_district text DEFAULT NULL,
  p_payment_method text DEFAULT 'cod',
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_rules public.coin_rules;
  v_order_id uuid := gen_random_uuid();
  v_order_number text;
  v_item record;
  v_prod public.products;
  v_subtotal numeric(10, 2) := 0;
  v_coins_used integer := coalesce(p_coins_to_use, 0);
  v_coin_discount numeric(10, 2) := 0;
  v_total numeric(10, 2) := 0;
  v_item_count integer := 0;
BEGIN
  IF v_uid IS NULL OR NOT (SELECT account_private.app_access()) THEN
    RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Order must contain at least one item' USING ERRCODE = '22023';
  END IF;

  IF v_coins_used < 0 THEN
    RAISE EXCEPTION 'Invalid coin amount' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_rules FROM public.coin_rules WHERE id = true;

  -- Pass 1: validate and lock every product in deterministic order to avoid deadlocks
  FOR v_item IN
    SELECT
      (elem ->> 'product_id')::uuid AS product_id,
      sum((elem ->> 'quantity')::int) AS quantity
    FROM jsonb_array_elements(p_items) AS elem
    GROUP BY (elem ->> 'product_id')::uuid
    ORDER BY (elem ->> 'product_id')::uuid
  LOOP
    IF v_item.quantity IS NULL OR v_item.quantity <= 0 THEN
      RAISE EXCEPTION 'Item quantity must be positive' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_prod
    FROM public.products p
    WHERE p.id = v_item.product_id
    FOR UPDATE;

    IF NOT FOUND OR NOT v_prod.is_active THEN
      RAISE EXCEPTION 'Product is unavailable' USING ERRCODE = 'P0002';
    END IF;

    IF v_prod.stock_qty < v_item.quantity THEN
      RAISE EXCEPTION 'Insufficient stock for % (available: %)', v_prod.name, v_prod.stock_qty
        USING ERRCODE = 'P0001';
    END IF;

    v_subtotal := v_subtotal + (v_prod.price_bdt * v_item.quantity);
    v_item_count := v_item_count + 1;
  END LOOP;

  IF v_item_count = 0 OR v_subtotal <= 0 THEN
    RAISE EXCEPTION 'Order must contain at least one valid item' USING ERRCODE = '22023';
  END IF;

  -- Enforce coin redemption rules server-side
  IF v_coins_used > 0 THEN
    IF v_subtotal < v_rules.min_order_subtotal_for_redeem THEN
      RAISE EXCEPTION 'Minimum order of % Tk is required to redeem coins', v_rules.min_order_subtotal_for_redeem
        USING ERRCODE = 'P0001';
    END IF;

    IF v_coins_used > v_rules.max_redeem_per_order THEN
      RAISE EXCEPTION 'You can redeem at most % coins per order', v_rules.max_redeem_per_order
        USING ERRCODE = 'P0001';
    END IF;

    v_coin_discount := LEAST(v_subtotal, v_coins_used * v_rules.coin_value_bdt);
  END IF;

  v_total := GREATEST(0, v_subtotal - v_coin_discount);
  v_order_number := 'ES-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(replace(v_order_id::text, '-', ''), 1, 6));

  -- Insert order header
  INSERT INTO public.orders (
    id,
    order_number,
    user_id,
    status,
    subtotal_bdt,
    coins_used,
    coin_discount_bdt,
    total_bdt,
    shipping_name,
    shipping_phone,
    shipping_address,
    shipping_district,
    payment_method,
    notes
  )
  VALUES (
    v_order_id,
    v_order_number,
    v_uid,
    'pending',
    v_subtotal,
    v_coins_used,
    v_coin_discount,
    v_total,
    btrim(p_shipping_name),
    btrim(p_shipping_phone),
    btrim(p_shipping_address),
    nullif(btrim(coalesce(p_shipping_district, '')), ''),
    coalesce(nullif(btrim(p_payment_method), ''), 'cod'),
    nullif(btrim(coalesce(p_notes, '')), '')
  );

  -- Pass 2: insert order_items and deduct stock
  FOR v_item IN
    SELECT
      (elem ->> 'product_id')::uuid AS product_id,
      sum((elem ->> 'quantity')::int) AS quantity
    FROM jsonb_array_elements(p_items) AS elem
    GROUP BY (elem ->> 'product_id')::uuid
    ORDER BY (elem ->> 'product_id')::uuid
  LOOP
    SELECT * INTO v_prod FROM public.products p WHERE p.id = v_item.product_id;

    INSERT INTO public.order_items (
      order_id,
      product_id,
      product_name,
      unit_price_bdt,
      quantity,
      line_total_bdt
    )
    VALUES (
      v_order_id,
      v_prod.id,
      v_prod.name,
      v_prod.price_bdt,
      v_item.quantity,
      v_prod.price_bdt * v_item.quantity
    );

    UPDATE public.products
    SET stock_qty = stock_qty - v_item.quantity, updated_at = now()
    WHERE id = v_prod.id;
  END LOOP;

  -- Deduct redeemed coins atomically
  IF v_coins_used > 0 THEN
    PERFORM account_private.apply_coin_delta(
      v_uid,
      -v_coins_used,
      'order_redemption',
      'order',
      v_order_id,
      'order_redeem:' || v_order_id::text,
      format('Redeemed %s coins on order %s', v_coins_used, v_order_number)
    );
  END IF;

  RETURN jsonb_build_object(
    'id', v_order_id,
    'order_number', v_order_number,
    'status', 'pending',
    'subtotal_bdt', v_subtotal,
    'coins_used', v_coins_used,
    'coin_discount_bdt', v_coin_discount,
    'total_bdt', v_total
  );
END;
$$;

REVOKE ALL ON FUNCTION public.place_order(jsonb, integer, text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.place_order(jsonb, integer, text, text, text, text, text, text) TO authenticated;

-- 4. Admin order status RPC (+15 coins on delivered, stock+coin refund on cancelled)
CREATE OR REPLACE FUNCTION public.admin_update_order_status(
  p_order_id uuid,
  p_new_status text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order public.orders;
  v_rules public.coin_rules;
  v_reward integer := 0;
  v_credited boolean := false;
  v_item record;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;

  IF p_new_status NOT IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid order status' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_order
  FROM public.orders o
  WHERE o.id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.status = p_new_status THEN
    RETURN jsonb_build_object('id', v_order.id, 'status', v_order.status, 'unchanged', true);
  END IF;

  IF v_order.status IN ('delivered', 'cancelled') THEN
    RAISE EXCEPTION 'Cannot change status of a % order', v_order.status USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_rules FROM public.coin_rules WHERE id = true;

  IF p_new_status = 'delivered' THEN
    v_reward := coalesce(v_rules.purchase_reward, 15);
    IF v_reward > 0 THEN
      v_credited := account_private.apply_coin_delta(
        v_order.user_id,
        v_reward,
        'purchase_reward',
        'order',
        v_order.id,
        'order_reward:' || v_order.id::text,
        format('Purchase reward for order %s', v_order.order_number)
      );
    END IF;

    UPDATE public.orders
    SET
      status = 'delivered',
      reward_coins_earned = CASE WHEN v_credited THEN v_reward ELSE reward_coins_earned END,
      reward_credited_at = CASE WHEN v_credited THEN now() ELSE reward_credited_at END,
      updated_at = now()
    WHERE id = v_order.id;

    IF v_credited THEN
      INSERT INTO public.notifications (user_id, kind, title, message, data)
      VALUES (
        v_order.user_id,
        'coin_reward',
        format('+%s ES Coins earned!', v_reward),
        format('Your order %s was delivered. +%s coins added to your wallet.', v_order.order_number, v_reward),
        jsonb_build_object('reason', 'purchase_reward', 'delta', v_reward, 'order_id', v_order.id)
      );
    END IF;
  ELSIF p_new_status = 'cancelled' THEN
    -- Restore stock
    FOR v_item IN
      SELECT product_id, quantity FROM public.order_items WHERE order_id = v_order.id
    LOOP
      UPDATE public.products
      SET stock_qty = stock_qty + v_item.quantity, updated_at = now()
      WHERE id = v_item.product_id;
    END LOOP;

    -- Refund redeemed coins
    IF v_order.coins_used > 0 THEN
      PERFORM account_private.apply_coin_delta(
        v_order.user_id,
        v_order.coins_used,
        'order_refund',
        'order',
        v_order.id,
        'order_refund:' || v_order.id::text,
        format('Refunded %s coins for cancelled order %s', v_order.coins_used, v_order.order_number)
      );
    END IF;

    UPDATE public.orders
    SET status = 'cancelled', updated_at = now()
    WHERE id = v_order.id;
  ELSE
    UPDATE public.orders
    SET status = p_new_status, updated_at = now()
    WHERE id = v_order.id;
  END IF;

  RETURN jsonb_build_object(
    'id', v_order.id,
    'order_number', v_order.order_number,
    'status', p_new_status,
    'reward_credited', v_credited,
    'reward_coins', CASE WHEN v_credited THEN v_reward ELSE 0 END
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_order_status(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_order_status(uuid, text) TO authenticated;

-- 5. Product images storage bucket (public read, admin-only write)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images',
  'product-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "product-images: public read"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'product-images');

CREATE POLICY "product-images: admin insert"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'product-images' AND public.is_admin());

CREATE POLICY "product-images: admin update"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'product-images' AND public.is_admin())
  WITH CHECK (bucket_id = 'product-images' AND public.is_admin());

CREATE POLICY "product-images: admin delete"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'product-images' AND public.is_admin());
