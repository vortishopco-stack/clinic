-- =============================================================
-- Migration: Add Appointment Booking System
-- =============================================================
-- Adds two tables:
--   1. public.clinics — multi-clinic support (name, working hours,
--      slot duration, visibility, sort order)
--   2. public.appointments — patient bookings (clinic, service,
--      date, time, status, points awarded)
--
-- RLS policies:
--   - clinics: public read (visible ones), admin manage
--   - appointments: patients read/manage their own; admin/employee
--     read/manage all
--
-- Includes an RPC `complete_appointment` that atomically marks an
-- appointment as completed and awards points to the patient based
-- on the service price × points_per_currency setting.
--
-- Safe to re-run (uses IF NOT EXISTS / DO $$ EXCEPTION blocks).
-- =============================================================

-- ---------------------------------------------------------------
-- 1. CLINICS TABLE
-- ---------------------------------------------------------------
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

CREATE INDEX IF NOT EXISTS idx_clinics_visible ON public.clinics(visible);
CREATE INDEX IF NOT EXISTS idx_clinics_sort ON public.clinics(sort_order);

-- ---------------------------------------------------------------
-- 2. APPOINTMENTS TABLE
-- ---------------------------------------------------------------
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

CREATE INDEX IF NOT EXISTS idx_appointments_customer ON public.appointments(customer_id);
CREATE INDEX IF NOT EXISTS idx_appointments_clinic_date ON public.appointments(clinic_id, appointment_date);
CREATE INDEX IF NOT EXISTS idx_appointments_status ON public.appointments(status);
-- Prevent double-booking the same clinic+date+time slot
CREATE UNIQUE INDEX IF NOT EXISTS idx_appointments_clinic_slot
  ON public.appointments(clinic_id, appointment_date, appointment_time)
  WHERE status IN ('pending', 'confirmed');

-- ---------------------------------------------------------------
-- 3. ROW LEVEL SECURITY
-- ---------------------------------------------------------------
ALTER TABLE public.clinics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

-- clinics: public can read visible clinics, admin can manage all
DO $$ BEGIN
  CREATE POLICY "Public read visible clinics"
    ON public.clinics FOR SELECT
    USING (visible = true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Admins can read all clinics"
    ON public.clinics FOR SELECT
    USING (public.is_admin());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Admins can insert clinics"
    ON public.clinics FOR INSERT
    WITH CHECK (public.is_admin());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Admins can update clinics"
    ON public.clinics FOR UPDATE
    USING (public.is_admin());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Admins can delete clinics"
    ON public.clinics FOR DELETE
    USING (public.is_admin());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- appointments: patients can read + create + cancel their own;
-- admin/employee can read + update all
DO $$ BEGIN
  CREATE POLICY "Users read own appointments"
    ON public.appointments FOR SELECT
    USING (customer_id = auth.uid());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Admins read all appointments"
    ON public.appointments FOR SELECT
    USING (public.is_admin_or_employee());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Users create own appointments"
    ON public.appointments FOR INSERT
    WITH CHECK (customer_id = auth.uid());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Users update own appointments"
    ON public.appointments FOR UPDATE
    USING (customer_id = auth.uid());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Admins update all appointments"
    ON public.appointments FOR UPDATE
    USING (public.is_admin_or_employee());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------------------------------------------------------------
-- 4. RPC: complete_appointment(p_appointment_id)
--    Atomically marks an appointment as completed and awards
--    points to the patient based on the service price ×
--    points_per_currency setting. Returns the new balance.
--    Admin/employee only ( SECURITY DEFINER + is_admin_or_employee check).
-- ---------------------------------------------------------------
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

  -- Award points to the customer
  IF v_points_to_award > 0 THEN
    UPDATE public.customers
    SET points = points + v_points_to_award,
        total_visits = total_visits + 1,
        updated_at = NOW()
    WHERE id = v_appointment.customer_id;
  ELSE
    -- Still count as a visit even if no points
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

-- ---------------------------------------------------------------
-- 5. SEED: 2 demo clinics
-- ---------------------------------------------------------------
INSERT INTO public.clinics (name, name_en, name_ar, address, phone, working_hours, slot_duration_minutes, visible, sort_order)
VALUES
  ('Main Branch', 'Main Branch', 'الفرع الرئيسي', '123 Health Street, Amman', '+962 6 555 0100',
   '{"sun":"09:00-17:00","mon":"09:00-17:00","tue":"09:00-17:00","wed":"09:00-17:00","thu":"09:00-17:00"}'::jsonb,
   30, true, 0),
  ('North Branch', 'North Branch', 'الفرع الشمالي', '45 Garden Road, Amman', '+962 6 555 0200',
   '{"sun":"10:00-18:00","mon":"10:00-18:00","tue":"10:00-18:00","wed":"10:00-18:00","sat":"10:00-14:00"}'::jsonb,
   30, true, 1)
ON CONFLICT DO NOTHING;

-- Done. The booking system is now ready:
--   - Admin manages clinics in Admin → Appointments → Clinics
--   - Admin manages all appointments in Admin → Appointments → Bookings
--   - Patients book in Patient → Appointments tab
--   - Patients earn points when admin marks their appointment completed
