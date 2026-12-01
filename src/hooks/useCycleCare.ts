import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { 
  DayRecord, 
  DailyHabits, 
  UserProfile, 
  HistoricalCycle, 
  CyclePrediction, 
  RiskEvaluation,
  DailySymptom,
  LoggedExercise
} from '../types';
import {
  StorageService,
  isLegacySampleRecord,
  isLegacySampleHabit,
  isLegacySampleHistoricalCycles,
} from '../services/storage';
import { CalendarSyncService } from '../services/calendarSyncService';
import { HabitsSyncService } from '../services/habitsSyncService';
import { ProfileSyncService } from '../services/profileSyncService';
import { HistorySyncService } from '../services/historySyncService';
import { CycleEngine } from '../services/cycleEngine';
import { RiskEngine } from '../services/riskEngine';
import { getLocalDateString } from '../utils/dateUtils';

export function useCycleCare() {
  const [profile, setProfileState] = useState<UserProfile>(() => StorageService.getProfile());
  const [dayRecords, setDayRecordsState] = useState<Record<string, DayRecord>>(() => StorageService.getDayRecords());
  const [habits, setHabitsState] = useState<Record<string, DailyHabits>>(() => StorageService.getHabits());
  const [historicalCycles, setHistoricalCyclesState] = useState<HistoricalCycle[]>(() => StorageService.getHistoricalCycles());

  const dayRecordsRef = useRef(dayRecords);
  dayRecordsRef.current = dayRecords;

  const habitsRef = useRef(habits);
  habitsRef.current = habits;

  const todayStr = useMemo(() => getLocalDateString(), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  const refreshAllData = useCallback(async (isCancelled?: () => boolean): Promise<{ synced: boolean }> => {
    let synced = false;

    const syncCalendar = async () => {
      const remote = await CalendarSyncService.fetchRecords();
      if (isCancelled?.() || !remote || !remote.configured || !remote.tableReady) {
        return false;
      }

      const cleanRemoteRecords: Record<string, DayRecord> = {};
      const legacyRemoteDates: string[] = [];
      for (const [dateKey, rec] of Object.entries(remote.records)) {
        if (isLegacySampleRecord(rec)) {
          legacyRemoteDates.push(dateKey);
        } else {
          cleanRemoteRecords[dateKey] = rec;
        }
      }

      for (const legacyDate of legacyRemoteDates) {
        if (isCancelled?.()) break;
        await CalendarSyncService.deleteRecord(legacyDate);
      }

      const localSnapshot = StorageService.getDayRecords();
      const missingLocallyOnRemote = Object.values(localSnapshot).filter(
        (rec) => !cleanRemoteRecords[rec.date] && !isLegacySampleRecord(rec)
      );

      if (missingLocallyOnRemote.length > 0) {
        await CalendarSyncService.syncMissingRecords(missingLocallyOnRemote);
      }

      if (!isCancelled?.()) {
        const merged = { ...localSnapshot, ...cleanRemoteRecords };
        StorageService.saveDayRecords(merged);
        setDayRecordsState(merged);
      }
      return true;
    };

    const syncHabits = async () => {
      const remote = await HabitsSyncService.fetchRecords();
      if (isCancelled?.() || !remote || !remote.configured || !remote.tableReady) {
        return false;
      }

      const cleanRemoteHabits: Record<string, DailyHabits> = {};
      const legacyRemoteDates: string[] = [];
      for (const [dateKey, hab] of Object.entries(remote.habits)) {
        if (isLegacySampleHabit(hab)) {
          legacyRemoteDates.push(dateKey);
        } else {
          cleanRemoteHabits[dateKey] = hab;
        }
      }

      for (const legacyDate of legacyRemoteDates) {
        if (isCancelled?.()) break;
        await HabitsSyncService.deleteRecord(legacyDate);
      }

      const localSnapshot = StorageService.getHabits();
      const missingLocallyOnRemote = Object.values(localSnapshot).filter(
        (habit) => !cleanRemoteHabits[habit.date] && !isLegacySampleHabit(habit)
      );

      if (missingLocallyOnRemote.length > 0) {
        await HabitsSyncService.syncMissingRecords(missingLocallyOnRemote);
      }

      if (!isCancelled?.()) {
        const merged = { ...localSnapshot, ...cleanRemoteHabits };
        StorageService.saveHabits(merged);
        setHabitsState(merged);
      }
      return true;
    };

    const syncProfile = async () => {
      const remote = await ProfileSyncService.fetchProfile();
      if (isCancelled?.() || !remote || !remote.configured || !remote.tableReady) {
        return false;
      }

      const localProfile = StorageService.getProfile();
      if (remote.profile) {
        const mergedProfile: UserProfile = {
          ...localProfile,
          ...remote.profile,
          aiPreferencesAnalysis:
            remote.profile.aiPreferencesAnalysis ?? localProfile.aiPreferencesAnalysis,
          insulinResistanceTest:
            remote.profile.insulinResistanceTest ?? localProfile.insulinResistanceTest,
        };
        if (!isCancelled?.()) {
          StorageService.saveProfile(mergedProfile);
          setProfileState(mergedProfile);
        }
        if (
          (!remote.profile.aiPreferencesAnalysis && localProfile.aiPreferencesAnalysis) ||
          (!remote.profile.insulinResistanceTest && localProfile.insulinResistanceTest)
        ) {
          await ProfileSyncService.upsertProfile(mergedProfile);
        }
      } else {
        await ProfileSyncService.upsertProfile(localProfile);
      }
      return true;
    };

    const syncHistory = async () => {
      const remote = await HistorySyncService.fetchCycles();
      if (isCancelled?.() || !remote || !remote.configured || !remote.tableReady) {
        return false;
      }

      const remoteCycles = Array.isArray(remote.cycles) ? remote.cycles : [];
      const cleanRemoteCycles = isLegacySampleHistoricalCycles(remoteCycles) ? [] : remoteCycles;
      if (isLegacySampleHistoricalCycles(remoteCycles)) {
        for (const legacy of remoteCycles) {
          if (isCancelled?.()) break;
          await HistorySyncService.deleteCycle(legacy.startDate);
        }
      }

      const localCyclesRaw = StorageService.getHistoricalCycles();
      const localCycles = isLegacySampleHistoricalCycles(localCyclesRaw) ? [] : localCyclesRaw;

      const remoteStarts = new Set(cleanRemoteCycles.map((c) => c.startDate));
      const missingLocallyOnRemote = localCycles.filter((c) => !remoteStarts.has(c.startDate));
      if (missingLocallyOnRemote.length > 0) {
        await HistorySyncService.syncMissingCycles(missingLocallyOnRemote);
      }

      if (!isCancelled?.()) {
        const byStart = new Map<string, HistoricalCycle>();
        for (const c of localCycles) byStart.set(c.startDate, c);
        for (const c of cleanRemoteCycles) byStart.set(c.startDate, c);
        const merged = Array.from(byStart.values()).sort((a, b) =>
          b.startDate.localeCompare(a.startDate)
        );
        StorageService.saveHistoricalCycles(merged);
        setHistoricalCyclesState(merged);
      }
      return true;
    };

    const [calOk, habOk, profOk, histOk] = await Promise.all([
      syncCalendar(),
      syncHabits(),
      syncProfile(),
      syncHistory(),
    ]);
    synced = Boolean(calOk || habOk || profOk || histOk);
    if (!synced && !isCancelled?.()) {
      setProfileState(StorageService.getProfile());
      setDayRecordsState(StorageService.getDayRecords());
      setHabitsState(StorageService.getHabits());
      setHistoricalCyclesState(StorageService.getHistoricalCycles());
    }
    return { synced };
  }, []);

  // Sincronización inicial del apartado Calendario y Hábitos con Supabase
  useEffect(() => {
    let cancelled = false;
    void refreshAllData(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [refreshAllData]);

  // Computaciones reactivas del ciclo y riesgos
  const prediction: CyclePrediction = useMemo(() => {
    return CycleEngine.getPrediction(dayRecords, profile, historicalCycles, selectedDate);
  }, [dayRecords, profile, historicalCycles, selectedDate]);

  const risks: RiskEvaluation[] = useMemo(() => {
    return RiskEngine.evaluateAllRisks(profile, dayRecords, habits, historicalCycles);
  }, [profile, dayRecords, habits, historicalCycles]);

  // Actualizar perfil (local + Supabase encriptado)
  const updateProfile = useCallback((updates: Partial<UserProfile>) => {
    setProfileState((prev) => {
      const next = { ...prev, ...updates };
      StorageService.saveProfile(next);
      ProfileSyncService.scheduleUpsert(next);
      return next;
    });
  }, []);

  // Actualizar o crear registro diario (local + Supabase encriptado)
  const saveDayRecord = useCallback((record: DayRecord) => {
    setDayRecordsState((prev) => {
      const next = { ...prev, [record.date]: record };
      StorageService.saveDayRecords(next);
      return next;
    });

    // Mantener ejercicios sincronizados con los hábitos del mismo día si existen o si se registraron ejercicios
    const existingHabit = habitsRef.current[record.date];
    if (record.exercises !== undefined && (existingHabit || record.exercises.length > 0)) {
      const baseHabit: DailyHabits = existingHabit || {
        date: record.date,
        sleepHours: 0,
        sleepQuality: 4,
        bedTime: '23:00',
        wakeTime: '07:00',
        activityLevel: record.exercises.length > 0 ? 'moderate' : 'sedentary',
        meals: [],
        waterLiters: 0,
        cravings: ['none'],
        completedDailyHabits: [],
      };
      const updatedHabit: DailyHabits = {
        ...baseHabit,
        exercises: record.exercises,
        activityLevel:
          record.exercises.length > 0 && baseHabit.activityLevel === 'sedentary'
            ? 'moderate'
            : baseHabit.activityLevel,
      };
      setHabitsState((prev) => {
        const next = { ...prev, [record.date]: updatedHabit };
        StorageService.saveHabits(next);
        return next;
      });
      HabitsSyncService.scheduleUpsert(updatedHabit);
    }

    void CalendarSyncService.upsertRecord(record);
  }, []);

  // Eliminar registro diario del calendario (local + Supabase)
  const deleteDayRecord = useCallback((date: string) => {
    setDayRecordsState((prev) => {
      if (!(date in prev)) return prev;
      const next = { ...prev };
      delete next[date];
      StorageService.saveDayRecords(next);
      return next;
    });
    void CalendarSyncService.deleteRecord(date);
  }, []);

  // Actualizar o crear hábitos diarios (local + Supabase encriptado)
  const saveDayHabits = useCallback((habit: DailyHabits) => {
    setHabitsState((prev) => {
      const next = { ...prev, [habit.date]: habit };
      StorageService.saveHabits(next);
      return next;
    });
    HabitsSyncService.scheduleUpsert(habit);
  }, []);

  // Registrar ejercicio en un día específico (sincroniza Calendario, Hábitos y Supabase)
  const logExerciseForDate = useCallback((date: string, exercise: LoggedExercise) => {
    const existingRecord: DayRecord = dayRecordsRef.current[date] || {
      date,
      flow: 'none',
      symptoms: [],
    };
    const prevExercises = existingRecord.exercises || [];
    const normalizedKey = `${exercise.name.trim().toLowerCase()}__${exercise.durationOrReps.trim().toLowerCase()}`;
    const alreadyExists = prevExercises.some(
      (ex) =>
        ex.id === exercise.id ||
        `${ex.name.trim().toLowerCase()}__${ex.durationOrReps.trim().toLowerCase()}` === normalizedKey
    );

    const updatedExercises: LoggedExercise[] = alreadyExists
      ? prevExercises.map((ex) =>
          ex.id === exercise.id ||
          `${ex.name.trim().toLowerCase()}__${ex.durationOrReps.trim().toLowerCase()}` === normalizedKey
            ? { ...exercise, completedAt: exercise.completedAt }
            : ex
        )
      : [...prevExercises, exercise];

    const updatedRecord: DayRecord = {
      ...existingRecord,
      exercises: updatedExercises,
    };

    setDayRecordsState((prev) => {
      const next = { ...prev, [date]: updatedRecord };
      StorageService.saveDayRecords(next);
      return next;
    });
    void CalendarSyncService.upsertRecord(updatedRecord);

    const existingHabit: DailyHabits = habitsRef.current[date] || {
      date,
      sleepHours: 0,
      sleepQuality: 4,
      bedTime: '23:00',
      wakeTime: '07:00',
      activityLevel: 'moderate',
      meals: [],
      waterLiters: 0,
      cravings: ['none'],
      completedDailyHabits: [],
    };

    const summaryNote = `${exercise.name} (${exercise.durationOrReps})`;
    const currentNotes = existingHabit.activityNotes || '';
    const nextNotes = currentNotes.includes(exercise.name)
      ? currentNotes
      : currentNotes
      ? `${currentNotes} • ${summaryNote}`
      : summaryNote;

    const updatedHabit: DailyHabits = {
      ...existingHabit,
      exercises: updatedExercises,
      activityNotes: nextNotes,
      activityLevel: existingHabit.activityLevel === 'sedentary' ? 'moderate' : existingHabit.activityLevel,
    };

    setHabitsState((prev) => {
      const next = { ...prev, [date]: updatedHabit };
      StorageService.saveHabits(next);
      return next;
    });
    HabitsSyncService.scheduleUpsert(updatedHabit);
  }, []);

  // Agregar síntoma rápido al día seleccionado (local + Supabase encriptado)
  const toggleSymptomOnDate = useCallback((date: string, symptom: DailySymptom) => {
    const existing = dayRecordsRef.current[date] || { date, symptoms: [] };
    const existsIndex = existing.symptoms.findIndex((s) => s.id === symptom.id);
    const updatedSymptoms: DailySymptom[] =
      existsIndex >= 0
        ? existing.symptoms.filter((s) => s.id !== symptom.id)
        : [...existing.symptoms, symptom];
    const updatedRecord: DayRecord = { ...existing, symptoms: updatedSymptoms };

    setDayRecordsState((prev) => {
      const next = { ...prev, [date]: updatedRecord };
      StorageService.saveDayRecords(next);
      return next;
    });
    void CalendarSyncService.upsertRecord(updatedRecord);
  }, []);

  // Agregar nuevo ciclo histórico (local + Supabase)
  const addHistoricalCycle = useCallback((cycle: HistoricalCycle) => {
    setHistoricalCyclesState((prev) => {
      const filtered = prev.filter((c) => c.startDate !== cycle.startDate);
      const next = [cycle, ...filtered].sort((a, b) => b.startDate.localeCompare(a.startDate));
      StorageService.saveHistoricalCycles(next);
      return next;
    });
    void HistorySyncService.upsertCycle(cycle);
  }, []);

  // Reiniciar todo a valores de fábrica
  const resetAllData = useCallback(() => {
    StorageService.resetToDefault();
    const baseProfile = StorageService.getProfile();
    setProfileState(baseProfile);
    setDayRecordsState(StorageService.getDayRecords());
    setHabitsState(StorageService.getHabits());
    setHistoricalCyclesState(StorageService.getHistoricalCycles());
    void ProfileSyncService.upsertProfile(baseProfile);
  }, []);

  // Importar desde JSON
  const importBackup = useCallback((jsonStr: string) => {
    const success = StorageService.importFullBackupJSON(jsonStr);
    if (success) {
      const importedProfile = StorageService.getProfile();
      const importedRecords = StorageService.getDayRecords();
      const importedHabits = StorageService.getHabits();
      const importedCycles = StorageService.getHistoricalCycles();
      setProfileState(importedProfile);
      setDayRecordsState(importedRecords);
      setHabitsState(importedHabits);
      setHistoricalCyclesState(importedCycles);
      void ProfileSyncService.upsertProfile(importedProfile);
      void CalendarSyncService.syncMissingRecords(Object.values(importedRecords));
      void HabitsSyncService.syncMissingRecords(Object.values(importedHabits));
      void HistorySyncService.syncMissingCycles(importedCycles);
    }
    return success;
  }, []);

  return {
    profile,
    dayRecords,
    habits,
    historicalCycles,
    prediction,
    risks,
    selectedDate,
    setSelectedDate,
    todayStr,
    updateProfile,
    saveDayRecord,
    deleteDayRecord,
    saveDayHabits,
    logExerciseForDate,
    toggleSymptomOnDate,
    addHistoricalCycle,
    resetAllData,
    importBackup,
    refreshAllData,
    exportBackupJSON: StorageService.exportFullBackupJSON,
    exportCSV: StorageService.exportToCSV,
  };
}
