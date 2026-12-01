import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { HistoricalCycle } from '../src/types/index.ts';

interface DbHistoricalCycleRow {
  start_date: string;
  end_date: string;
  length_days: number;
  period_duration_days: number;
  is_irregular: boolean;
}

export interface HistorySyncResult {
  configured: boolean;
  tableReady: boolean;
  cycles: HistoricalCycle[];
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

function createHistoryClient(): SupabaseClient | null {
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
    Boolean(error.message?.includes('historical_cycles'))
  );
}

function validateIsoDate(rawDate: unknown, fieldName: string): string {
  const date = typeof rawDate === 'string' ? rawDate.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`${fieldName} inválida (se requiere YYYY-MM-DD).`);
  }
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new Error(`${fieldName} inexistente.`);
  }
  return date;
}

export function sanitizeHistoricalCycle(input: unknown, expectedStartDate?: string): HistoricalCycle {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Formato de ciclo histórico inválido.');
  }

  const raw = input as Record<string, unknown>;
  const startDate = validateIsoDate(raw.startDate, 'Fecha de inicio');
  if (expectedStartDate && startDate !== expectedStartDate) {
    throw new Error('La fecha de inicio no coincide con la ruta solicitada.');
  }

  const endDate = validateIsoDate(raw.endDate, 'Fecha de fin');
  if (endDate < startDate) {
    throw new Error('La fecha de fin no puede ser anterior al inicio del ciclo.');
  }

  const startMs = Date.parse(`${startDate}T00:00:00Z`);
  const endMs = Date.parse(`${endDate}T00:00:00Z`);
  const computedLength = Math.ceil((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1;

  const lengthDays =
    typeof raw.lengthDays === 'number' && Number.isFinite(raw.lengthDays)
      ? Math.max(10, Math.min(180, Math.round(raw.lengthDays)))
      : Math.max(10, Math.min(180, computedLength));

  const periodDurationDays =
    typeof raw.periodDurationDays === 'number' && Number.isFinite(raw.periodDurationDays)
      ? Math.max(1, Math.min(20, Math.round(raw.periodDurationDays)))
      : 5;

  const isIrregular =
    typeof raw.isIrregular === 'boolean'
      ? raw.isIrregular
      : lengthDays < 21 || lengthDays > 35;

  return {
    startDate,
    endDate,
    lengthDays,
    periodDurationDays,
    isIrregular,
  };
}

function rowToHistoricalCycle(row: DbHistoricalCycleRow): HistoricalCycle {
  return {
    startDate: row.start_date,
    endDate: row.end_date,
    lengthDays: Number(row.length_days),
    periodDurationDays: Number(row.period_duration_days),
    isIrregular: Boolean(row.is_irregular),
  };
}

export async function listHistoricalCyclesFromSupabase(): Promise<HistorySyncResult> {
  const supabase = createHistoryClient();
  if (!supabase) {
    return {
      configured: false,
      tableReady: false,
      cycles: [],
      message: 'Supabase no configurado en variables de entorno.',
    };
  }

  const { data, error } = await supabase
    .from('historical_cycles')
    .select('start_date, end_date, length_days, period_duration_days, is_irregular')
    .order('start_date', { ascending: false });

  if (error) {
    if (isMissingTableError(error)) {
      return {
        configured: true,
        tableReady: false,
        cycles: [],
        message: 'Ejecuta 07_profile_and_history_schema.sql en Supabase para activar historical_cycles.',
      };
    }
    throw new Error(error.message);
  }

  const cycles = ((data || []) as DbHistoricalCycleRow[]).map(rowToHistoricalCycle);
  return {
    configured: true,
    tableReady: true,
    cycles,
  };
}

export async function upsertHistoricalCycleInSupabase(
  rawInput: unknown,
  expectedStartDate?: string
): Promise<{ tableReady: boolean; cycle: HistoricalCycle }> {
  const cleanCycle = sanitizeHistoricalCycle(rawInput, expectedStartDate);
  const supabase = createHistoryClient();

  if (!supabase) {
    return { tableReady: false, cycle: cleanCycle };
  }

  const payload = {
    end_date: cleanCycle.endDate,
    length_days: cleanCycle.lengthDays,
    period_duration_days: cleanCycle.periodDurationDays,
    is_irregular: cleanCycle.isIrregular,
  };

  const { data: existing, error: selectError } = await supabase
    .from('historical_cycles')
    .select('id')
    .eq('start_date', cleanCycle.startDate)
    .maybeSingle();

  if (selectError) {
    if (isMissingTableError(selectError)) {
      return { tableReady: false, cycle: cleanCycle };
    }
    throw new Error(selectError.message);
  }

  if (existing?.id) {
    const { error: updateError } = await supabase
      .from('historical_cycles')
      .update(payload)
      .eq('start_date', cleanCycle.startDate);

    if (updateError) {
      throw new Error(updateError.message);
    }
  } else {
    const { error: insertError } = await supabase.from('historical_cycles').insert({
      start_date: cleanCycle.startDate,
      ...payload,
    });

    if (insertError) {
      throw new Error(insertError.message);
    }
  }

  return { tableReady: true, cycle: cleanCycle };
}

export async function syncMissingHistoricalCyclesToSupabase(
  rawCycles: unknown[]
): Promise<{ tableReady: boolean; syncedCount: number }> {
  const supabase = createHistoryClient();
  if (!supabase || !Array.isArray(rawCycles) || rawCycles.length === 0) {
    return { tableReady: false, syncedCount: 0 };
  }

  const { data: existingRows, error: selectError } = await supabase
    .from('historical_cycles')
    .select('start_date');

  if (selectError) {
    if (isMissingTableError(selectError)) {
      return { tableReady: false, syncedCount: 0 };
    }
    throw new Error(selectError.message);
  }

  const existingStarts = new Set(
    ((existingRows || []) as { start_date: string }[]).map((r) => r.start_date)
  );

  const sanitizedMissing: HistoricalCycle[] = [];
  for (const item of rawCycles.slice(0, 120)) {
    try {
      const clean = sanitizeHistoricalCycle(item);
      if (!existingStarts.has(clean.startDate)) {
        existingStarts.add(clean.startDate);
        sanitizedMissing.push(clean);
      }
    } catch {
      // Ignorar entradas corruptas individuales
    }
  }

  if (sanitizedMissing.length === 0) {
    return { tableReady: true, syncedCount: 0 };
  }

  const { error: insertError } = await supabase.from('historical_cycles').insert(
    sanitizedMissing.map((clean) => ({
      start_date: clean.startDate,
      end_date: clean.endDate,
      length_days: clean.lengthDays,
      period_duration_days: clean.periodDurationDays,
      is_irregular: clean.isIrregular,
    }))
  );

  if (insertError) {
    throw new Error(insertError.message);
  }

  return { tableReady: true, syncedCount: sanitizedMissing.length };
}

export async function deleteHistoricalCycleFromSupabase(
  rawStartDate: string
): Promise<{ tableReady: boolean; deleted: boolean; startDate: string }> {
  const startDate = validateIsoDate(rawStartDate, 'Fecha de inicio');
  const supabase = createHistoryClient();

  if (!supabase) {
    return { tableReady: false, deleted: false, startDate };
  }

  const { data: rpcDeleted, error: rpcError } = await supabase.rpc('delete_historical_cycle', {
    p_start_date: startDate,
  });

  if (!rpcError) {
    return { tableReady: true, deleted: Boolean(rpcDeleted), startDate };
  }

  const { error: deleteError } = await supabase
    .from('historical_cycles')
    .delete()
    .eq('start_date', startDate);

  if (deleteError) {
    if (isMissingTableError(deleteError)) {
      return { tableReady: false, deleted: false, startDate };
    }
    throw new Error(deleteError.message);
  }

  return { tableReady: true, deleted: true, startDate };
}
