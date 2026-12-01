import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type {
  DailySymptom,
  DayRecord,
  FlowIntensity,
  IntercourseRecord,
  LoggedExercise,
  SymptomCategory,
} from '../src/types/index.ts';
import { decryptSensitiveJson, encryptSensitiveJson } from './cryptoUtils.ts';

const VALID_FLOWS = new Set<FlowIntensity>(['none', 'spotting', 'light', 'medium', 'heavy']);
const VALID_MUCUS = new Set<NonNullable<DayRecord['cervicalMucus']>>([
  'dry',
  'sticky',
  'creamy',
  'egg_white',
  'watery',
]);
const VALID_MOODS = new Set<NonNullable<DayRecord['mood']>>([
  'happy',
  'calm',
  'anxious',
  'sad',
  'irritable',
  'energetic',
]);
const VALID_CATEGORIES = new Set<SymptomCategory>([
  'pain',
  'mood',
  'digestive',
  'skin',
  'energy',
  'sleep',
  'cravings',
  'discharge',
]);

interface DbCalendarRow {
  record_date: string;
  flow: FlowIntensity;
  temperature: number | null;
  cervical_mucus: DayRecord['cervicalMucus'] | null;
  energy_level: number | null;
  cramps_pain_level: number | null;
  mood: DayRecord['mood'] | null;
  symptoms_encrypted: string | null;
  intercourse_encrypted: string | null;
  notes_encrypted: string | null;
  exercises_encrypted?: string | null;
}

export interface CalendarSyncResult {
  configured: boolean;
  tableReady: boolean;
  records: Record<string, DayRecord>;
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

function createCalendarClient(): SupabaseClient | null {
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
    (Boolean(error.message?.includes('calendar_day_records')) &&
      !Boolean(error.message?.includes('exercises_encrypted')))
  );
}

function isMissingExercisesColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    Boolean(error.message?.includes('exercises_encrypted'))
  );
}

/**
 * Validación y lista blanca estricta de campos para bloquear manipulación de payload.
 * Descarta automáticamente propiedades no autorizadas (id, user_id, owner_token_hash, created_at, etc.).
 */
export function sanitizeDayRecord(input: unknown, expectedDate?: string): DayRecord {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Formato de registro diario inválido.');
  }

  const raw = input as Record<string, unknown>;
  const date = typeof raw.date === 'string' ? raw.date.trim() : '';

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('Fecha inválida (se requiere YYYY-MM-DD).');
  }

  if (expectedDate && date !== expectedDate) {
    throw new Error('La fecha del cuerpo no coincide con la ruta solicitada.');
  }

  const parsedDate = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    throw new Error('Fecha de calendario inexistente.');
  }

  const flow: FlowIntensity =
    typeof raw.flow === 'string' && VALID_FLOWS.has(raw.flow as FlowIntensity)
      ? (raw.flow as FlowIntensity)
      : 'none';

  let temperature: number | undefined;
  if (typeof raw.temperature === 'number' && Number.isFinite(raw.temperature)) {
    if (raw.temperature >= 34 && raw.temperature <= 42) {
      temperature = Math.round(raw.temperature * 100) / 100;
    }
  }

  const cervicalMucus =
    typeof raw.cervicalMucus === 'string' &&
    VALID_MUCUS.has(raw.cervicalMucus as NonNullable<DayRecord['cervicalMucus']>)
      ? (raw.cervicalMucus as DayRecord['cervicalMucus'])
      : undefined;

  let energyLevel: number | undefined;
  if (typeof raw.energyLevel === 'number' && Number.isFinite(raw.energyLevel)) {
    const rounded = Math.round(raw.energyLevel);
    if (rounded >= 1 && rounded <= 10) {
      energyLevel = rounded;
    }
  }

  let crampsPainLevel: number | undefined;
  if (typeof raw.crampsPainLevel === 'number' && Number.isFinite(raw.crampsPainLevel)) {
    const rounded = Math.round(raw.crampsPainLevel);
    if (rounded >= 0 && rounded <= 20) {
      crampsPainLevel = rounded;
    }
  }

  const mood =
    typeof raw.mood === 'string' && VALID_MOODS.has(raw.mood as NonNullable<DayRecord['mood']>)
      ? (raw.mood as DayRecord['mood'])
      : undefined;

  const symptoms: DailySymptom[] = [];
  if (Array.isArray(raw.symptoms)) {
    for (const item of raw.symptoms.slice(0, 30)) {
      if (!item || typeof item !== 'object') continue;
      const s = item as Record<string, unknown>;
      const id = typeof s.id === 'string' ? s.id.trim().slice(0, 64) : '';
      const name = typeof s.name === 'string' ? s.name.trim().slice(0, 120) : '';
      const category =
        typeof s.category === 'string' && VALID_CATEGORIES.has(s.category as SymptomCategory)
          ? (s.category as SymptomCategory)
          : 'pain';
      const severity = s.severity === 1 || s.severity === 2 || s.severity === 3 ? s.severity : 1;
      if (id && name) {
        symptoms.push({ id, name, category, severity });
      }
    }
  }

  let intercourse: IntercourseRecord | undefined;
  if (raw.intercourse && typeof raw.intercourse === 'object' && !Array.isArray(raw.intercourse)) {
    const ic = raw.intercourse as Record<string, unknown>;
    if (ic.hadSex === true) {
      intercourse = {
        hadSex: true,
        protected: typeof ic.protected === 'boolean' ? ic.protected : undefined,
        orgasm: typeof ic.orgasm === 'boolean' ? ic.orgasm : undefined,
        notes: typeof ic.notes === 'string' ? ic.notes.trim().slice(0, 1000) : undefined,
      };
    }
  }

  const exercises: LoggedExercise[] = [];
  if (Array.isArray(raw.exercises)) {
    for (const item of raw.exercises.slice(0, 30)) {
      if (!item || typeof item !== 'object') continue;
      const ex = item as Record<string, unknown>;
      const id = typeof ex.id === 'string' ? ex.id.trim().slice(0, 80) : '';
      const name = typeof ex.name === 'string' ? ex.name.trim().slice(0, 140) : '';
      const durationOrReps =
        typeof ex.durationOrReps === 'string' ? ex.durationOrReps.trim().slice(0, 80) : '';
      const targetArea =
        typeof ex.targetArea === 'string' ? ex.targetArea.trim().slice(0, 120) : undefined;
      const completedAt =
        typeof ex.completedAt === 'string' && !Number.isNaN(Date.parse(ex.completedAt))
          ? ex.completedAt
          : new Date().toISOString();
      if (id && name) {
        exercises.push({
          id,
          name,
          durationOrReps: durationOrReps || '10-15 min',
          ...(targetArea ? { targetArea } : {}),
          completedAt,
        });
      }
    }
  }

  const notes =
    typeof raw.notes === 'string' && raw.notes.trim() !== ''
      ? raw.notes.trim().slice(0, 2000)
      : undefined;

  return {
    date,
    flow,
    symptoms,
    ...(exercises.length > 0 ? { exercises } : {}),
    ...(intercourse ? { intercourse } : {}),
    ...(temperature !== undefined ? { temperature } : {}),
    ...(cervicalMucus ? { cervicalMucus } : {}),
    ...(notes !== undefined ? { notes } : {}),
    ...(energyLevel !== undefined ? { energyLevel } : {}),
    ...(crampsPainLevel !== undefined ? { crampsPainLevel } : {}),
    ...(mood ? { mood } : {}),
  };
}

function rowToDayRecord(row: DbCalendarRow): DayRecord {
  const symptoms = decryptSensitiveJson<DailySymptom[]>(row.symptoms_encrypted, []);
  const exercises = decryptSensitiveJson<LoggedExercise[]>(row.exercises_encrypted, []);
  const intercourse = decryptSensitiveJson<IntercourseRecord | undefined>(
    row.intercourse_encrypted,
    undefined
  );
  const notes = decryptSensitiveJson<string | undefined>(row.notes_encrypted, undefined);

  return {
    date: row.record_date,
    flow: row.flow || 'none',
    symptoms: Array.isArray(symptoms) ? symptoms : [],
    ...(Array.isArray(exercises) && exercises.length > 0 ? { exercises } : {}),
    ...(intercourse ? { intercourse } : {}),
    ...(row.temperature !== null && row.temperature !== undefined
      ? { temperature: Number(row.temperature) }
      : {}),
    ...(row.cervical_mucus ? { cervicalMucus: row.cervical_mucus } : {}),
    ...(notes !== undefined && notes !== '' ? { notes } : {}),
    ...(row.energy_level !== null && row.energy_level !== undefined
      ? { energyLevel: Number(row.energy_level) }
      : {}),
    ...(row.cramps_pain_level !== null && row.cramps_pain_level !== undefined
      ? { crampsPainLevel: Number(row.cramps_pain_level) }
      : {}),
    ...(row.mood ? { mood: row.mood } : {}),
  };
}

function dayRecordToEncryptedPayload(record: DayRecord, includeExercises = true) {
  return {
    flow: record.flow || 'none',
    temperature: record.temperature ?? null,
    cervical_mucus: record.cervicalMucus ?? null,
    energy_level: record.energyLevel ?? null,
    cramps_pain_level: record.crampsPainLevel ?? null,
    mood: record.mood ?? null,
    symptoms_encrypted: encryptSensitiveJson(record.symptoms),
    intercourse_encrypted: encryptSensitiveJson(record.intercourse),
    notes_encrypted: encryptSensitiveJson(record.notes),
    ...(includeExercises
      ? { exercises_encrypted: encryptSensitiveJson(record.exercises || []) }
      : {}),
  };
}

export async function listCalendarRecordsFromSupabase(): Promise<CalendarSyncResult> {
  const supabase = createCalendarClient();
  if (!supabase) {
    return {
      configured: false,
      tableReady: false,
      records: {},
      message: 'Supabase no configurado en variables de entorno.',
    };
  }

  const baseCols =
    'record_date, flow, temperature, cervical_mucus, energy_level, cramps_pain_level, mood, symptoms_encrypted, intercourse_encrypted, notes_encrypted';

  let { data, error } = await supabase
    .from('calendar_day_records')
    .select(`${baseCols}, exercises_encrypted`)
    .order('record_date', { ascending: true });

  if (error && isMissingExercisesColumnError(error)) {
    const fallback = await supabase
      .from('calendar_day_records')
      .select(baseCols)
      .order('record_date', { ascending: true });
    data = fallback.data as any;
    error = fallback.error;
  }

  if (error) {
    if (isMissingTableError(error)) {
      return {
        configured: true,
        tableReady: false,
        records: {},
        message: 'Ejecuta el script SQL 01_calendar_schema.sql en Supabase para activar la tabla.',
      };
    }
    throw new Error(error.message);
  }

  const records: Record<string, DayRecord> = {};
  for (const row of (data || []) as DbCalendarRow[]) {
    records[row.record_date] = rowToDayRecord(row);
  }

  return {
    configured: true,
    tableReady: true,
    records,
  };
}

export async function upsertCalendarRecordInSupabase(
  rawInput: unknown,
  expectedDate?: string
): Promise<{ tableReady: boolean; record: DayRecord }> {
  const cleanRecord = sanitizeDayRecord(rawInput, expectedDate);
  const supabase = createCalendarClient();

  if (!supabase) {
    return { tableReady: false, record: cleanRecord };
  }

  const payload = dayRecordToEncryptedPayload(cleanRecord, true);

  // Verificar si ya existe la fecha para este propietario (protegido por RLS)
  const { data: existing, error: selectError } = await supabase
    .from('calendar_day_records')
    .select('id')
    .eq('record_date', cleanRecord.date)
    .maybeSingle();

  if (selectError) {
    if (isMissingTableError(selectError)) {
      return { tableReady: false, record: cleanRecord };
    }
    throw new Error(selectError.message);
  }

  if (existing?.id) {
    let { error: updateError } = await supabase
      .from('calendar_day_records')
      .update(payload)
      .eq('record_date', cleanRecord.date);

    if (updateError && isMissingExercisesColumnError(updateError)) {
      const fallbackUpdate = await supabase
        .from('calendar_day_records')
        .update(dayRecordToEncryptedPayload(cleanRecord, false))
        .eq('record_date', cleanRecord.date);
      updateError = fallbackUpdate.error;
    }

    if (updateError) {
      throw new Error(updateError.message);
    }
  } else {
    let { error: insertError } = await supabase.from('calendar_day_records').insert({
      record_date: cleanRecord.date,
      ...payload,
    });

    if (insertError && isMissingExercisesColumnError(insertError)) {
      const fallbackInsert = await supabase.from('calendar_day_records').insert({
        record_date: cleanRecord.date,
        ...dayRecordToEncryptedPayload(cleanRecord, false),
      });
      insertError = fallbackInsert.error;
    }

    if (insertError) {
      throw new Error(insertError.message);
    }
  }

  return { tableReady: true, record: cleanRecord };
}

export async function syncMissingCalendarRecordsToSupabase(
  rawRecords: unknown[]
): Promise<{ tableReady: boolean; syncedCount: number }> {
  const supabase = createCalendarClient();
  if (!supabase || !Array.isArray(rawRecords) || rawRecords.length === 0) {
    return { tableReady: false, syncedCount: 0 };
  }

  const { data: existingRows, error: selectError } = await supabase
    .from('calendar_day_records')
    .select('record_date');

  if (selectError) {
    if (isMissingTableError(selectError)) {
      return { tableReady: false, syncedCount: 0 };
    }
    throw new Error(selectError.message);
  }

  const existingDates = new Set(
    ((existingRows || []) as { record_date: string }[]).map((r) => r.record_date)
  );

  const sanitizedMissing: DayRecord[] = [];
  for (const item of rawRecords.slice(0, 366)) {
    const clean = sanitizeDayRecord(item);
    if (!existingDates.has(clean.date)) {
      sanitizedMissing.push(clean);
    }
  }

  if (sanitizedMissing.length === 0) {
    return { tableReady: true, syncedCount: 0 };
  }

  let { error: insertError } = await supabase
    .from('calendar_day_records')
    .insert(
      sanitizedMissing.map((clean) => ({
        record_date: clean.date,
        ...dayRecordToEncryptedPayload(clean, true),
      }))
    );

  if (insertError && isMissingExercisesColumnError(insertError)) {
    const fallbackInsert = await supabase
      .from('calendar_day_records')
      .insert(
        sanitizedMissing.map((clean) => ({
          record_date: clean.date,
          ...dayRecordToEncryptedPayload(clean, false),
        }))
      );
    insertError = fallbackInsert.error;
  }

  if (insertError) {
    throw new Error(insertError.message);
  }

  return { tableReady: true, syncedCount: sanitizedMissing.length };
}

export async function deleteCalendarRecordFromSupabase(
  rawDate: string
): Promise<{ tableReady: boolean; deleted: boolean; date: string }> {
  const date = typeof rawDate === 'string' ? rawDate.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('Fecha inválida (se requiere YYYY-MM-DD).');
  }

  const parsedDate = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    throw new Error('Fecha de calendario inexistente.');
  }

  const supabase = createCalendarClient();
  if (!supabase) {
    return { tableReady: false, deleted: false, date };
  }

  // Intentar primero vía RPC segura por fecha (02_calendar_delete_setup.sql)
  const { data: rpcDeleted, error: rpcError } = await supabase.rpc('delete_calendar_day_record', {
    p_record_date: date,
  });

  if (!rpcError) {
    return { tableReady: true, deleted: Boolean(rpcDeleted), date };
  }

  // Fallback si solo se ejecutó 01_calendar_schema.sql: DELETE directo protegido por RLS
  const { error: deleteError } = await supabase
    .from('calendar_day_records')
    .delete()
    .eq('record_date', date);

  if (deleteError) {
    if (isMissingTableError(deleteError)) {
      return { tableReady: false, deleted: false, date };
    }
    throw new Error(deleteError.message);
  }

  return { tableReady: true, deleted: true, date };
}

