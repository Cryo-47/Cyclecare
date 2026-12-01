import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { AssistantMessage } from '../src/types/index.ts';
import { decryptSensitiveJson, encryptSensitiveJson } from './cryptoUtils.ts';

interface DbAssistantRow {
  chat_date: string;
  message_count: number;
  messages_encrypted: string;
  summary_encrypted: string | null;
}

export interface AssistantSyncResult {
  configured: boolean;
  tableReady: boolean;
  chatsByDate: Record<string, AssistantMessage[]>;
  message?: string;
}

function normalizeSupabaseUrl(rawUrl: string): string {
  return rawUrl.trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
}

function getSupabaseServerConfig(): {
  url: string;
  anonKey: string;
  ownerToken: string;
} | null {
  const rawUrl = process.env.SUPABASE_URL?.trim();
  const anonKey = process.env.SUPABASE_ANON_KEY?.trim();
  const ownerToken = process.env.SUPABASE_OWNER_TOKEN?.trim();

  if (!rawUrl || !anonKey || !ownerToken) {
    return null;
  }

  return {
    url: normalizeSupabaseUrl(rawUrl),
    anonKey,
    ownerToken,
  };
}

function createAssistantClient(): SupabaseClient | null {
  const cfg = getSupabaseServerConfig();
  if (!cfg) return null;

  return createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      headers: {
        'x-owner-token': cfg.ownerToken,
      },
    },
  });
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === 'PGRST205' ||
    error.code === '42P01' ||
    Boolean(error.message?.includes('assistant_conversations'))
  );
}

function validateChatDate(rawDate: unknown): string {
  const date = typeof rawDate === 'string' ? rawDate.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('Fecha inválida (se requiere YYYY-MM-DD).');
  }
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new Error('Fecha de conversación inexistente.');
  }
  return date;
}

/**
 * Validación y lista blanca estricta de mensajes para bloquear manipulación de campos.
 */
export function sanitizeAssistantMessages(rawMessages: unknown): AssistantMessage[] {
  if (!Array.isArray(rawMessages)) {
    throw new Error('Formato de mensajes inválido.');
  }

  const sanitized: AssistantMessage[] = [];
  for (const item of rawMessages.slice(-250)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const msg = item as Record<string, unknown>;

    const id = typeof msg.id === 'string' ? msg.id.trim().slice(0, 80) : '';
    const sender = msg.sender === 'user' || msg.sender === 'assistant' ? msg.sender : null;
    const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 8000) : '';
    const timestamp =
      typeof msg.timestamp === 'string' ? msg.timestamp.trim().slice(0, 32) : '';
    const source =
      msg.source === 'local_rules' || msg.source === 'gemini_ai' ? msg.source : undefined;

    if (!id || !sender || !text) continue;

    sanitized.push({
      id,
      sender,
      text,
      timestamp: timestamp || '',
      ...(source ? { source } : {}),
    });
  }

  return sanitized;
}

function buildConversationSummary(messages: AssistantMessage[]): string | undefined {
  const userMsgs = messages.filter((m) => m.sender === 'user');
  if (userMsgs.length === 0) return undefined;
  const lastUser = userMsgs[userMsgs.length - 1].text.slice(0, 160);
  return `${userMsgs.length} consulta(s) • Última: ${lastUser}`;
}

export async function listAssistantConversationsFromSupabase(): Promise<AssistantSyncResult> {
  const supabase = createAssistantClient();
  if (!supabase) {
    return {
      configured: false,
      tableReady: false,
      chatsByDate: {},
      message: 'Supabase no configurado en variables de entorno.',
    };
  }

  const { data, error } = await supabase
    .from('assistant_conversations')
    .select('chat_date, message_count, messages_encrypted, summary_encrypted')
    .order('chat_date', { ascending: true });

  if (error) {
    if (isMissingTableError(error)) {
      return {
        configured: true,
        tableReady: false,
        chatsByDate: {},
        message: 'Ejecuta 04_assistant_conversations.sql en Supabase para activar el respaldo en la nube.',
      };
    }
    throw new Error(error.message);
  }

  const chatsByDate: Record<string, AssistantMessage[]> = {};
  for (const row of (data || []) as DbAssistantRow[]) {
    const decoded = decryptSensitiveJson<AssistantMessage[]>(row.messages_encrypted, []);
    if (Array.isArray(decoded) && decoded.length > 0) {
      chatsByDate[row.chat_date] = decoded;
    }
  }

  return {
    configured: true,
    tableReady: true,
    chatsByDate,
  };
}

export async function upsertAssistantConversationInSupabase(
  rawBody: unknown,
  expectedDate?: string
): Promise<{ tableReady: boolean; date: string; messages: AssistantMessage[] }> {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    throw new Error('Cuerpo de conversación inválido.');
  }

  const raw = rawBody as Record<string, unknown>;
  const date = validateChatDate(raw.date ?? expectedDate);
  if (expectedDate && date !== expectedDate) {
    throw new Error('La fecha del cuerpo no coincide con la ruta solicitada.');
  }

  const messages = sanitizeAssistantMessages(raw.messages);
  const supabase = createAssistantClient();

  if (!supabase) {
    return { tableReady: false, date, messages };
  }

  const messagesEncrypted = encryptSensitiveJson(messages);
  if (!messagesEncrypted) {
    throw new Error('No fue posible cifrar los mensajes de la conversación.');
  }

  const summary = buildConversationSummary(messages);
  const payload = {
    message_count: messages.length,
    messages_encrypted: messagesEncrypted,
    summary_encrypted: encryptSensitiveJson(summary),
  };

  const { data: existing, error: selectError } = await supabase
    .from('assistant_conversations')
    .select('id')
    .eq('chat_date', date)
    .maybeSingle();

  if (selectError) {
    if (isMissingTableError(selectError)) {
      return { tableReady: false, date, messages };
    }
    throw new Error(selectError.message);
  }

  if (existing?.id) {
    const { error: updateError } = await supabase
      .from('assistant_conversations')
      .update(payload)
      .eq('chat_date', date);

    if (updateError) {
      throw new Error(updateError.message);
    }
  } else {
    const { error: insertError } = await supabase.from('assistant_conversations').insert({
      chat_date: date,
      ...payload,
    });

    if (insertError) {
      throw new Error(insertError.message);
    }
  }

  return { tableReady: true, date, messages };
}

export async function syncMissingAssistantConversationsToSupabase(
  rawChatsByDate: unknown
): Promise<{ tableReady: boolean; syncedCount: number }> {
  const supabase = createAssistantClient();
  if (!supabase || !rawChatsByDate || typeof rawChatsByDate !== 'object' || Array.isArray(rawChatsByDate)) {
    return { tableReady: false, syncedCount: 0 };
  }

  const { data: existingRows, error: selectError } = await supabase
    .from('assistant_conversations')
    .select('chat_date');

  if (selectError) {
    if (isMissingTableError(selectError)) {
      return { tableReady: false, syncedCount: 0 };
    }
    throw new Error(selectError.message);
  }

  const existingDates = new Set(
    ((existingRows || []) as { chat_date: string }[]).map((r) => r.chat_date)
  );

  const rowsToInsert: {
    chat_date: string;
    message_count: number;
    messages_encrypted: string;
    summary_encrypted: string | null;
  }[] = [];

  for (const [rawDate, rawMsgs] of Object.entries(rawChatsByDate as Record<string, unknown>).slice(0, 180)) {
    try {
      const cleanDate = validateChatDate(rawDate);
      if (existingDates.has(cleanDate)) continue;
      const cleanMessages = sanitizeAssistantMessages(rawMsgs);
      if (cleanMessages.length === 0) continue;

      const messagesEncrypted = encryptSensitiveJson(cleanMessages);
      if (!messagesEncrypted) continue;

      const summary = buildConversationSummary(cleanMessages);
      rowsToInsert.push({
        chat_date: cleanDate,
        message_count: cleanMessages.length,
        messages_encrypted: messagesEncrypted,
        summary_encrypted: encryptSensitiveJson(summary),
      });
    } catch {
      // Ignorar entradas corruptas individuales sin abortar la sincronización
    }
  }

  if (rowsToInsert.length === 0) {
    return { tableReady: true, syncedCount: 0 };
  }

  const { error: insertError } = await supabase
    .from('assistant_conversations')
    .insert(rowsToInsert);

  if (insertError) {
    throw new Error(insertError.message);
  }

  return { tableReady: true, syncedCount: rowsToInsert.length };
}

export async function deleteAssistantConversationFromSupabase(
  rawDate: string
): Promise<{ tableReady: boolean; deleted: boolean; date: string }> {
  const date = validateChatDate(rawDate);

  const supabase = createAssistantClient();
  if (!supabase) {
    return { tableReady: false, deleted: false, date };
  }

  const { data: rpcDeleted, error: rpcError } = await supabase.rpc('delete_assistant_conversation', {
    p_chat_date: date,
  });

  if (!rpcError) {
    return { tableReady: true, deleted: Boolean(rpcDeleted), date };
  }

  const { error: deleteError } = await supabase
    .from('assistant_conversations')
    .delete()
    .eq('chat_date', date);

  if (deleteError) {
    if (isMissingTableError(deleteError)) {
      return { tableReady: false, deleted: false, date };
    }
    throw new Error(deleteError.message);
  }

  return { tableReady: true, deleted: true, date };
}
