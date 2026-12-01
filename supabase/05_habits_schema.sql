-- ============================================================================
-- CycleCare - Módulo 2: Hábitos Diarios (daily_habits_records)
-- Ejecutar en Supabase Dashboard -> SQL Editor -> New query
-- Seguridad: RLS estricto y forzado, cifrado AES-256-GCM en servidor,
-- bloqueo de manipulación de campos y privilegios mínimos por columna.
-- ============================================================================

-- 1. Asegurar pgcrypto y función de hash de propietario (idempotente)
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE OR REPLACE FUNCTION public.get_cyclecare_owner_hash()
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_headers_raw TEXT;
  v_headers     JSONB;
  v_token       TEXT;
BEGIN
  v_headers_raw := current_setting('request.headers', true);
  IF v_headers_raw IS NULL OR v_headers_raw = '' THEN
    RETURN NULL;
  END IF;

  v_headers := v_headers_raw::jsonb;
  v_token := NULLIF(BTRIM(v_headers ->> 'x-owner-token'), '');

  IF v_token IS NULL OR LENGTH(v_token) < 16 THEN
    RETURN NULL;
  END IF;

  RETURN encode(digest(v_token, 'sha256'), 'hex');
END;
$$;

REVOKE ALL ON FUNCTION public.get_cyclecare_owner_hash() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_cyclecare_owner_hash() TO anon, authenticated;

-- 2. Tabla principal del Módulo de Hábitos
CREATE TABLE IF NOT EXISTS public.daily_habits_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  owner_token_hash TEXT NOT NULL,
  habit_date DATE NOT NULL,

  -- Métricas numéricas / categóricas validadas por CHECK constraints
  sleep_hours NUMERIC(4, 2) NOT NULL DEFAULT 7.50
    CHECK (sleep_hours >= 0 AND sleep_hours <= 24),
  sleep_quality SMALLINT NOT NULL DEFAULT 4
    CHECK (sleep_quality >= 1 AND sleep_quality <= 5),
  bed_time TEXT NULL
    CHECK (bed_time IS NULL OR bed_time ~ '^\d{2}:\d{2}$'),
  wake_time TEXT NULL
    CHECK (wake_time IS NULL OR wake_time ~ '^\d{2}:\d{2}$'),
  activity_level TEXT NOT NULL DEFAULT 'moderate'
    CHECK (activity_level IN ('sedentary', 'light', 'moderate', 'intense')),
  water_liters NUMERIC(4, 2) NULL
    CHECK (water_liters IS NULL OR (water_liters >= 0 AND water_liters <= 15)),
  water_glasses SMALLINT NULL
    CHECK (water_glasses IS NULL OR (water_glasses >= 0 AND water_glasses <= 60)),

  -- Métricas Horus Sleep System
  sleep_score SMALLINT NULL
    CHECK (sleep_score IS NULL OR (sleep_score >= 0 AND sleep_score <= 100)),
  night_awakenings SMALLINT NULL
    CHECK (night_awakenings IS NULL OR (night_awakenings >= 0 AND night_awakenings <= 30)),
  deep_sleep_minutes SMALLINT NULL
    CHECK (deep_sleep_minutes IS NULL OR (deep_sleep_minutes >= 0 AND deep_sleep_minutes <= 1440)),
  rem_sleep_minutes SMALLINT NULL
    CHECK (rem_sleep_minutes IS NULL OR (rem_sleep_minutes >= 0 AND rem_sleep_minutes <= 1440)),

  -- Datos sensibles ENCRIPTADOS en servidor con AES-256-GCM (v1:iv:tag:ciphertext)
  -- Incluye comidas, antojos, notas, ejercicios, micro-hábitos, descanso y compensación
  meals_encrypted TEXT NULL
    CHECK (meals_encrypted IS NULL OR meals_encrypted ~ '^v1:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+$'),
  cravings_encrypted TEXT NULL
    CHECK (cravings_encrypted IS NULL OR cravings_encrypted ~ '^v1:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+$'),
  activity_details_encrypted TEXT NULL
    CHECK (activity_details_encrypted IS NULL OR activity_details_encrypted ~ '^v1:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+$'),
  sleep_details_encrypted TEXT NULL
    CHECK (sleep_details_encrypted IS NULL OR sleep_details_encrypted ~ '^v1:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+$'),
  feast_compensation_encrypted TEXT NULL
    CHECK (feast_compensation_encrypted IS NULL OR feast_compensation_encrypted ~ '^v1:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+$'),

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_habits_owner_date UNIQUE (owner_token_hash, habit_date)
);

CREATE INDEX IF NOT EXISTS idx_habits_owner_date
  ON public.daily_habits_records (owner_token_hash, habit_date DESC);

CREATE INDEX IF NOT EXISTS idx_habits_user_date
  ON public.daily_habits_records (user_id, habit_date DESC)
  WHERE user_id IS NOT NULL;

-- 3. Trigger para bloquear manipulación de campos inmutables en INSERT / UPDATE
CREATE OR REPLACE FUNCTION public.guard_daily_habits_records()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_owner_hash TEXT;
BEGIN
  v_owner_hash := public.get_cyclecare_owner_hash();

  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NULL AND v_owner_hash IS NULL THEN
      RAISE EXCEPTION 'Acceso denegado: falta credencial de propietario válida';
    END IF;

    NEW.id := gen_random_uuid();
    NEW.user_id := auth.uid();
    NEW.owner_token_hash := COALESCE(v_owner_hash, 'uid:' || auth.uid()::text);
    NEW.created_at := NOW();
    NEW.updated_at := NOW();
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.id IS DISTINCT FROM OLD.id THEN
      RAISE EXCEPTION 'Operación bloqueada: el campo id es inmutable';
    END IF;
    IF NEW.owner_token_hash IS DISTINCT FROM OLD.owner_token_hash THEN
      RAISE EXCEPTION 'Operación bloqueada: no se puede reasignar owner_token_hash';
    END IF;
    IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'Operación bloqueada: no se puede reasignar user_id';
    END IF;
    IF NEW.habit_date IS DISTINCT FROM OLD.habit_date THEN
      RAISE EXCEPTION 'Operación bloqueada: no se puede alterar habit_date';
    END IF;
    IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Operación bloqueada: created_at es inmutable';
    END IF;

    NEW.updated_at := NOW();
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_daily_habits_records ON public.daily_habits_records;
CREATE TRIGGER trg_guard_daily_habits_records
  BEFORE INSERT OR UPDATE ON public.daily_habits_records
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_daily_habits_records();

-- 4. Trigger BEFORE DELETE para validar propietario
CREATE OR REPLACE FUNCTION public.guard_daily_habits_records_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_owner_hash TEXT;
BEGIN
  -- Permitir borrado directo al administrador desde Supabase Dashboard (Table Editor / SQL Editor)
  IF (
    session_user IN ('postgres', 'supabase_admin')
    AND COALESCE(NULLIF(current_setting('role', true), ''), 'none') NOT IN ('anon', 'authenticated')
  ) OR COALESCE(auth.role(), '') = 'service_role' THEN
    RETURN OLD;
  END IF;

  v_owner_hash := public.get_cyclecare_owner_hash();

  IF auth.uid() IS NULL AND v_owner_hash IS NULL THEN
    RAISE EXCEPTION 'Operación de borrado bloqueada: falta credencial de propietario válida';
  END IF;

  IF NOT (
    (auth.uid() IS NOT NULL AND OLD.user_id = auth.uid())
    OR
    (v_owner_hash IS NOT NULL AND OLD.owner_token_hash = v_owner_hash)
  ) THEN
    RAISE EXCEPTION 'Operación bloqueada: no tienes permiso para eliminar este hábito';
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_daily_habits_records_delete ON public.daily_habits_records;
CREATE TRIGGER trg_guard_daily_habits_records_delete
  BEFORE DELETE ON public.daily_habits_records
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_daily_habits_records_delete();

-- 5. Privilegios mínimos por columna
REVOKE ALL ON TABLE public.daily_habits_records FROM PUBLIC, anon, authenticated;

GRANT SELECT, DELETE ON TABLE public.daily_habits_records TO anon, authenticated;

GRANT INSERT (
  habit_date,
  sleep_hours,
  sleep_quality,
  bed_time,
  wake_time,
  activity_level,
  water_liters,
  water_glasses,
  sleep_score,
  night_awakenings,
  deep_sleep_minutes,
  rem_sleep_minutes,
  meals_encrypted,
  cravings_encrypted,
  activity_details_encrypted,
  sleep_details_encrypted,
  feast_compensation_encrypted
) ON TABLE public.daily_habits_records TO anon, authenticated;

GRANT UPDATE (
  sleep_hours,
  sleep_quality,
  bed_time,
  wake_time,
  activity_level,
  water_liters,
  water_glasses,
  sleep_score,
  night_awakenings,
  deep_sleep_minutes,
  rem_sleep_minutes,
  meals_encrypted,
  cravings_encrypted,
  activity_details_encrypted,
  sleep_details_encrypted,
  feast_compensation_encrypted
) ON TABLE public.daily_habits_records TO anon, authenticated;

-- 6. Row Level Security (RLS) estricto y forzado
ALTER TABLE public.daily_habits_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_habits_records FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS habits_select_own ON public.daily_habits_records;
CREATE POLICY habits_select_own
  ON public.daily_habits_records
  FOR SELECT
  TO anon, authenticated
  USING (
    (auth.uid() IS NOT NULL AND user_id = auth.uid())
    OR
    (public.get_cyclecare_owner_hash() IS NOT NULL AND owner_token_hash = public.get_cyclecare_owner_hash())
  );

DROP POLICY IF EXISTS habits_insert_own ON public.daily_habits_records;
CREATE POLICY habits_insert_own
  ON public.daily_habits_records
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    (auth.uid() IS NOT NULL AND user_id = auth.uid())
    OR
    (public.get_cyclecare_owner_hash() IS NOT NULL AND owner_token_hash = public.get_cyclecare_owner_hash())
  );

DROP POLICY IF EXISTS habits_update_own ON public.daily_habits_records;
CREATE POLICY habits_update_own
  ON public.daily_habits_records
  FOR UPDATE
  TO anon, authenticated
  USING (
    (auth.uid() IS NOT NULL AND user_id = auth.uid())
    OR
    (public.get_cyclecare_owner_hash() IS NOT NULL AND owner_token_hash = public.get_cyclecare_owner_hash())
  )
  WITH CHECK (
    (auth.uid() IS NOT NULL AND user_id = auth.uid())
    OR
    (public.get_cyclecare_owner_hash() IS NOT NULL AND owner_token_hash = public.get_cyclecare_owner_hash())
  );

DROP POLICY IF EXISTS habits_delete_own ON public.daily_habits_records;
CREATE POLICY habits_delete_own
  ON public.daily_habits_records
  FOR DELETE
  TO anon, authenticated
  USING (
    (auth.uid() IS NOT NULL AND user_id = auth.uid())
    OR
    (public.get_cyclecare_owner_hash() IS NOT NULL AND owner_token_hash = public.get_cyclecare_owner_hash())
  );

-- 7. Función RPC atómica para eliminar hábitos por fecha
CREATE OR REPLACE FUNCTION public.delete_daily_habit_record(p_habit_date DATE)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, extensions
AS $$
DECLARE
  v_deleted_count INTEGER;
BEGIN
  IF p_habit_date IS NULL THEN
    RAISE EXCEPTION 'La fecha para eliminar es obligatoria';
  END IF;

  DELETE FROM public.daily_habits_records
  WHERE habit_date = p_habit_date
    AND (
      (auth.uid() IS NOT NULL AND user_id = auth.uid())
      OR
      (public.get_cyclecare_owner_hash() IS NOT NULL AND owner_token_hash = public.get_cyclecare_owner_hash())
    );

  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
  RETURN v_deleted_count > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_daily_habit_record(DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_daily_habit_record(DATE) TO anon, authenticated;
