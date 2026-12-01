import React, { useState, useEffect, useMemo } from 'react';
import { 
  DailyHabits, 
  CyclePhase, 
  UserProfile 
} from '../../types';
import { 
  HorusSleepEngine, 
  HORUS_WIND_DOWN_HABITS 
} from '../../services/horusSleepEngine';
import { horusAudio } from '../../utils/horusAudio';
import { TabBar } from '../ui/TabBar';
import { Stepper } from '../ui/Stepper';
import { RangeSlider } from '../ui/RangeSlider';
import { RadioGroup } from '../ui/RadioGroup';
import { useSnackbar } from '../ui/SnackbarContext';
import { 
  Moon, 
  BatteryCharging, 
  Clock, 
  Sparkles, 
  Volume2, 
  VolumeX, 
  Play, 
  Pause, 
  CheckCircle2, 
  AlertCircle, 
  Flame, 
  Sun, 
  Coffee, 
  Smartphone, 
  Waves, 
  Heart, 
  RotateCcw, 
  Info, 
  ChevronRight,
  ShieldCheck,
  Check,
  Music,
  Wind
} from 'lucide-react';

interface HorusSleepSystemProps {
  currentHabit: DailyHabits;
  hasHabitRecord?: boolean;
  allHabits: Record<string, DailyHabits>;
  selectedDate: string;
  onUpdateHabits: (updates: Partial<DailyHabits>) => void;
  profile: UserProfile;
  currentPhase?: CyclePhase;
}

export const HorusSleepSystem: React.FC<HorusSleepSystemProps> = ({
  currentHabit,
  hasHabitRecord = false,
  allHabits,
  selectedDate,
  onUpdateHabits,
  profile,
  currentPhase = 'follicular',
}) => {
  const { showSnackbar } = useSnackbar();
  const [activeTab, setActiveTab] = useState<'metrics' | 'circadian' | 'sanctuary' | 'windDown'>('metrics');

  const hasSleepRecord = Boolean(
    hasHabitRecord && ((currentHabit.sleepHours ?? 0) > 0 || currentHabit.sleepScore !== undefined)
  );

  // Estados locales editables para el formulario del día (usando 8h solo como valor inicial del control, sin mostrar score hasta que la usuaria registre su descanso)
  const [sleepHours, setSleepHours] = useState<number>(
    currentHabit.sleepHours > 0 ? currentHabit.sleepHours : 8.0
  );
  const [sleepQuality, setSleepQuality] = useState<1 | 2 | 3 | 4 | 5>(currentHabit.sleepQuality ?? 4);
  const [bedTime, setBedTime] = useState<string>(currentHabit.bedTime ?? '23:00');
  const [wakeTime, setWakeTime] = useState<string>(currentHabit.wakeTime ?? '07:00');
  const [nightAwakenings, setNightAwakenings] = useState<number>(currentHabit.nightAwakenings ?? 0);
  const [windDownHabits, setWindDownHabits] = useState<string[]>(currentHabit.windDownHabits ?? []);
  const [sleepNotes, setSleepNotes] = useState<string>(currentHabit.sleepNotes ?? '');

  // Sincronizar cuando cambia selectedDate o currentHabit
  useEffect(() => {
    setSleepHours(currentHabit.sleepHours > 0 ? currentHabit.sleepHours : 8.0);
    setSleepQuality(currentHabit.sleepQuality ?? 4);
    setBedTime(currentHabit.bedTime ?? '23:00');
    setWakeTime(currentHabit.wakeTime ?? '07:00');
    setNightAwakenings(currentHabit.nightAwakenings ?? 0);
    setWindDownHabits(currentHabit.windDownHabits ?? []);
    setSleepNotes(currentHabit.sleepNotes ?? '');
  }, [selectedDate, currentHabit]);

  // Cálculos reactivos con el motor Horus
  const sleepScoreBreakdown = useMemo(() => {
    return HorusSleepEngine.calculateSleepScore({
      sleepHours,
      sleepQuality,
      bedTime,
      wakeTime,
      nightAwakenings,
      windDownHabits,
    });
  }, [sleepHours, sleepQuality, bedTime, wakeTime, nightAwakenings, windDownHabits]);

  const sleepDebt = useMemo(() => {
    return HorusSleepEngine.calculateSleepDebt(allHabits, 8.0);
  }, [allHabits]);

  const bodyBattery = useMemo(() => {
    return HorusSleepEngine.calculateBodyBattery(sleepScoreBreakdown.totalScore, wakeTime);
  }, [sleepScoreBreakdown.totalScore, wakeTime]);

  const circadianWindows = useMemo(() => {
    return HorusSleepEngine.calculateCircadianWindows(wakeTime, bedTime);
  }, [wakeTime, bedTime]);

  const sleepStages = useMemo(() => {
    return HorusSleepEngine.estimateSleepStages(sleepHours, sleepQuality);
  }, [sleepHours, sleepQuality]);

  const cyclePhaseInsights = useMemo(() => {
    return HorusSleepEngine.getCyclePhaseSleepInsights(currentPhase, profile.name);
  }, [currentPhase, profile.name]);

  // Helper para persistir cambios de sueño asegurando guardar sleepHours y sleepScore reales
  const saveField = (fieldUpdates: Partial<DailyHabits>) => {
    const nextHours = fieldUpdates.sleepHours ?? sleepHours;
    const nextQuality = fieldUpdates.sleepQuality ?? sleepQuality;
    const nextBedTime = fieldUpdates.bedTime ?? bedTime;
    const nextWakeTime = fieldUpdates.wakeTime ?? wakeTime;
    const nextAwakenings = fieldUpdates.nightAwakenings ?? nightAwakenings;
    const nextWindDown = fieldUpdates.windDownHabits ?? windDownHabits;

    const computed = HorusSleepEngine.calculateSleepScore({
      sleepHours: nextHours,
      sleepQuality: nextQuality,
      bedTime: nextBedTime,
      wakeTime: nextWakeTime,
      nightAwakenings: nextAwakenings,
      windDownHabits: nextWindDown,
    });

    onUpdateHabits({
      ...currentHabit,
      date: selectedDate,
      sleepHours: nextHours,
      sleepQuality: nextQuality,
      bedTime: nextBedTime,
      wakeTime: nextWakeTime,
      nightAwakenings: nextAwakenings,
      windDownHabits: nextWindDown,
      ...fieldUpdates,
      sleepScore: computed.totalScore,
    });
  };

  // --- Estados de Respiración 4-7-8 Guiada ---
  const [isBreathingActive, setIsBreathingActive] = useState(false);
  const [breathPhase, setBreathPhase] = useState<'inhale' | 'hold' | 'exhale'>('inhale');
  const [breathSecondsLeft, setBreathSecondsLeft] = useState(4);
  const [completedBreathCycles, setCompletedBreathCycles] = useState(0);

  useEffect(() => {
    let interval: any = null;
    if (isBreathingActive) {
      interval = setInterval(() => {
        setBreathSecondsLeft((prev) => {
          if (prev > 1) {
            return prev - 1;
          }
          // Cambiar de fase
          if (breathPhase === 'inhale') {
            horusAudio.playBreathChime(528);
            setBreathPhase('hold');
            return 7;
          } else if (breathPhase === 'hold') {
            horusAudio.playBreathChime(396);
            setBreathPhase('exhale');
            return 8;
          } else {
            horusAudio.playBreathChime(432);
            setBreathPhase('inhale');
            setCompletedBreathCycles((c) => c + 1);
            return 4;
          }
        });
      }, 1000);
    } else {
      setBreathSecondsLeft(4);
      setBreathPhase('inhale');
    }
    return () => clearInterval(interval);
  }, [isBreathingActive, breathPhase]);

  // --- Estados del Generador de Sonidos Relajantes Horus ---
  const [playingSound, setPlayingSound] = useState<'pink' | 'binaural_432' | 'rain' | null>(null);
  const [soundVolume, setSoundVolume] = useState<number>(0.5);
  const [soundTimerMinutes, setSoundTimerMinutes] = useState<number>(30);

  const toggleSound = (type: 'pink' | 'binaural_432' | 'rain') => {
    if (playingSound === type) {
      horusAudio.stop();
      setPlayingSound(null);
    } else {
      horusAudio.play(type, soundVolume, soundTimerMinutes);
      setPlayingSound(type);
    }
  };

  const handleVolumeChange = (vol: number) => {
    setSoundVolume(vol);
    horusAudio.setVolume(vol);
  };

  // Toggle de hábitos de desconexión nocturna
  const toggleWindDownHabit = (id: string) => {
    const next = windDownHabits.includes(id)
      ? windDownHabits.filter((h) => h !== id)
      : [...windDownHabits, id];
    setWindDownHabits(next);
    if (hasSleepRecord) {
      saveField({ windDownHabits: next });
    } else {
      onUpdateHabits({
        ...currentHabit,
        date: selectedDate,
        windDownHabits: next,
      });
    }
  };

  return (
    <div className="glass-card rounded-3xl border border-indigo-100/80 dark:border-slate-800 p-4 sm:p-6 shadow-sm shadow-indigo-950/5 space-y-5">
      
      {/* Cabecera Principal Horus */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-indigo-50 dark:border-slate-800/80 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-700 to-purple-600 text-white flex items-center justify-center shrink-0 shadow-sm shadow-indigo-500/20">
            <Moon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold font-serif-title text-slate-900 dark:text-white">
              Horus Sleep System
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Descanso nocturno · batería corporal · relajación y rutina
            </p>
          </div>
        </div>

        {/* Badge Resumen de Puntuación */}
        <div className="flex items-center gap-2 self-start sm:self-auto neu-inset p-1.5 px-3 rounded-2xl border border-slate-200/70 dark:border-slate-700">
          <div className="text-right">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Puntuación Horus
            </span>
            {hasSleepRecord ? (
              <span className={`text-base font-extrabold ${
                sleepScoreBreakdown.totalScore >= 85 ? 'text-emerald-600 dark:text-emerald-400' :
                sleepScoreBreakdown.totalScore >= 70 ? 'text-indigo-600 dark:text-indigo-400' :
                sleepScoreBreakdown.totalScore >= 55 ? 'text-amber-600 dark:text-amber-400' :
                'text-rose-600 dark:text-rose-400'
              }`}>
                {sleepScoreBreakdown.totalScore} <span className="text-xs font-normal text-slate-400">/ 100</span>
              </span>
            ) : (
              <span className="text-base font-extrabold text-slate-400">
                -- <span className="text-xs font-normal">/ 100</span>
              </span>
            )}
          </div>
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs ${
            !hasSleepRecord ? 'bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400' :
            sleepScoreBreakdown.totalScore >= 85 ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' :
            sleepScoreBreakdown.totalScore >= 70 ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300' :
            sleepScoreBreakdown.totalScore >= 55 ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' :
            'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
          }`}>
            {!hasSleepRecord ? '--' : sleepScoreBreakdown.totalScore >= 85 ? 'A+' : sleepScoreBreakdown.totalScore >= 70 ? 'B+' : sleepScoreBreakdown.totalScore >= 55 ? 'C' : 'D'}
          </div>
        </div>
      </div>

      {/* Pestañas de Navegación del Sistema Horus */}
      <TabBar
        accent="indigo"
        variant="grid"
        activeId={activeTab}
        onChange={setActiveTab}
        items={[
          { id: 'metrics', label: 'Mi Descanso', icon: <Sparkles className="w-3.5 h-3.5" /> },
          { id: 'circadian', label: 'Horarios', icon: <Clock className="w-3.5 h-3.5" /> },
          { id: 'sanctuary', label: 'Relajación', icon: <Waves className="w-3.5 h-3.5" /> },
          { id: 'windDown', label: 'Rutina Noche', icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
        ]}
      />

      {/* ============================================================== */}
      {/* PESTAÑA 1: DIAGNÓSTICO & PUNTUACIÓN (HORUS METRICS)             */}
      {/* ============================================================== */}
      {activeTab === 'metrics' && (
        <div className="space-y-4 animate-in fade-in">
          
          {/* Fila 1: Puntuación Nocturna + Batería Corporal + Deuda de Sueño */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            
            {/* Tarjeta A: Horus Sleep Score */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-50/70 to-purple-50/50 dark:from-indigo-950/40 dark:to-slate-900 border border-indigo-100 dark:border-indigo-900/40 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-indigo-950 dark:text-indigo-200 flex items-center gap-1.5">
                  <Moon className="w-4 h-4 text-indigo-600" />
                  <span>Puntuación Nocturna</span>
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200">
                  {hasSleepRecord ? sleepScoreBreakdown.ratingText : 'Sin registro'}
                </span>
              </div>

              {hasSleepRecord ? (
                <>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-indigo-700 dark:text-indigo-300 font-serif-title">
                      {sleepScoreBreakdown.totalScore}
                    </span>
                    <span className="text-xs text-slate-500 font-medium">de 100 puntos posibles</span>
                  </div>

                  {/* Barra de progreso visual */}
                  <div className="w-full h-2 rounded-full bg-indigo-100 dark:bg-slate-800 overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-full transition-all duration-500"
                      style={{ width: `${sleepScoreBreakdown.totalScore}%` }}
                    />
                  </div>

                  {/* Desglose de puntos */}
                  <div className="grid grid-cols-2 gap-1 text-[10px] text-slate-600 dark:text-slate-400 pt-1 border-t border-indigo-100/60 dark:border-indigo-900/30">
                    <div>• Duración: <strong>{sleepScoreBreakdown.durationScore}/40</strong></div>
                    <div>• Calidad: <strong>{sleepScoreBreakdown.qualityScore}/25</strong></div>
                    <div>• Continuidad: <strong>{sleepScoreBreakdown.continuityScore}/15</strong></div>
                    <div>• Rutina: <strong>{sleepScoreBreakdown.windDownScore + sleepScoreBreakdown.regularityScore}/20</strong></div>
                  </div>
                </>
              ) : (
                <div className="space-y-2 py-1">
                  <div className="text-2xl font-extrabold text-slate-400 font-serif-title">-- / 100</div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Aún no registras tu descanso de esta noche. Anótalo abajo para calcular tu puntuación real.
                  </p>
                </div>
              )}
            </div>

            {/* Tarjeta B: Batería Corporal (Body Battery) */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50/70 to-teal-50/50 dark:from-emerald-950/40 dark:to-slate-900 border border-emerald-100 dark:border-emerald-900/40 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-950 dark:text-emerald-200 flex items-center gap-1.5">
                  <BatteryCharging className="w-4 h-4 text-emerald-600" />
                  <span>Batería Corporal</span>
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200">
                  {hasSleepRecord ? `${bodyBattery.currentBatteryPercentage}% actual` : 'Sin datos'}
                </span>
              </div>

              {hasSleepRecord ? (
                <>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-emerald-700 dark:text-emerald-300 font-serif-title">
                      {bodyBattery.wakeChargePercentage}%
                    </span>
                    <span className="text-xs text-slate-500 font-medium">recargada al despertar</span>
                  </div>

                  {/* Barra de batería corporal */}
                  <div className="w-full h-2 rounded-full bg-emerald-100 dark:bg-slate-800 overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-emerald-400 to-teal-500 rounded-full transition-all duration-500"
                      style={{ width: `${bodyBattery.currentBatteryPercentage}%` }}
                    />
                  </div>

                  <p className="text-[10px] text-slate-600 dark:text-slate-400 pt-1 border-t border-emerald-100/60 dark:border-emerald-900/30">
                    Consumo estimado: <strong>{bodyBattery.depletionRate}</strong>. Protege tu reserva evitando cenas tardías.
                  </p>
                </>
              ) : (
                <div className="space-y-2 py-1">
                  <div className="text-2xl font-extrabold text-slate-400 font-serif-title">-- %</div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Cuando registres tus horas y calidad de sueño verás aquí tu batería energética del día.
                  </p>
                </div>
              )}
            </div>

            {/* Tarjeta C: Deuda de Sueño Acumulada (Sleep Debt) */}
            <div className={`p-4 rounded-2xl border space-y-2.5 ${
              sleepDebt.accumulatedDebtHours > 3.0
                ? 'bg-rose-50/70 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/50'
                : sleepDebt.accumulatedDebtHours > 0.8
                  ? 'bg-amber-50/70 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/50'
                  : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800'
            }`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-amber-500" />
                  <span>Deuda de Sueño (7 días)</span>
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  sleepDebt.weeklyAverageHours === 0 ? 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300' :
                  sleepDebt.status === 'high_debt' ? 'bg-rose-100 text-rose-800 dark:bg-rose-900 dark:text-rose-200' :
                  sleepDebt.status === 'mild_debt' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200' :
                  'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200'
                }`}>
                  {sleepDebt.weeklyAverageHours === 0 ? 'Sin noches' : sleepDebt.accumulatedDebtHours === 0 ? 'Equilibrado' : `-${sleepDebt.accumulatedDebtHours}h`}
                </span>
              </div>

              <div className="flex items-baseline gap-2">
                <span className={`text-3xl font-extrabold font-serif-title ${
                  sleepDebt.weeklyAverageHours === 0 ? 'text-slate-400' :
                  sleepDebt.accumulatedDebtHours > 3.0 ? 'text-rose-600 dark:text-rose-400' :
                  sleepDebt.accumulatedDebtHours > 0.8 ? 'text-amber-600 dark:text-amber-400' :
                  'text-emerald-600 dark:text-emerald-400'
                }`}>
                  {sleepDebt.weeklyAverageHours === 0 ? '--' : `${sleepDebt.accumulatedDebtHours}h`}
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  {sleepDebt.weeklyAverageHours === 0 ? 'noches registradas' : 'déficit acumulado'}
                </span>
              </div>

              <p className="text-[10px] text-slate-600 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-700/60 leading-snug break-words">
                {sleepDebt.advice}
              </p>
            </div>

          </div>

          {/* Formulario de Entrada Rápida de Sueño */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-3.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <span>🛏️</span>
                <span>Registro del Descanso de Esta Noche:</span>
              </span>
              {hasSleepRecord ? (
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                  ✓ Guardado automáticamente al cambiar
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    saveField({ sleepHours });
                    showSnackbar({
                      message: `Descanso registrado (${sleepHours}h) — Puntuación Horus calculada`,
                      type: 'success',
                    });
                  }}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold transition shadow-2xs cursor-pointer active:scale-95"
                >
                  Registrar horas y calidad de descanso
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {/* Horas dormidas con Stepper y atajos rápidos */}
              <div className="p-3 rounded-xl neu-surface border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                <Stepper
                  label="Horas Dormidas"
                  size="sm"
                  accent="indigo"
                  min={4}
                  max={14}
                  step={0.5}
                  precision={1}
                  unit="h"
                  value={sleepHours}
                  onChange={(next) => {
                    setSleepHours(next);
                    saveField({ sleepHours: next });
                  }}
                />
                <div className="grid grid-cols-4 gap-1">
                  {[6, 7, 8, 9].map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => {
                        setSleepHours(h);
                        saveField({ sleepHours: h });
                      }}
                      className={`py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                        sleepHours === h
                          ? 'bg-indigo-600 text-white shadow-2xs'
                          : 'bg-white/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-slate-700'
                      }`}
                    >
                      {h}h
                    </button>
                  ))}
                </div>
              </div>

              {/* Calidad percibida */}
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1.5">
                <span className="text-slate-600 dark:text-slate-400 font-semibold block">
                  Calidad: <strong>{sleepQuality} de 5 estrellas</strong>
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => {
                        setSleepQuality(lvl as any);
                        saveField({ sleepQuality: lvl as any });
                      }}
                      className={`flex-1 py-1 rounded-lg text-xs font-bold transition ${
                        sleepQuality >= lvl
                          ? 'bg-indigo-600 text-white shadow-2xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>
                <span className="text-[10px] text-slate-500 block leading-snug break-words">
                  {sleepQuality >= 4 ? 'Profundo y descansado' : sleepQuality === 3 ? 'Aceptable' : 'Inquieto o cansado'}
                </span>
              </div>

              {/* Despertares nocturnos con RadioGroup */}
              <div className="p-3 rounded-xl neu-surface border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
                <span className="text-slate-600 dark:text-slate-400 font-semibold block">
                  Despertares nocturnos:
                </span>
                <RadioGroup
                  name="horus_night_awakenings"
                  label="Despertares nocturnos"
                  columnsClass="grid-cols-2"
                  accent="purple"
                  value={String(nightAwakenings)}
                  onChange={(val) => {
                    const num = Number(val);
                    setNightAwakenings(num);
                    saveField({ nightAwakenings: num });
                  }}
                  options={[
                    { value: '0', label: '0 veces' },
                    { value: '1', label: '1 vez' },
                    { value: '2', label: '2 veces' },
                    { value: '3', label: '3+' },
                  ]}
                />
                <span className="text-[10px] text-slate-500 block leading-snug break-words">
                  {nightAwakenings === 0 ? 'Sueño continuo' : 'Fragmentación leve'}
                </span>
              </div>

              {/* Horas de dormir y despertar */}
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 text-[11px]">Dormir:</span>
                  <input
                    type="time"
                    value={bedTime}
                    onChange={(e) => {
                      setBedTime(e.target.value);
                      saveField({ bedTime: e.target.value });
                    }}
                    className="px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 text-[11px]">Despertar:</span>
                  <input
                    type="time"
                    value={wakeTime}
                    onChange={(e) => {
                      setWakeTime(e.target.value);
                      saveField({ wakeTime: e.target.value });
                    }}
                    className="px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Fases del Sueño Estimadas (Arquitectura Horus) */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-indigo-100 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <span>🧠</span>
                <span>Arquitectura del Sueño Estimada por Horus:</span>
              </span>
              <span className="text-[10px] text-slate-400">
                {hasSleepRecord ? 'Basado en tu duración y calidad registrada' : 'Esperando registro de sueño'}
              </span>
            </div>

            {hasSleepRecord ? (
              <div className="space-y-1.5">
                <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                  <div 
                    className="bg-indigo-700 h-full transition-all" 
                    style={{ width: `${(sleepStages.deepMinutes / (sleepHours * 60)) * 100}%` }}
                    title="Sueño Profundo (Delta)"
                  />
                  <div 
                    className="bg-purple-500 h-full transition-all" 
                    style={{ width: `${(sleepStages.remMinutes / (sleepHours * 60)) * 100}%` }}
                    title="Sueño REM"
                  />
                  <div 
                    className="bg-indigo-300 dark:bg-indigo-800 h-full transition-all" 
                    style={{ width: `${(sleepStages.lightMinutes / (sleepHours * 60)) * 100}%` }}
                    title="Sueño Ligero"
                  />
                  {sleepStages.awakeningsMinutes > 0 && (
                    <div 
                      className="bg-rose-400 h-full transition-all" 
                      style={{ width: `${(sleepStages.awakeningsMinutes / (sleepHours * 60)) * 100}%` }}
                      title="Despierta / Inquietud"
                    />
                  )}
                </div>

                {/* Leyenda de fases */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs pt-1">
                  <div className="p-2 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40">
                    <span className="text-[10px] text-indigo-700 dark:text-indigo-300 font-bold block">
                      🔵 Sueño Profundo (Delta)
                    </span>
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {Math.floor(sleepStages.deepMinutes / 60)}h {sleepStages.deepMinutes % 60}m
                    </span>
                    <span className="text-[10px] text-slate-400 block">Reparación física e inmunidad</span>
                  </div>

                  <div className="p-2 rounded-xl bg-purple-50/60 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/40">
                    <span className="text-[10px] text-purple-700 dark:text-purple-300 font-bold block">
                      🟣 Sueño REM
                    </span>
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {Math.floor(sleepStages.remMinutes / 60)}h {sleepStages.remMinutes % 60}m
                    </span>
                    <span className="text-[10px] text-slate-400 block">Memoria y regulación emocional</span>
                  </div>

                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                    <span className="text-[10px] text-slate-500 font-bold block">
                      ⚪ Sueño Ligero
                    </span>
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {Math.floor(sleepStages.lightMinutes / 60)}h {sleepStages.lightMinutes % 60}m
                    </span>
                    <span className="text-[10px] text-slate-400 block">Transición y descanso metabólico</span>
                  </div>

                  <div className="p-2 rounded-xl bg-rose-50/60 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/40">
                    <span className="text-[10px] text-rose-700 dark:text-rose-300 font-bold block">
                      🔴 Despierta / Microdespertares
                    </span>
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {sleepStages.awakeningsMinutes}m
                    </span>
                    <span className="text-[10px] text-slate-400 block">Común en fase lútea</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 text-center">
                Ajusta tus horas o calidad arriba y pulsa <strong>"Registrar horas y calidad de descanso"</strong> para calcular tu puntuación y batería corporal.
              </div>
            )}
          </div>

          {/* Diagnóstico Hormonal Horus según la Fase del Ciclo */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-50/70 via-indigo-50/60 to-rose-50/50 dark:from-purple-950/40 dark:via-slate-800 dark:to-slate-900 border border-purple-200/80 dark:border-purple-900/50 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                <h4 className="text-xs font-bold text-purple-950 dark:text-purple-200">
                  {cyclePhaseInsights.title}
                </h4>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 dark:bg-purple-900/80 dark:text-purple-200">
                Fase {currentPhase}
              </span>
            </div>

            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {cyclePhaseInsights.biologicalEffect}
            </p>

            <div className="pt-1.5 border-t border-purple-100 dark:border-purple-900/40 flex flex-col sm:flex-row gap-2 text-xs">
              <div className="flex-1 bg-white/70 dark:bg-slate-900/60 p-2.5 rounded-xl border border-purple-100 dark:border-purple-900/30 space-y-1">
                <strong className="text-[11px] text-purple-900 dark:text-purple-300 block">
                  🌡️ Temperatura y Ambiente:
                </strong>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  {cyclePhaseInsights.temperatureAdvice}
                </p>
              </div>

              <div className="flex-1 bg-white/70 dark:bg-slate-900/60 p-2.5 rounded-xl border border-purple-100 dark:border-purple-900/30 space-y-1">
                <strong className="text-[11px] text-purple-900 dark:text-purple-300 block">
                  💡 Claves de Recuperación:
                </strong>
                <ul className="text-[11px] text-slate-600 dark:text-slate-400 list-disc list-inside space-y-0.5">
                  {cyclePhaseInsights.actionableTips.slice(0, 2).map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

        </div>
      )}

      {/* ============================================================== */}
      {/* PESTAÑA 2: RELOJ CIRCADIANO & TOQUES DE QUEDA (HORUS CLOCK)     */}
      {/* ============================================================== */}
      {activeTab === 'circadian' && (
        <div className="space-y-4 animate-in fade-in">
          <div className="p-4 rounded-3xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50 space-y-1">
            <h4 className="text-xs font-bold text-indigo-950 dark:text-indigo-200 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-indigo-600" />
              <span>Tus 5 Momentos del Día para Dormir Como Bebé (Para dormirte a las {bedTime})</span>
            </h4>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Pequeños hábitos sencillos durante el día que le avisan a tu cuerpo cuándo tener energía y cuándo relajarse.
            </p>
          </div>

          <div className="space-y-2.5">
            {[
              {
                time: circadianWindows.morningSunlightWindow,
                icon: Sun,
                title: '☀️ Luz del sol en tus ojos (Tu despertador natural)',
                description: 'Toma 10 a 15 minutos de sol en el balcón o ventana. Esto le avisa a tu cerebro que ya es de día y programa tu cuerpo para tener sueño a tiempo esta noche. (Científicamente: frena la melatonina matutina y calibra tu reloj biológico).',
                color: 'amber',
                tag: 'Despertar',
              },
              {
                time: circadianWindows.caffeineCurfew,
                icon: Coffee,
                title: '☕ Tu último café o bebida con cafeína',
                description: 'La cafeína se queda en tu cuerpo de 5 a 7 horas. Después de esta hora, opta por agua fresca o té sin cafeína (como manzanilla) para no bloquear tu descanso profundo.',
                color: 'orange',
                tag: 'Sueño Profundo',
              },
              {
                time: circadianWindows.dinnerOptimalWindow,
                icon: Heart,
                title: '🥗 Cena ligera para descansar (Pancita contenta)',
                description: 'Cenar aquí permite que tu digestión termine antes de acostarte. Si te vas a dormir con el estómago muy lleno, tu cuerpo gasta energía procesando comida en vez de reparar tus células.',
                color: 'emerald',
                tag: 'Digestión',
              },
              {
                time: circadianWindows.blueLightCurfew,
                icon: Smartphone,
                title: '📵 Momento de soltar el cel o activar filtro nocturno',
                description: 'La luz brillante de la pantalla engaña a tus ojos haciéndoles creer que es mediodía. Pon el modo noche cálido en tu cel o lee un ratito para que tu melatonina natural suba sola.',
                color: 'purple',
                tag: 'Modo Noche',
              },
              {
                time: circadianWindows.optimalSleepWindow,
                icon: Moon,
                title: '🛌 Tu hora mágica para entrar a la cama',
                description: 'Aquí la temperatura de tu cuerpo baja de forma natural y tu mente está lista para dormirse rápido sin dar tantas vueltas en la cama.',
                color: 'indigo',
                tag: 'A Dormir',
              },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={idx}
                  className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-slate-700 transition space-y-1.5 shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                      </div>
                      <strong className="text-xs text-slate-900 dark:text-white">
                        {item.title}
                      </strong>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono">
                        {item.time}
                      </span>
                      <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 hidden sm:inline-block">
                        {item.tag}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed pl-9">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* PESTAÑA 3: SANTUARIO DE SUEÑO (RESPIRACIÓN 4-7-8 & SONIDOS)     */}
      {/* ============================================================== */}
      {activeTab === 'sanctuary' && (
        <div className="space-y-4 animate-in fade-in">
          
          {/* Bloque 1: Respiración Guiada 4-7-8 (Activación Parasimpática) */}
          <div className="p-5 rounded-3xl bg-gradient-to-br from-indigo-900 via-indigo-950 to-slate-950 text-white shadow-md space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center">
                  <Wind className="w-4 h-4 text-indigo-300" />
                </div>
                <div>
                  <h4 className="text-sm font-bold">Respiración 4-7-8 para Dormir</h4>
                  <p className="text-[10px] text-indigo-200">
                    Baja el ritmo cardíaco y desconecta el sistema simpático en 2 minutos.
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-indigo-200">
                {completedBreathCycles} ciclos completados
              </span>
            </div>

            {/* Círculo pulsante animado interactivo */}
            <div className="flex flex-col items-center justify-center py-4 space-y-3">
              <div 
                className={`relative w-36 h-36 rounded-full flex flex-col items-center justify-center border-4 transition-all duration-1000 ${
                  !isBreathingActive
                    ? 'border-indigo-400/50 bg-indigo-950/60 shadow-[8px_8px_18px_rgba(2,6,23,0.7),-6px_-6px_14px_rgba(99,102,241,0.18)]'
                    : breathPhase === 'inhale'
                      ? 'border-indigo-400 bg-indigo-600/35 scale-110 shadow-lg shadow-indigo-500/40'
                      : breathPhase === 'hold'
                        ? 'border-purple-400 bg-purple-600/35 scale-110 shadow-lg shadow-purple-500/40'
                        : 'border-teal-400 bg-teal-600/35 scale-95 shadow-md shadow-teal-500/25'
                }`}
              >
                <span className="text-xs uppercase font-extrabold tracking-widest text-indigo-200">
                  {!isBreathingActive ? 'Listo' : breathPhase === 'inhale' ? 'Inhala' : breathPhase === 'hold' ? 'Retén' : 'Exhala'}
                </span>
                <span className="text-3xl font-extrabold font-serif-title text-white mt-1">
                  {!isBreathingActive ? '4-7-8' : `${breathSecondsLeft}s`}
                </span>
                <span className="text-[9px] text-indigo-300 mt-1">
                  {!isBreathingActive ? 'Toca iniciar' : breathPhase === 'inhale' ? 'Por la nariz' : breathPhase === 'hold' ? 'Calma total' : 'Lento por boca'}
                </span>
              </div>

              {/* Botón de Iniciar / Pausar respiración */}
              <button
                type="button"
                onClick={() => setIsBreathingActive(!isBreathingActive)}
                className={`px-5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 active:scale-95 shadow-sm ${
                  isBreathingActive
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-indigo-500 hover:bg-indigo-400 text-white'
                }`}
              >
                {isBreathingActive ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pausar Respiración</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Iniciar Sesión 4-7-8</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Bloque 2: Generador de Paisajes Sonoros Horus (Web Audio) */}
          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-indigo-100 dark:border-slate-800 space-y-3.5 shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Music className="w-4 h-4 text-purple-600" />
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                  Generador de Frecuencias de Sueño Profundo
                </h4>
              </div>
              {playingSound && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 animate-pulse flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                  Reproduciendo en vivo
                </span>
              )}
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Sonidos sintetizados en tiempo real en tu navegador para inducir ondas lentas delta sin consumir tus datos móviles:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                {
                  id: 'pink' as const,
                  title: 'Ruido Rosa (Pink Noise)',
                  subtitle: 'Estimula ondas lentas delta de sueño profundo (+23% duración)',
                  icon: Waves,
                  badge: 'Científico',
                },
                {
                  id: 'binaural_432' as const,
                  title: 'Frecuencia 432 Hz + 4Hz Delta',
                  subtitle: 'Tono puro de coherencia cardíaca y descompresión mental',
                  icon: Moon,
                  badge: 'Relajación',
                },
                {
                  id: 'rain' as const,
                  title: 'Lluvia Serena Nocturna',
                  subtitle: 'Enmascara ruidos molestos con caída suave de agua',
                  icon: Wind,
                  badge: 'Aislamiento',
                },
              ].map((s) => {
                const isCurrent = playingSound === s.id;
                const Icon = s.icon;
                return (
                  <div
                    key={s.id}
                    className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                      isCurrent
                        ? 'bg-purple-50 dark:bg-purple-950/50 border-purple-400 shadow-sm ring-2 ring-purple-300/40'
                        : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/80 hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <Icon className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-200">
                          {s.badge}
                        </span>
                      </div>
                      <strong className="text-xs text-slate-900 dark:text-white block">
                        {s.title}
                      </strong>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                        {s.subtitle}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleSound(s.id)}
                      className={`w-full py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 active:scale-95 ${
                        isCurrent
                          ? 'bg-rose-600 text-white hover:bg-rose-700'
                          : 'bg-purple-600 text-white hover:bg-purple-700 shadow-2xs'
                      }`}
                    >
                      {isCurrent ? (
                        <>
                          <VolumeX className="w-3.5 h-3.5" />
                          <span>Detener Sonido</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>Escuchar Sonido</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Control de Volumen y Temporizador */}
            {playingSound && (
              <div className="p-3 rounded-xl bg-purple-50/50 dark:bg-slate-800/60 border border-purple-100 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs animate-in fade-in">
                <div className="flex items-center gap-2.5">
                  <Volume2 className="w-4 h-4 text-purple-600 shrink-0" />
                  <span className="text-slate-600 dark:text-slate-400 font-semibold">Volumen:</span>
                  <RangeSlider
                    min={0.1}
                    max={1}
                    step={0.05}
                    accentColor="#9333ea"
                    ariaLabel="Volumen del santuario"
                    value={soundVolume}
                    onChange={handleVolumeChange}
                    className="w-28"
                  />
                  <span className="text-[11px] font-bold text-purple-700 dark:text-purple-300 tabular-nums">
                    {Math.round(soundVolume * 100)}%
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                  <span className="text-slate-600 dark:text-slate-400 font-semibold">Apagado:</span>
                  {[15, 30, 45, 60].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => {
                        setSoundTimerMinutes(mins);
                        if (playingSound) {
                          horusAudio.play(playingSound, soundVolume, mins);
                        }
                      }}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition ${
                        soundTimerMinutes === mins
                          ? 'bg-purple-600 text-white border-purple-600'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

        </div>
      )}

      {/* ============================================================== */}
      {/* PESTAÑA 4: RUTINA PRE-SUEÑO (WIND-DOWN CHECKLIST)               */}
      {/* ============================================================== */}
      {activeTab === 'windDown' && (
        <div className="space-y-4 animate-in fade-in">
          <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/50 space-y-1">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-indigo-950 dark:text-indigo-200 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                <span>Protocolo de Desconexión Nocturna Horus</span>
              </h4>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200">
                {windDownHabits.length} de {HORUS_WIND_DOWN_HABITS.length} completados
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Cada hábito marcado suma puntos directos a tu Puntuación Horus y reduce la latencia de conciliación del sueño.
            </p>
          </div>

          <div className="space-y-2">
            {HORUS_WIND_DOWN_HABITS.map((item) => {
              const isChecked = windDownHabits.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleWindDownHabit(item.id)}
                  className={`w-full p-3.5 rounded-2xl border text-left transition flex items-start gap-3 active:scale-[0.99] ${
                    isChecked
                      ? 'bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-800 shadow-2xs'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 transition ${
                    isChecked
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : 'border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800'
                  }`}>
                    {isChecked && <Check className="w-3.5 h-3.5" />}
                  </div>

                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm">{item.icon}</span>
                      <strong className={`text-xs ${isChecked ? 'text-indigo-950 dark:text-indigo-200 line-through opacity-80' : 'text-slate-900 dark:text-white'}`}>
                        {item.label}
                      </strong>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      💡 {item.impact}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Notas libres sobre el descanso de Jaqui */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
            <label className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
              Notas adicionales sobre cómo dormiste hoy:
            </label>
            <input
              type="text"
              placeholder="Ej. Me desperté a las 4am con calor, o me sentí muy descansada tras la infusión..."
              value={sleepNotes}
              onChange={(e) => {
                const val = e.target.value;
                setSleepNotes(val);
                if (hasSleepRecord) {
                  saveField({ sleepNotes: val });
                } else {
                  onUpdateHabits({
                    ...currentHabit,
                    date: selectedDate,
                    sleepNotes: val,
                  });
                }
              }}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>
        </div>
      )}

    </div>
  );
};
