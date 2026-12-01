import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type {
  DailyHabits,
  FeastCompensation,
  LoggedExercise,
  MealRecord,
} from '../src/types/index.ts';
import { decryptSensitiveJson, encryptSensitiveJson } from './cryptoUtils.ts';

const VALID_ACTIVITY_LEVELS = new Set<DailyHabits['activityLevel']>([
  'sedentary',
  'light',
  'moderate',
  'intense',
]);
const VALID_MEAL_TYPES = new Set<MealRecord['type']>(['breakfast', 'lunch', 'dinner', 'snack']);
const VALID_MEAL_TAGS = new Set<MealRecord['tags'][number]>([
  'protein',
  'refined_carbs',
  'complex_carbs',
  'fiber',
  'healthy_fats',
  'added_sugar',
  'ultraprocessed',
]);
const VALID_POST_MEAL_ENERGY = new Set<NonNullable<MealRecord['postMealEnergy']>>([
  'high',
  'normal',
  'slump',
]);
const VALID_CRAVINGS = new Set<DailyHabits['cravings'][number]>([
  'sugar',
  'salty',
  'carbs',
  'chocolate',
  'none',
]);

interface DbHabitRow {
  habit_date: string;
  sleep_hours: number;
  sleep_quality: number;
  bed_time: string | null;
  wake_time: string | null;
  activity_level: DailyHabits['activityLevel'];
  water_liters: number | null;
  water_glasses: number | null;
  sleep_score: number | null;
  night_awakenings: number | null;
  deep_sleep_minutes: number | null;
  rem_sleep_minutes: number | null;
  meals_encrypted: string | null;
  cravings_encrypted: string | null;
  activity_details_encrypted: string | null;
  sleep_details_encrypted: string | null;
  feast_compensation_encrypted: string | null;
}

interface EncryptedCravingsBundle {
  cravings: DailyHabits['cravings'];
  specificCravings?: string[];
  cravingNotes?: string;
}

interface EncryptedActivityBundle {
  activityNotes?: string;
  exercises?: LoggedExercise[];
  completedDailyHabits: string[];
}

interface EncryptedSleepBundle {
  windDownHabits?: string[];
  sleepNotes?: string;
}

export interface HabitsSyncResult {
  configured: boolean;
  tableReady: boolean;
  habits: Record<string, DailyHabits>;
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

function createHabitsClient(): SupabaseClient | null {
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
    Boolean(error.message?.includes('daily_habits_records'))
  );
}

function validateHabitDate(rawDate: unknown): string {
  const date = typeof rawDate === 'string' ? rawDate.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('Fecha inválida (se requiere YYYY-MM-DD).');
  }
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new Error('Fecha de hábitos inexistente.');
  }
  return date;
}

function sanitizeTimeHHMM(rawTime: unknown): string | undefined {
  if (typeof rawTime !== 'string') return undefined;
  const trimmed = rawTime.trim();
  if (!/^\d{2}:\d{2}$/.test(trimmed)) return undefined;
  const [hh, mm] = trimmed.split(':').map(Number);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return undefined;
  return trimmed;
}

/**
 * Validación y lista blanca estricta de DailyHabits para bloquear manipulación de campos.
 */
export function sanitizeDailyHabit(input: unknown, expectedDate?: string): DailyHabits {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Formato de hábitos diarios inválido.');
  }

  const raw = input as Record<string, unknown>;
  const date = validateHabitDate(raw.date);
  if (expectedDate && date !== expectedDate) {
    throw new Error('La fecha del cuerpo no coincide con la ruta solicitada.');
  }

  const sleepHours =
    typeof raw.sleepHours === 'number' && Number.isFinite(raw.sleepHours)
      ? Math.max(0, Math.min(24, Math.round(raw.sleepHours * 100) / 100))
      : 0;

  const rawQual = typeof raw.sleepQuality === 'number' ? Math.round(raw.sleepQuality) : 4;
  const sleepQuality: DailyHabits['sleepQuality'] =
    rawQual >= 1 && rawQual <= 5 ? (rawQual as DailyHabits['sleepQuality']) : 4;

  const bedTime = sanitizeTimeHHMM(raw.bedTime);
  const wakeTime = sanitizeTimeHHMM(raw.wakeTime);

  const activityLevel: DailyHabits['activityLevel'] =
    typeof raw.activityLevel === 'string' &&
    VALID_ACTIVITY_LEVELS.has(raw.activityLevel as DailyHabits['activityLevel'])
      ? (raw.activityLevel as DailyHabits['activityLevel'])
      : 'moderate';

  const activityNotes =
    typeof raw.activityNotes === 'string' && raw.activityNotes.trim() !== ''
      ? raw.activityNotes.trim().slice(0, 1500)
      : undefined;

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

  const meals: MealRecord[] = [];
  if (Array.isArray(raw.meals)) {
    for (const item of raw.meals.slice(0, 30)) {
      if (!item || typeof item !== 'object') continue;
      const m = item as Record<string, unknown>;
      const type =
        typeof m.type === 'string' && VALID_MEAL_TYPES.has(m.type as MealRecord['type'])
          ? (m.type as MealRecord['type'])
          : 'snack';
      const description =
        typeof m.description === 'string' ? m.description.trim().slice(0, 400) : '';
      if (!description) continue;

      const tags: MealRecord['tags'] = [];
      if (Array.isArray(m.tags)) {
        for (const t of m.tags.slice(0, 10)) {
          if (typeof t === 'string' && VALID_MEAL_TAGS.has(t as MealRecord['tags'][number])) {
            tags.push(t as MealRecord['tags'][number]);
          }
        }
      }

      const postMealEnergy =
        typeof m.postMealEnergy === 'string' &&
        VALID_POST_MEAL_ENERGY.has(m.postMealEnergy as NonNullable<MealRecord['postMealEnergy']>)
          ? (m.postMealEnergy as MealRecord['postMealEnergy'])
          : undefined;

      const autoAnalysisExplanation =
        typeof m.autoAnalysisExplanation === 'string' && m.autoAnalysisExplanation.trim() !== ''
          ? m.autoAnalysisExplanation.trim().slice(0, 500)
          : undefined;

      meals.push({
        type,
        description,
        tags,
        ...(postMealEnergy ? { postMealEnergy } : {}),
        ...(autoAnalysisExplanation ? { autoAnalysisExplanation } : {}),
      });
    }
  }

  let waterLiters: number | undefined;
  if (typeof raw.waterLiters === 'number' && Number.isFinite(raw.waterLiters)) {
    waterLiters = Math.max(0, Math.min(15, Math.round(raw.waterLiters * 100) / 100));
  }

  let waterGlasses: number | undefined;
  if (typeof raw.waterGlasses === 'number' && Number.isFinite(raw.waterGlasses)) {
    waterGlasses = Math.max(0, Math.min(60, Math.round(raw.waterGlasses)));
  }

  const cravings: DailyHabits['cravings'] = [];
  if (Array.isArray(raw.cravings)) {
    for (const c of raw.cravings.slice(0, 10)) {
      if (typeof c === 'string' && VALID_CRAVINGS.has(c as DailyHabits['cravings'][number])) {
        cravings.push(c as DailyHabits['cravings'][number]);
      }
    }
  }
  if (cravings.length === 0) {
    cravings.push('none');
  }

  const specificCravings: string[] = [];
  if (Array.isArray(raw.specificCravings)) {
    for (const sc of raw.specificCravings.slice(0, 30)) {
      if (typeof sc === 'string' && sc.trim() !== '') {
        specificCravings.push(sc.trim().slice(0, 100));
      }
    }
  }

  const cravingNotes =
    typeof raw.cravingNotes === 'string' && raw.cravingNotes.trim() !== ''
      ? raw.cravingNotes.trim().slice(0, 1500)
      : undefined;

  const completedDailyHabits: string[] = [];
  if (Array.isArray(raw.completedDailyHabits)) {
    for (const h of raw.completedDailyHabits.slice(0, 30)) {
      if (typeof h === 'string' && h.trim() !== '') {
        completedDailyHabits.push(h.trim().slice(0, 80));
      }
    }
  }

  let feastCompensation: FeastCompensation | undefined;
  if (raw.feastCompensation && typeof raw.feastCompensation === 'object' && !Array.isArray(raw.feastCompensation)) {
    const fc = raw.feastCompensation as Record<string, unknown>;
    const mode = fc.mode === 'pre' || fc.mode === 'post' ? fc.mode : null;
    if (mode && fc.appliedAdjustments && typeof fc.appliedAdjustments === 'object') {
      const adj = fc.appliedAdjustments as Record<string, unknown>;
      const selectedFoods = Array.isArray(fc.selectedFoods)
        ? fc.selectedFoods
            .filter((f): f is string => typeof f === 'string' && f.trim() !== '')
            .slice(0, 20)
            .map((f) => f.trim().slice(0, 100))
        : [];
      feastCompensation = {
        mode,
        timingDescription:
          typeof fc.timingDescription === 'string'
            ? fc.timingDescription.trim().slice(0, 150)
            : undefined,
        selectedFoods,
        customNotes:
          typeof fc.customNotes === 'string' ? fc.customNotes.trim().slice(0, 600) : undefined,
        appliedAdjustments: {
          hydrationTarget: String(adj.hydrationTarget || '').slice(0, 200),
          glut4WalkMinutes:
            typeof adj.glut4WalkMinutes === 'number' && Number.isFinite(adj.glut4WalkMinutes)
              ? Math.max(0, Math.min(180, Math.round(adj.glut4WalkMinutes)))
              : 15,
          digestiveRemedy: String(adj.digestiveRemedy || '').slice(0, 300),
          nextMealRecommendation: String(adj.nextMealRecommendation || '').slice(0, 300),
          scientificReassurance: String(adj.scientificReassurance || '').slice(0, 500),
        },
        isActive: Boolean(fc.isActive),
        loggedAt:
          typeof fc.loggedAt === 'string' && !Number.isNaN(Date.parse(fc.loggedAt))
            ? fc.loggedAt
            : new Date().toISOString(),
      };
    }
  }

  let sleepScore: number | undefined;
  if (typeof raw.sleepScore === 'number' && Number.isFinite(raw.sleepScore)) {
    sleepScore = Math.max(0, Math.min(100, Math.round(raw.sleepScore)));
  }

  let nightAwakenings: number | undefined;
  if (typeof raw.nightAwakenings === 'number' && Number.isFinite(raw.nightAwakenings)) {
    nightAwakenings = Math.max(0, Math.min(30, Math.round(raw.nightAwakenings)));
  }

  let deepSleepEstimatedMinutes: number | undefined;
  if (
    typeof raw.deepSleepEstimatedMinutes === 'number' &&
    Number.isFinite(raw.deepSleepEstimatedMinutes)
  ) {
    deepSleepEstimatedMinutes = Math.max(
      0,
      Math.min(1440, Math.round(raw.deepSleepEstimatedMinutes))
    );
  }

  let remSleepEstimatedMinutes: number | undefined;
  if (
    typeof raw.remSleepEstimatedMinutes === 'number' &&
    Number.isFinite(raw.remSleepEstimatedMinutes)
  ) {
    remSleepEstimatedMinutes = Math.max(
      0,
      Math.min(1440, Math.round(raw.remSleepEstimatedMinutes))
    );
  }

  const windDownHabits: string[] = [];
  if (Array.isArray(raw.windDownHabits)) {
    for (const wh of raw.windDownHabits.slice(0, 20)) {
      if (typeof wh === 'string' && wh.trim() !== '') {
        windDownHabits.push(wh.trim().slice(0, 80));
      }
    }
  }

  const sleepNotes =
    typeof raw.sleepNotes === 'string' && raw.sleepNotes.trim() !== ''
      ? raw.sleepNotes.trim().slice(0, 1500)
      : undefined;

  return {
    date,
    sleepHours,
    sleepQuality,
    ...(bedTime ? { bedTime } : {}),
    ...(wakeTime ? { wakeTime } : {}),
    activityLevel,
    ...(activityNotes !== undefined ? { activityNotes } : {}),
    ...(exercises.length > 0 ? { exercises } : {}),
    meals,
    ...(waterLiters !== undefined ? { waterLiters } : {}),
    ...(waterGlasses !== undefined ? { waterGlasses } : {}),
    cravings,
    ...(specificCravings.length > 0 ? { specificCravings } : {}),
    ...(cravingNotes !== undefined ? { cravingNotes } : {}),
    completedDailyHabits,
    ...(feastCompensation ? { feastCompensation } : {}),
    ...(sleepScore !== undefined ? { sleepScore } : {}),
    ...(nightAwakenings !== undefined ? { nightAwakenings } : {}),
    ...(deepSleepEstimatedMinutes !== undefined ? { deepSleepEstimatedMinutes } : {}),
    ...(remSleepEstimatedMinutes !== undefined ? { remSleepEstimatedMinutes } : {}),
    ...(windDownHabits.length > 0 ? { windDownHabits } : {}),
    ...(sleepNotes !== undefined ? { sleepNotes } : {}),
  };
}

function rowToDailyHabit(row: DbHabitRow): DailyHabits {
  const meals = decryptSensitiveJson<MealRecord[]>(row.meals_encrypted, []);
  const cravingsBundle = decryptSensitiveJson<EncryptedCravingsBundle>(row.cravings_encrypted, {
    cravings: ['none'],
  });
  const activityBundle = decryptSensitiveJson<EncryptedActivityBundle>(
    row.activity_details_encrypted,
    { completedDailyHabits: [] }
  );
  const sleepBundle = decryptSensitiveJson<EncryptedSleepBundle>(row.sleep_details_encrypted, {});
  const feastCompensation = decryptSensitiveJson<FeastCompensation | undefined>(
    row.feast_compensation_encrypted,
    undefined
  );

  return {
    date: row.habit_date,
    sleepHours: Number(row.sleep_hours ?? 0),
    sleepQuality: (Number(row.sleep_quality ?? 4) as DailyHabits['sleepQuality']) || 4,
    ...(row.bed_time ? { bedTime: row.bed_time } : {}),
    ...(row.wake_time ? { wakeTime: row.wake_time } : {}),
    activityLevel: row.activity_level || 'moderate',
    ...(activityBundle.activityNotes ? { activityNotes: activityBundle.activityNotes } : {}),
    ...(Array.isArray(activityBundle.exercises) && activityBundle.exercises.length > 0
      ? { exercises: activityBundle.exercises }
      : {}),
    meals: Array.isArray(meals) ? meals : [],
    ...(row.water_liters !== null && row.water_liters !== undefined
      ? { waterLiters: Number(row.water_liters) }
      : {}),
    ...(row.water_glasses !== null && row.water_glasses !== undefined
      ? { waterGlasses: Number(row.water_glasses) }
      : {}),
    cravings:
      Array.isArray(cravingsBundle.cravings) && cravingsBundle.cravings.length > 0
        ? cravingsBundle.cravings
        : ['none'],
    ...(Array.isArray(cravingsBundle.specificCravings) && cravingsBundle.specificCravings.length > 0
      ? { specificCravings: cravingsBundle.specificCravings }
      : {}),
    ...(cravingsBundle.cravingNotes ? { cravingNotes: cravingsBundle.cravingNotes } : {}),
    completedDailyHabits: Array.isArray(activityBundle.completedDailyHabits)
      ? activityBundle.completedDailyHabits
      : [],
    ...(feastCompensation ? { feastCompensation } : {}),
    ...(row.sleep_score !== null && row.sleep_score !== undefined
      ? { sleepScore: Number(row.sleep_score) }
      : {}),
    ...(row.night_awakenings !== null && row.night_awakenings !== undefined
      ? { nightAwakenings: Number(row.night_awakenings) }
      : {}),
    ...(row.deep_sleep_minutes !== null && row.deep_sleep_minutes !== undefined
      ? { deepSleepEstimatedMinutes: Number(row.deep_sleep_minutes) }
      : {}),
    ...(row.rem_sleep_minutes !== null && row.rem_sleep_minutes !== undefined
      ? { remSleepEstimatedMinutes: Number(row.rem_sleep_minutes) }
      : {}),
    ...(Array.isArray(sleepBundle.windDownHabits) && sleepBundle.windDownHabits.length > 0
      ? { windDownHabits: sleepBundle.windDownHabits }
      : {}),
    ...(sleepBundle.sleepNotes ? { sleepNotes: sleepBundle.sleepNotes } : {}),
  };
}

function dailyHabitToEncryptedPayload(habit: DailyHabits) {
  const cravingsBundle: EncryptedCravingsBundle = {
    cravings: habit.cravings,
    ...(habit.specificCravings ? { specificCravings: habit.specificCravings } : {}),
    ...(habit.cravingNotes ? { cravingNotes: habit.cravingNotes } : {}),
  };

  const activityBundle: EncryptedActivityBundle = {
    ...(habit.activityNotes ? { activityNotes: habit.activityNotes } : {}),
    ...(habit.exercises ? { exercises: habit.exercises } : {}),
    completedDailyHabits: habit.completedDailyHabits || [],
  };

  const sleepBundle: EncryptedSleepBundle | undefined =
    habit.windDownHabits || habit.sleepNotes
      ? {
          ...(habit.windDownHabits ? { windDownHabits: habit.windDownHabits } : {}),
          ...(habit.sleepNotes ? { sleepNotes: habit.sleepNotes } : {}),
        }
      : undefined;

  return {
    sleep_hours: habit.sleepHours,
    sleep_quality: habit.sleepQuality,
    bed_time: habit.bedTime ?? null,
    wake_time: habit.wakeTime ?? null,
    activity_level: habit.activityLevel,
    water_liters: habit.waterLiters ?? null,
    water_glasses: habit.waterGlasses ?? null,
    sleep_score: habit.sleepScore ?? null,
    night_awakenings: habit.nightAwakenings ?? null,
    deep_sleep_minutes: habit.deepSleepEstimatedMinutes ?? null,
    rem_sleep_minutes: habit.remSleepEstimatedMinutes ?? null,
    meals_encrypted: encryptSensitiveJson(habit.meals),
    cravings_encrypted: encryptSensitiveJson(cravingsBundle),
    activity_details_encrypted: encryptSensitiveJson(activityBundle),
    sleep_details_encrypted: encryptSensitiveJson(sleepBundle),
    feast_compensation_encrypted: encryptSensitiveJson(habit.feastCompensation),
  };
}

export async function listHabitsFromSupabase(): Promise<HabitsSyncResult> {
  const supabase = createHabitsClient();
  if (!supabase) {
    return {
      configured: false,
      tableReady: false,
      habits: {},
      message: 'Supabase no configurado en variables de entorno.',
    };
  }

  const { data, error } = await supabase
    .from('daily_habits_records')
    .select(
      'habit_date, sleep_hours, sleep_quality, bed_time, wake_time, activity_level, water_liters, water_glasses, sleep_score, night_awakenings, deep_sleep_minutes, rem_sleep_minutes, meals_encrypted, cravings_encrypted, activity_details_encrypted, sleep_details_encrypted, feast_compensation_encrypted'
    )
    .order('habit_date', { ascending: true });

  if (error) {
    if (isMissingTableError(error)) {
      return {
        configured: true,
        tableReady: false,
        habits: {},
        message: 'Ejecuta 05_habits_schema.sql en Supabase para activar el módulo Hábitos.',
      };
    }
    throw new Error(error.message);
  }

  const habits: Record<string, DailyHabits> = {};
  for (const row of (data || []) as DbHabitRow[]) {
    habits[row.habit_date] = rowToDailyHabit(row);
  }

  return {
    configured: true,
    tableReady: true,
    habits,
  };
}

export async function upsertHabitInSupabase(
  rawInput: unknown,
  expectedDate?: string
): Promise<{ tableReady: boolean; habit: DailyHabits }> {
  const cleanHabit = sanitizeDailyHabit(rawInput, expectedDate);
  const supabase = createHabitsClient();

  if (!supabase) {
    return { tableReady: false, habit: cleanHabit };
  }

  const payload = dailyHabitToEncryptedPayload(cleanHabit);

  const { data: existing, error: selectError } = await supabase
    .from('daily_habits_records')
    .select('id')
    .eq('habit_date', cleanHabit.date)
    .maybeSingle();

  if (selectError) {
    if (isMissingTableError(selectError)) {
      return { tableReady: false, habit: cleanHabit };
    }
    throw new Error(selectError.message);
  }

  if (existing?.id) {
    const { error: updateError } = await supabase
      .from('daily_habits_records')
      .update(payload)
      .eq('habit_date', cleanHabit.date);

    if (updateError) {
      throw new Error(updateError.message);
    }
  } else {
    const { error: insertError } = await supabase.from('daily_habits_records').insert({
      habit_date: cleanHabit.date,
      ...payload,
    });

    if (insertError) {
      throw new Error(insertError.message);
    }
  }

  return { tableReady: true, habit: cleanHabit };
}

export async function syncMissingHabitsToSupabase(
  rawHabits: unknown[]
): Promise<{ tableReady: boolean; syncedCount: number }> {
  const supabase = createHabitsClient();
  if (!supabase || !Array.isArray(rawHabits) || rawHabits.length === 0) {
    return { tableReady: false, syncedCount: 0 };
  }

  const { data: existingRows, error: selectError } = await supabase
    .from('daily_habits_records')
    .select('habit_date');

  if (selectError) {
    if (isMissingTableError(selectError)) {
      return { tableReady: false, syncedCount: 0 };
    }
    throw new Error(selectError.message);
  }

  const existingDates = new Set(
    ((existingRows || []) as { habit_date: string }[]).map((r) => r.habit_date)
  );

  const sanitizedMissing: DailyHabits[] = [];
  for (const item of rawHabits.slice(0, 366)) {
    const clean = sanitizeDailyHabit(item);
    if (!existingDates.has(clean.date)) {
      sanitizedMissing.push(clean);
    }
  }

  if (sanitizedMissing.length === 0) {
    return { tableReady: true, syncedCount: 0 };
  }

  const { error: insertError } = await supabase.from('daily_habits_records').insert(
    sanitizedMissing.map((clean) => ({
      habit_date: clean.date,
      ...dailyHabitToEncryptedPayload(clean),
    }))
  );

  if (insertError) {
    throw new Error(insertError.message);
  }

  return { tableReady: true, syncedCount: sanitizedMissing.length };
}

export async function deleteHabitFromSupabase(
  rawDate: string
): Promise<{ tableReady: boolean; deleted: boolean; date: string }> {
  const date = validateHabitDate(rawDate);

  const supabase = createHabitsClient();
  if (!supabase) {
    return { tableReady: false, deleted: false, date };
  }

  const { data: rpcDeleted, error: rpcError } = await supabase.rpc('delete_daily_habit_record', {
    p_habit_date: date,
  });

  if (!rpcError) {
    return { tableReady: true, deleted: Boolean(rpcDeleted), date };
  }

  const { error: deleteError } = await supabase
    .from('daily_habits_records')
    .delete()
    .eq('habit_date', date);

  if (deleteError) {
    if (isMissingTableError(deleteError)) {
      return { tableReady: false, deleted: false, date };
    }
    throw new Error(deleteError.message);
  }

  return { tableReady: true, deleted: true, date };
}
