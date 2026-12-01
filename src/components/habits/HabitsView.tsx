import React, { useState, useMemo, useEffect } from 'react';
import {
  DailyHabits,
  UserProfile,
  MealRecord,
  CyclePhase,
  FeastCompensation,
  LoggedExercise,
} from '../../types';
import { CycleEngine } from '../../services/cycleEngine';
import { WeeklyProgressChart } from './WeeklyProgressChart';
import { FeastCompensationCard } from './FeastCompensationCard';
import { ShortTermMotivationCard } from './ShortTermMotivationCard';
import { getLocalDateString } from '../../utils/dateUtils';
import { analyzeMealNutrition, POPULAR_MEALS_JAQUI } from '../../utils/nutritionAnalyzer';
import { HorusSleepSystem } from './HorusSleepSystem';
import { ExercisePoseIllustration } from '../common/ExercisePoseIllustration';
import { RadioGroup } from '../ui/RadioGroup';
import { TabBar } from '../ui/TabBar';
import { AutocompleteInput } from '../ui/AutocompleteInput';
import { SwipeableRow } from '../ui/SwipeableRow';
import { useSnackbar } from '../ui/SnackbarContext';
import {
  Moon,
  Utensils,
  Activity,
  Droplets,
  CheckCircle2,
  Sparkles,
  Plus,
  Trash2,
  AlertCircle,
  Copy,
  Cookie,
  Heart,
  Home,
  Dumbbell,
  ChevronDown,
  GlassWater,
  X,
  SlidersHorizontal,
  BarChart3,
  Sun,
  Wind,
  Video,
  ExternalLink,
} from 'lucide-react';

interface HabitsViewProps {
  habits: Record<string, DailyHabits>;
  selectedDate: string;
  onSaveHabits: (habit: DailyHabits) => void;
  onLogExercise?: (date: string, exercise: LoggedExercise) => void;
  profile: UserProfile;
  currentPhase?: CyclePhase;
  focusTodaySignal?: number;
}

type HabitsSectionTab = 'hoy' | 'sleep' | 'movement' | 'insights';

const MICRO_HABITS_LIST = [
  { id: 'walk_post_meal', label: 'Caminata suave 10 min tras comer', hint: 'Evita la pesadez', icon: '🚶‍♀️' },
  { id: 'protein_breakfast', label: 'Desayuno con proteína primero', hint: 'Energía sin bajones', icon: '🍳' },
  { id: 'no_screens_bedtime', label: 'Soltar celular 45 min antes de dormir', hint: 'Mejor descanso', icon: '📵' },
  { id: 'magnesium_bedtime', label: 'Té relajante o magnesio nocturno', hint: 'Calma corporal', icon: '🍵' },
  { id: 'morning_sunlight', label: 'Luz del sol al despertar', hint: 'Activa tu reloj natural', icon: '☀️' },
  { id: 'hydration_electrolytes', label: 'Tomar al menos 2L de agua hoy', hint: 'Hidratación constante', icon: '💧' },
];

const PRESET_MEAL_TEMPLATES: { label: string; icon: string; meal: MealRecord }[] = [
  {
    label: 'Desayuno Anti-Pico',
    icon: '🍳',
    meal: {
      type: 'breakfast',
      description: 'Huevos revueltos con espinacas, aguacate y tostada integral de masa madre',
      tags: ['protein', 'fiber', 'healthy_fats', 'complex_carbs'],
      postMealEnergy: 'high',
    },
  },
  {
    label: 'Almuerzo Proteico & Verde',
    icon: '🥗',
    meal: {
      type: 'lunch',
      description: 'Pechuga a la plancha o salmón con quinoa y abundante ensalada de hojas verdes',
      tags: ['protein', 'fiber', 'healthy_fats', 'complex_carbs'],
      postMealEnergy: 'high',
    },
  },
  {
    label: 'Cena Ligera Circadiana',
    icon: '🍲',
    meal: {
      type: 'dinner',
      description: 'Crema de calabacín con semillas de calabaza y pescado blanco o tofu',
      tags: ['fiber', 'protein', 'healthy_fats'],
      postMealEnergy: 'normal',
    },
  },
  {
    label: 'Snack Saciedad',
    icon: '🥜',
    meal: {
      type: 'snack',
      description: 'Yogur griego con nueces, semillas de chía y un puñado de arándanos',
      tags: ['protein', 'healthy_fats', 'fiber'],
      postMealEnergy: 'high',
    },
  },
  {
    label: 'Desayuno Carbohidrato Rápido',
    icon: '🥐',
    meal: {
      type: 'breakfast',
      description: 'Café con leche y tostadas de pan blanco con mermelada tradicional',
      tags: ['refined_carbs', 'added_sugar'],
      postMealEnergy: 'slump',
    },
  },
];

export const HabitsView: React.FC<HabitsViewProps> = ({
  habits,
  selectedDate,
  onSaveHabits,
  onLogExercise,
  profile,
  currentPhase = 'follicular',
  focusTodaySignal = 0,
}) => {
  const { showSnackbar } = useSnackbar();
  const hasHabitRecord = Boolean(habits[selectedDate]);

  const currentHabit = habits[selectedDate] || {
    date: selectedDate,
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

  // Navegación por nivel de uso y atención
  const [activeSection, setActiveSection] = useState<HabitsSectionTab>('hoy');

  const handleChangeSection = (section: HabitsSectionTab) => {
    setActiveSection(section);
    if (window.scrollY > 8) {
      window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    if (focusTodaySignal > 0) {
      setActiveSection('hoy');
    }
  }, [focusTodaySignal]);

  // Estados diarios
  const [activityLevel, setActivityLevel] = useState<DailyHabits['activityLevel']>(currentHabit.activityLevel || 'moderate');
  const [activityNotes, setActivityNotes] = useState<string>(currentHabit.activityNotes || '');
  const [loggedExercises, setLoggedExercises] = useState<LoggedExercise[]>(currentHabit.exercises || []);
  const [customExerciseText, setCustomExerciseText] = useState<string>('');
  const [selectedWorkoutPhase, setSelectedWorkoutPhase] = useState<CyclePhase>(currentPhase);
  const [selectedWorkoutDay, setSelectedWorkoutDay] = useState<number>(() => {
    const day = new Date().getDay();
    return day === 0 ? 7 : day;
  });
  const [selectedDayExerciseIdx, setSelectedDayExerciseIdx] = useState<number>(0);
  const [showAllWorkoutDays, setShowAllWorkoutDays] = useState(false);

  useEffect(() => {
    setSelectedWorkoutPhase(currentPhase);
    setSelectedDayExerciseIdx(0);
  }, [currentPhase]);

  const [waterLiters, setWaterLiters] = useState<number>(currentHabit.waterLiters ?? 0);
  const [meals, setMeals] = useState<MealRecord[]>(currentHabit.meals || []);
  const [completedHabits, setCompletedHabits] = useState<string[]>(currentHabit.completedDailyHabits || []);
  const [cravings, setCravings] = useState<DailyHabits['cravings']>(currentHabit.cravings || ['none']);

  const [specificCravings, setSpecificCravings] = useState<string[]>(currentHabit.specificCravings || []);
  const [cravingNotes, setCravingNotes] = useState<string>(currentHabit.cravingNotes || '');
  const [cravingInput, setCravingInput] = useState<string>('');

  // Divulgación progresiva para secciones ocasionales y guías
  const [isCravingsOpen, setIsCravingsOpen] = useState<boolean>(
    () => Boolean((currentHabit.specificCravings?.length || 0) > 0)
  );
  const [showFlexibleDietGuide, setShowFlexibleDietGuide] = useState(false);

  // Comidas
  const [newMealType, setNewMealType] = useState<MealRecord['type']>(() => {
    const h = new Date().getHours();
    if (h < 12) return 'breakfast';
    if (h < 17) return 'lunch';
    if (h < 20) return 'snack';
    return 'dinner';
  });
  const [newMealDesc, setNewMealDesc] = useState<string>('');
  const [newMealTags, setNewMealTags] = useState<MealRecord['tags']>(['protein', 'fiber']);
  const [newMealEnergy, setNewMealEnergy] = useState<MealRecord['postMealEnergy']>('high');
  const [mealInputMode, setMealInputMode] = useState<'write' | 'quick'>('write');
  const [quickMealCategory, setQuickMealCategory] = useState<'popular' | 'favorites' | 'sweets' | 'templates' | 'recent'>('popular');
  const [showTagCustomizer, setShowTagCustomizer] = useState(false);

  const phaseHomeDetails = useMemo(() => {
    return CycleEngine.getPhaseDetails(selectedWorkoutPhase, profile);
  }, [selectedWorkoutPhase, profile]);

  // Sincronizar al cambiar de fecha o registros
  useEffect(() => {
    const habit = habits[selectedDate];
    if (habit) {
      setActivityLevel(habit.activityLevel ?? 'moderate');
      setActivityNotes(habit.activityNotes ?? '');
      setLoggedExercises(habit.exercises ?? []);
      setWaterLiters(habit.waterLiters ?? 0);
      setMeals(habit.meals ?? []);
      setCompletedHabits(habit.completedDailyHabits ?? []);
      setCravings(habit.cravings ?? ['none']);
      setSpecificCravings(habit.specificCravings ?? []);
      setCravingNotes(habit.cravingNotes ?? '');
      if ((habit.specificCravings?.length || 0) > 0) {
        setIsCravingsOpen(true);
      }
    } else {
      setActivityLevel('moderate');
      setActivityNotes('');
      setLoggedExercises([]);
      setWaterLiters(0);
      setMeals([]);
      setCompletedHabits([]);
      setCravings(['none']);
      setSpecificCravings([]);
      setCravingNotes('');
    }
  }, [selectedDate, habits]);

  const yesterdayDate = useMemo(() => {
    const d = new Date(selectedDate + 'T00:00:00');
    d.setDate(d.getDate() - 1);
    return getLocalDateString(d);
  }, [selectedDate]);

  const yesterdayMeals = habits[yesterdayDate]?.meals || [];

  const recentWeekUniqueMeals = useMemo(() => {
    const collected: MealRecord[] = [];
    const seen = new Set<string>();
    const dates = Object.keys(habits).sort().reverse().slice(0, 7);
    for (const d of dates) {
      const h = habits[d];
      if (h?.meals) {
        for (const m of h.meals) {
          if (!seen.has(m.description.toLowerCase().trim())) {
            seen.add(m.description.toLowerCase().trim());
            collected.push(m);
          }
        }
      }
    }
    return collected.slice(0, 6);
  }, [habits]);

  const currentAutoAnalysis = useMemo(() => {
    return analyzeMealNutrition(newMealDesc);
  }, [newMealDesc]);

  const handleMealDescChange = (text: string) => {
    setNewMealDesc(text);
    const analysis = analyzeMealNutrition(text);
    if (analysis.tags.length > 0) {
      setNewMealTags(analysis.tags);
    }
  };

  const handleSelectExerciseToLog = (
    exerciseName: string,
    duration: string,
    exerciseId?: string,
    targetArea?: string
  ) => {
    const formatted = `${exerciseName} (${duration})`;
    const nextNotes = activityNotes.includes(exerciseName)
      ? activityNotes
      : activityNotes
      ? `${activityNotes} • ${formatted}`
      : formatted;
    const nextLevel = activityLevel === 'sedentary' ? 'moderate' : activityLevel;
    const newExercise: LoggedExercise = {
      id: exerciseId || `ex_${Date.now()}`,
      name: exerciseName,
      durationOrReps: duration,
      targetArea,
      completedAt: new Date().toISOString(),
    };

    const alreadyIdx = loggedExercises.findIndex(
      (ex) => ex.id === newExercise.id || ex.name.toLowerCase() === exerciseName.toLowerCase()
    );
    const nextExercises =
      alreadyIdx >= 0
        ? loggedExercises.map((ex, i) => (i === alreadyIdx ? newExercise : ex))
        : [...loggedExercises, newExercise];

    setActivityNotes(nextNotes);
    setActivityLevel(nextLevel);
    setLoggedExercises(nextExercises);

    if (onLogExercise) {
      onLogExercise(selectedDate, newExercise);
    } else {
      onSaveHabits({
        ...currentHabit,
        date: selectedDate,
        activityLevel: nextLevel,
        activityNotes: nextNotes,
        exercises: nextExercises,
      });
    }
    showSnackbar({
      message: `Ejercicio "${exerciseName}" guardado en tu día`,
      type: 'success',
    });
  };

  const handleRemoveLoggedExercise = (exerciseId: string) => {
    const nextExercises = loggedExercises.filter((ex) => ex.id !== exerciseId);
    setLoggedExercises(nextExercises);
    onSaveHabits({
      ...currentHabit,
      date: selectedDate,
      exercises: nextExercises,
    });
  };

  const handleAddCustomExerciseQuick = () => {
    const trimmed = customExerciseText.trim();
    if (!trimmed) return;
    handleSelectExerciseToLog(trimmed, '20 min');
    setCustomExerciseText('');
  };

  const handleAddSpecificCraving = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (specificCravings.includes(trimmed)) {
      setCravingInput('');
      return;
    }
    const next = [...specificCravings, trimmed];
    setSpecificCravings(next);
    setCravingInput('');
    onSaveHabits({
      ...currentHabit,
      date: selectedDate,
      specificCravings: next,
    });
    showSnackbar({
      message: `"${trimmed}" anotado sin culpa`,
      type: 'info',
    });
  };

  const handleRemoveSpecificCraving = (index: number) => {
    const next = specificCravings.filter((_, i) => i !== index);
    setSpecificCravings(next);
    onSaveHabits({
      ...currentHabit,
      date: selectedDate,
      specificCravings: next,
    });
  };

  const handleCravingNotesChange = (text: string) => {
    setCravingNotes(text);
    onSaveHabits({
      ...currentHabit,
      date: selectedDate,
      cravingNotes: text,
    });
  };

  const updateWater = (liters: number) => {
    const clamped = Math.max(0, Math.min(6, parseFloat(liters.toFixed(2))));
    const crossedGoal = waterLiters < 2 && clamped >= 2;
    setWaterLiters(clamped);
    onSaveHabits({
      ...currentHabit,
      date: selectedDate,
      waterLiters: clamped,
      waterGlasses: Math.round(clamped / 0.25),
    });
    if (crossedGoal) {
      showSnackbar({
        message: 'Meta de hidratación alcanzada (2.0L+)',
        type: 'success',
      });
    }
  };

  const handleApplyFeastCompensation = (compensation: FeastCompensation) => {
    const nextWater = Math.max(waterLiters, 2.5);
    setWaterLiters(nextWater);

    const glut4Note = '🚶‍♀️ Caminata GLUT4 de 15 min (compensación amable)';
    const nextActivityNotes = activityNotes.includes('GLUT4')
      ? activityNotes
      : activityNotes
      ? `${activityNotes} • ${glut4Note}`
      : glut4Note;
    setActivityNotes(nextActivityNotes);

    const nextActivityLevel = activityLevel === 'sedentary' ? 'light' : activityLevel;
    setActivityLevel(nextActivityLevel);

    const nextCompletedHabits = completedHabits.includes('walk_post_meal')
      ? completedHabits
      : [...completedHabits, 'walk_post_meal'];
    setCompletedHabits(nextCompletedHabits);

    onSaveHabits({
      ...currentHabit,
      date: selectedDate,
      waterLiters: nextWater,
      waterGlasses: Math.round(nextWater / 0.25),
      activityNotes: nextActivityNotes,
      activityLevel: nextActivityLevel,
      completedDailyHabits: nextCompletedHabits,
      feastCompensation: compensation,
    });
  };

  const handleRemoveFeastCompensation = () => {
    onSaveHabits({
      ...currentHabit,
      date: selectedDate,
      feastCompensation: undefined,
    });
  };

  const toggleMicroHabit = (id: string) => {
    const next = completedHabits.includes(id)
      ? completedHabits.filter((h) => h !== id)
      : [...completedHabits, id];
    setCompletedHabits(next);
    onSaveHabits({
      ...currentHabit,
      date: selectedDate,
      completedDailyHabits: next,
    });
  };

  const addMeal = () => {
    if (!newMealDesc.trim()) return;
    const analysis = analyzeMealNutrition(newMealDesc);
    const meal: MealRecord = {
      type: newMealType,
      description: newMealDesc.trim(),
      tags: newMealTags.length > 0 ? newMealTags : analysis.tags,
      postMealEnergy: newMealEnergy,
      autoAnalysisExplanation: analysis.explanation,
    };
    const updatedMeals = [...meals, meal];
    setMeals(updatedMeals);
    setNewMealDesc('');
    setNewMealTags(['protein', 'fiber']);

    onSaveHabits({
      ...currentHabit,
      meals: updatedMeals,
      date: selectedDate,
    });
    showSnackbar({
      message: `Comida "${meal.description}" registrada`,
      type: 'success',
    });
  };

  const addPresetMeal = (template: MealRecord) => {
    const updatedMeals = [...meals, { ...template }];
    setMeals(updatedMeals);
    onSaveHabits({
      ...currentHabit,
      date: selectedDate,
      meals: updatedMeals,
    });
    showSnackbar({
      message: `Añadido: "${template.description}"`,
      type: 'success',
    });
  };

  const copyYesterdayMeals = () => {
    if (yesterdayMeals.length === 0) return;
    const updatedMeals = [...meals, ...yesterdayMeals.map((m) => ({ ...m }))];
    setMeals(updatedMeals);
    onSaveHabits({
      ...currentHabit,
      date: selectedDate,
      meals: updatedMeals,
    });
    showSnackbar({
      message: `${yesterdayMeals.length} comidas de ayer copiadas a hoy`,
      type: 'success',
    });
  };

  const removeMeal = (index: number) => {
    const removed = meals[index];
    const updatedMeals = meals.filter((_, i) => i !== index);
    setMeals(updatedMeals);
    onSaveHabits({
      ...currentHabit,
      date: selectedDate,
      meals: updatedMeals,
    });
    if (removed) {
      showSnackbar({
        message: 'Comida eliminada',
        type: 'info',
        action: {
          label: 'Deshacer',
          onClick: () => {
            const restored = [
              ...updatedMeals.slice(0, index),
              removed,
              ...updatedMeals.slice(index),
            ];
            setMeals(restored);
            onSaveHabits({
              ...currentHabit,
              date: selectedDate,
              meals: restored,
            });
          },
        },
      });
    }
  };

  const toggleTagInNewMeal = (tag: MealRecord['tags'][number]) => {
    if (newMealTags.includes(tag)) {
      setNewMealTags(newMealTags.filter((t) => t !== tag));
    } else {
      setNewMealTags([...newMealTags, tag]);
    }
  };

  const toggleCraving = (cr: DailyHabits['cravings'][number]) => {
    let next: DailyHabits['cravings'];
    if (cr === 'none') {
      next = ['none'];
    } else {
      const filtered = cravings.filter((c) => c !== 'none');
      if (filtered.includes(cr)) {
        next = filtered.filter((c) => c !== cr);
        if (next.length === 0) next = ['none'];
      } else {
        next = [...filtered, cr];
      }
    }
    setCravings(next);
    onSaveHabits({ ...currentHabit, date: selectedDate, cravings: next });
  };

  // Métricas rápidas para el ancla superior
  const todayStr = getLocalDateString();
  const isToday = selectedDate === todayStr;
  const formattedSelectedDate = new Date(selectedDate + 'T00:00:00').toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const hasSleepLogged = Boolean(hasHabitRecord && (currentHabit.sleepHours ?? 0) > 0);
  const completedPillarsCount =
    (waterLiters >= 1.5 ? 1 : 0) +
    (meals.length >= 1 ? 1 : 0) +
    (hasSleepLogged ? 1 : 0) +
    (completedHabits.length >= 2 ? 1 : 0);

  const dayWorkouts = useMemo(() => {
    const matches = phaseHomeDetails.homeExercises.filter(
      (ex, i) => (ex.dayNumber || i + 1) === selectedWorkoutDay
    );
    return matches.length > 0 ? matches : phaseHomeDetails.homeExercises.slice(0, 1);
  }, [phaseHomeDetails.homeExercises, selectedWorkoutDay]);

  const activeWorkout = dayWorkouts[selectedDayExerciseIdx] || dayWorkouts[0];

  return (
    <div className="space-y-5">
      {/* =================================================================== */}
      {/* ANCLA VISUAL DE ATENCIÓN: Resumen Rápido + Navegación por Uso       */}
      {/* =================================================================== */}
      <div className="glass-card rounded-3xl border border-rose-100/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 capitalize">
              {isToday ? `Hoy · ${formattedSelectedDate}` : formattedSelectedDate}
            </p>
            <h2 className="text-lg sm:text-xl font-bold font-serif-title text-slate-900 dark:text-white leading-tight">
              Tu ritmo diario{profile.name ? `, ${profile.name.split(' ')[0]}` : ''}
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">
              {completedPillarsCount}/4 áreas listas
            </span>
            <div className="w-24 h-2 rounded-full neu-inset overflow-hidden p-0.5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-500 to-emerald-500 transition-all duration-300"
                style={{ width: `${Math.max(8, Math.round((completedPillarsCount / 4) * 100))}%` }}
              />
            </div>
          </div>
        </div>

        {/* 4 Contadores Rápidos Tocables (Mínima carga cognitiva) */}
        <div className="grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => handleChangeSection('hoy')}
            className={`p-2.5 rounded-2xl text-left transition cursor-pointer active:scale-95 border ${
              activeSection === 'hoy'
                ? 'bg-cyan-50/80 dark:bg-cyan-950/35 border-cyan-200 dark:border-cyan-800/70'
                : 'bg-slate-50/70 dark:bg-slate-800/40 border-transparent hover:border-slate-200 dark:hover:border-slate-700'
            }`}
          >
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">Agua</span>
            <span className="text-sm sm:text-base font-extrabold text-cyan-700 dark:text-cyan-300 tabular-nums">
              {waterLiters.toFixed(1)}L
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleChangeSection('hoy')}
            className={`p-2.5 rounded-2xl text-left transition cursor-pointer active:scale-95 border ${
              activeSection === 'hoy'
                ? 'bg-rose-50/80 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800/70'
                : 'bg-slate-50/70 dark:bg-slate-800/40 border-transparent hover:border-slate-200 dark:hover:border-slate-700'
            }`}
          >
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">Comidas</span>
            <span className="text-sm sm:text-base font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
              {meals.length} hoy
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleChangeSection('sleep')}
            className={`p-2.5 rounded-2xl text-left transition cursor-pointer active:scale-95 border ${
              activeSection === 'sleep'
                ? 'bg-indigo-50/80 dark:bg-indigo-950/35 border-indigo-200 dark:border-indigo-800/70'
                : 'bg-slate-50/70 dark:bg-slate-800/40 border-transparent hover:border-slate-200 dark:hover:border-slate-700'
            }`}
          >
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">Sueño</span>
            <span className="text-sm sm:text-base font-extrabold text-indigo-600 dark:text-indigo-300 tabular-nums">
              {hasSleepLogged ? `${currentHabit.sleepHours}h` : '--'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleChangeSection('movement')}
            className={`p-2.5 rounded-2xl text-left transition cursor-pointer active:scale-95 border ${
              activeSection === 'movement'
                ? 'bg-emerald-50/80 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/70'
                : 'bg-slate-50/70 dark:bg-slate-800/40 border-transparent hover:border-slate-200 dark:hover:border-slate-700'
            }`}
          >
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">Hábitos</span>
            <span className="text-sm sm:text-base font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {completedHabits.length}/{MICRO_HABITS_LIST.length}
            </span>
          </button>
        </div>

        {/* Selector de Espacio por Frecuencia de Uso */}
        <TabBar<HabitsSectionTab>
          accent="rose"
          variant="grid"
          activeId={activeSection}
          onChange={handleChangeSection}
          items={[
            { id: 'hoy', label: 'Hoy', icon: <Sun className="w-3.5 h-3.5" /> },
            { id: 'sleep', label: 'Sueño', icon: <Moon className="w-3.5 h-3.5" /> },
            { id: 'movement', label: 'Ejercicio', icon: <Dumbbell className="w-3.5 h-3.5" /> },
            { id: 'insights', label: 'Resumen', icon: <BarChart3 className="w-3.5 h-3.5" /> },
          ]}
        />
      </div>

      {/* =================================================================== */}
      {/* TAB 1: HOY (USO DIARIO RÁPIDO — < 30 SEGUNDOS)                      */}
      {/* =================================================================== */}
      {activeSection === 'hoy' && (
        <div className="space-y-5 animate-in fade-in">
          {/* Fila 1 (Alta frecuencia, 1 toque): Agua + Micro-hábitos lado a lado en escritorio */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* 1A. Hidratación en 1 toque */}
            <div className="glass-card rounded-3xl border border-rose-100/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-cyan-100 dark:bg-cyan-950/70 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
                    <Droplets className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Agua de Hoy
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Meta 2.0L · {Math.round(waterLiters / 0.25)} vasos
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-lg font-extrabold text-cyan-600 dark:text-cyan-400 font-serif-title tabular-nums">
                    {waterLiters.toFixed(2)}L
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 block tabular-nums">
                    {Math.min(100, Math.round((waterLiters / 2.5) * 100))}%
                  </span>
                </div>
              </div>

              <div className="w-full h-2 rounded-full neu-inset overflow-hidden p-0.5">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 via-sky-500 to-blue-500 rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.round((waterLiters / 2.5) * 100))}%` }}
                />
              </div>

              {/* 8 vasos táctiles (si tocas el vaso actual, resta 1 para corregir rápido) */}
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                {Array.from({ length: 8 }).map((_, idx) => {
                  const glassNumber = idx + 1;
                  const targetLiters = glassNumber * 0.25;
                  const isFilled = waterLiters >= targetLiters - 0.05;
                  const isExactTop = Math.abs(waterLiters - targetLiters) < 0.05;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => updateWater(isExactTop ? Math.max(0, targetLiters - 0.25) : targetLiters)}
                      className={`min-h-[44px] py-1.5 flex flex-col items-center justify-center rounded-xl border transition-all cursor-pointer active:scale-95 ${
                        isFilled
                          ? 'bg-cyan-500 text-white border-cyan-500 shadow-xs'
                          : 'neu-surface border-slate-200/80 dark:border-slate-700 text-slate-400 hover:border-cyan-300'
                      }`}
                      title={`Vaso ${glassNumber}: ${targetLiters.toFixed(2)}L`}
                    >
                      <GlassWater className="w-4 h-4" />
                      <span className="text-[10px] font-bold mt-0.5 tabular-nums">{glassNumber}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => updateWater(waterLiters + 0.25)}
                  className="flex-1 min-h-[42px] py-2 px-3 rounded-xl text-xs font-bold bg-cyan-50 dark:bg-cyan-950/50 hover:bg-cyan-100 border border-cyan-200 dark:border-cyan-800 text-cyan-800 dark:text-cyan-200 transition active:scale-95 cursor-pointer"
                >
                  + 1 Vaso (250ml)
                </button>
                <button
                  type="button"
                  onClick={() => updateWater(waterLiters + 0.5)}
                  className="flex-1 min-h-[42px] py-2 px-3 rounded-xl text-xs font-bold bg-sky-50 dark:bg-sky-950/50 hover:bg-sky-100 border border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200 transition active:scale-95 cursor-pointer"
                >
                  + Botella (500ml)
                </button>
              </div>
            </div>

            {/* 1B. Checklist Diario Express (6 micro-hábitos en 1 toque) */}
            <div className="glass-card rounded-3xl border border-rose-100/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Check Rápido del Día
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Toca lo que ya cumpliste hoy
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {completedHabits.length} de {MICRO_HABITS_LIST.length}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {MICRO_HABITS_LIST.map((h) => {
                  const isDone = completedHabits.includes(h.id);
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => toggleMicroHabit(h.id)}
                      className={`min-h-[48px] text-left p-2.5 rounded-2xl border transition flex items-center justify-between gap-2.5 cursor-pointer active:scale-[0.98] ${
                        isDone
                          ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/70 text-emerald-950 dark:text-emerald-100'
                          : 'bg-slate-50/70 dark:bg-slate-800/35 border-slate-200/70 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-base shrink-0">{h.icon}</span>
                        <div className="min-w-0">
                          <span className={`text-xs block leading-snug ${isDone ? 'font-bold' : 'font-medium'}`}>
                            {h.label}
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                            {h.hint}
                          </span>
                        </div>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                          isDone
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {isDone && <CheckCircle2 className="w-3.5 h-3.5" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Fila 2: Comidas de Hoy (Registro limpio en 1 paso) */}
          <div className="glass-card rounded-3xl border border-rose-100/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-rose-50 dark:border-slate-800/80 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <Utensils className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    Comidas de Hoy ({meals.length})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Sin pesar comida ni contar calorías · solo anota qué comiste
                  </p>
                </div>
              </div>

              {yesterdayMeals.length > 0 && (
                <button
                  type="button"
                  onClick={copyYesterdayMeals}
                  className="px-3.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-xs font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition flex items-center gap-1.5 self-start sm:self-auto shrink-0 active:scale-95 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Repetir {yesterdayMeals.length} de ayer</span>
                </button>
              )}
            </div>

            {/* 4 Momentos del día (toca para elegir dónde agregar) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { type: 'breakfast' as const, label: 'Desayuno', icon: '🍳' },
                { type: 'lunch' as const, label: 'Comida', icon: '🥗' },
                { type: 'dinner' as const, label: 'Cena', icon: '🍲' },
                { type: 'snack' as const, label: 'Snack', icon: '🍪' },
              ].map((slot) => {
                const mealsInSlot = meals.filter((m) => m.type === slot.type);
                const isSelected = newMealType === slot.type;
                return (
                  <button
                    key={slot.type}
                    type="button"
                    onClick={() => setNewMealType(slot.type)}
                    className={`p-2.5 rounded-2xl border text-left transition cursor-pointer active:scale-[0.98] ${
                      isSelected
                        ? 'bg-rose-50/90 dark:bg-rose-950/40 border-rose-400 dark:border-rose-600 ring-1 ring-rose-300/60'
                        : mealsInSlot.length > 0
                        ? 'bg-white/70 dark:bg-slate-800/60 border-rose-200/70 dark:border-slate-700'
                        : 'bg-slate-50/60 dark:bg-slate-800/30 border-slate-200/70 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span>{slot.icon}</span>
                        <span>{slot.label}</span>
                      </span>
                      <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                        {mealsInSlot.length}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 break-words leading-snug mt-0.5">
                      {mealsInSlot.length > 0
                        ? mealsInSlot.map((m) => m.description).join(', ')
                        : 'Toca para anotar'}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Compositor Express */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-rose-50/35 dark:bg-slate-800/40 border border-rose-100/80 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Anotar en{' '}
                  <span className="text-rose-600 dark:text-rose-400">
                    {newMealType === 'breakfast'
                      ? 'Desayuno'
                      : newMealType === 'lunch'
                      ? 'Comida'
                      : newMealType === 'dinner'
                      ? 'Cena'
                      : 'Snack / Antojo'}
                  </span>
                </span>

                <TabBar
                  accent="rose"
                  activeId={mealInputMode}
                  onChange={setMealInputMode}
                  items={[
                    { id: 'write', label: 'Escribir' },
                    { id: 'quick', label: 'Lista rápida' },
                  ]}
                />
              </div>

              {mealInputMode === 'write' ? (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row items-stretch gap-2">
                    <AutocompleteInput
                      className="w-full flex-1"
                      placeholder="Ej. Huevos con frijoles, chilaquiles, tacos..."
                      value={newMealDesc}
                      onChange={handleMealDescChange}
                      onSubmitEnter={addMeal}
                      options={[
                        ...(profile.favoriteMeals || []).map((m) => ({ label: m, value: m, hint: 'Tu plato favorito', icon: '🥗' })),
                        ...POPULAR_MEALS_JAQUI.map((p) => ({ label: p.name, value: p.desc, hint: p.hint, icon: '✨' })),
                        ...PRESET_MEAL_TEMPLATES.map((t) => ({ label: t.label, value: t.meal.description, icon: t.icon })),
                      ]}
                      showSearchIcon
                    />
                    <button
                      type="button"
                      onClick={addMeal}
                      disabled={!newMealDesc.trim()}
                      className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 shrink-0 shadow-sm active:scale-95 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Guardar Comida</span>
                    </button>
                  </div>

                  {/* Aviso si contiene ingredientes descartados */}
                  {profile.dislikedFoods &&
                    profile.dislikedFoods.some((df) => newMealDesc.toLowerCase().includes(df.toLowerCase())) && (
                      <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                        <span>
                          Incluye ingredientes que marcaste como no deseados (
                          {profile.dislikedFoods.filter((df) => newMealDesc.toLowerCase().includes(df.toLowerCase())).join(', ')}
                          ).
                        </span>
                      </div>
                    )}

                  {/* Sensación post-comida en 1 fila compacta */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      ¿Cómo te sentiste después?
                    </span>
                    <div className="grid grid-cols-3 gap-1.5 sm:w-auto">
                      {[
                        { value: 'high' as const, label: '⚡ Ligera / Pila' },
                        { value: 'normal' as const, label: '👍 Normal' },
                        { value: 'slump' as const, label: '😴 Pesadez' },
                      ].map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setNewMealEnergy(opt.value)}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                            newMealEnergy === opt.value
                              ? opt.value === 'slump'
                                ? 'bg-amber-500 text-white border-amber-500'
                                : 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Análisis nutricional aparece solo mientras escribe (Progressive Disclosure) */}
                  {newMealDesc.trim() ? (
                    <div className="p-3 rounded-2xl bg-purple-50/70 dark:bg-purple-950/35 border border-purple-200/70 dark:border-purple-800/60 space-y-2 animate-in fade-in">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-purple-900 dark:text-purple-200">
                        <Sparkles className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                        <span>Lo que aporta a tu cuerpo:</span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {currentAutoAnalysis.tags.map((t) => (
                          <span
                            key={t}
                            className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-white dark:bg-slate-900 border border-purple-200 dark:border-purple-800 text-purple-800 dark:text-purple-300"
                          >
                            {t === 'protein' && '🥩 Proteína'}
                            {t === 'fiber' && '🥗 Fibra'}
                            {t === 'healthy_fats' && '🥑 Grasas sanas'}
                            {t === 'complex_carbs' && '🌾 Carb lento'}
                            {t === 'refined_carbs' && '🍞 Harina'}
                            {t === 'added_sugar' && '🍭 Azúcar'}
                            {t === 'ultraprocessed' && '🍟 Botana'}
                          </span>
                        ))}
                      </div>
                      <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                        {currentAutoAnalysis.explanation}
                      </p>
                    </div>
                  ) : (
                    /* Ideas de 1 toque para este momento del día */
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1">Ideas rápidas:</span>
                      {POPULAR_MEALS_JAQUI.filter((p) => p.type === newMealType).map((p, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setNewMealDesc(p.desc);
                            setNewMealTags(p.tags);
                            setNewMealEnergy(p.postMealEnergy);
                          }}
                          className="px-2.5 py-1 rounded-xl text-[11px] font-semibold bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 transition active:scale-95 cursor-pointer"
                          title={p.hint}
                        >
                          + {p.name}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Ajuste manual opcional de nutrientes */}
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowTagCustomizer(!showTagCustomizer)}
                      className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1 transition cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3 h-3" />
                      <span>Ajustar nutrientes manualmente</span>
                      <ChevronDown className={`w-3 h-3 transition-transform ${showTagCustomizer ? 'rotate-180' : ''}`} />
                    </button>

                    {showTagCustomizer && (
                      <div className="pt-2 flex items-center gap-1.5 flex-wrap animate-in fade-in">
                        {[
                          { id: 'protein' as const, label: '+ Proteína' },
                          { id: 'fiber' as const, label: '+ Fibra' },
                          { id: 'healthy_fats' as const, label: '+ Grasas sanas' },
                          { id: 'complex_carbs' as const, label: '+ Carb lento' },
                          { id: 'refined_carbs' as const, label: 'Harinas' },
                          { id: 'added_sugar' as const, label: 'Azúcar' },
                          { id: 'ultraprocessed' as const, label: 'Ultraprocesado' },
                        ].map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => toggleTagInNewMeal(t.id)}
                            className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                              newMealTags.includes(t.id)
                                ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* Modo Lista Rápida */
                <div className="space-y-3 animate-in fade-in">
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-xs">
                    {[
                      { id: 'popular' as const, label: 'Populares', count: POPULAR_MEALS_JAQUI.filter((p) => p.type === newMealType).length },
                      { id: 'favorites' as const, label: 'Favoritos', count: profile.favoriteMeals?.length || 0 },
                      { id: 'sweets' as const, label: 'Dulces', count: profile.favoriteSweets?.length || 0 },
                      { id: 'templates' as const, label: 'Plantillas', count: PRESET_MEAL_TEMPLATES.length },
                      { id: 'recent' as const, label: 'Semana', count: recentWeekUniqueMeals.length },
                    ].map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setQuickMealCategory(cat.id)}
                        className={`py-2 px-2.5 rounded-xl font-bold transition flex items-center justify-between gap-1 border cursor-pointer ${
                          quickMealCategory === cat.id
                            ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <span className="leading-tight break-words text-left">{cat.label}</span>
                        <span className="text-[10px] opacity-80 tabular-nums shrink-0">{cat.count}</span>
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {quickMealCategory === 'popular' &&
                      POPULAR_MEALS_JAQUI.filter((p) => p.type === newMealType).map((p, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <strong className="text-xs text-slate-900 dark:text-white block break-words leading-snug">{p.name}</strong>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 block break-words leading-snug">{p.desc}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              addPresetMeal({
                                type: newMealType,
                                description: p.desc,
                                tags: p.tags,
                                postMealEnergy: p.postMealEnergy,
                              })
                            }
                            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                          >
                            + Añadir
                          </button>
                        </div>
                      ))}

                    {quickMealCategory === 'favorites' &&
                      (profile.favoriteMeals?.length ? (
                        profile.favoriteMeals.map((fav, idx) => (
                          <div
                            key={idx}
                            className="p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/40 dark:bg-emerald-950/20 flex items-center justify-between gap-2"
                          >
                            <strong className="text-xs text-emerald-950 dark:text-emerald-200 break-words leading-snug">🥗 {fav}</strong>
                            <button
                              type="button"
                              onClick={() =>
                                addPresetMeal({
                                  type: newMealType,
                                  description: fav,
                                  tags: ['protein', 'fiber', 'complex_carbs'],
                                  postMealEnergy: 'high',
                                })
                              }
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                            >
                              + Añadir
                            </button>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-slate-400 italic col-span-full py-2">
                          Sin platos favoritos en tu perfil aún.
                        </p>
                      ))}

                    {quickMealCategory === 'sweets' &&
                      (profile.favoriteSweets?.length ? (
                        profile.favoriteSweets.map((sweet, idx) => (
                          <div
                            key={idx}
                            className="p-2.5 rounded-xl border border-amber-200 dark:border-amber-800/80 bg-amber-50/40 dark:bg-amber-950/20 flex items-center justify-between gap-2"
                          >
                            <strong className="text-xs text-amber-950 dark:text-amber-200 break-words leading-snug">🍫 {sweet}</strong>
                            <button
                              type="button"
                              onClick={() =>
                                addPresetMeal({
                                  type: 'snack',
                                  description: `Postre inteligente: ${sweet}`,
                                  tags: ['added_sugar', 'healthy_fats'],
                                  postMealEnergy: 'normal',
                                })
                              }
                              className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                            >
                              + Añadir
                            </button>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-slate-400 italic col-span-full py-2">
                          Sin dulces favoritos guardados aún.
                        </p>
                      ))}

                    {quickMealCategory === 'templates' &&
                      PRESET_MEAL_TEMPLATES.map((tmpl, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <strong className="text-xs text-slate-900 dark:text-white block break-words leading-snug">
                              {tmpl.icon} {tmpl.label}
                            </strong>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 block break-words leading-snug">
                              {tmpl.meal.description}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => addPresetMeal(tmpl.meal)}
                            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                          >
                            + Añadir
                          </button>
                        </div>
                      ))}

                    {quickMealCategory === 'recent' &&
                      (recentWeekUniqueMeals.length > 0 ? (
                        recentWeekUniqueMeals.map((m, idx) => (
                          <div
                            key={idx}
                            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-2"
                          >
                            <strong className="text-xs text-slate-900 dark:text-white break-words leading-snug">{m.description}</strong>
                            <button
                              type="button"
                              onClick={() => addPresetMeal(m)}
                              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                            >
                              + Repetir
                            </button>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-slate-400 italic col-span-full py-2">
                          Sin comidas previas esta semana.
                        </p>
                      ))}
                  </div>
                </div>
              )}
            </div>

            {/* Lista de comidas registradas hoy */}
            {meals.length > 0 && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Registrado hoy ({meals.length})
                  </span>
                  <span className="text-[10px] text-slate-400 sm:hidden">
                    Desliza izq. borrar · der. repetir
                  </span>
                </div>

                <div className="space-y-2">
                  {meals.map((m, idx) => (
                    <SwipeableRow
                      key={idx}
                      onSwipeDelete={() => removeMeal(idx)}
                      onSwipeRightAction={() => addPresetMeal(m)}
                      rightActionLabel="Repetir"
                    >
                      <div className="p-3 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-rose-600 dark:text-rose-400 text-[11px]">
                              {m.type === 'breakfast'
                                ? '🍳 Desayuno'
                                : m.type === 'lunch'
                                ? '🥗 Comida'
                                : m.type === 'dinner'
                                ? '🍲 Cena'
                                : '🍪 Snack'}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-900 dark:text-slate-100 font-semibold">
                              {m.description}
                            </span>
                            {m.postMealEnergy === 'slump' && (
                              <span className="text-[10px] font-bold text-amber-600 dark:text-amber-300">
                                · 😴 Pesadez
                              </span>
                            )}
                            {m.postMealEnergy === 'high' && (
                              <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-300">
                                · ⚡ Ligera
                              </span>
                            )}
                          </div>
                          {m.autoAnalysisExplanation && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                              {m.autoAnalysisExplanation}
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => removeMeal(idx)}
                          className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
                          title="Eliminar comida"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </SwipeableRow>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Fila 3: Situacionales (Divulgación Progresiva — solo cuando se necesiten) */}
          <div className="space-y-3">
            {/* 3A. Antojos (Colapsable salvo si ya hay antojos hoy) */}
            <div className="glass-card rounded-3xl border border-rose-100/80 dark:border-slate-800 shadow-sm overflow-hidden">
              <button
                type="button"
                onClick={() => setIsCravingsOpen((prev) => !prev)}
                className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-amber-50/30 dark:hover:bg-slate-800/40 transition cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-2xl bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <Cookie className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      ¿Tuviste algún antojo hoy?
                      {specificCravings.length > 0 && (
                        <span className="text-amber-600 dark:text-amber-400 ml-2 font-semibold">
                          · {specificCravings.length} anotado(s)
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Regístralo sin culpa (opcional · solo los días que aplique)
                    </p>
                  </div>
                </div>
                <ChevronDown
                  className={`w-5 h-5 text-slate-400 transition-transform duration-200 shrink-0 ${
                    isCravingsOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isCravingsOpen && (
                <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-rose-50 dark:border-slate-800/80 space-y-4 animate-in fade-in">
                  <div className="flex items-center gap-2">
                    <AutocompleteInput
                      className="flex-1 min-w-0"
                      placeholder="Ej. Papas con limón, Cheetos, duraznos con crema..."
                      value={cravingInput}
                      onChange={setCravingInput}
                      onSubmitEnter={() => handleAddSpecificCraving(cravingInput)}
                      onSelectOption={(opt) => handleAddSpecificCraving(opt.value || opt.label)}
                      options={[
                        ...(profile.favoriteCravings || []),
                        'Papas con limón y salsa',
                        'Cheetos / Sabritas',
                        'Duraznos con crema',
                        'Chocolate amargo',
                        'Helado o nieve',
                        'Palomitas de maíz',
                        'Fruta con chamoy',
                        'Pan dulce / Galletas',
                      ]}
                      showSearchIcon
                    />
                    <button
                      type="button"
                      onClick={() => handleAddSpecificCraving(cravingInput)}
                      disabled={!cravingInput.trim()}
                      className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white transition flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Añadir</span>
                    </button>
                  </div>

                  {/* Toque rápido */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {Array.from(
                      new Set([
                        ...(profile.favoriteCravings || []),
                        '🥔 Papas con limón y salsa',
                        '🧀 Cheetos / Sabritas',
                        '🍑 Duraznos con crema',
                        '🍫 Chocolate amargo',
                        '🍦 Helado o nieve',
                        '🍿 Palomitas',
                      ])
                    ).map((cravingPreset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleAddSpecificCraving(cravingPreset)}
                        className="px-2.5 py-1 rounded-xl text-xs bg-amber-50/70 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/60 border border-amber-200/70 dark:border-amber-800/80 text-amber-900 dark:text-amber-200 font-medium transition active:scale-95 cursor-pointer"
                      >
                        + {cravingPreset}
                      </button>
                    ))}
                  </div>

                  {specificCravings.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {specificCravings.map((item, index) => (
                        <div
                          key={index}
                          className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-200 text-xs font-semibold flex items-center gap-2"
                        >
                          <span>{item}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveSpecificCraving(index)}
                            className="w-4 h-4 rounded-full text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                            title="Quitar antojo"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'none', label: 'Sin antojo predominante' },
                      { id: 'sugar', label: 'Dulce' },
                      { id: 'carbs', label: 'Harinas' },
                      { id: 'chocolate', label: 'Chocolate' },
                      { id: 'salty', label: 'Salado' },
                    ].map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleCraving(c.id as any)}
                        className={`px-2.5 py-1 rounded-xl text-xs font-medium border transition cursor-pointer ${
                          cravings.includes(c.id as any)
                            ? 'bg-amber-100 dark:bg-amber-950 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 font-semibold'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    placeholder="Nota breve opcional (ej. antojo en la tarde)..."
                    value={cravingNotes}
                    onChange={(e) => handleCravingNotesChange(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                  />

                  {profile.aiPreferencesAnalysis && (
                    <div className="p-3 rounded-2xl bg-purple-50/70 dark:bg-purple-950/35 border border-purple-200/70 dark:border-purple-800/60 text-xs text-slate-700 dark:text-slate-300 leading-relaxed flex items-start gap-2">
                      <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" />
                      <span>
                        {profile.aiPreferencesAnalysis.phaseAdaptations?.[currentPhase]?.sweetOrCravingTip ||
                          profile.aiPreferencesAnalysis.favoriteSweetsStrategy}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 3B. Compensador Amable de Comilonas (Colapsado salvo activo hoy) */}
            <FeastCompensationCard
              currentCompensation={currentHabit.feastCompensation}
              onApplyCompensation={handleApplyFeastCompensation}
              onRemoveCompensation={handleRemoveFeastCompensation}
            />
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: SUEÑO Y DESCANSO (HORUS SLEEP SYSTEM)                        */}
      {/* =================================================================== */}
      {activeSection === 'sleep' && (
        <div className="animate-in fade-in">
          <HorusSleepSystem
            currentHabit={currentHabit}
            hasHabitRecord={hasHabitRecord}
            allHabits={habits}
            selectedDate={selectedDate}
            onUpdateHabits={(updates) => onSaveHabits({ ...currentHabit, ...updates })}
            profile={profile}
            currentPhase={currentPhase}
          />
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: MOVIMIENTO Y RUTINA DE 7 DÍAS EN CASA                        */}
      {/* =================================================================== */}
      {activeSection === 'movement' && (
        <div className="space-y-4 animate-in fade-in">
          {/* Nivel de actividad + Registro rápido */}
          <div className="glass-card rounded-3xl border border-rose-100/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Actividad Física de Hoy
              </h3>
            </div>

            <RadioGroup
              name="habits_activity_level"
              label="Nivel de Actividad Física"
              columnsClass="grid-cols-2 sm:grid-cols-4"
              accent="emerald"
              value={hasHabitRecord ? activityLevel : undefined}
              onChange={(nextLvl) => {
                setActivityLevel(nextLvl);
                onSaveHabits({
                  ...currentHabit,
                  date: selectedDate,
                  activityLevel: nextLvl,
                  activityNotes: activityNotes.trim() || undefined,
                  exercises: loggedExercises,
                });
              }}
              options={[
                { value: 'sedentary', label: 'Sedentaria' },
                { value: 'light', label: 'Ligera' },
                { value: 'moderate', label: 'Moderada' },
                { value: 'intense', label: 'Intensa' },
              ]}
            />

            <div className="flex gap-2 items-start">
              <AutocompleteInput
                className="flex-1 min-w-0"
                value={customExerciseText}
                onChange={setCustomExerciseText}
                onSubmitEnter={handleAddCustomExerciseQuick}
                onSelectOption={(opt) => {
                  handleSelectExerciseToLog(opt.value || opt.label, opt.hint || '20 min');
                  setCustomExerciseText('');
                }}
                options={[
                  ...phaseHomeDetails.homeExercises.map((ex) => ({
                    label: ex.name,
                    value: ex.name,
                    hint: ex.durationOrReps,
                    icon: '🏋️‍♀️',
                  })),
                  { label: 'Caminata suave post-comida', value: 'Caminata suave', hint: '15 min', icon: '🚶‍♀️' },
                  { label: 'Yoga restaurativo hormonal', value: 'Yoga restaurativo', hint: '20 min', icon: '🧘‍♀️' },
                  { label: 'Estiramientos pélvicos', value: 'Estiramientos pélvicos', hint: '10 min', icon: '✨' },
                ]}
                placeholder="Anotar ejercicio rápido (ej. Caminata 25 min)..."
                showSearchIcon
              />
              <button
                type="button"
                onClick={handleAddCustomExerciseQuick}
                disabled={!customExerciseText.trim()}
                className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white transition flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Registrar</span>
              </button>
            </div>

            <input
              type="text"
              placeholder="Notas de entrenamiento (opcional)..."
              value={activityNotes}
              onChange={(e) => setActivityNotes(e.target.value)}
              onBlur={() => {
                if ((activityNotes.trim() || '') !== (currentHabit.activityNotes || '')) {
                  onSaveHabits({
                    ...currentHabit,
                    date: selectedDate,
                    activityLevel,
                    activityNotes: activityNotes.trim() || undefined,
                    exercises: loggedExercises,
                  });
                }
              }}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />

            {loggedExercises.length > 0 && (
              <div className="p-3 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/60 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                  <span>Ejercicios registrados hoy ({loggedExercises.length})</span>
                  <span className="text-[10px] font-normal sm:hidden">Desliza izq. para quitar</span>
                </div>
                <div className="space-y-1.5">
                  {loggedExercises.map((ex) => (
                    <SwipeableRow
                      key={ex.id}
                      onSwipeDelete={() => {
                        handleRemoveLoggedExercise(ex.id);
                        showSnackbar({ message: `"${ex.name}" quitado`, type: 'info' });
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span className="break-words">
                            {ex.name} <span className="opacity-75 font-normal">({ex.durationOrReps})</span>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveLoggedExercise(ex.id)}
                          className="text-slate-400 hover:text-rose-500 cursor-pointer shrink-0 p-1"
                          title="Quitar ejercicio"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </SwipeableRow>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Plan de Ejercicios por Fase (4 Fases × 7 Días × 2 Rutinas = 56 Ejercicios) */}
          <div className="glass-card rounded-3xl border border-rose-100/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Home className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      Ejercicios en Casa por Fase
                    </h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300">
                      {phaseHomeDetails.homeExercises.length} rutinas · 2 por día
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Elige cualquier fase del ciclo y explora 2 ejercicios distintos cada día de la semana
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowAllWorkoutDays((prev) => !prev)}
                className="text-xs font-bold text-purple-600 dark:text-purple-400 hover:underline self-start sm:self-auto cursor-pointer shrink-0"
              >
                {showAllWorkoutDays
                  ? 'Ver día por día'
                  : `Ver los ${phaseHomeDetails.homeExercises.length} de esta fase`}
              </button>
            </div>

            {/* Selector de las 4 Fases del Ciclo */}
            <div className="space-y-2">
              <TabBar<CyclePhase>
                accent="purple"
                variant="grid"
                activeId={selectedWorkoutPhase}
                onChange={(nextPhase) => {
                  setSelectedWorkoutPhase(nextPhase);
                  setSelectedDayExerciseIdx(0);
                }}
                items={[
                  { id: 'menstrual', label: 'Menstrual', shortLabel: 'Menst.', icon: <span className="text-xs">🌸</span> },
                  { id: 'follicular', label: 'Folicular', shortLabel: 'Folic.', icon: <span className="text-xs">🌱</span> },
                  { id: 'ovulatory', label: 'Ovulatoria', shortLabel: 'Ovul.', icon: <span className="text-xs">✨</span> },
                  { id: 'luteal', label: 'Lútea', shortLabel: 'Lútea', icon: <span className="text-xs">🍂</span> },
                ]}
              />

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 text-[11px]">
                <p className="text-slate-600 dark:text-slate-300 leading-snug break-words">
                  <strong className="text-purple-700 dark:text-purple-300">
                    {phaseHomeDetails.title}:
                  </strong>{' '}
                  {phaseHomeDetails.exercise}
                </p>
                {selectedWorkoutPhase === currentPhase ? (
                  <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full shrink-0 self-start sm:self-auto">
                    ✓ Tu fase actual
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedWorkoutPhase(currentPhase);
                      setSelectedDayExerciseIdx(0);
                    }}
                    className="text-[10px] font-bold text-purple-700 dark:text-purple-300 hover:underline shrink-0 self-start sm:self-auto cursor-pointer"
                  >
                    Volver a mi fase actual
                  </button>
                )}
              </div>
            </div>

            {!showAllWorkoutDays ? (
              <>
                {/* Selector de Día 1..7 */}
                <div className="grid grid-cols-7 gap-1.5">
                  {[1, 2, 3, 4, 5, 6, 7].map((dayNum) => {
                    const dayItems = phaseHomeDetails.homeExercises.filter(
                      (ex, i) => (ex.dayNumber || i + 1) === dayNum
                    );
                    const doneCount = dayItems.filter((ex) =>
                      loggedExercises.some(
                        (item) => item.id === ex.id || item.name.toLowerCase() === ex.name.toLowerCase()
                      )
                    ).length;
                    const isActive = selectedWorkoutDay === dayNum;
                    const allDayDone = dayItems.length > 0 && doneCount === dayItems.length;
                    return (
                      <button
                        key={dayNum}
                        type="button"
                        onClick={() => {
                          setSelectedWorkoutDay(dayNum);
                          setSelectedDayExerciseIdx(0);
                        }}
                        className={`min-h-[50px] py-1.5 px-1 rounded-2xl text-center transition cursor-pointer flex flex-col items-center justify-center gap-0.5 active:scale-95 border ${
                          isActive
                            ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                            : allDayDone
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                            : doneCount > 0
                            ? 'bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-200 border-purple-200 dark:border-purple-800'
                            : 'bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 border-slate-200/70 dark:border-slate-700'
                        }`}
                      >
                        <span className="text-[9px] font-bold uppercase opacity-80">Día</span>
                        <span className="text-xs font-extrabold tabular-nums">{dayNum}</span>
                        {dayItems.length > 1 && (
                          <span className="text-[9px] font-bold opacity-80 tabular-nums">
                            {doneCount}/{dayItems.length}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Selector de Ejercicio 1 vs Ejercicio 2 del Día */}
                {dayWorkouts.length > 1 && (
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
                      Rutinas del Día {selectedWorkoutDay} ({dayWorkouts.length} ejercicios complementarios):
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {dayWorkouts.map((ex, idx) => {
                        const isSelected = selectedDayExerciseIdx === idx;
                        const isExDone = loggedExercises.some(
                          (item) => item.id === ex.id || item.name.toLowerCase() === ex.name.toLowerCase()
                        );
                        return (
                          <button
                            key={ex.id}
                            type="button"
                            onClick={() => setSelectedDayExerciseIdx(idx)}
                            className={`p-2.5 rounded-2xl border text-left transition cursor-pointer flex items-center justify-between gap-2 active:scale-[0.99] ${
                              isSelected
                                ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                                : isExDone
                                ? 'bg-emerald-50/80 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-100 border-emerald-200 dark:border-emerald-800'
                                : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-purple-300'
                            }`}
                          >
                            <div className="min-w-0">
                              <span
                                className={`text-[10px] font-extrabold uppercase block ${
                                  isSelected ? 'text-purple-100' : 'text-purple-600 dark:text-purple-400'
                                }`}
                              >
                                Ejercicio {idx + 1} · {ex.focusMuscles || ex.targetArea}
                              </span>
                              <span className="text-xs font-bold block leading-snug break-words">
                                {ex.name}
                              </span>
                            </div>
                            {isExDone && (
                              <CheckCircle2
                                className={`w-4 h-4 shrink-0 ${
                                  isSelected ? 'text-white' : 'text-emerald-600 dark:text-emerald-400'
                                }`}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Tarjeta enfocada del ejercicio activo */}
                {activeWorkout && (() => {
                  const isDone = loggedExercises.some(
                    (item) => item.id === activeWorkout.id || item.name.toLowerCase() === activeWorkout.name.toLowerCase()
                  );
                  return (
                    <div className="p-4 rounded-2xl bg-purple-50/40 dark:bg-slate-800/40 border border-purple-200/70 dark:border-slate-700 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-bold text-purple-600 dark:text-purple-400">
                            Día {activeWorkout.dayNumber || selectedWorkoutDay} · Ejercicio {selectedDayExerciseIdx + 1} de {dayWorkouts.length} ·{' '}
                            {activeWorkout.durationOrReps}
                          </span>
                          <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white break-words">
                            {activeWorkout.name}
                          </h4>
                          <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                            Enfoque muscular: {activeWorkout.focusMuscles || activeWorkout.targetArea}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            isDone
                              ? handleRemoveLoggedExercise(activeWorkout.id)
                              : handleSelectExerciseToLog(
                                  activeWorkout.name,
                                  activeWorkout.durationOrReps,
                                  activeWorkout.id,
                                  activeWorkout.focusMuscles || activeWorkout.targetArea
                                )
                          }
                          className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer active:scale-95 shrink-0 ${
                            isDone
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-purple-600 hover:bg-purple-700 text-white shadow-xs'
                          }`}
                        >
                          {isDone ? '✓ Hecho hoy' : '+ Marcar hecho'}
                        </button>
                      </div>

                      {/* Foto demostrativa real del ejercicio */}
                      <div className="max-w-md mx-auto w-full rounded-2xl border border-purple-200/80 dark:border-purple-900/50 overflow-hidden shadow-xs bg-white dark:bg-slate-900">
                        <ExercisePoseIllustration
                          exerciseId={activeWorkout.id}
                          exerciseName={activeWorkout.name}
                          className="w-full"
                        />
                      </div>

                      {/* Postura inicial + Movimiento + Respiración + Explicación completa */}
                      <div className="bg-white/85 dark:bg-slate-900/75 p-3.5 rounded-2xl border border-purple-100/80 dark:border-slate-800 space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
                        {activeWorkout.visualPose && (
                          <div className="p-2.5 rounded-xl bg-purple-50/80 dark:bg-purple-950/40 border border-purple-100 dark:border-purple-900/40 text-purple-950 dark:text-purple-200 leading-snug break-words">
                            <strong className="font-bold">🧘‍♀️ Postura inicial: </strong>
                            <span>{activeWorkout.visualPose.startPose}</span>
                          </div>
                        )}

                        <p className="leading-relaxed break-words">
                          <strong className="text-slate-900 dark:text-white">
                            Cómo realizarlo ({activeWorkout.equipment}):
                          </strong>{' '}
                          {activeWorkout.explanation}
                        </p>

                        {activeWorkout.visualPose?.actionPose && (
                          <p className="text-[11px] text-indigo-900 dark:text-indigo-200 bg-indigo-50/70 dark:bg-indigo-950/35 p-2.5 rounded-xl border border-indigo-100 dark:border-indigo-900/40 leading-snug break-words">
                            <strong>Movimiento clave: </strong>
                            {activeWorkout.visualPose.actionPose}
                          </p>
                        )}

                        {activeWorkout.visualPose?.breathing && (
                          <div className="flex items-start gap-2 text-[11px] text-sky-900 dark:text-sky-200 bg-sky-50/70 dark:bg-sky-950/35 p-2.5 rounded-xl border border-sky-100 dark:border-sky-900/40">
                            <Wind className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
                            <span className="leading-snug break-words">
                              <strong>Respiración: </strong>
                              {activeWorkout.visualPose.breathing}
                            </span>
                          </div>
                        )}

                        {activeWorkout.visualPose?.keyCheckpoints && activeWorkout.visualPose.keyCheckpoints.length > 0 && (
                          <div className="space-y-1 pt-0.5">
                            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 block">
                              Puntos clave para hacerlo bien:
                            </span>
                            <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400 list-disc list-inside">
                              {activeWorkout.visualPose.keyCheckpoints.map((point: string, i: number) => (
                                <li key={i} className="break-words">{point}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {activeWorkout.tips && (
                          <p className="text-[11px] text-purple-700 dark:text-purple-300 font-medium leading-snug break-words">
                            💡 Tip: {activeWorkout.tips}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-0.5">
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed break-words">
                          <strong className="text-purple-700 dark:text-purple-300">Por qué en esta fase:</strong>{' '}
                          {activeWorkout.whyForPhase}
                        </p>

                        {activeWorkout.videoSearchUrl && (
                          <a
                            href={activeWorkout.videoSearchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/50 hover:bg-red-100 dark:hover:bg-red-900/60 transition shrink-0 whitespace-nowrap"
                          >
                            <Video className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                            <span>Ver ejemplo en video</span>
                            <ExternalLink className="w-3 h-3 opacity-70" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </>
            ) : (
              /* Vista completa de los 14 ejercicios de la fase */
              <div className="space-y-2">
                {phaseHomeDetails.homeExercises.map((ex, idx) => {
                  const isLoggedToday = loggedExercises.some(
                    (item) => item.id === ex.id || item.name.toLowerCase() === ex.name.toLowerCase()
                  );
                  const targetDay = ex.dayNumber || Math.floor(idx / 2) + 1;
                  const idxInDay = phaseHomeDetails.homeExercises
                    .filter((item, j) => (item.dayNumber || j + 1) === targetDay)
                    .findIndex((item) => item.id === ex.id);
                  return (
                    <div
                      key={ex.id}
                      className="p-3 rounded-2xl border border-rose-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <span className="text-[11px] font-bold text-purple-600 dark:text-purple-400">
                          Día {targetDay} · {ex.durationOrReps}
                        </span>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white break-words">{ex.name}</h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 break-words">
                          {ex.focusMuscles || ex.targetArea}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedWorkoutDay(targetDay);
                            setSelectedDayExerciseIdx(Math.max(0, idxInDay));
                            setShowAllWorkoutDays(false);
                          }}
                          className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-white dark:bg-slate-800 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 hover:bg-purple-50 transition cursor-pointer"
                        >
                          Ver foto y guía
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            isLoggedToday
                              ? handleRemoveLoggedExercise(ex.id)
                              : handleSelectExerciseToLog(ex.name, ex.durationOrReps, ex.id, ex.focusMuscles || ex.targetArea)
                          }
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold shrink-0 cursor-pointer ${
                            isLoggedToday
                              ? 'bg-emerald-600 text-white'
                              : 'bg-purple-600 text-white hover:bg-purple-700'
                          }`}
                        >
                          {isLoggedToday ? '✓ Hecho' : '+ Marcar'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: RESUMEN SEMANAL Y GUÍAS DE APOYO (BAJA FRECUENCIA)           */}
      {/* =================================================================== */}
      {activeSection === 'insights' && (
        <div className="space-y-5 animate-in fade-in">
          {/* 1. Progreso Semanal */}
          <WeeklyProgressChart habits={habits} profile={profile} />

          {/* 2. Motivación a Corto Plazo (Colapsada por defecto) */}
          <ShortTermMotivationCard />

          {/* 3. Tu Dieta Flexible & Placeres Favoritos (Desplegable) */}
          <div className="glass-card rounded-3xl border border-rose-100/80 dark:border-slate-800 shadow-sm overflow-hidden">
            <button
              type="button"
              onClick={() => setShowFlexibleDietGuide((prev) => !prev)}
              className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-rose-50/30 dark:hover:bg-slate-800/40 transition cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-2xl bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <Heart className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    Tu Dieta Flexible & Trucos para Dulces
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Tus comidas favoritas, descartadas y 3 reglas amables para disfrutar postres
                  </p>
                </div>
              </div>
              <ChevronDown
                className={`w-5 h-5 text-slate-400 transition-transform duration-200 shrink-0 ${
                  showFlexibleDietGuide ? 'rotate-180' : ''
                }`}
              />
            </button>

            {showFlexibleDietGuide && (
              <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-rose-50 dark:border-slate-800/80 space-y-4 animate-in fade-in">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/40 space-y-1.5">
                    <span className="font-bold text-rose-800 dark:text-rose-300 block">🚫 No te gusta comer:</span>
                    <div className="flex flex-wrap gap-1">
                      {profile.dislikedFoods?.length ? (
                        profile.dislikedFoods.map((f, i) => (
                          <span key={i} className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-800 text-[11px] text-rose-700 dark:text-rose-300">
                            {f}
                          </span>
                        ))
                      ) : (
                        <span className="text-[11px] text-slate-400">Sin alimentos descartados</span>
                      )}
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40 space-y-1.5">
                    <span className="font-bold text-emerald-800 dark:text-emerald-300 block">🥗 Comidas Favoritas:</span>
                    <div className="flex flex-wrap gap-1">
                      {profile.favoriteMeals?.length ? (
                        profile.favoriteMeals.map((m, i) => (
                          <span key={i} className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-800 dark:text-emerald-300 font-medium">
                            {m}
                          </span>
                        ))
                      ) : (
                        <span className="text-[11px] text-slate-400">Sin platos favoritos</span>
                      )}
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/40 space-y-1.5">
                    <span className="font-bold text-amber-800 dark:text-amber-300 block">🍫 Dulces Favoritos:</span>
                    <div className="flex flex-wrap gap-1">
                      {profile.favoriteSweets?.length ? (
                        profile.favoriteSweets.map((s, i) => (
                          <span key={i} className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-800 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-300 font-medium">
                            {s}
                          </span>
                        ))
                      ) : (
                        <span className="text-[11px] text-slate-400">Sin dulces seleccionados</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
                    <span className="font-bold text-rose-600 dark:text-rose-400 block mb-0.5">🍰 Regla del Postre</span>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                      Disfruta {profile.favoriteSweets?.[0] || 'tu dulce favorito'} justo después de una comida con proteína y fibra.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
                    <span className="font-bold text-indigo-600 dark:text-indigo-400 block mb-0.5">🌙 Antes de las 8 pm</span>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                      Evita azúcar al menos 3 horas antes de dormir para proteger tu descanso profundo.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 block mb-0.5">🚶‍♀️ Paseo de 10 min</span>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                      Moverte un poco tras comer un dulce ayuda a tus músculos a usar esa energía sin pesadez.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
