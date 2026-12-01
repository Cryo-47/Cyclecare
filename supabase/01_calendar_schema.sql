-- ============================================================================
-- CycleCare - Módulo 1: Calendario (calendar_day_records)
-- Seguridad: RLS estricto, encriptación de datos sensibles, bloqueo de
-- manipulación de campos y soporte futuro para Auth (auth.uid()).
-- ============================================================================

-- 1. Habilitar pgcrypto para hashing SHA-256 y generación de UUIDs
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- 2. Función auxiliar para leer y hashear el token de espacio de trabajo (x-owner-token)
--    El token viaja únicamente desde el backend hacia Supabase por HTTPS y nunca se guarda en texto plano.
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

-- 3. Tabla principal del Calendario
CREATE TABLE IF NOT EXISTS public.calendar_day_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  owner_token_hash TEXT NOT NULL,
  record_date DATE NOT NULL,

  -- Indicadores estructurados validados por CHECK constraints
  flow TEXT NOT NULL DEFAULT 'none'
    CHECK (flow IN ('none', 'spotting', 'light', 'medium', 'heavy')),
  temperature NUMERIC(4, 2) NULL
    CHECK (temperature IS NULL OR (temperature >= 34.00 AND temperature <= 42.00)),
  cervical_mucus TEXT NULL
    CHECK (cervical_mucus IS NULL OR cervical_mucus IN ('dry', 'sticky', 'creamy', 'egg_white', 'watery')),
  energy_level SMALLINT NULL
    CHECK (energy_level IS NULL OR (energy_level >= 1 AND energy_level <= 10)),
  cramps_pain_level SMALLINT NULL
    CHECK (cramps_pain_level IS NULL OR (cramps_pain_level >= 0 AND cramps_pain_level <= 20)),
  mood TEXT NULL
    CHECK (mood IS NULL OR mood IN ('happy', 'calm', 'anxious', 'sad', 'irritable', 'energetic')),

  -- Campos sensibles ENCRIPTADOS en servidor con AES-256-GCM (v1:iv:tag:ciphertext)
  -- No se permite guardar texto plano en estas columnas
  symptoms_encrypted TEXT NULL
    CHECK (symptoms_encrypted IS NULL OR symptoms_encrypted ~ '^v1:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+$'),
  intercourse_encrypted TEXT NULL
    CHECK (intercourse_encrypted IS NULL OR intercourse_encrypted ~ '^v1:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+$'),
  notes_encrypted TEXT NULL
    CHECK (notes_encrypted IS NULL OR notes_encrypted ~ '^v1:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+$'),

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_calendar_owner_date UNIQUE (owner_token_hash, record_date)
);

CREATE INDEX IF NOT EXISTS idx_calendar_owner_date
  ON public.calendar_day_records (owner_token_hash, record_date DESC);

CREATE INDEX IF NOT EXISTS idx_calendar_user_date
  ON public.calendar_day_records (user_id, record_date DESC)
  WHERE user_id IS NOT NULL;

-- 4. Trigger para BLOQUEAR manipulación de campos sensibles/inmutables y forzar auditoría
CREATE OR REPLACE FUNCTION public.guard_calendar_day_records()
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

    -- Forzar identidad y marcas de tiempo desde el servidor (ignora intentos de suplantación)
    NEW.id := gen_random_uuid();
    NEW.user_id := auth.uid();
    NEW.owner_token_hash := COALESCE(v_owner_hash, 'uid:' || auth.uid()::text);
    NEW.created_at := NOW();
    NEW.updated_at := NOW();
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    -- Bloquear explícitamente cualquier manipulación de campos inmutables
    IF NEW.id IS DISTINCT FROM OLD.id THEN
      RAISE EXCEPTION 'Operación bloqueada: el campo id es inmutable';
    END IF;
    IF NEW.owner_token_hash IS DISTINCT FROM OLD.owner_token_hash THEN
      RAISE EXCEPTION 'Operación bloqueada: no se puede reasignar owner_token_hash';
    END IF;
    IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'Operación bloqueada: no se puede reasignar user_id';
    END IF;
    IF NEW.record_date IS DISTINCT FROM OLD.record_date THEN
      RAISE EXCEPTION 'Operación bloqueada: no se puede alterar record_date';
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

DROP TRIGGER IF EXISTS trg_guard_calendar_day_records ON public.calendar_day_records;
CREATE TRIGGER trg_guard_calendar_day_records
  BEFORE INSERT OR UPDATE ON public.calendar_day_records
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_calendar_day_records();

-- 5. Privilegios mínimos a nivel de columna (evita manipulación directa de columnas de sistema)
REVOKE ALL ON TABLE public.calendar_day_records FROM PUBLIC, anon, authenticated;

GRANT SELECT, DELETE ON TABLE public.calendar_day_records TO anon, authenticated;

GRANT INSERT (
  record_date,
  flow,
  temperature,
  cervical_mucus,
  energy_level,
  cramps_pain_level,
  mood,
  symptoms_encrypted,
  intercourse_encrypted,
  notes_encrypted
) ON TABLE public.calendar_day_records TO anon, authenticated;

GRANT UPDATE (
  flow,
  temperature,
  cervical_mucus,
  energy_level,
  cramps_pain_level,
  mood,
  symptoms_encrypted,
  intercourse_encrypted,
  notes_encrypted
) ON TABLE public.calendar_day_records TO anon, authenticated;

-- 6. Row Level Security (RLS) estricto y forzado
ALTER TABLE public.calendar_day_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_day_records FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS calendar_select_own ON public.calendar_day_records;
CREATE POLICY calendar_select_own
  ON public.calendar_day_records
  FOR SELECT
  TO anon, authenticated
  USING (
    (auth.uid() IS NOT NULL AND user_id = auth.uid())
    OR
    (public.get_cyclecare_owner_hash() IS NOT NULL AND owner_token_hash = public.get_cyclecare_owner_hash())
  );

DROP POLICY IF EXISTS calendar_insert_own ON public.calendar_day_records;
CREATE POLICY calendar_insert_own
  ON public.calendar_day_records
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    (auth.uid() IS NOT NULL AND user_id = auth.uid())
    OR
    (public.get_cyclecare_owner_hash() IS NOT NULL AND owner_token_hash = public.get_cyclecare_owner_hash())
  );

DROP POLICY IF EXISTS calendar_update_own ON public.calendar_day_records;
CREATE POLICY calendar_update_own
  ON public.calendar_day_records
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

DROP POLICY IF EXISTS calendar_delete_own ON public.calendar_day_records;
CREATE POLICY calendar_delete_own
  ON public.calendar_day_records
  FOR DELETE
  TO anon, authenticated
  USING (
    (auth.uid() IS NOT NULL AND user_id = auth.uid())
    OR
    (public.get_cyclecare_owner_hash() IS NOT NULL AND owner_token_hash = public.get_cyclecare_owner_hash())
  );
