-- =============================================
-- FlavorPoints - Supabase Database Schema
-- Run this in the Supabase SQL Editor
-- =============================================

-- =============================================
-- 1. TABLES
-- =============================================

-- Customers (extends auth.users)
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  points INTEGER DEFAULT 0,
  total_visits INTEGER DEFAULT 0,
  role TEXT DEFAULT 'customer' CHECK (role IN ('customer', 'employee', 'admin')),
  status TEXT DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Visits
CREATE TABLE IF NOT EXISTS public.visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  invoice_amount FLOAT NOT NULL,
  points_earned INTEGER NOT NULL,
  created_by UUID NOT NULL REFERENCES public.customers(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Menu Items
-- Bilingual columns (name_en/name_ar/description_en/description_ar) are the
-- source of truth for customer-facing display. The legacy `name` / `description`
-- columns are kept for backward compatibility and are mirrored from the *_en
-- values by the application layer.
CREATE TABLE IF NOT EXISTS public.menu_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  name_en TEXT DEFAULT '',
  name_ar TEXT DEFAULT '',
  description_en TEXT DEFAULT '',
  description_ar TEXT DEFAULT '',
  price FLOAT NOT NULL,
  category TEXT DEFAULT 'Main',
  image_url TEXT DEFAULT '',
  available BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Menu Categories (admin-managed category metadata: name, icon, color, sort order, visibility)
-- Each row's `name` matches the `category` text stored on menu_items.
-- `display_name` is the legacy customer-facing label (kept for backward compat).
-- `name_en` / `name_ar` are the bilingual customer-facing labels used by the
-- new i18n-aware customer view; if either is empty the app falls back to the
-- other language, then to `display_name`, then to `name`.
CREATE TABLE IF NOT EXISTS public.menu_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  name_en TEXT DEFAULT '',
  name_ar TEXT DEFAULT '',
  icon TEXT DEFAULT 'UtensilsCrossed',
  color TEXT DEFAULT 'from-amber-500/20 to-orange-500/20',
  sort_order INTEGER DEFAULT 0,
  visible BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Rewards
CREATE TABLE IF NOT EXISTS public.rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  name_en TEXT DEFAULT '',
  name_ar TEXT DEFAULT '',
  description_en TEXT DEFAULT '',
  description_ar TEXT DEFAULT '',
  points_cost INTEGER NOT NULL,
  image_url TEXT DEFAULT '',
  available BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Game History
CREATE TABLE IF NOT EXISTS public.game_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  game_type TEXT NOT NULL,
  entry_cost INTEGER NOT NULL,
  winnings INTEGER NOT NULL DEFAULT 0,
  -- 'started' = entry cost deducted, game in progress
  -- 'finished' = winnings added, game complete
  status TEXT DEFAULT 'finished' CHECK (status IN ('started', 'finished')),
  played_at TIMESTAMPTZ DEFAULT NOW(),
  finished_at TIMESTAMPTZ
);

-- App Settings
CREATE TABLE IF NOT EXISTS public.app_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT UNIQUE NOT NULL,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Missions
CREATE TABLE IF NOT EXISTS public.missions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  target INTEGER NOT NULL,
  progress INTEGER DEFAULT 0,
  completed BOOLEAN DEFAULT false,
  points INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Reward Redemptions
CREATE TABLE IF NOT EXISTS public.reward_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  reward_id UUID NOT NULL REFERENCES public.rewards(id) ON DELETE CASCADE,
  points_cost INTEGER NOT NULL,
  redeemed_at TIMESTAMPTZ DEFAULT NOW()
);

-- Daily Sign-Ins
CREATE TABLE IF NOT EXISTS public.daily_sign_ins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  sign_in_date DATE NOT NULL DEFAULT CURRENT_DATE,
  points_awarded INTEGER NOT NULL DEFAULT 5,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(customer_id, sign_in_date)
);

-- Clinics (multi-clinic support for appointment booking)
CREATE TABLE IF NOT EXISTS public.clinics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  name_en TEXT DEFAULT '',
  name_ar TEXT DEFAULT '',
  address TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  -- Working hours as JSON: {"sun":"09:00-17:00","mon":"09:00-17:00",...}
  -- Days: sun, mon, tue, wed, thu, fri, sat. Missing/null = closed.
  working_hours JSONB DEFAULT '{}'::jsonb,
  slot_duration_minutes INTEGER DEFAULT 30,
  visible BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Appointments (patient bookings)
CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  clinic_id UUID NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  service_id UUID REFERENCES public.menu_items(id) ON DELETE SET NULL,
  appointment_date DATE NOT NULL,
  appointment_time TIME NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending','confirmed','completed','cancelled','no_show')),
  points_awarded INTEGER DEFAULT 0,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- 2. INDEXES
-- =============================================
CREATE INDEX IF NOT EXISTS idx_customers_phone ON public.customers(phone);
CREATE INDEX IF NOT EXISTS idx_customers_role ON public.customers(role);
CREATE INDEX IF NOT EXISTS idx_customers_status ON public.customers(status);
CREATE INDEX IF NOT EXISTS idx_visits_customer ON public.visits(customer_id);
CREATE INDEX IF NOT EXISTS idx_game_history_customer ON public.game_history(customer_id);
CREATE INDEX IF NOT EXISTS idx_game_history_game_type ON public.game_history(game_type);
CREATE INDEX IF NOT EXISTS idx_missions_customer ON public.missions(customer_id);
CREATE INDEX IF NOT EXISTS idx_reward_redemptions_customer ON public.reward_redemptions(customer_id);
CREATE INDEX IF NOT EXISTS idx_daily_sign_ins_customer ON public.daily_sign_ins(customer_id);
CREATE INDEX IF NOT EXISTS idx_daily_sign_ins_date ON public.daily_sign_ins(sign_in_date);
CREATE INDEX IF NOT EXISTS idx_menu_categories_sort ON public.menu_categories(sort_order);
CREATE INDEX IF NOT EXISTS idx_menu_categories_visible ON public.menu_categories(visible);
CREATE INDEX IF NOT EXISTS idx_clinics_visible ON public.clinics(visible);
CREATE INDEX IF NOT EXISTS idx_clinics_sort ON public.clinics(sort_order);
CREATE INDEX IF NOT EXISTS idx_appointments_customer ON public.appointments(customer_id);
CREATE INDEX IF NOT EXISTS idx_appointments_clinic_date ON public.appointments(clinic_id, appointment_date);
CREATE INDEX IF NOT EXISTS idx_appointments_status ON public.appointments(status);
-- Prevent double-booking the same clinic+date+time slot
CREATE UNIQUE INDEX IF NOT EXISTS idx_appointments_clinic_slot
  ON public.appointments(clinic_id, appointment_date, appointment_time)
  WHERE status IN ('pending', 'confirmed');

-- =============================================
-- 3. HELPER FUNCTIONS (SECURITY DEFINER - bypasses RLS to avoid recursion)
-- =============================================
-- IMPORTANT: These must be created BEFORE RLS policies that reference them!

CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT role FROM public.customers WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (SELECT 1 FROM public.customers WHERE id = auth.uid() AND role = 'admin');
$$;

CREATE OR REPLACE FUNCTION public.is_employee()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (SELECT 1 FROM public.customers WHERE id = auth.uid() AND role = 'employee');
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_employee()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (SELECT 1 FROM public.customers WHERE id = auth.uid() AND role IN ('admin', 'employee'));
$$;

-- =============================================
-- 4. ROW LEVEL SECURITY (RLS)
-- =============================================
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_sign_ins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

-- ---------- Customers ----------
-- Users can read their own profile
CREATE POLICY "Users can read own profile"
  ON public.customers FOR SELECT
  USING (auth.uid() = id);

-- Users can update their own profile
CREATE POLICY "Users can update own profile"
  ON public.customers FOR UPDATE
  USING (auth.uid() = id);

-- Admins can read all customers (uses helper function to avoid recursion)
CREATE POLICY "Admins can read all customers"
  ON public.customers FOR SELECT
  USING (public.is_admin());

-- Employees can read all customers (uses helper function to avoid recursion)
CREATE POLICY "Employees can read all customers"
  ON public.customers FOR SELECT
  USING (public.is_employee());

-- Anyone can insert (for signup)
CREATE POLICY "Allow signup insert"
  ON public.customers FOR INSERT
  WITH CHECK (auth.uid() = id);

-- ---------- Visits ----------
-- Users can read their own visits
CREATE POLICY "Users can read own visits"
  ON public.visits FOR SELECT
  USING (customer_id = auth.uid());

-- Admins can read all visits
CREATE POLICY "Admins can read all visits"
  ON public.visits FOR SELECT
  USING (public.is_admin());

-- Employees can read all visits
CREATE POLICY "Employees can read all visits"
  ON public.visits FOR SELECT
  USING (public.is_employee());

-- Visits are created via RPC function (add_visit)

-- ---------- Menu Items ----------
-- Public read access
CREATE POLICY "Public read menu items"
  ON public.menu_items FOR SELECT
  USING (true);

-- Admins can manage menu items
CREATE POLICY "Admins can insert menu items"
  ON public.menu_items FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update menu items"
  ON public.menu_items FOR UPDATE
  USING (public.is_admin());

CREATE POLICY "Admins can delete menu items"
  ON public.menu_items FOR DELETE
  USING (public.is_admin());

-- ---------- Menu Categories ----------
-- Public read access (so anonymous menu-preview users can see categories too)
CREATE POLICY "Public read menu categories"
  ON public.menu_categories FOR SELECT
  USING (true);

-- Admins can manage menu categories
CREATE POLICY "Admins can insert menu categories"
  ON public.menu_categories FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update menu categories"
  ON public.menu_categories FOR UPDATE
  USING (public.is_admin());

CREATE POLICY "Admins can delete menu categories"
  ON public.menu_categories FOR DELETE
  USING (public.is_admin());

-- ---------- Clinics ----------
-- Public can read visible clinics; admin can read all + manage
CREATE POLICY "Public read visible clinics"
  ON public.clinics FOR SELECT
  USING (visible = true);

CREATE POLICY "Admins can read all clinics"
  ON public.clinics FOR SELECT
  USING (public.is_admin());

CREATE POLICY "Admins can insert clinics"
  ON public.clinics FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update clinics"
  ON public.clinics FOR UPDATE
  USING (public.is_admin());

CREATE POLICY "Admins can delete clinics"
  ON public.clinics FOR DELETE
  USING (public.is_admin());

-- ---------- Appointments ----------
-- Patients can read + create + cancel their own; admin/employee manage all
CREATE POLICY "Users read own appointments"
  ON public.appointments FOR SELECT
  USING (customer_id = auth.uid());

CREATE POLICY "Admins read all appointments"
  ON public.appointments FOR SELECT
  USING (public.is_admin_or_employee());

CREATE POLICY "Users create own appointments"
  ON public.appointments FOR INSERT
  WITH CHECK (customer_id = auth.uid());

CREATE POLICY "Users update own appointments"
  ON public.appointments FOR UPDATE
  USING (customer_id = auth.uid());

CREATE POLICY "Admins update all appointments"
  ON public.appointments FOR UPDATE
  USING (public.is_admin_or_employee());

-- ---------- Rewards ----------
-- Public read access
CREATE POLICY "Public read rewards"
  ON public.rewards FOR SELECT
  USING (true);

-- Admins can manage rewards
CREATE POLICY "Admins can insert rewards"
  ON public.rewards FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update rewards"
  ON public.rewards FOR UPDATE
  USING (public.is_admin());

CREATE POLICY "Admins can delete rewards"
  ON public.rewards FOR DELETE
  USING (public.is_admin());

-- ---------- Game History ----------
-- Users can read their own game history
CREATE POLICY "Users can read own game history"
  ON public.game_history FOR SELECT
  USING (customer_id = auth.uid());

-- Admins can read all game history
CREATE POLICY "Admins can read all game history"
  ON public.game_history FOR SELECT
  USING (public.is_admin());

-- Game history is created via RPC function (play_game)

-- ---------- App Settings ----------
-- Public read access
CREATE POLICY "Public read app settings"
  ON public.app_settings FOR SELECT
  USING (true);

-- Admins can manage settings
CREATE POLICY "Admins can insert app settings"
  ON public.app_settings FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update app settings"
  ON public.app_settings FOR UPDATE
  USING (public.is_admin());

-- ---------- Missions ----------
-- Users can read their own missions
CREATE POLICY "Users can read own missions"
  ON public.missions FOR SELECT
  USING (customer_id = auth.uid());

-- Admins can read all missions
CREATE POLICY "Admins can read all missions"
  ON public.missions FOR SELECT
  USING (public.is_admin());

-- Employees can read all missions
CREATE POLICY "Employees can read all missions"
  ON public.missions FOR SELECT
  USING (public.is_employee());

-- Admins can insert missions
CREATE POLICY "Admins can insert missions"
  ON public.missions FOR INSERT
  WITH CHECK (public.is_admin());

-- Admins can update missions
CREATE POLICY "Admins can update missions"
  ON public.missions FOR UPDATE
  USING (public.is_admin());

-- Admins can delete missions
CREATE POLICY "Admins can delete missions"
  ON public.missions FOR DELETE
  USING (public.is_admin());

-- Missions are managed via RPC functions

-- ---------- Reward Redemptions ----------
-- Users can read their own redemptions
CREATE POLICY "Users can read own redemptions"
  ON public.reward_redemptions FOR SELECT
  USING (customer_id = auth.uid());

-- Admins can read all redemptions
CREATE POLICY "Admins can read all redemptions"
  ON public.reward_redemptions FOR SELECT
  USING (public.is_admin());

-- Redemptions are created via RPC function (redeem_reward)

-- ---------- Daily Sign-Ins ----------
-- Users can read their own daily sign-ins
CREATE POLICY "Users can read own daily sign-ins"
  ON public.daily_sign_ins FOR SELECT
  USING (customer_id = auth.uid());

-- Admins can read all daily sign-ins
CREATE POLICY "Admins can read all daily sign-ins"
  ON public.daily_sign_ins FOR SELECT
  USING (public.is_admin());

-- Daily sign-ins are created via RPC function (claim_daily_sign_in)

-- =============================================
-- 5. POSTGRESQL FUNCTIONS (RPC)
-- =============================================

-- ADD VISIT: Employee adds a visit for a customer
CREATE OR REPLACE FUNCTION public.add_visit(
  p_customer_id UUID,
  p_invoice_amount FLOAT,
  p_created_by UUID
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_points_per_currency FLOAT;
  v_points_earned INT;
  v_new_points INT;
  v_visit_id UUID;
  v_mission RECORD;
  v_new_progress INT;
  v_total_spend FLOAT;
  v_mission_points INT;
BEGIN
  -- Get points per currency setting
  SELECT (value)::FLOAT INTO v_points_per_currency
  FROM public.app_settings WHERE key = 'points_per_currency';

  IF v_points_per_currency IS NULL THEN
    v_points_per_currency := 1;
  END IF;

  v_points_earned := FLOOR(p_invoice_amount * v_points_per_currency);

  -- Create visit
  INSERT INTO public.visits (id, customer_id, invoice_amount, points_earned, created_by)
  VALUES (gen_random_uuid(), p_customer_id, p_invoice_amount, v_points_earned, p_created_by)
  RETURNING id INTO v_visit_id;

  -- Update customer points and visits
  UPDATE public.customers
  SET points = points + v_points_earned,
      total_visits = total_visits + 1,
      updated_at = NOW()
  WHERE id = p_customer_id
  RETURNING points INTO v_new_points;

  -- Update missions
  FOR v_mission IN
    SELECT id, type, target, progress, points AS mission_points, completed
    FROM public.missions
    WHERE customer_id = p_customer_id AND completed = false
  LOOP
    v_new_progress := v_mission.progress;

    IF v_mission.type IN ('visit_5', 'visit_10') THEN
      SELECT total_visits INTO v_new_progress
      FROM public.customers WHERE id = p_customer_id;
    ELSIF v_mission.type = 'spend_200' THEN
      SELECT COALESCE(FLOOR(SUM(invoice_amount)), 0) INTO v_new_progress
      FROM public.visits WHERE customer_id = p_customer_id;
    END IF;

    IF v_new_progress >= v_mission.target THEN
      UPDATE public.missions SET progress = v_new_progress, completed = true, updated_at = NOW()
      WHERE id = v_mission.id;

      -- Award mission points
      v_mission_points := v_mission.mission_points;
      IF v_mission_points > 0 THEN
        UPDATE public.customers SET points = points + v_mission_points, updated_at = NOW()
        WHERE id = p_customer_id;
        v_new_points := v_new_points + v_mission_points;
      END IF;
    ELSE
      UPDATE public.missions SET progress = v_new_progress, updated_at = NOW()
      WHERE id = v_mission.id;
    END IF;
  END LOOP;

  RETURN json_build_object(
    'visit_id', v_visit_id,
    'points_earned', v_points_earned,
    'new_points_balance', v_new_points
  );
END;
$$;

-- PLAY GAME: Record a game play with entry cost and winnings
CREATE OR REPLACE FUNCTION public.play_game(
  p_customer_id UUID,
  p_game_type TEXT,
  p_winnings INT
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_entry_cost INT;
  v_cooldown_days INT;
  v_last_play TIMESTAMPTZ;
  v_cooldown_ms BIGINT;
  v_time_since BIGINT;
  v_remaining_hours INT;
  v_new_points INT;
  v_game_id UUID;
BEGIN
  -- Get game cost from settings
  SELECT (value)::INT INTO v_entry_cost
  FROM public.app_settings WHERE key = 'game_cost_' || p_game_type;
  IF v_entry_cost IS NULL THEN
    CASE p_game_type
      WHEN 'burger_catch' THEN v_entry_cost := 50;
      WHEN 'coffee_shooter' THEN v_entry_cost := 50;
      WHEN 'grand_wheel' THEN v_entry_cost := 100;
      WHEN 'shoot_target' THEN v_entry_cost := 60;
      WHEN 'lucky_scratch' THEN v_entry_cost := 40;
      ELSE v_entry_cost := 50;
    END CASE;
  END IF;

  -- Block hidden (disabled) games from being played
  IF EXISTS (
    SELECT 1 FROM public.app_settings
    WHERE key = 'game_enabled_' || p_game_type AND value = 'false'
  ) THEN
    RETURN json_build_object('error', 'This game is currently unavailable');
  END IF;

  -- Get cooldown from settings
  SELECT (value)::INT INTO v_cooldown_days
  FROM public.app_settings WHERE key = 'game_cooldown_' || p_game_type;
  IF v_cooldown_days IS NULL THEN
    CASE p_game_type
      WHEN 'burger_catch' THEN v_cooldown_days := 7;
      WHEN 'coffee_shooter' THEN v_cooldown_days := 7;
      WHEN 'grand_wheel' THEN v_cooldown_days := 30;
      WHEN 'shoot_target' THEN v_cooldown_days := 7;
      WHEN 'lucky_scratch' THEN v_cooldown_days := 3;
      ELSE v_cooldown_days := 7;
    END CASE;
  END IF;

  -- Check cooldown
  SELECT played_at INTO v_last_play
  FROM public.game_history
  WHERE customer_id = p_customer_id AND game_type = p_game_type
  ORDER BY played_at DESC LIMIT 1;

  IF v_last_play IS NOT NULL THEN
    v_cooldown_ms := v_cooldown_days * 24 * 60 * 60 * 1000;
    v_time_since := EXTRACT(EPOCH FROM (NOW() - v_last_play)) * 1000;
    IF v_time_since < v_cooldown_ms THEN
      v_remaining_hours := CEIL((v_cooldown_ms - v_time_since) / 3600000.0);
      RETURN json_build_object(
        'error', 'Cooldown active. Try again in ' || v_remaining_hours || ' hours',
        'cooldown_remaining', v_cooldown_ms - v_time_since
      );
    END IF;
  END IF;

  -- Check sufficient points
  IF NOT EXISTS (SELECT 1 FROM public.customers WHERE id = p_customer_id AND points >= v_entry_cost) THEN
    RETURN json_build_object('error', 'Insufficient points');
  END IF;

  -- Deduct entry cost
  UPDATE public.customers
  SET points = points - v_entry_cost, updated_at = NOW()
  WHERE id = p_customer_id;

  -- Record game
  INSERT INTO public.game_history (id, customer_id, game_type, entry_cost, winnings)
  VALUES (gen_random_uuid(), p_customer_id, p_game_type, v_entry_cost, p_winnings)
  RETURNING id INTO v_game_id;

  -- Add winnings
  IF p_winnings > 0 THEN
    UPDATE public.customers
    SET points = points + p_winnings, updated_at = NOW()
    WHERE id = p_customer_id;
  END IF;

  -- Get new balance
  SELECT points INTO v_new_points FROM public.customers WHERE id = p_customer_id;

  RETURN json_build_object(
    'game_id', v_game_id,
    'entry_cost', v_entry_cost,
    'winnings', p_winnings,
    'new_points_balance', v_new_points
  );
END;
$$;

-- REDEEM REWARD: Redeem a reward for a customer (STAFF ONLY - admin/employee)
CREATE OR REPLACE FUNCTION public.redeem_reward(
  p_customer_id UUID,
  p_reward_id UUID
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_reward_name TEXT;
  v_points_cost INT;
  v_customer_points INT;
  v_new_points INT;
  v_redemption_id UUID;
BEGIN
  -- Only admin or employee can redeem rewards (customers cannot redeem themselves)
  IF NOT public.is_admin_or_employee() THEN
    RETURN json_build_object('error', 'Only staff can redeem rewards. Please ask an employee.');
  END IF;

  -- Get reward details
  SELECT name, points_cost INTO v_reward_name, v_points_cost
  FROM public.rewards WHERE id = p_reward_id AND available = true;

  IF v_reward_name IS NULL THEN
    RETURN json_build_object('error', 'Reward not available');
  END IF;

  -- Check sufficient points
  SELECT points INTO v_customer_points
  FROM public.customers WHERE id = p_customer_id;

  IF v_customer_points < v_points_cost THEN
    RETURN json_build_object('error', 'Insufficient points');
  END IF;

  -- Deduct points
  UPDATE public.customers
  SET points = points - v_points_cost, updated_at = NOW()
  WHERE id = p_customer_id;

  -- Create redemption
  INSERT INTO public.reward_redemptions (id, customer_id, reward_id, points_cost)
  VALUES (gen_random_uuid(), p_customer_id, p_reward_id, v_points_cost)
  RETURNING id INTO v_redemption_id;

  -- Get new balance
  SELECT points INTO v_new_points FROM public.customers WHERE id = p_customer_id;

  RETURN json_build_object(
    'redemption_id', v_redemption_id,
    'new_points_balance', v_new_points,
    'reward_name', v_reward_name
  );
END;
$$;

-- START GAME: Deduct entry cost immediately when the user clicks "Start Game".
-- Checks cooldown + sufficient points, deducts entry cost, records a
-- game_history row with status='started' and winnings=0. Returns the
-- game_id (needed by finish_game) and the new points balance.
CREATE OR REPLACE FUNCTION public.start_game(
  p_customer_id UUID,
  p_game_type TEXT
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_entry_cost INT;
  v_cooldown_days INT;
  v_last_play TIMESTAMPTZ;
  v_cooldown_ms BIGINT;
  v_time_since BIGINT;
  v_remaining_hours INT;
  v_new_points INT;
  v_game_id UUID;
BEGIN
  -- Get game cost from settings
  SELECT (value)::INT INTO v_entry_cost
  FROM public.app_settings WHERE key = 'game_cost_' || p_game_type;
  IF v_entry_cost IS NULL THEN
    CASE p_game_type
      WHEN 'burger_catch' THEN v_entry_cost := 50;
      WHEN 'coffee_shooter' THEN v_entry_cost := 50;
      WHEN 'grand_wheel' THEN v_entry_cost := 100;
      WHEN 'shoot_target' THEN v_entry_cost := 60;
      WHEN 'lucky_scratch' THEN v_entry_cost := 40;
      ELSE v_entry_cost := 50;
    END CASE;
  END IF;

  -- Block hidden (disabled) games
  IF EXISTS (
    SELECT 1 FROM public.app_settings
    WHERE key = 'game_enabled_' || p_game_type AND value = 'false'
  ) THEN
    RETURN json_build_object('error', 'This game is currently unavailable');
  END IF;

  -- Get cooldown from settings
  SELECT (value)::INT INTO v_cooldown_days
  FROM public.app_settings WHERE key = 'game_cooldown_' || p_game_type;
  IF v_cooldown_days IS NULL THEN
    CASE p_game_type
      WHEN 'burger_catch' THEN v_cooldown_days := 7;
      WHEN 'coffee_shooter' THEN v_cooldown_days := 7;
      WHEN 'grand_wheel' THEN v_cooldown_days := 30;
      WHEN 'shoot_target' THEN v_cooldown_days := 7;
      WHEN 'lucky_scratch' THEN v_cooldown_days := 3;
      ELSE v_cooldown_days := 7;
    END CASE;
  END IF;

  -- Check cooldown (only consider 'finished' games for cooldown —
  -- an abandoned 'started' game shouldn't trigger cooldown)
  SELECT played_at INTO v_last_play
  FROM public.game_history
  WHERE customer_id = p_customer_id AND game_type = p_game_type AND status = 'finished'
  ORDER BY played_at DESC LIMIT 1;

  IF v_last_play IS NOT NULL THEN
    v_cooldown_ms := v_cooldown_days * 24 * 60 * 60 * 1000;
    v_time_since := EXTRACT(EPOCH FROM (NOW() - v_last_play)) * 1000;
    IF v_time_since < v_cooldown_ms THEN
      v_remaining_hours := CEIL((v_cooldown_ms - v_time_since) / 3600000.0);
      RETURN json_build_object(
        'error', 'Cooldown active. Try again in ' || v_remaining_hours || ' hours',
        'cooldown_remaining', v_cooldown_ms - v_time_since
      );
    END IF;
  END IF;

  -- Check sufficient points
  IF NOT EXISTS (SELECT 1 FROM public.customers WHERE id = p_customer_id AND points >= v_entry_cost) THEN
    RETURN json_build_object('error', 'Insufficient points');
  END IF;

  -- Deduct entry cost
  UPDATE public.customers
  SET points = points - v_entry_cost, updated_at = NOW()
  WHERE id = p_customer_id;

  -- Record game with status='started' (winnings not yet known)
  INSERT INTO public.game_history (id, customer_id, game_type, entry_cost, winnings, status)
  VALUES (gen_random_uuid(), p_customer_id, p_game_type, v_entry_cost, 0, 'started')
  RETURNING id INTO v_game_id;

  -- Get new balance
  SELECT points INTO v_new_points FROM public.customers WHERE id = p_customer_id;

  RETURN json_build_object(
    'game_id', v_game_id,
    'entry_cost', v_entry_cost,
    'new_points_balance', v_new_points
  );
END;
$$;

-- FINISH GAME: Add winnings when the game ends. Called automatically
-- (no button click needed). Looks up the 'started' game by id, adds
-- winnings, marks it as 'finished'. Idempotent — calling twice is safe
-- (second call returns "already finished" without double-adding).
CREATE OR REPLACE FUNCTION public.finish_game(
  p_game_id UUID,
  p_winnings INT
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_game RECORD;
  v_new_points INT;
BEGIN
  SELECT * INTO v_game FROM public.game_history WHERE id = p_game_id;
  IF v_game.id IS NULL THEN
    RETURN json_build_object('error', 'Game not found');
  END IF;

  -- Idempotent: if already finished, just return current balance
  IF v_game.status = 'finished' THEN
    SELECT points INTO v_new_points FROM public.customers WHERE id = v_game.customer_id;
    RETURN json_build_object(
      'success', TRUE,
      'already_finished', TRUE,
      'points_awarded', 0,
      'new_points_balance', v_new_points
    );
  END IF;

  -- Add winnings
  IF p_winnings > 0 THEN
    UPDATE public.customers
    SET points = points + p_winnings, updated_at = NOW()
    WHERE id = v_game.customer_id;
  END IF;

  -- Mark game as finished
  UPDATE public.game_history
  SET winnings = p_winnings,
      status = 'finished',
      finished_at = NOW()
  WHERE id = p_game_id;

  SELECT points INTO v_new_points FROM public.customers WHERE id = v_game.customer_id;

  RETURN json_build_object(
    'success', TRUE,
    'already_finished', FALSE,
    'points_awarded', p_winnings,
    'new_points_balance', v_new_points
  );
END;
$$;

-- CLAIM DAILY SIGN-IN: Award daily sign-in points
CREATE OR REPLACE FUNCTION public.claim_daily_sign_in(
  p_customer_id UUID
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_points_awarded INT;
  v_new_points INT;
  v_sign_in_id UUID;
  v_streak INT;
  v_already_claimed BOOLEAN;
BEGIN
  -- Get points amount from settings (default 5)
  SELECT (value)::INT INTO v_points_awarded
  FROM public.app_settings WHERE key = 'daily_sign_in_points';
  IF v_points_awarded IS NULL THEN
    v_points_awarded := 5;
  END IF;

  -- Check if already claimed today
  SELECT EXISTS (
    SELECT 1 FROM public.daily_sign_ins
    WHERE customer_id = p_customer_id AND sign_in_date = CURRENT_DATE
  ) INTO v_already_claimed;

  IF v_already_claimed THEN
    RETURN json_build_object('error', 'Already claimed today');
  END IF;

  -- Calculate streak (consecutive days)
  SELECT COUNT(*) INTO v_streak
  FROM public.daily_sign_ins
  WHERE customer_id = p_customer_id
    AND sign_in_date >= CURRENT_DATE - INTERVAL '6 days'
    AND sign_in_date < CURRENT_DATE;

  -- Insert sign-in record
  INSERT INTO public.daily_sign_ins (id, customer_id, sign_in_date, points_awarded)
  VALUES (gen_random_uuid(), p_customer_id, CURRENT_DATE, v_points_awarded)
  RETURNING id INTO v_sign_in_id;

  -- Award points
  UPDATE public.customers
  SET points = points + v_points_awarded, updated_at = NOW()
  WHERE id = p_customer_id;

  -- Get new balance
  SELECT points INTO v_new_points FROM public.customers WHERE id = p_customer_id;

  RETURN json_build_object(
    'sign_in_id', v_sign_in_id,
    'points_awarded', v_points_awarded,
    'new_points_balance', v_new_points,
    'streak', v_streak + 1
  );
END;
$$;

-- Approve or reject a pending customer signup (staff/admin only)
-- SECURITY DEFINER bypasses RLS so staff can update ANOTHER user's status row.
CREATE OR REPLACE FUNCTION public.set_customer_status(
  p_customer_id UUID,
  p_status TEXT
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old_status TEXT;
BEGIN
  -- Only staff/admin can call this
  IF NOT public.is_admin_or_employee() THEN
    RETURN json_build_object('success', false, 'error', 'Only staff can approve or reject signups');
  END IF;

  -- Validate status
  IF p_status NOT IN ('approved', 'rejected', 'pending') THEN
    RETURN json_build_object('success', false, 'error', 'Invalid status');
  END IF;

  SELECT status INTO v_old_status FROM public.customers WHERE id = p_customer_id;
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Customer not found');
  END IF;

  UPDATE public.customers
  SET status = p_status, updated_at = NOW()
  WHERE id = p_customer_id;

  RETURN json_build_object(
    'success', true,
    'customer_id', p_customer_id,
    'old_status', v_old_status,
    'new_status', p_status
  );
END;
$$;

-- COMPLETE APPOINTMENT: Mark an appointment as completed and award
-- points to the patient based on the service price × points_per_currency.
-- Admin/employee only (SECURITY DEFINER + is_admin_or_employee check).
CREATE OR REPLACE FUNCTION public.complete_appointment(
  p_appointment_id UUID
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_appointment RECORD;
  v_service_price FLOAT;
  v_points_per_currency FLOAT;
  v_points_to_award INT;
  v_new_points INT;
BEGIN
  IF NOT public.is_admin_or_employee() THEN
    RETURN json_build_object('error', 'Only staff can complete appointments.');
  END IF;

  SELECT * INTO v_appointment FROM public.appointments WHERE id = p_appointment_id;
  IF v_appointment.id IS NULL THEN
    RETURN json_build_object('error', 'Appointment not found');
  END IF;

  IF v_appointment.status = 'completed' THEN
    RETURN json_build_object('error', 'Appointment already completed');
  END IF;
  IF v_appointment.status = 'cancelled' THEN
    RETURN json_build_object('error', 'Cannot complete a cancelled appointment');
  END IF;

  -- Get service price (may be NULL if no service linked)
  v_service_price := 0;
  IF v_appointment.service_id IS NOT NULL THEN
    SELECT price INTO v_service_price FROM public.menu_items WHERE id = v_appointment.service_id;
  END IF;

  -- Get points_per_currency setting (default 1)
  v_points_per_currency := 1;
  BEGIN
    SELECT (value)::FLOAT INTO v_points_per_currency
    FROM public.app_settings WHERE key = 'points_per_currency';
  EXCEPTION WHEN OTHERS THEN
    v_points_per_currency := 1;
  END;
  IF v_points_per_currency IS NULL THEN v_points_per_currency := 1; END IF;

  v_points_to_award := FLOOR(v_service_price * v_points_per_currency);

  -- Update appointment status + record points awarded
  UPDATE public.appointments
  SET status = 'completed',
      points_awarded = v_points_to_award,
      updated_at = NOW()
  WHERE id = p_appointment_id;

  -- Award points to the customer + count as a visit
  IF v_points_to_award > 0 THEN
    UPDATE public.customers
    SET points = points + v_points_to_award,
        total_visits = total_visits + 1,
        updated_at = NOW()
    WHERE id = v_appointment.customer_id;
  ELSE
    UPDATE public.customers
    SET total_visits = total_visits + 1,
        updated_at = NOW()
    WHERE id = v_appointment.customer_id;
  END IF;

  SELECT points INTO v_new_points FROM public.customers WHERE id = v_appointment.customer_id;

  RETURN json_build_object(
    'success', TRUE,
    'appointment_id', p_appointment_id,
    'points_awarded', v_points_to_award,
    'new_points_balance', v_new_points
  );
END;
$$;

-- GET AUTH EMAIL BY PHONE: Safely look up a customer's auth email by
-- phone number. SECURITY DEFINER bypasses RLS so unauthenticated users
-- can resolve their email before login. Only returns the email field —
-- no other profile data is exposed.
CREATE OR REPLACE FUNCTION public.get_auth_email_by_phone(p_phone TEXT)
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT email FROM public.customers WHERE phone = p_phone LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_auth_email_by_phone(TEXT) TO anon, authenticated;

-- =============================================
-- 6. SEED DATA
-- =============================================

-- App Settings
INSERT INTO public.app_settings (key, value) VALUES
  ('points_per_currency', '1'),
  ('game_cost_burger_catch', '50'),
  ('game_cost_coffee_shooter', '50'),
  ('game_cost_grand_wheel', '100'),
  ('game_cost_shoot_target', '60'),
  ('game_cost_lucky_scratch', '40'),
  ('game_cooldown_burger_catch', '7'),
  ('game_cooldown_coffee_shooter', '7'),
  ('game_cooldown_grand_wheel', '30'),
  ('game_cooldown_shoot_target', '7'),
  ('game_cooldown_lucky_scratch', '3'),
  ('game_enabled_burger_catch', 'true'),
  ('game_enabled_coffee_shooter', 'true'),
  ('game_enabled_grand_wheel', 'true'),
  ('game_enabled_shoot_target', 'true'),
  ('game_enabled_lucky_scratch', 'true'),
  ('mission_target_visit_5', '5'),
  ('mission_target_visit_10', '10'),
  ('mission_target_spend_200', '200'),
  ('daily_sign_in_points', '5'),
  -- Game prize configuration (admin-editable JSON).
  -- These mirror the hardcoded defaults in src/lib/api.ts so the admin
  -- sees pre-populated values when they first open the Game Prize
  -- Configuration card. The games fetch these on mount and fall back
  -- to the same defaults if the rows are missing.
  ('game_config_grand_wheel', '[{"label":"0","value":0,"color":"#374151"},{"label":"20","value":20,"color":"#7c3aed"},{"label":"50","value":50,"color":"#a855f7"},{"label":"0","value":0,"color":"#1f2937"},{"label":"100","value":100,"color":"#ec4899"},{"label":"10","value":10,"color":"#8b5cf6"},{"label":"0","value":0,"color":"#374151"},{"label":"30","value":30,"color":"#6366f1"},{"label":"200","value":200,"color":"#f59e0b"},{"label":"0","value":0,"color":"#1f2937"},{"label":"75","value":75,"color":"#c084fc"},{"label":"5","value":5,"color":"#7c3aed"}]'),
  ('game_config_lucky_scratch', '[{"emoji":"🏆","label":"Jackpot!","value":300,"weight":3},{"emoji":"🎉","label":"Big Win!","value":100,"weight":10},{"emoji":"💉","label":"Free Shot!","value":50,"weight":20},{"emoji":"💊","label":"Small Bonus!","value":20,"weight":30},{"emoji":"😊","label":"Try Again","value":0,"weight":37}]')
ON CONFLICT (key) DO NOTHING;

-- Service Categories (admin-managed; customer MenuView reads these to render the filter bar + icons)
INSERT INTO public.menu_categories (name, display_name, name_en, name_ar, icon, color, sort_order, visible) VALUES
  ('General',    'General',    'General Practice',  'طب عام',      'UtensilsCrossed', 'from-amber-500/20 to-orange-500/20',  0, true),
  ('Dental',     'Dental',     'Dental',            'أسنان',       'Beef',            'from-amber-500/20 to-orange-500/20',  1, true),
  ('Pediatrics', 'Pediatrics', 'Pediatrics',        'أطفال',       'Coffee',          'from-amber-700/20 to-yellow-600/20', 2, true),
  ('Lab Tests',  'Lab Tests',  'Lab Tests',         'تحاليل',      'Salad',           'from-green-500/20 to-emerald-500/20', 3, true),
  ('Dermatology','Dermatology','Dermatology',       'جلدية',       'Flame',           'from-orange-500/20 to-red-500/20',    4, true),
  ('Pharmacy',   'Pharmacy',   'Pharmacy',          'صيدلية',      'Cake',            'from-pink-500/20 to-rose-500/20',     5, true)
ON CONFLICT (name) DO NOTHING;

-- Service Items (clinic services)
INSERT INTO public.menu_items (name, description, name_en, name_ar, description_en, description_ar, price, category) VALUES
  ('General Consultation', 'Comprehensive general health consultation with a licensed physician',
   'General Consultation', 'استشارة عامة',
   'Comprehensive general health consultation with a licensed physician',
   'استشارة صحية عامة شاملة مع طبيب مُرخص',
   25.00, 'General'),
  ('Follow-up Visit', 'Follow-up consultation to review progress and adjust treatment',
   'Follow-up Visit', 'زيارة متابعة',
   'Follow-up consultation to review progress and adjust treatment',
   'استشارة متابعة لمراجعة التقدم وضبط العلاج',
   15.00, 'General'),
  ('Health Check-up', 'Routine health check-up including vital signs and basic screening',
   'Health Check-up', 'فحص صحي دوري',
   'Routine health check-up including vital signs and basic screening',
   'فحص صحي دوري يشمل العلامات الحيوية والفحص الأساسي',
   35.00, 'General'),
  ('Blood Pressure Check', 'Quick blood pressure measurement and review',
   'Blood Pressure Check', 'فحص ضغط الدم',
   'Quick blood pressure measurement and review',
   'قياس سريع لضغط الدم والمراجعة',
   8.00, 'General'),
  ('Dental Check-up', 'Comprehensive dental examination and oral health assessment',
   'Dental Check-up', 'فحص أسنان',
   'Comprehensive dental examination and oral health assessment',
   'فحص أسنان شامل وتقييم صحة الفم',
   20.00, 'Dental'),
  ('Dental Cleaning', 'Professional teeth cleaning and polishing',
   'Dental Cleaning', 'تنظيف الأسنان',
   'Professional teeth cleaning and polishing',
   'تنظيف وتلميع الأسنان الاحترافي',
   30.00, 'Dental'),
  ('Tooth Filling', 'Dental filling for cavities using composite material',
   'Tooth Filling', 'حشو أسنان',
   'Dental filling for cavities using composite material',
   'حشو أسنان للتسوس باستخدام مادة مركبة',
   45.00, 'Dental'),
  ('Child Consultation', 'Pediatric consultation for children health concerns',
   'Child Consultation', 'استشارة أطفال',
   'Pediatric consultation for children health concerns',
   'استشارة أطفال للمخاوف الصحية لدى الأطفال',
   28.00, 'Pediatrics'),
  ('Vaccination', 'Childhood and adult vaccination services',
   'Vaccination', 'تطعيم',
   'Childhood and adult vaccination services',
   'خدمات التطعيم للأطفال والبالغين',
   18.00, 'Pediatrics'),
  ('Growth Monitoring', 'Child growth and development monitoring check-up',
   'Growth Monitoring', 'متابعة النمو',
   'Child growth and development monitoring check-up',
   'فحص متابعة نمو وتطور الطفل',
   22.00, 'Pediatrics'),
  ('Blood Test', 'Complete blood count and basic panel testing',
   'Blood Test', 'تحليل دم',
   'Complete blood count and basic panel testing',
   'صورة دم كاملة وفحص لوحة أساسية',
   15.00, 'Lab Tests'),
  ('Urine Analysis', 'Routine urine analysis and screening',
   'Urine Analysis', 'تحليل بول',
   'Routine urine analysis and screening',
   'تحليل بول روتيني وفحص مسحي',
   10.00, 'Lab Tests'),
  ('Lipid Panel', 'Cholesterol and lipid profile blood test',
   'Lipid Panel', 'لوحة الدهون',
   'Cholesterol and lipid profile blood test',
   'فحص الكوليسترول وملف الدهون في الدم',
   20.00, 'Lab Tests'),
  ('Diabetes Screening', 'Blood glucose and HbA1c diabetes screening',
   'Diabetes Screening', 'فحص السكري',
   'Blood glucose and HbA1c diabetes screening',
   'فحص جلوكوز الدم والهيموجلوبين التراكمي للسكري',
   18.00, 'Lab Tests'),
  ('Skin Consultation', 'Dermatology consultation for skin conditions',
   'Skin Consultation', 'استشارة جلدية',
   'Dermatology consultation for skin conditions',
   'استشارة جلدية لحالات البشرة',
   30.00, 'Dermatology'),
  ('Acne Treatment', 'Acne diagnosis and treatment plan',
   'Acne Treatment', 'علاج حب الشباب',
   'Acne diagnosis and treatment plan',
   'تشخيص وعلاج حب الشباب',
   40.00, 'Dermatology')
ON CONFLICT DO NOTHING;

-- =============================================
-- 7. STORAGE BUCKETS & POLICIES
-- =============================================

-- Create the menu-images storage bucket automatically (public bucket).
-- This runs inside the SQL editor and creates the bucket via storage.buckets.
-- If you prefer, you can also create it via Dashboard → Storage → New bucket.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'menu-images',
  'menu-images',
  true,
  5242880,  -- 5 MB file size limit
  ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

-- RLS policies for the menu-images bucket:

-- Allow public read access to menu images
CREATE POLICY "Public read menu images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'menu-images');

-- Allow admins to upload menu images
CREATE POLICY "Admins can upload menu images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'menu-images' AND public.is_admin());

-- Allow admins to update menu images
CREATE POLICY "Admins can update menu images"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'menu-images' AND public.is_admin());

-- Allow admins to delete menu images
CREATE POLICY "Admins can delete menu images"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'menu-images' AND public.is_admin());

-- =============================================
-- 8. CLINICS SEED DATA
-- =============================================
INSERT INTO public.clinics (name, name_en, name_ar, address, phone, working_hours, slot_duration_minutes, visible, sort_order)
VALUES
  ('Main Branch', 'Main Branch', 'الفرع الرئيسي', '123 Health Street, Amman', '+962 6 555 0100',
   '{"sun":"09:00-17:00","mon":"09:00-17:00","tue":"09:00-17:00","wed":"09:00-17:00","thu":"09:00-17:00"}'::jsonb,
   30, true, 0),
  ('North Branch', 'North Branch', 'الفرع الشمالي', '45 Garden Road, Amman', '+962 6 555 0200',
   '{"sun":"10:00-18:00","mon":"10:00-18:00","tue":"10:00-18:00","wed":"10:00-18:00","sat":"10:00-14:00"}'::jsonb,
   30, true, 1)
ON CONFLICT DO NOTHING;

-- Rewards (clinic-appropriate)
INSERT INTO public.rewards (name, description, name_en, name_ar, description_en, description_ar, points_cost) VALUES
  ('Free Follow-up',           'Enjoy a free follow-up consultation on us!',
   'Free Follow-up',           'متابعة مجانية',
   'Enjoy a free follow-up consultation on us!',
   'استمتع بزيارة متابعة مجانية منّا!',
   100),
  ('Free Blood Pressure Check','A complimentary blood pressure check',
   'Free Blood Pressure Check','فحص ضغط دم مجاني',
   'A complimentary blood pressure check',
   'فحص ضغط دم مجاني على حسابنا',
   150),
  ('Free Blood Test',          'Complimentary basic blood test',
   'Free Blood Test',          'تحليل دم مجاني',
   'Complimentary basic blood test',
   'تحليل دم أساسي مجاني',
   200),
  ('5 JOD Off Your Visit',     'Get 5 JOD discount on any visit',
   '5 JOD Off Your Visit',     'خصم 5 د.أ على زيارتك',
   'Get 5 JOD discount on any visit',
   'احصل على خصم 5 د.أ على أي زيارة',
   250),
  ('Free Dental Cleaning',     'Professional dental cleaning on the house',
   'Free Dental Cleaning',     'تنظيف أسنان مجاني',
   'Professional dental cleaning on the house',
   'تنظيف أسنان احترافي على حسابنا',
   350),
  ('Free General Consultation','Our signature general consultation for free',
   'Free General Consultation','استشارة عامة مجانية',
   'Our signature general consultation for free',
   'استشارتنا العامة المميزة مجاناً',
   500),
  ('Free Vaccination',         'Choose any vaccination from our clinic',
   'Free Vaccination',         'تطعيم مجاني',
   'Choose any vaccination from our clinic',
   'اختر أي تطعيم من عيادتنا',
   300),
  ('Priority Booking',         'Get priority appointment booking for a month',
   'Priority Booking',         'حجز أولوية',
   'Get priority appointment booking for a month',
   'احصل على حجز موعد بأولوية لمدة شهر',
   180),
  ('10 JOD Off Your Visit',    'Get 10 JOD discount on any visit',
   '10 JOD Off Your Visit',    'خصم 10 د.أ على زيارتك',
   'Get 10 JOD discount on any visit',
   'احصل على خصم 10 د.أ على أي زيارة',
   500),
  ('VIP Health Package',       'Priority booking + free health check-up',
   'VIP Health Package',       'باقة صحة VIP',
   'Priority booking + free health check-up',
   'حجز أولوية + فحص صحي مجاني',
   1000)
ON CONFLICT DO NOTHING;
