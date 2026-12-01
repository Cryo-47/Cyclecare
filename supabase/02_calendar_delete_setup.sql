-- ============================================================================
-- CycleCare - Módulo 1 (Calendario): Seguridad para Eliminación de Registros
-- Ejecutar en Supabase Dashboard -> SQL Editor -> New query
-- (Complementa a 01_calendar_schema.sql garantizando borrado seguro con RLS)
-- ============================================================================

-- 1. Asegurar permiso DELETE explícito para anon/authenticated (controlado por RLS)
GRANT DELETE ON TABLE public.calendar_day_records TO anon, authenticated;

-- 2. Reafirmar política RLS estricta para DELETE (solo el propietario verificado)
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

-- 3. Trigger BEFORE DELETE para validar credencial activa y bloquear borrados masivos sin filtro
CREATE OR REPLACE FUNCTION public.guard_calendar_day_records_delete()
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
    RAISE EXCEPTION 'Operación bloqueada: no tienes permiso para eliminar este registro';
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_calendar_day_records_delete ON public.calendar_day_records;
CREATE TRIGGER trg_guard_calendar_day_records_delete
  BEFORE DELETE ON public.calendar_day_records
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_calendar_day_records_delete();

-- 4. Función RPC atómica por fecha (elimina exactamente 1 día del propietario autenticado)
CREATE OR REPLACE FUNCTION public.delete_calendar_day_record(p_record_date DATE)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, extensions
AS $$
DECLARE
  v_deleted_count INTEGER;
BEGIN
  IF p_record_date IS NULL THEN
    RAISE EXCEPTION 'La fecha para eliminar es obligatoria';
  END IF;

  DELETE FROM public.calendar_day_records
  WHERE record_date = p_record_date
    AND (
      (auth.uid() IS NOT NULL AND user_id = auth.uid())
      OR
      (public.get_cyclecare_owner_hash() IS NOT NULL AND owner_token_hash = public.get_cyclecare_owner_hash())
    );

  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
  RETURN v_deleted_count > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_calendar_day_record(DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_calendar_day_record(DATE) TO anon, authenticated;
