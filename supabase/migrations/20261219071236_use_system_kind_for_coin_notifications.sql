CREATE OR REPLACE FUNCTION account_private.try_credit_referral_claim(p_claim_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_claim public.referral_claims;
  v_confirmed timestamptz;
  v_reward integer;
  v_credited boolean;
  v_invitee_name text;
BEGIN
  SELECT * INTO v_claim
  FROM public.referral_claims rc
  WHERE rc.id = p_claim_id
  FOR UPDATE;

  IF NOT FOUND OR v_claim.reward_status = 'credited' OR v_claim.reward_status = 'ineligible' THEN
    RETURN false;
  END IF;

  SELECT u.email_confirmed_at INTO v_confirmed
  FROM auth.users u
  WHERE u.id = v_claim.invitee_id;

  IF v_confirmed IS NULL THEN
    RETURN false;
  END IF;

  SELECT r.referral_reward INTO v_reward FROM public.coin_rules r WHERE r.id = true;
  v_reward := coalesce(v_reward, 5);

  v_credited := account_private.apply_coin_delta(
    v_claim.inviter_id,
    v_reward,
    'referral_bonus',
    'referral_claim',
    v_claim.id,
    'referral:' || v_claim.invitee_id::text,
    'Referral bonus for inviting a new player'
  );

  UPDATE public.referral_claims
  SET reward_status = 'credited', credited_at = now()
  WHERE id = v_claim.id;

  IF v_credited THEN
    SELECT coalesce(nullif(btrim(p.full_name), ''), 'A new player')
    INTO v_invitee_name
    FROM public.profiles p
    WHERE p.id = v_claim.invitee_id;

    INSERT INTO public.notifications (user_id, kind, title, message, data)
    VALUES (
      v_claim.inviter_id,
      'system',
      format('+%s ES Coins earned!', v_reward),
      format('%s joined ES Sports using your referral link.', v_invitee_name),
      jsonb_build_object(
        'type', 'coin_reward',
        'reason', 'referral_bonus',
        'delta', v_reward,
        'referral_claim_id', v_claim.id
      )
    );
  END IF;

  RETURN v_credited;
END;
$$;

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
        'system',
        format('+%s ES Coins earned!', v_reward),
        format('Your order %s was delivered. +%s coins added to your wallet.', v_order.order_number, v_reward),
        jsonb_build_object(
          'type', 'coin_reward',
          'reason', 'purchase_reward',
          'delta', v_reward,
          'order_id', v_order.id
        )
      );
    END IF;
  ELSIF p_new_status = 'cancelled' THEN
    FOR v_item IN
      SELECT product_id, quantity FROM public.order_items WHERE order_id = v_order.id
    LOOP
      UPDATE public.products
      SET stock_qty = stock_qty + v_item.quantity, updated_at = now()
      WHERE id = v_item.product_id;
    END LOOP;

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
