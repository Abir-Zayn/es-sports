-- 1. Admin users table & helper (never stored on public.profiles because owners can update profiles)
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'super_admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    (SELECT auth.uid()) IS NOT NULL
    AND (SELECT account_private.app_access())
    AND EXISTS (
      SELECT 1
      FROM public.admin_users a
      WHERE a.user_id = (SELECT auth.uid())
    );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

CREATE POLICY "admin_users: self or admin can read"
  ON public.admin_users
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_admin());

-- 2. Configurable coin rules (single row)
CREATE TABLE IF NOT EXISTS public.coin_rules (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  signup_bonus integer NOT NULL DEFAULT 10 CHECK (signup_bonus >= 0),
  purchase_reward integer NOT NULL DEFAULT 15 CHECK (purchase_reward >= 0),
  referral_reward integer NOT NULL DEFAULT 5 CHECK (referral_reward >= 0),
  max_redeem_per_order integer NOT NULL DEFAULT 50 CHECK (max_redeem_per_order >= 0),
  min_order_subtotal_for_redeem numeric(10, 2) NOT NULL DEFAULT 200 CHECK (min_order_subtotal_for_redeem >= 0),
  coin_value_bdt numeric(10, 2) NOT NULL DEFAULT 1 CHECK (coin_value_bdt > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.coin_rules (
  id,
  signup_bonus,
  purchase_reward,
  referral_reward,
  max_redeem_per_order,
  min_order_subtotal_for_redeem,
  coin_value_bdt
)
VALUES (true, 10, 15, 5, 50, 200, 1)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.coin_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "coin_rules: public read"
  ON public.coin_rules
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "coin_rules: admin update"
  ON public.coin_rules
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 3. Coin wallets (read-only for users, mutated exclusively via private ledger helper)
CREATE TABLE IF NOT EXISTS public.coin_wallets (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  balance integer NOT NULL DEFAULT 0 CHECK (balance >= 0),
  lifetime_earned integer NOT NULL DEFAULT 0 CHECK (lifetime_earned >= 0),
  lifetime_spent integer NOT NULL DEFAULT 0 CHECK (lifetime_spent >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.coin_wallets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "coin_wallets: owner or admin can read"
  ON public.coin_wallets
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_admin());

-- 4. Append-only coin ledger
CREATE TABLE IF NOT EXISTS public.coin_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  delta integer NOT NULL CHECK (delta <> 0),
  balance_after integer NOT NULL CHECK (balance_after >= 0),
  reason text NOT NULL CHECK (
    reason IN (
      'signup_bonus',
      'referral_bonus',
      'purchase_reward',
      'order_redemption',
      'order_refund',
      'admin_adjustment'
    )
  ),
  reference_type text,
  reference_id uuid,
  note text,
  idempotency_key text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS coin_transactions_user_created_idx
  ON public.coin_transactions (user_id, created_at DESC);

ALTER TABLE public.coin_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "coin_transactions: owner or admin can read"
  ON public.coin_transactions
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_admin());

-- 5. Personal referral codes (separate table so users cannot alter their code)
CREATE TABLE IF NOT EXISTS public.user_referral_codes (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  code text UNIQUE NOT NULL CHECK (code ~ '^[A-Z0-9]{6,12}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_referral_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user_referral_codes: owner or admin can read"
  ON public.user_referral_codes
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_admin());

-- 6. Extend existing referral_claims to support both squad invites and direct referral links
ALTER TABLE public.referral_claims
  ALTER COLUMN invite_id DROP NOT NULL;

ALTER TABLE public.referral_claims
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'player_invite'
    CHECK (source IN ('player_invite', 'direct_link')),
  ADD COLUMN IF NOT EXISTS credited_at timestamptz;

ALTER TABLE public.referral_claims
  DROP CONSTRAINT IF EXISTS referral_claims_source_invite_check;

ALTER TABLE public.referral_claims
  ADD CONSTRAINT referral_claims_source_invite_check
  CHECK (
    (source = 'player_invite' AND invite_id IS NOT NULL)
    OR (source = 'direct_link')
  );

-- 7. Private atomic ledger & code generator helpers (not exposed via public schema)
CREATE OR REPLACE FUNCTION account_private.ensure_referral_code(p_user_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_code text;
  v_chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_attempt integer := 0;
  v_i integer;
BEGIN
  SELECT c.code INTO v_code
  FROM public.user_referral_codes c
  WHERE c.user_id = p_user_id;

  IF v_code IS NOT NULL THEN
    RETURN v_code;
  END IF;

  WHILE v_attempt < 15 LOOP
    v_attempt := v_attempt + 1;
    v_code := '';
    FOR v_i IN 1..8 LOOP
      v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
    END LOOP;

    BEGIN
      INSERT INTO public.user_referral_codes (user_id, code)
      VALUES (p_user_id, v_code)
      ON CONFLICT (user_id) DO NOTHING;

      SELECT c.code INTO v_code
      FROM public.user_referral_codes c
      WHERE c.user_id = p_user_id;

      IF v_code IS NOT NULL THEN
        RETURN v_code;
      END IF;
    EXCEPTION WHEN unique_violation THEN
      -- Retry on rare code collision
    END;
  END LOOP;

  RAISE EXCEPTION 'Could not generate unique referral code for user %', p_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION account_private.apply_coin_delta(
  p_user_id uuid,
  p_delta integer,
  p_reason text,
  p_reference_type text,
  p_reference_id uuid,
  p_idempotency_key text,
  p_note text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_wallet public.coin_wallets;
  v_new_balance integer;
BEGIN
  IF p_delta = 0 THEN
    RETURN false;
  END IF;

  -- Ensure wallet row exists and lock it atomically
  INSERT INTO public.coin_wallets (user_id)
  VALUES (p_user_id)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT * INTO v_wallet
  FROM public.coin_wallets w
  WHERE w.user_id = p_user_id
  FOR UPDATE;

  IF p_idempotency_key IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.coin_transactions t WHERE t.idempotency_key = p_idempotency_key
  ) THEN
    RETURN false;
  END IF;

  v_new_balance := v_wallet.balance + p_delta;
  IF v_new_balance < 0 THEN
    RAISE EXCEPTION 'Insufficient coin balance (available: %, requested: %)', v_wallet.balance, abs(p_delta)
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.coin_wallets
  SET
    balance = v_new_balance,
    lifetime_earned = lifetime_earned + CASE WHEN p_delta > 0 THEN p_delta ELSE 0 END,
    lifetime_spent = lifetime_spent + CASE WHEN p_delta < 0 THEN abs(p_delta) ELSE 0 END,
    updated_at = now()
  WHERE user_id = p_user_id;

  INSERT INTO public.coin_transactions (
    user_id,
    delta,
    balance_after,
    reason,
    reference_type,
    reference_id,
    note,
    idempotency_key
  )
  VALUES (
    p_user_id,
    p_delta,
    v_new_balance,
    p_reason,
    p_reference_type,
    p_reference_id,
    p_note,
    p_idempotency_key
  );

  RETURN true;
END;
$$;

-- 8. Helper to credit a referral claim once the invitee is verified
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
      'coin_reward',
      format('+%s ES Coins earned!', v_reward),
      format('%s joined ES Sports using your referral link.', v_invitee_name),
      jsonb_build_object(
        'reason', 'referral_bonus',
        'delta', v_reward,
        'referral_claim_id', v_claim.id
      )
    );
  END IF;

  RETURN v_credited;
END;
$$;

-- Trigger on referral_claims insert so both player_invites and direct_link claims auto-credit when verified
CREATE OR REPLACE FUNCTION public.on_referral_claim_inserted()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM account_private.try_credit_referral_claim(NEW.id);
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'on_referral_claim_inserted failed for %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_referral_claim_credit ON public.referral_claims;
CREATE TRIGGER trg_referral_claim_credit
  AFTER INSERT ON public.referral_claims
  FOR EACH ROW
  EXECUTE FUNCTION public.on_referral_claim_inserted();

-- 9. Verified signup rewards & metadata referral trigger on auth.users
CREATE OR REPLACE FUNCTION account_private.handle_verified_user_coins()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_rules public.coin_rules;
  v_ref_code text;
  v_inviter_id uuid;
  v_claim_id uuid;
BEGIN
  IF NEW.email_confirmed_at IS NULL THEN
    RETURN NEW;
  END IF;

  -- On UPDATE, only fire when email_confirmed_at transitions from NULL -> NOT NULL
  IF TG_OP = 'UPDATE' AND OLD.email_confirmed_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  -- Ensure profile exists (handle_new_user usually creates it on INSERT, guard just in case)
  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = NEW.id) THEN
    INSERT INTO public.profiles (id, full_name)
    VALUES (
      NEW.id,
      nullif(left(btrim(coalesce(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', split_part(coalesce(NEW.email, ''), '@', 1))), 40), '')
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- Ensure personal referral code & wallet exist
  PERFORM account_private.ensure_referral_code(NEW.id);

  SELECT * INTO v_rules FROM public.coin_rules WHERE id = true;

  -- Award +10 welcome coins once per newly verified user
  IF coalesce(v_rules.signup_bonus, 10) > 0 THEN
    PERFORM account_private.apply_coin_delta(
      NEW.id,
      coalesce(v_rules.signup_bonus, 10),
      'signup_bonus',
      'user',
      NEW.id,
      'signup:' || NEW.id::text,
      'Welcome bonus for creating an ES Sports account'
    );
  END IF;

  -- Process referral_code passed at signup (email/password metadata)
  v_ref_code := upper(regexp_replace(trim(coalesce(NEW.raw_user_meta_data ->> 'referral_code', '')), '[^A-Za-z0-9]', '', 'g'));
  IF char_length(v_ref_code) >= 6 THEN
    SELECT c.user_id INTO v_inviter_id
    FROM public.user_referral_codes c
    WHERE c.code = v_ref_code;

    IF v_inviter_id IS NOT NULL AND v_inviter_id <> NEW.id THEN
      INSERT INTO public.referral_claims (invite_id, inviter_id, invitee_id, source, reward_status)
      VALUES (NULL, v_inviter_id, NEW.id, 'direct_link', 'pending_coin_launch')
      ON CONFLICT (invitee_id) DO NOTHING
      RETURNING id INTO v_claim_id;
    END IF;
  END IF;

  -- Also credit any pending referral claim that was created before verification
  FOR v_claim_id IN
    SELECT rc.id
    FROM public.referral_claims rc
    WHERE rc.invitee_id = NEW.id
      AND rc.reward_status = 'pending_coin_launch'
  LOOP
    PERFORM account_private.try_credit_referral_claim(v_claim_id);
  END LOOP;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'handle_verified_user_coins failed for %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_verified_coins ON auth.users;
CREATE TRIGGER on_auth_user_verified_coins
  AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION account_private.handle_verified_user_coins();

-- 10. Public RPCs for Coin Wallet & Referral Links
CREATE OR REPLACE FUNCTION public.preview_referral_code(p_code text)
RETURNS TABLE(code text, inviter_name text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_code text := upper(regexp_replace(trim(coalesce(p_code, '')), '[^A-Za-z0-9]', '', 'g'));
BEGIN
  IF char_length(v_code) < 6 THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    c.code,
    coalesce(nullif(btrim(p.full_name), ''), 'An ES Sports player') AS inviter_name
  FROM public.user_referral_codes c
  JOIN public.profiles p ON p.id = c.user_id
  WHERE c.code = v_code
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.preview_referral_code(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.preview_referral_code(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.claim_referral_code(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_code text := upper(regexp_replace(trim(coalesce(p_code, '')), '[^A-Za-z0-9]', '', 'g'));
  v_inviter_id uuid;
  v_created_at timestamptz;
  v_confirmed_at timestamptz;
  v_claim_id uuid;
BEGIN
  IF v_uid IS NULL OR NOT (SELECT account_private.app_access()) THEN
    RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501';
  END IF;

  IF char_length(v_code) < 6 THEN
    RETURN jsonb_build_object('applied', false, 'reason', 'invalid_code');
  END IF;

  SELECT u.created_at, u.email_confirmed_at
  INTO v_created_at, v_confirmed_at
  FROM auth.users u
  WHERE u.id = v_uid;

  IF v_confirmed_at IS NULL THEN
    RETURN jsonb_build_object('applied', false, 'reason', 'unverified');
  END IF;

  IF v_created_at < now() - interval '48 hours' THEN
    RETURN jsonb_build_object('applied', false, 'reason', 'account_too_old');
  END IF;

  SELECT c.user_id INTO v_inviter_id
  FROM public.user_referral_codes c
  WHERE c.code = v_code;

  IF v_inviter_id IS NULL THEN
    RETURN jsonb_build_object('applied', false, 'reason', 'not_found');
  END IF;

  IF v_inviter_id = v_uid THEN
    RETURN jsonb_build_object('applied', false, 'reason', 'self_referral');
  END IF;

  INSERT INTO public.referral_claims (invite_id, inviter_id, invitee_id, source, reward_status)
  VALUES (NULL, v_inviter_id, v_uid, 'direct_link', 'pending_coin_launch')
  ON CONFLICT (invitee_id) DO NOTHING
  RETURNING id INTO v_claim_id;

  IF v_claim_id IS NULL THEN
    RETURN jsonb_build_object('applied', false, 'reason', 'already_claimed');
  END IF;

  RETURN jsonb_build_object('applied', true, 'claim_id', v_claim_id);
END;
$$;

REVOKE ALL ON FUNCTION public.claim_referral_code(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_referral_code(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_my_coin_summary()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_code text;
  v_wallet public.coin_wallets;
  v_rules public.coin_rules;
  v_ref_count integer;
BEGIN
  IF v_uid IS NULL OR NOT (SELECT account_private.app_access()) THEN
    RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.coin_wallets (user_id)
  VALUES (v_uid)
  ON CONFLICT (user_id) DO NOTHING;

  v_code := account_private.ensure_referral_code(v_uid);

  SELECT * INTO v_wallet FROM public.coin_wallets WHERE user_id = v_uid;
  SELECT * INTO v_rules FROM public.coin_rules WHERE id = true;
  SELECT count(*)::int INTO v_ref_count
  FROM public.referral_claims
  WHERE inviter_id = v_uid AND reward_status = 'credited';

  RETURN jsonb_build_object(
    'balance', coalesce(v_wallet.balance, 0),
    'lifetime_earned', coalesce(v_wallet.lifetime_earned, 0),
    'lifetime_spent', coalesce(v_wallet.lifetime_spent, 0),
    'referral_code', v_code,
    'referral_count', coalesce(v_ref_count, 0),
    'is_admin', public.is_admin(),
    'rules', jsonb_build_object(
      'signup_bonus', v_rules.signup_bonus,
      'purchase_reward', v_rules.purchase_reward,
      'referral_reward', v_rules.referral_reward,
      'max_redeem_per_order', v_rules.max_redeem_per_order,
      'min_order_subtotal_for_redeem', v_rules.min_order_subtotal_for_redeem,
      'coin_value_bdt', v_rules.coin_value_bdt
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_coin_summary() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_coin_summary() TO authenticated;
