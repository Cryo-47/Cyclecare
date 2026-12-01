/**
 * CycleCare Storage Service
 * Abstracción de persistencia local-first con preparación explícita para Supabase.
 * 
 * =========================================================================
 * // [SUPABASE INTEGRATION POINT]
 * Para conectar con Supabase en el futuro:
 * 1. Instalar `@supabase/supabase-js`.
 * 2. Configurar SUPABASE_URL y SUPABASE_ANON_KEY en las variables de entorno.
 * 3. Reemplazar los métodos de este archivo por llamadas a `supabase.from('day_records').select(...)`
 * 4. Las tablas recomendadas en Supabase corresponden 1:1 con las interfaces de TypeScript:
 *    - `profiles` (id uuid references auth.users, name, age, height_cm, current_weight_kg...)
 *    - `day_records` (user_id, date, flow, intercourse, temperature, cervical_mucus, notes, energy_level...)
 *    - `daily_symptoms` (day_record_id, symptom_id, name, category, severity...)
 *    - `daily_habits` (user_id, date, sleep_hours, sleep_quality, activity_level, meals...)
 * =========================================================================
 */

import { DayRecord, DailyHabits, UserProfile, HistoricalCycle, AssistantMessage } from '../types';

const STORAGE_KEYS = {
  PROFILE: 'cyclecare_profile_v1',
  DAY_RECORDS: 'cyclecare_day_records_v1',
  HABITS: 'cyclecare_habits_v1',
  THEME: 'cyclecare_theme_v1',
  HISTORICAL_CYCLES: 'cyclecare_historical_cycles_v1',
  ASSISTANT_HISTORY: 'cyclecare_assistant_chat_v1',
  ASSISTANT_CHATS_BY_DATE: 'cyclecare_assistant_chats_by_date_v1',
  SAMPLE_CLEANED: 'cyclecare_sample_cleaned_v1',
};

/**
 * Detecta si un DayRecord pertenece exactamente a los antiguos datos de muestra precargados.
 * Nunca coincide con registros reales ingresados por la usuaria.
 */
export function isLegacySampleRecord(rec: DayRecord | undefined): boolean {
  if (!rec) return false;
  if ((rec.exercises && rec.exercises.length > 0) || rec.crampsPainLevel !== undefined) {
    return false;
  }

  // Firma exacta de días de sangrado de muestra (5 días)
  const isSampleBleedTemp =
    rec.temperature !== undefined &&
    Math.abs(rec.temperature - 36.4) <= 0.105 &&
    ['light', 'heavy', 'medium', 'spotting'].includes(rec.flow || '');
  if (
    isSampleBleedTemp &&
    !rec.intercourse &&
    !rec.cervicalMucus &&
    (rec.energyLevel === 2 || rec.energyLevel === 3) &&
    (rec.mood === 'irritable' || rec.mood === 'calm')
  ) {
    const notes = rec.notes || '';
    const hasSampleBleedSymptoms =
      notes === 'Infusión de jengibre y bolsa de agua caliente.' &&
      rec.symptoms?.length === 2 &&
      rec.symptoms[0]?.id === 'cramps' &&
      rec.symptoms[1]?.id === 'bloating';
    const hasEmptyBleedSymptoms = notes === '' && (!rec.symptoms || rec.symptoms.length === 0);
    if (hasSampleBleedSymptoms || hasEmptyBleedSymptoms) {
      return true;
    }
  }

  // Firma exacta de días foliculares de muestra (8 días)
  if (
    rec.flow === 'none' &&
    rec.temperature === 36.4 &&
    rec.energyLevel === 4 &&
    rec.mood === 'energetic' &&
    (rec.cervicalMucus === 'egg_white' || rec.cervicalMucus === 'creamy')
  ) {
    const notes = rec.notes || '';
    const validNotes = notes === '' || notes === 'Sensación de alta energía y piel luminosa.';
    const validSex =
      !rec.intercourse ||
      (rec.intercourse.hadSex === true &&
        rec.intercourse.protected === true &&
        rec.intercourse.orgasm === true &&
        rec.intercourse.notes === 'Bienestar y sin dolor');
    const validSymptoms =
      !rec.symptoms ||
      rec.symptoms.length === 0 ||
      (rec.symptoms.length === 1 &&
        rec.symptoms[0]?.id === 'mild_bloat' &&
        rec.symptoms[0]?.name === 'Hinchazón ligera');

    if (validNotes && validSex && validSymptoms) {
      return true;
    }
  }

  return false;
}

/**
 * Detecta si un DailyHabits pertenece exactamente a los antiguos datos de muestra precargados.
 */
export function isLegacySampleHabit(habit: DailyHabits | undefined): boolean {
  if (!habit) return false;
  if (habit.exercises && habit.exercises.length > 0) return false;
  if (habit.feastCompensation || habit.sleepNotes || (habit.windDownHabits && habit.windDownHabits.length > 0)) {
    return false;
  }

  return (
    habit.activityNotes === 'Caminata 35 min y rutina de fuerza' &&
    habit.waterLiters === 2.1 &&
    habit.bedTime === '23:30' &&
    habit.wakeTime === '07:00' &&
    habit.activityLevel === 'moderate' &&
    (habit.sleepHours === 7.5 || habit.sleepHours === 6.5) &&
    habit.meals?.length === 3 &&
    habit.meals[0]?.description === 'Huevos revueltos con espinacas y tostada integral' &&
    habit.meals[1]?.description === 'Salmón con quinoa y ensalada de hojas verdes'
  );
}

/**
 * Detecta si los ciclos históricos corresponden exactamente al ejemplo inicial precargado.
 */
export function isLegacySampleHistoricalCycles(cycles: HistoricalCycle[] | undefined): boolean {
  if (!Array.isArray(cycles) || cycles.length !== 2) return false;
  const [c1, c2] = cycles;
  return (
    c1.lengthDays === 29 &&
    c1.periodDurationDays === 5 &&
    c1.isIrregular === false &&
    c2.lengthDays === 30 &&
    c2.periodDurationDays === 5 &&
    c2.isIrregular === false
  );
}

// Estado inicial limpio (sin registros, hábitos ni ciclos de ejemplo precargados)
export function getInitialSampleData(): {
  profile: UserProfile;
  records: Record<string, DayRecord>;
  habits: Record<string, DailyHabits>;
  historicalCycles: HistoricalCycle[];
} {
  const profile: UserProfile = {
    name: 'Jaqueline',
    age: 23,
    birthDate: '2003-01-07',
    heightCm: 164,
    currentWeightKg: 63.5,
    targetWeightKg: 59.0,
    averageCycleLength: 29,
    averagePeriodLength: 5,
    hasCompletedOnboarding: true,
    dislikedFoods: ['Hígado', 'Cilantro', 'Pescado crudo'],
    favoriteMeals: ['Bowl de pollo con quinoa y aguacate', 'Tacos con vegetales salteados', 'Pasta integral con salmón'],
    favoriteSweets: ['Chocolate oscuro 70%', 'Helado artesanal', 'Galletas de avena y canela'],
  };

  return {
    profile,
    records: {},
    habits: {},
    historicalCycles: [],
  };
}

export class StorageService {
  /**
   * Limpia por única vez cualquier dato de ejemplo heredado en localStorage
   * sin tocar registros genuinos que haya ingresado la usuaria.
   */
  static cleanLegacySampleDataOnce(): void {
    try {
      if (localStorage.getItem(STORAGE_KEYS.SAMPLE_CLEANED) === '1') {
        return;
      }

      const rawRecords = localStorage.getItem(STORAGE_KEYS.DAY_RECORDS);
      if (rawRecords) {
        const parsedRecords = JSON.parse(rawRecords) as Record<string, DayRecord>;
        const cleanedRecords: Record<string, DayRecord> = {};
        let changed = false;
        for (const [d, rec] of Object.entries(parsedRecords)) {
          if (isLegacySampleRecord(rec)) {
            changed = true;
          } else {
            cleanedRecords[d] = rec;
          }
        }
        if (changed) {
          localStorage.setItem(STORAGE_KEYS.DAY_RECORDS, JSON.stringify(cleanedRecords));
        }
      }

      const rawHabits = localStorage.getItem(STORAGE_KEYS.HABITS);
      if (rawHabits) {
        const parsedHabits = JSON.parse(rawHabits) as Record<string, DailyHabits>;
        const cleanedHabits: Record<string, DailyHabits> = {};
        let changed = false;
        for (const [d, hab] of Object.entries(parsedHabits)) {
          if (isLegacySampleHabit(hab)) {
            changed = true;
          } else {
            cleanedHabits[d] = hab;
          }
        }
        if (changed) {
          localStorage.setItem(STORAGE_KEYS.HABITS, JSON.stringify(cleanedHabits));
        }
      }

      const rawCycles = localStorage.getItem(STORAGE_KEYS.HISTORICAL_CYCLES);
      if (rawCycles) {
        const parsedCycles = JSON.parse(rawCycles) as HistoricalCycle[];
        if (isLegacySampleHistoricalCycles(parsedCycles)) {
          localStorage.setItem(STORAGE_KEYS.HISTORICAL_CYCLES, JSON.stringify([]));
        }
      }

      localStorage.setItem(STORAGE_KEYS.SAMPLE_CLEANED, '1');
    } catch (e) {
      console.warn('Error cleaning legacy sample data', e);
    }
  }

  /**
   * Obtiene el perfil del usuario. Si no existe, inicializa perfil base sin registros ficticios.
   */
  static getProfile(): UserProfile {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.PROFILE);
      if (data) {
        const parsed = JSON.parse(data);
        // Migración automática a Jaqueline (23 años, nacida el 7 de enero de 2003)
        if (parsed.name === 'Elena' || parsed.age === 28 || !parsed.birthDate) {
          parsed.name = 'Jaqueline';
          parsed.age = 23;
          parsed.birthDate = '2003-01-07';
          this.saveProfile(parsed);
        }
        let needsSave = false;
        if (!parsed.dislikedFoods) {
          parsed.dislikedFoods = ['Hígado', 'Cilantro', 'Pescado crudo'];
          needsSave = true;
        }
        if (!parsed.favoriteMeals) {
          parsed.favoriteMeals = ['Bowl de pollo con quinoa y aguacate', 'Tacos con vegetales salteados', 'Pasta integral con salmón'];
          needsSave = true;
        }
        if (!parsed.favoriteSweets) {
          parsed.favoriteSweets = ['Chocolate oscuro 70%', 'Helado artesanal', 'Galletas de avena y canela'];
          needsSave = true;
        }
        if (needsSave) {
          this.saveProfile(parsed);
        }
        return parsed;
      }
    } catch (e) {
      console.warn('Error reading profile from localStorage', e);
    }
    const baseProfile = getInitialSampleData().profile;
    this.saveProfile(baseProfile);
    return baseProfile;
  }

  static saveProfile(profile: UserProfile): void {
    try {
      localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(profile));
    } catch (e) {
      console.error('Error saving profile', e);
    }
  }

  /**
   * Obtiene todos los registros diarios por fecha (clave 'YYYY-MM-DD').
   */
  static getDayRecords(): Record<string, DayRecord> {
    this.cleanLegacySampleDataOnce();
    try {
      const data = localStorage.getItem(STORAGE_KEYS.DAY_RECORDS);
      if (data) return JSON.parse(data);
    } catch (e) {
      console.warn('Error reading day records', e);
    }
    const emptyRecords: Record<string, DayRecord> = {};
    this.saveDayRecords(emptyRecords);
    return emptyRecords;
  }

  static saveDayRecords(records: Record<string, DayRecord>): void {
    try {
      localStorage.setItem(STORAGE_KEYS.DAY_RECORDS, JSON.stringify(records));
    } catch (e) {
      console.error('Error saving day records', e);
    }
  }

  static updateDayRecord(record: DayRecord): Record<string, DayRecord> {
    const all = this.getDayRecords();
    all[record.date] = record;
    this.saveDayRecords(all);
    return all;
  }

  /**
   * Obtiene registros de hábitos diarios.
   */
  static getHabits(): Record<string, DailyHabits> {
    this.cleanLegacySampleDataOnce();
    try {
      const data = localStorage.getItem(STORAGE_KEYS.HABITS);
      if (data) return JSON.parse(data);
    } catch (e) {
      console.warn('Error reading habits', e);
    }
    const emptyHabits: Record<string, DailyHabits> = {};
    this.saveHabits(emptyHabits);
    return emptyHabits;
  }

  static saveHabits(habits: Record<string, DailyHabits>): void {
    try {
      localStorage.setItem(STORAGE_KEYS.HABITS, JSON.stringify(habits));
    } catch (e) {
      console.error('Error saving habits', e);
    }
  }

  static updateDayHabits(habit: DailyHabits): Record<string, DailyHabits> {
    const all = this.getHabits();
    all[habit.date] = habit;
    this.saveHabits(all);
    return all;
  }

  /**
   * Ciclos históricos registrados.
   */
  static getHistoricalCycles(): HistoricalCycle[] {
    this.cleanLegacySampleDataOnce();
    try {
      const data = localStorage.getItem(STORAGE_KEYS.HISTORICAL_CYCLES);
      if (data) return JSON.parse(data);
    } catch (e) {
      console.warn('Error reading historical cycles', e);
    }
    const emptyCycles: HistoricalCycle[] = [];
    this.saveHistoricalCycles(emptyCycles);
    return emptyCycles;
  }

  static saveHistoricalCycles(cycles: HistoricalCycle[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.HISTORICAL_CYCLES, JSON.stringify(cycles));
    } catch (e) {
      console.error('Error saving historical cycles', e);
    }
  }

  /**
   * Obtiene las conversaciones del asistente organizadas por fecha (YYYY-MM-DD).
   */
  static getAssistantChatsByDate(): Record<string, AssistantMessage[]> {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.ASSISTANT_CHATS_BY_DATE);
      return data ? JSON.parse(data) : {};
    } catch (e) {
      console.error('Error reading assistant chats by date', e);
      return {};
    }
  }

  /**
   * Guarda las conversaciones del asistente organizadas por fecha.
   */
  static saveAssistantChatsByDate(chats: Record<string, AssistantMessage[]>): void {
    try {
      localStorage.setItem(STORAGE_KEYS.ASSISTANT_CHATS_BY_DATE, JSON.stringify(chats));
    } catch (e) {
      console.error('Error saving assistant chats by date', e);
    }
  }

  /**
   * Exportación completa de datos en formato JSON para copia de seguridad.
   */
  static exportFullBackupJSON(): string {
    const payload = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      profile: this.getProfile(),
      dayRecords: this.getDayRecords(),
      habits: this.getHabits(),
      historicalCycles: this.getHistoricalCycles(),
      assistantChatsByDate: this.getAssistantChatsByDate(),
    };
    return JSON.stringify(payload, null, 2);
  }

  /**
   * Importación de copia de seguridad con validación.
   */
  static importFullBackupJSON(jsonStr: string): boolean {
    try {
      const data = JSON.parse(jsonStr);
      if (!data.profile || !data.dayRecords) {
        throw new Error('Estructura de respaldo no válida');
      }
      this.saveProfile(data.profile);
      this.saveDayRecords(data.dayRecords);
      if (data.habits) this.saveHabits(data.habits);
      if (data.historicalCycles) this.saveHistoricalCycles(data.historicalCycles);
      if (data.assistantChatsByDate) this.saveAssistantChatsByDate(data.assistantChatsByDate);
      return true;
    } catch (e) {
      console.error('Error al importar copia de seguridad:', e);
      return false;
    }
  }

  /**
   * Exporta historial ginecológico y síntomas a CSV para presentar al médico o especialista.
   */
  static exportToCSV(): string {
    const records = this.getDayRecords();
    const habits = this.getHabits();
    const dates = Object.keys(records).sort().reverse();

    const headers = [
      'Fecha',
      'Flujo Menstrual',
      'Relaciones Sexuales',
      'Protegidas',
      'Orgasmo',
      'Síntomas',
      'Temperatura Basal (°C)',
      'Moco Cervical',
      'Energía (1-5)',
      'Horas de Sueño',
      'Calidad Sueño (1-5)',
      'Notas',
    ];

    const rows = dates.map((date) => {
      const rec = records[date];
      const hab = habits[date];

      const symptomsStr = rec.symptoms?.map((s) => `${s.name}(Lv${s.severity})`).join('; ') || '';
      const hadSex = rec.intercourse?.hadSex ? 'Sí' : 'No';
      const protectedSex = rec.intercourse?.hadSex ? (rec.intercourse.protected ? 'Sí' : 'No') : '-';
      const orgasm = rec.intercourse?.hadSex ? (rec.intercourse.orgasm ? 'Sí' : 'No') : '-';

      return [
        `"${date}"`,
        `"${rec.flow || 'none'}"`,
        `"${hadSex}"`,
        `"${protectedSex}"`,
        `"${orgasm}"`,
        `"${symptomsStr}"`,
        rec.temperature ? rec.temperature.toFixed(2) : '""',
        `"${rec.cervicalMucus || ''}"`,
        rec.energyLevel || '""',
        hab?.sleepHours || '""',
        hab?.sleepQuality || '""',
        `"${(rec.notes || '').replace(/"/g, '""')}"`,
      ].join(',');
    });

    return [headers.join(','), ...rows].join('\n');
  }

  /**
   * Reinicio seguro a datos iniciales de fábrica.
   */
  static resetToDefault(): void {
    const sample = getInitialSampleData();
    this.saveProfile(sample.profile);
    this.saveDayRecords(sample.records);
    this.saveHabits(sample.habits);
    this.saveHistoricalCycles(sample.historicalCycles);
  }
}
