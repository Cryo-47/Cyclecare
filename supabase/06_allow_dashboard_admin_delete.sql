-- ============================================================================
-- CycleCare - Permitir borrado directo desde Supabase Dashboard (Table Editor)
-- Ejecutar en Supabase Dashboard -> SQL Editor -> New query
-- Mantiene intacta la seguridad RLS y los triggers para el tráfico de la app.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.guard_calendar_day_records_delete()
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
    RAISE EXCEPTION 'Operación bloqueada: no tienes permiso para eliminar este registro';
  END IF;

  RETURN OLD;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_assistant_conversations_delete()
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
    RAISE EXCEPTION 'Operación bloqueada: no tienes permiso para eliminar esta conversación';
  END IF;

  RETURN OLD;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_daily_habits_records_delete()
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
    RAISE EXCEPTION 'Operación bloqueada: no tienes permiso para eliminar este hábito';
  END IF;

  RETURN OLD;
END;
$$;
