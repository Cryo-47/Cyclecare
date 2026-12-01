import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type {
  AiPreferencesAnalysis,
  InsulinTestResult,
  UserProfile,
} from '../src/types/index.ts';
import { decryptSensitiveJson, encryptSensitiveJson } from './cryptoUtils.ts';

interface DbUserProfileRow {
  profile_key: string;
  identity_encrypted: string;
  preferences_encrypted: string | null;
  insulin_test_encrypted: string | null;
}

interface EncryptedIdentityBundle {
  name: string;
  age: number;
  birthDate?: string;
  heightCm: number;
  currentWeightKg: number;
  targetWeightKg?: number;
  averageCycleLength: number;
  averagePeriodLength: number;
  hasCompletedOnboarding: boolean;
}

interface EncryptedPreferencesBundle {
  dislikedFoods?: string[];
  favoriteMeals?: string[];
  favoriteSweets?: string[];
  favoriteCravings?: string[];
  aiPreferencesAnalysis?: AiPreferencesAnalysis;
}

export interface ProfileSyncResult {
  configured: boolean;
  tableReady: boolean;
  profile: UserProfile | null;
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

function createProfileClient(): SupabaseClient | null {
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
    Boolean(error.message?.includes('user_profiles'))
  );
}

function sanitizeStringList(rawList: unknown, maxItems = 40, maxLen = 120): string[] | undefined {
  if (!Array.isArray(rawList)) return undefined;
  const cleaned: string[] = [];
  const seen = new Set<string>();
  for (const item of rawList.slice(0, maxItems)) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, maxLen);
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(trimmed);
  }
  return cleaned;
}

function sanitizeDateString(rawDate: unknown): string | undefined {
  if (typeof rawDate !== 'string') return undefined;
  const trimmed = rawDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return undefined;
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== trimmed) {
    return undefined;
  }
  return trimmed;
}

function sanitizeAiAnalysis(raw: unknown): AiPreferencesAnalysis | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.tasteSummary !== 'string' || typeof obj.archetype !== 'string') {
    return undefined;
  }

  const phaseRaw = (obj.phaseAdaptations && typeof obj.phaseAdaptations === 'object'
    ? obj.phaseAdaptations
    : {}) as Record<string, unknown>;

  const sanitizePhase = (p: unknown) => {
    const item = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
    return {
      nutrition: typeof item.nutrition === 'string' ? item.nutrition.slice(0, 1200) : '',
      metabolism: typeof item.metabolism === 'string' ? item.metabolism.slice(0, 1200) : '',
      exercise: typeof item.exercise === 'string' ? item.exercise.slice(0, 1200) : '',
      sweetOrCravingTip:
        typeof item.sweetOrCravingTip === 'string' ? item.sweetOrCravingTip.slice(0, 1200) : '',
    };
  };

  const cravingsRules = Array.isArray(obj.cravingsRules)
    ? obj.cravingsRules
        .slice(0, 30)
        .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
        .map((r) => ({
          craving: typeof r.craving === 'string' ? r.craving.trim().slice(0, 140) : '',
          aiAdvice: typeof r.aiAdvice === 'string' ? r.aiAdvice.trim().slice(0, 800) : '',
        }))
        .filter((r) => r.craving && r.aiAdvice)
    : [];

  return {
    analyzedAt:
      typeof obj.analyzedAt === 'string' && !Number.isNaN(Date.parse(obj.analyzedAt))
        ? obj.analyzedAt
        : new Date().toISOString(),
    status: obj.status === 'outdated' ? 'outdated' : 'active',
    source: obj.source === 'gemini_ai' ? 'gemini_ai' : 'smart_algorithm',
    tasteSummary: obj.tasteSummary.trim().slice(0, 1500),
    archetype: obj.archetype.trim().slice(0, 200),
    dislikedExcluded: sanitizeStringList(obj.dislikedExcluded, 40, 120) || [],
    favoriteHighlights: sanitizeStringList(obj.favoriteHighlights, 40, 140) || [],
    favoriteSweetsStrategy:
      typeof obj.favoriteSweetsStrategy === 'string'
        ? obj.favoriteSweetsStrategy.trim().slice(0, 1500)
        : '',
    cravingsRules,
    phaseAdaptations: {
      menstrual: sanitizePhase(phaseRaw.menstrual),
      follicular: sanitizePhase(phaseRaw.follicular),
      ovulatory: sanitizePhase(phaseRaw.ovulatory),
      luteal: sanitizePhase(phaseRaw.luteal),
    },
  };
}

function sanitizeInsulinTest(raw: unknown): InsulinTestResult | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const level =
    obj.level === 'low' || obj.level === 'moderate' || obj.level === 'high' ? obj.level : null;
  if (!level) return undefined;

  const answers: Record<string, boolean> = {};
  if (obj.answers && typeof obj.answers === 'object' && !Array.isArray(obj.answers)) {
    for (const [k, v] of Object.entries(obj.answers as Record<string, unknown>).slice(0, 30)) {
      if (typeof v === 'boolean') {
        answers[String(k).slice(0, 64)] = v;
      }
    }
  }

  const guide =
    obj.doctorLabGuide && typeof obj.doctorLabGuide === 'object' && !Array.isArray(obj.doctorLabGuide)
      ? (obj.doctorLabGuide as Record<string, unknown>)
      : {};

  return {
    completedAt:
      typeof obj.completedAt === 'string' && !Number.isNaN(Date.parse(obj.completedAt))
        ? obj.completedAt
        : new Date().toISOString(),
    score:
      typeof obj.score === 'number' && Number.isFinite(obj.score)
        ? Math.max(0, Math.min(100, Math.round(obj.score)))
        : 0,
    level,
    symptomsCount:
      typeof obj.symptomsCount === 'number' && Number.isFinite(obj.symptomsCount)
        ? Math.max(0, Math.min(30, Math.round(obj.symptomsCount)))
        : 0,
    totalQuestions:
      typeof obj.totalQuestions === 'number' && Number.isFinite(obj.totalQuestions)
        ? Math.max(1, Math.min(30, Math.round(obj.totalQuestions)))
        : 8,
    answers,
    recommendations: sanitizeStringList(obj.recommendations, 20, 400) || [],
    doctorLabGuide: {
      recommendedTests: sanitizeStringList(guide.recommendedTests, 20, 200) || [],
      explanationForDoctor:
        typeof guide.explanationForDoctor === 'string'
          ? guide.explanationForDoctor.trim().slice(0, 1500)
          : '',
    },
  };
}

export function sanitizeUserProfile(input: unknown): UserProfile {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Formato de perfil de usuaria inválido.');
  }

  const raw = input as Record<string, unknown>;
  const name =
    typeof raw.name === 'string' && raw.name.trim() !== ''
      ? raw.name.trim().slice(0, 80)
      : 'Jaqueline';

  const age =
    typeof raw.age === 'number' && Number.isFinite(raw.age)
      ? Math.max(12, Math.min(80, Math.round(raw.age)))
      : 23;

  const birthDate = sanitizeDateString(raw.birthDate);

  const heightCm =
    typeof raw.heightCm === 'number' && Number.isFinite(raw.heightCm)
      ? Math.max(100, Math.min(220, Math.round(raw.heightCm * 10) / 10))
      : 164;

  const currentWeightKg =
    typeof raw.currentWeightKg === 'number' && Number.isFinite(raw.currentWeightKg)
      ? Math.max(30, Math.min(220, Math.round(raw.currentWeightKg * 10) / 10))
      : 63.5;

  const targetWeightKg =
    typeof raw.targetWeightKg === 'number' && Number.isFinite(raw.targetWeightKg)
      ? Math.max(30, Math.min(220, Math.round(raw.targetWeightKg * 10) / 10))
      : undefined;

  const averageCycleLength =
    typeof raw.averageCycleLength === 'number' && Number.isFinite(raw.averageCycleLength)
      ? Math.max(18, Math.min(90, Math.round(raw.averageCycleLength)))
      : 29;

  const averagePeriodLength =
    typeof raw.averagePeriodLength === 'number' && Number.isFinite(raw.averagePeriodLength)
      ? Math.max(1, Math.min(15, Math.round(raw.averagePeriodLength)))
      : 5;

  const hasCompletedOnboarding =
    typeof raw.hasCompletedOnboarding === 'boolean' ? raw.hasCompletedOnboarding : true;

  const dislikedFoods = sanitizeStringList(raw.dislikedFoods, 40, 100);
  const favoriteMeals = sanitizeStringList(raw.favoriteMeals, 40, 140);
  const favoriteSweets = sanitizeStringList(raw.favoriteSweets, 40, 120);
  const favoriteCravings = sanitizeStringList(raw.favoriteCravings, 40, 120);
  const aiPreferencesAnalysis = sanitizeAiAnalysis(raw.aiPreferencesAnalysis);
  const insulinResistanceTest = sanitizeInsulinTest(raw.insulinResistanceTest);

  return {
    name,
    age,
    ...(birthDate ? { birthDate } : {}),
    heightCm,
    currentWeightKg,
    ...(targetWeightKg !== undefined ? { targetWeightKg } : {}),
    averageCycleLength,
    averagePeriodLength,
    hasCompletedOnboarding,
    ...(dislikedFoods !== undefined ? { dislikedFoods } : {}),
    ...(favoriteMeals !== undefined ? { favoriteMeals } : {}),
    ...(favoriteSweets !== undefined ? { favoriteSweets } : {}),
    ...(favoriteCravings !== undefined ? { favoriteCravings } : {}),
    ...(aiPreferencesAnalysis ? { aiPreferencesAnalysis } : {}),
    ...(insulinResistanceTest ? { insulinResistanceTest } : {}),
  };
}

function rowToUserProfile(row: DbUserProfileRow): UserProfile | null {
  const identity = decryptSensitiveJson<EncryptedIdentityBundle | null>(
    row.identity_encrypted,
    null
  );
  if (!identity) return null;

  const preferences = decryptSensitiveJson<EncryptedPreferencesBundle>(
    row.preferences_encrypted,
    {}
  );
  const insulinTest = decryptSensitiveJson<InsulinTestResult | undefined>(
    row.insulin_test_encrypted,
    undefined
  );

  return sanitizeUserProfile({
    ...identity,
    ...preferences,
    ...(insulinTest ? { insulinResistanceTest: insulinTest } : {}),
  });
}

function userProfileToEncryptedPayload(profile: UserProfile) {
  const identityBundle: EncryptedIdentityBundle = {
    name: profile.name,
    age: profile.age,
    ...(profile.birthDate ? { birthDate: profile.birthDate } : {}),
    heightCm: profile.heightCm,
    currentWeightKg: profile.currentWeightKg,
    ...(profile.targetWeightKg !== undefined ? { targetWeightKg: profile.targetWeightKg } : {}),
    averageCycleLength: profile.averageCycleLength,
    averagePeriodLength: profile.averagePeriodLength,
    hasCompletedOnboarding: profile.hasCompletedOnboarding,
  };

  const preferencesBundle: EncryptedPreferencesBundle = {
    ...(profile.dislikedFoods !== undefined ? { dislikedFoods: profile.dislikedFoods } : {}),
    ...(profile.favoriteMeals !== undefined ? { favoriteMeals: profile.favoriteMeals } : {}),
    ...(profile.favoriteSweets !== undefined ? { favoriteSweets: profile.favoriteSweets } : {}),
    ...(profile.favoriteCravings !== undefined
      ? { favoriteCravings: profile.favoriteCravings }
      : {}),
    ...(profile.aiPreferencesAnalysis
      ? { aiPreferencesAnalysis: profile.aiPreferencesAnalysis }
      : {}),
  };

  const identityEncrypted = encryptSensitiveJson(identityBundle);
  if (!identityEncrypted) {
    throw new Error('No fue posible cifrar los datos de perfil.');
  }

  return {
    identity_encrypted: identityEncrypted,
    preferences_encrypted:
      Object.keys(preferencesBundle).length > 0 ? encryptSensitiveJson(preferencesBundle) : null,
    insulin_test_encrypted: profile.insulinResistanceTest
      ? encryptSensitiveJson(profile.insulinResistanceTest)
      : null,
  };
}

export async function getProfileFromSupabase(): Promise<ProfileSyncResult> {
  const supabase = createProfileClient();
  if (!supabase) {
    return {
      configured: false,
      tableReady: false,
      profile: null,
      message: 'Supabase no configurado en variables de entorno.',
    };
  }

  const { data, error } = await supabase
    .from('user_profiles')
    .select('profile_key, identity_encrypted, preferences_encrypted, insulin_test_encrypted')
    .eq('profile_key', 'default')
    .maybeSingle();

  if (error) {
    if (isMissingTableError(error)) {
      return {
        configured: true,
        tableReady: false,
        profile: null,
        message: 'Ejecuta 07_profile_and_history_schema.sql en Supabase para activar user_profiles.',
      };
    }
    throw new Error(error.message);
  }

  if (!data) {
    return {
      configured: true,
      tableReady: true,
      profile: null,
    };
  }

  return {
    configured: true,
    tableReady: true,
    profile: rowToUserProfile(data as DbUserProfileRow),
  };
}

export async function upsertProfileInSupabase(
  rawInput: unknown
): Promise<{ tableReady: boolean; profile: UserProfile }> {
  const cleanProfile = sanitizeUserProfile(rawInput);
  const supabase = createProfileClient();

  if (!supabase) {
    return { tableReady: false, profile: cleanProfile };
  }

  const payload = userProfileToEncryptedPayload(cleanProfile);

  const { data: existing, error: selectError } = await supabase
    .from('user_profiles')
    .select('id')
    .eq('profile_key', 'default')
    .maybeSingle();

  if (selectError) {
    if (isMissingTableError(selectError)) {
      return { tableReady: false, profile: cleanProfile };
    }
    throw new Error(selectError.message);
  }

  if (existing?.id) {
    const { error: updateError } = await supabase
      .from('user_profiles')
      .update(payload)
      .eq('profile_key', 'default');

    if (updateError) {
      throw new Error(updateError.message);
    }
  } else {
    const { error: insertError } = await supabase.from('user_profiles').insert({
      profile_key: 'default',
      ...payload,
    });

    if (insertError) {
      throw new Error(insertError.message);
    }
  }

  return { tableReady: true, profile: cleanProfile };
}
