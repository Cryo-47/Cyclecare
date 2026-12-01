-- ============================================================================
-- CycleCare - Módulo 1 (Calendario): Columna encriptada para Ejercicios
-- Ejecutar en Supabase Dashboard -> SQL Editor -> New query
-- ============================================================================

-- 1. Añadir columna exercises_encrypted con validación de formato AES-256-GCM
ALTER TABLE public.calendar_day_records
  ADD COLUMN IF NOT EXISTS exercises_encrypted TEXT NULL;

ALTER TABLE public.calendar_day_records
  DROP CONSTRAINT IF EXISTS calendar_day_records_exercises_encrypted_check;

ALTER TABLE public.calendar_day_records
  ADD CONSTRAINT calendar_day_records_exercises_encrypted_check
  CHECK (
    exercises_encrypted IS NULL
    OR exercises_encrypted ~ '^v1:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+$'
  );

-- 2. Actualizar privilegios mínimos por columna para permitir guardar ejercicios encriptados
GRANT INSERT (exercises_encrypted) ON TABLE public.calendar_day_records TO anon, authenticated;
GRANT UPDATE (exercises_encrypted) ON TABLE public.calendar_day_records TO anon, authenticated;
