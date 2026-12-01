-- ============================================================================
-- CycleCare - Módulos 4 y 5: Perfil/Gustos/Test Prevención e Historial de Ciclos
-- Ejecutar en Supabase Dashboard -> SQL Editor -> New query
-- Seguridad: RLS estricto y forzado, cifrado AES-256-GCM en servidor,
-- bloqueo de manipulación de campos y privilegios mínimos por columna.
-- ============================================================================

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

-- ============================================================================
-- 1. TABLA: public.user_profiles (Perfil, Gustos/IA y Test Prevención SOP/IR)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  owner_token_hash TEXT NOT NULL,
  profile_key TEXT NOT NULL DEFAULT 'default',

  -- Datos personales, preferencias e historial de test cifrados con AES-256-GCM
  identity_encrypted TEXT NOT NULL
    CHECK (identity_encrypted ~ '^v1:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+$'),
  preferences_encrypted TEXT NULL
    CHECK (preferences_encrypted IS NULL OR preferences_encrypted ~ '^v1:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+$'),
  insulin_test_encrypted TEXT NULL
    CHECK (insulin_test_encrypted IS NULL OR insulin_test_encrypted ~ '^v1:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+$'),

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_user_profiles_owner_key UNIQUE (owner_token_hash, profile_key)
);

CREATE INDEX IF NOT EXISTS idx_user_profiles_owner
  ON public.user_profiles (owner_token_hash, profile_key);

CREATE OR REPLACE FUNCTION public.guard_user_profiles()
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
    NEW.profile_key := COALESCE(NULLIF(BTRIM(NEW.profile_key), ''), 'default');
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
    IF NEW.profile_key IS DISTINCT FROM OLD.profile_key THEN
      RAISE EXCEPTION 'Operación bloqueada: no se puede alterar profile_key';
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

DROP TRIGGER IF EXISTS trg_guard_user_profiles ON public.user_profiles;
CREATE TRIGGER trg_guard_user_profiles
  BEFORE INSERT OR UPDATE ON public.user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_user_profiles();

CREATE OR REPLACE FUNCTION public.guard_user_profiles_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_owner_hash TEXT;
BEGIN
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
    RAISE EXCEPTION 'Operación bloqueada: no tienes permiso para eliminar este perfil';
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_user_profiles_delete ON public.user_profiles;
CREATE TRIGGER trg_guard_user_profiles_delete
  BEFORE DELETE ON public.user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_user_profiles_delete();

REVOKE ALL ON TABLE public.user_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON TABLE public.user_profiles TO anon, authenticated;
GRANT INSERT (
  profile_key,
  identity_encrypted,
  preferences_encrypted,
  insulin_test_encrypted
) ON TABLE public.user_profiles TO anon, authenticated;
GRANT UPDATE (
  identity_encrypted,
  preferences_encrypted,
  insulin_test_encrypted
) ON TABLE public.user_profiles TO anon, authenticated;

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_profiles_select_own ON public.user_profiles;
CREATE POLICY user_profiles_select_own
  ON public.user_profiles
  FOR SELECT
  TO anon, authenticated
  USING (
    (auth.uid() IS NOT NULL AND user_id = auth.uid())
    OR
    (public.get_cyclecare_owner_hash() IS NOT NULL AND owner_token_hash = public.get_cyclecare_owner_hash())
  );

DROP POLICY IF EXISTS user_profiles_insert_own ON public.user_profiles;
CREATE POLICY user_profiles_insert_own
  ON public.user_profiles
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    (auth.uid() IS NOT NULL AND user_id = auth.uid())
    OR
    (public.get_cyclecare_owner_hash() IS NOT NULL AND owner_token_hash = public.get_cyclecare_owner_hash())
  );

DROP POLICY IF EXISTS user_profiles_update_own ON public.user_profiles;
CREATE POLICY user_profiles_update_own
  ON public.user_profiles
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

DROP POLICY IF EXISTS user_profiles_delete_own ON public.user_profiles;
CREATE POLICY user_profiles_delete_own
  ON public.user_profiles
  FOR DELETE
  TO anon, authenticated
  USING (
    (auth.uid() IS NOT NULL AND user_id = auth.uid())
    OR
    (public.get_cyclecare_owner_hash() IS NOT NULL AND owner_token_hash = public.get_cyclecare_owner_hash())
  );

-- ============================================================================
-- 2. TABLA: public.historical_cycles (Historial de Ciclos Anteriores)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.historical_cycles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  owner_token_hash TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  length_days SMALLINT NOT NULL CHECK (length_days >= 10 AND length_days <= 180),
  period_duration_days SMALLINT NOT NULL CHECK (period_duration_days >= 1 AND period_duration_days <= 20),
  is_irregular BOOLEAN NOT NULL DEFAULT false,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_historical_cycle_dates CHECK (end_date >= start_date),
  CONSTRAINT uq_historical_cycles_owner_start UNIQUE (owner_token_hash, start_date)
);

CREATE INDEX IF NOT EXISTS idx_historical_cycles_owner_date
  ON public.historical_cycles (owner_token_hash, start_date DESC);

CREATE OR REPLACE FUNCTION public.guard_historical_cycles()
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
    IF NEW.start_date IS DISTINCT FROM OLD.start_date THEN
      RAISE EXCEPTION 'Operación bloqueada: no se puede alterar start_date';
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

DROP TRIGGER IF EXISTS trg_guard_historical_cycles ON public.historical_cycles;
CREATE TRIGGER trg_guard_historical_cycles
  BEFORE INSERT OR UPDATE ON public.historical_cycles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_historical_cycles();

CREATE OR REPLACE FUNCTION public.guard_historical_cycles_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_owner_hash TEXT;
BEGIN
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
    RAISE EXCEPTION 'Operación bloqueada: no tienes permiso para eliminar este ciclo histórico';
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_historical_cycles_delete ON public.historical_cycles;
CREATE TRIGGER trg_guard_historical_cycles_delete
  BEFORE DELETE ON public.historical_cycles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_historical_cycles_delete();

REVOKE ALL ON TABLE public.historical_cycles FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON TABLE public.historical_cycles TO anon, authenticated;
GRANT INSERT (
  start_date,
  end_date,
  length_days,
  period_duration_days,
  is_irregular
) ON TABLE public.historical_cycles TO anon, authenticated;
GRANT UPDATE (
  end_date,
  length_days,
  period_duration_days,
  is_irregular
) ON TABLE public.historical_cycles TO anon, authenticated;

ALTER TABLE public.historical_cycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historical_cycles FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS historical_cycles_select_own ON public.historical_cycles;
CREATE POLICY historical_cycles_select_own
  ON public.historical_cycles
  FOR SELECT
  TO anon, authenticated
  USING (
    (auth.uid() IS NOT NULL AND user_id = auth.uid())
    OR
    (public.get_cyclecare_owner_hash() IS NOT NULL AND owner_token_hash = public.get_cyclecare_owner_hash())
  );

DROP POLICY IF EXISTS historical_cycles_insert_own ON public.historical_cycles;
CREATE POLICY historical_cycles_insert_own
  ON public.historical_cycles
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    (auth.uid() IS NOT NULL AND user_id = auth.uid())
    OR
    (public.get_cyclecare_owner_hash() IS NOT NULL AND owner_token_hash = public.get_cyclecare_owner_hash())
  );

DROP POLICY IF EXISTS historical_cycles_update_own ON public.historical_cycles;
CREATE POLICY historical_cycles_update_own
  ON public.historical_cycles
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

DROP POLICY IF EXISTS historical_cycles_delete_own ON public.historical_cycles;
CREATE POLICY historical_cycles_delete_own
  ON public.historical_cycles
  FOR DELETE
  TO anon, authenticated
  USING (
    (auth.uid() IS NOT NULL AND user_id = auth.uid())
    OR
    (public.get_cyclecare_owner_hash() IS NOT NULL AND owner_token_hash = public.get_cyclecare_owner_hash())
  );

CREATE OR REPLACE FUNCTION public.delete_historical_cycle(p_start_date DATE)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, extensions
AS $$
DECLARE
  v_deleted_count INTEGER;
BEGIN
  IF p_start_date IS NULL THEN
    RAISE EXCEPTION 'La fecha de inicio del ciclo para eliminar es obligatoria';
  END IF;

  DELETE FROM public.historical_cycles
  WHERE start_date = p_start_date
    AND (
      (auth.uid() IS NOT NULL AND user_id = auth.uid())
      OR
      (public.get_cyclecare_owner_hash() IS NOT NULL AND owner_token_hash = public.get_cyclecare_owner_hash())
    );

  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
  RETURN v_deleted_count > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_historical_cycle(DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_historical_cycle(DATE) TO anon, authenticated;
