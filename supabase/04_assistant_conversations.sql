-- ============================================================================
-- CycleCare - Módulo Asistente: Conversaciones Encriptadas por Día
-- Ejecutar en Supabase Dashboard -> SQL Editor -> New query
-- Seguridad: RLS estricto, cifrado AES-256-GCM en servidor, bloqueo de
-- manipulación de campos y borrado atómico protegido por propietario.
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

-- 2. Tabla de conversaciones del Asistente CycleCare (1 hilo por día)
CREATE TABLE IF NOT EXISTS public.assistant_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  owner_token_hash TEXT NOT NULL,
  chat_date DATE NOT NULL,

  message_count SMALLINT NOT NULL DEFAULT 0
    CHECK (message_count >= 0 AND message_count <= 500),

  -- Mensajes completos ENCRIPTADOS en servidor con AES-256-GCM (v1:iv:tag:ciphertext)
  messages_encrypted TEXT NOT NULL
    CHECK (messages_encrypted ~ '^v1:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+$'),

  -- Resumen breve opcional ENCRIPTADO (para continuidad entre sesiones)
  summary_encrypted TEXT NULL
    CHECK (summary_encrypted IS NULL OR summary_encrypted ~ '^v1:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+$'),

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_assistant_owner_date UNIQUE (owner_token_hash, chat_date)
);

CREATE INDEX IF NOT EXISTS idx_assistant_owner_date
  ON public.assistant_conversations (owner_token_hash, chat_date DESC);

CREATE INDEX IF NOT EXISTS idx_assistant_user_date
  ON public.assistant_conversations (user_id, chat_date DESC)
  WHERE user_id IS NOT NULL;

-- 3. Trigger para bloquear manipulación de campos inmutables en INSERT / UPDATE
CREATE OR REPLACE FUNCTION public.guard_assistant_conversations()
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
    IF NEW.chat_date IS DISTINCT FROM OLD.chat_date THEN
      RAISE EXCEPTION 'Operación bloqueada: no se puede alterar chat_date';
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

DROP TRIGGER IF EXISTS trg_guard_assistant_conversations ON public.assistant_conversations;
CREATE TRIGGER trg_guard_assistant_conversations
  BEFORE INSERT OR UPDATE ON public.assistant_conversations
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_assistant_conversations();

-- 4. Trigger BEFORE DELETE para validar propietario
CREATE OR REPLACE FUNCTION public.guard_assistant_conversations_delete()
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
    RAISE EXCEPTION 'Operación bloqueada: no tienes permiso para eliminar esta conversación';
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_assistant_conversations_delete ON public.assistant_conversations;
CREATE TRIGGER trg_guard_assistant_conversations_delete
  BEFORE DELETE ON public.assistant_conversations
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_assistant_conversations_delete();

-- 5. Privilegios mínimos a nivel de columna
REVOKE ALL ON TABLE public.assistant_conversations FROM PUBLIC, anon, authenticated;

GRANT SELECT, DELETE ON TABLE public.assistant_conversations TO anon, authenticated;

GRANT INSERT (
  chat_date,
  message_count,
  messages_encrypted,
  summary_encrypted
) ON TABLE public.assistant_conversations TO anon, authenticated;

GRANT UPDATE (
  message_count,
  messages_encrypted,
  summary_encrypted
) ON TABLE public.assistant_conversations TO anon, authenticated;

-- 6. Row Level Security (RLS) estricto y forzado
ALTER TABLE public.assistant_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assistant_conversations FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS assistant_select_own ON public.assistant_conversations;
CREATE POLICY assistant_select_own
  ON public.assistant_conversations
  FOR SELECT
  TO anon, authenticated
  USING (
    (auth.uid() IS NOT NULL AND user_id = auth.uid())
    OR
    (public.get_cyclecare_owner_hash() IS NOT NULL AND owner_token_hash = public.get_cyclecare_owner_hash())
  );

DROP POLICY IF EXISTS assistant_insert_own ON public.assistant_conversations;
CREATE POLICY assistant_insert_own
  ON public.assistant_conversations
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    (auth.uid() IS NOT NULL AND user_id = auth.uid())
    OR
    (public.get_cyclecare_owner_hash() IS NOT NULL AND owner_token_hash = public.get_cyclecare_owner_hash())
  );

DROP POLICY IF EXISTS assistant_update_own ON public.assistant_conversations;
CREATE POLICY assistant_update_own
  ON public.assistant_conversations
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

DROP POLICY IF EXISTS assistant_delete_own ON public.assistant_conversations;
CREATE POLICY assistant_delete_own
  ON public.assistant_conversations
  FOR DELETE
  TO anon, authenticated
  USING (
    (auth.uid() IS NOT NULL AND user_id = auth.uid())
    OR
    (public.get_cyclecare_owner_hash() IS NOT NULL AND owner_token_hash = public.get_cyclecare_owner_hash())
  );

-- 7. Función RPC atómica para eliminar una conversación por fecha
CREATE OR REPLACE FUNCTION public.delete_assistant_conversation(p_chat_date DATE)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, extensions
AS $$
DECLARE
  v_deleted_count INTEGER;
BEGIN
  IF p_chat_date IS NULL THEN
    RAISE EXCEPTION 'La fecha para eliminar es obligatoria';
  END IF;

  DELETE FROM public.assistant_conversations
  WHERE chat_date = p_chat_date
    AND (
      (auth.uid() IS NOT NULL AND user_id = auth.uid())
      OR
      (public.get_cyclecare_owner_hash() IS NOT NULL AND owner_token_hash = public.get_cyclecare_owner_hash())
    );

  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
  RETURN v_deleted_count > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_assistant_conversation(DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_assistant_conversation(DATE) TO anon, authenticated;
