/**
 * CycleCare Type Definitions
 * Modelos de datos para el seguimiento del ciclo, hábitos, riesgos metabólicos y asistente.
 */

export type FlowIntensity = 'none' | 'spotting' | 'light' | 'medium' | 'heavy';

export interface IntercourseRecord {
  hadSex: boolean;
  protected?: boolean; // con preservativo / método barrera
  orgasm?: boolean;
  notes?: string;
}

export type SymptomCategory = 
  | 'pain' 
  | 'mood' 
  | 'digestive' 
  | 'skin' 
  | 'energy' 
  | 'sleep' 
  | 'cravings' 
  | 'discharge';

export interface DailySymptom {
  id: string;
  name: string;
  category: SymptomCategory;
  severity: 1 | 2 | 3; // 1: leve, 2: moderado, 3: severo
}

export interface LoggedExercise {
  id: string;
  name: string;
  durationOrReps: string;
  targetArea?: string;
  completedAt: string; // Fecha ISO
}

export interface DayRecord {
  date: string; // Formato YYYY-MM-DD
  flow?: FlowIntensity;
  intercourse?: IntercourseRecord;
  symptoms: DailySymptom[];
  exercises?: LoggedExercise[];
  temperature?: number; // Temperatura basal (ej. 36.6)
  cervicalMucus?: 'dry' | 'sticky' | 'creamy' | 'egg_white' | 'watery';
  notes?: string;
  energyLevel?: number; // Escala 1 al 10 (1: Agotamiento absoluto, 10: Máxima vitalidad y energía)
  crampsPainLevel?: number; // Escala 1 al 20 (1-10 dolor habitual/tolerable, 11-20 dolor que va más allá / incapacitante)
  mood?: 'happy' | 'calm' | 'anxious' | 'sad' | 'irritable' | 'energetic';
}

export type CyclePhase = 'menstrual' | 'follicular' | 'ovulatory' | 'luteal';

export interface CyclePrediction {
  nextPeriodDate: string;
  nextPeriodEndDate: string;
  ovulationDate: string;
  fertileWindowStart: string;
  fertileWindowEnd: string;
  cycleLength: number;
  periodDuration: number;
  currentPhase: CyclePhase;
  cycleDay: number;
  hasCycleData?: boolean;
  totalCyclesCount: number;
  hasSufficientCycles: boolean; // Requiere >= 3 ciclos para alta confiabilidad
  bleedingStatus: {
    isBleeding: boolean;
    dayNumber?: number; // ej. Día 2 de sangrado
    currentIntensity?: FlowIntensity;
    averageIntensity?: string;
    startedDate?: string;
  };
}

export interface HistoricalCycle {
  startDate: string;
  endDate: string;
  lengthDays: number;
  periodDurationDays: number;
  isIrregular: boolean;
}

export interface PhaseTasteAdaptation {
  nutrition: string; // Nutrición adaptada con sus comidas favoritas y excluyendo lo que no le gusta
  metabolism: string; // Cómo su metabolismo procesa sus gustos en esta fase
  exercise: string; // Ejercicio en casa adaptado al nivel de energía y preferencias
  sweetOrCravingTip: string; // Regla de crononutrición para sus dulces o antojos favoritos
}

export interface AiPreferencesAnalysis {
  analyzedAt: string; // Fecha y hora ISO del análisis
  status: 'active' | 'outdated';
  source: 'gemini_ai' | 'smart_algorithm';
  tasteSummary: string; // Resumen afectuoso y personalizado de la IA para Jaqui
  archetype: string; // Arquetipo metabólico y de gustos
  dislikedExcluded: string[]; // Alimentos descartados al 100%
  favoriteHighlights: string[]; // Comidas favoritas potenciadas
  favoriteSweetsStrategy: string; // Crononutrición para sus postres/dulces favoritos
  cravingsRules: {
    craving: string; // ej. "Papas o Cheetos" o "Duraznos con crema"
    aiAdvice: string; // Regla para disfrutarlo sin provocar picos de glucosa ni cólicos
  }[];
  phaseAdaptations: {
    menstrual: PhaseTasteAdaptation;
    follicular: PhaseTasteAdaptation;
    ovulatory: PhaseTasteAdaptation;
    luteal: PhaseTasteAdaptation;
  };
}

export interface UserProfile {
  name: string;
  age: number;
  birthDate?: string; // Formato YYYY-MM-DD (ej. 2003-01-07)
  heightCm: number;
  currentWeightKg: number;
  targetWeightKg?: number;
  averageCycleLength: number; // Por defecto 28
  averagePeriodLength: number; // Por defecto 5
  hasCompletedOnboarding: boolean;
  dislikedFoods?: string[]; // Cosas o alimentos que no le gusta comer
  favoriteMeals?: string[]; // Comidas o platos favoritos
  favoriteSweets?: string[]; // Dulces, chocolates o postres favoritos
  favoriteCravings?: string[]; // Antojos específicos frecuentes (ej. papas, cheetos, duraznos con crema)
  aiPreferencesAnalysis?: AiPreferencesAnalysis; // Grabación del análisis inteligente de la IA
  insulinResistanceTest?: InsulinTestResult; // Último resultado de autoevaluación clínica
}

export interface InsulinTestResult {
  completedAt: string; // Fecha ISO
  score: number; // 0 a 100
  level: 'low' | 'moderate' | 'high';
  symptomsCount: number;
  totalQuestions: number;
  answers: Record<string, boolean>;
  recommendations: string[];
  doctorLabGuide: {
    recommendedTests: string[];
    explanationForDoctor: string;
  };
}

export interface FeastCompensation {
  mode: 'pre' | 'post'; // 'pre' = voy a comer pesado / 'post' = comí de más
  timingDescription?: string; // ej. "Domingo en la tarde", "Ayer en reunión familiar"
  selectedFoods: string[]; // ej. ["Tacos al pastor / carnes", "Pastel / postre", "Refresco / Coca-Cola"]
  customNotes?: string;
  appliedAdjustments: {
    hydrationTarget: string; // ej. "2.5 Litros con limón y electrolitos"
    glut4WalkMinutes: number; // 15 minutos
    digestiveRemedy: string; // ej. "Té de manzanilla con jengibre o infusión de menta"
    nextMealRecommendation: string; // ej. "Proteína magra + hojas verdes (cero ayunos de castigo)"
    scientificReassurance: string; // Fisiología: el agua retenida por glucógeno y sodio se va en 48h
  };
  isActive: boolean;
  loggedAt: string;
}

export interface MealRecord {
  type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  description: string;
  tags: ('protein' | 'refined_carbs' | 'complex_carbs' | 'fiber' | 'healthy_fats' | 'added_sugar' | 'ultraprocessed')[];
  postMealEnergy?: 'high' | 'normal' | 'slump'; // somnolencia postprandial
  autoAnalysisExplanation?: string; // Explicación de los aportes detectados automáticamente
}

export interface DailyHabits {
  date: string; // YYYY-MM-DD
  sleepHours: number;
  sleepQuality: 1 | 2 | 3 | 4 | 5; // 1 muy mala a 5 reparador
  bedTime?: string; // ej. "23:00"
  wakeTime?: string; // ej. "07:00"
  activityLevel: 'sedentary' | 'light' | 'moderate' | 'intense';
  activityNotes?: string;
  exercises?: LoggedExercise[];
  meals: MealRecord[];
  waterLiters?: number;
  waterGlasses?: number; // contador de vasos (ej. 8 vasos = 2L)
  cravings: ('sugar' | 'salty' | 'carbs' | 'chocolate' | 'none')[];
  specificCravings?: string[]; // lista de antojos específicos escritos por Jaqui (ej. ["papas", "cheetos", "duraznos con crema"])
  cravingNotes?: string; // notas adicionales sobre los antojos
  completedDailyHabits: string[]; // IDs de hábitos cumplidos
  feastCompensation?: FeastCompensation; // Protocolo amable para pre y post comilonas de fin de semana o antojos fuertes
  // Métricas del Sistema Horus de Optimización del Sueño
  sleepScore?: number; // 0 a 100 puntuación de sueño Horus
  nightAwakenings?: number; // despertares nocturnos (0, 1, 2, 3+)
  deepSleepEstimatedMinutes?: number; // minutos estimados de sueño profundo
  remSleepEstimatedMinutes?: number; // minutos estimados de sueño REM
  windDownHabits?: string[]; // IDs de hábitos pre-sueño completados
  sleepNotes?: string; // notas del descanso
}

export interface HorusSleepScoreBreakdown {
  durationScore: number;
  qualityScore: number;
  continuityScore: number;
  regularityScore: number;
  windDownScore: number;
  totalScore: number;
  ratingText: string;
  ratingBadgeColor: string;
}

export interface HorusSleepDebt {
  accumulatedDebtHours: number;
  weeklyAverageHours: number;
  targetDailyHours: number;
  status: 'optimal' | 'mild_debt' | 'high_debt';
  advice: string;
  paybackPlan: string[];
}

export interface HorusBodyBattery {
  wakeChargePercentage: number;
  currentBatteryPercentage: number;
  depletionRate: string;
  forecast: {
    period: string;
    energyState: string;
    advice: string;
  }[];
}

export interface HorusCircadianWindows {
  wakeTime: string;
  bedTime: string;
  morningSunlightWindow: string;
  caffeineCurfew: string;
  dinnerOptimalWindow: string;
  blueLightCurfew: string;
  optimalSleepWindow: string;
}

export type RiskLevel = 'low' | 'moderate' | 'elevated' | 'high';

export interface RiskVariableBreakdown {
  name: string;
  userValue: string; // ej. "7.1h prom. (calidad 3.8/5)"
  threshold: string; // ej. "< 6.0h o calidad <= 2/5"
  weightPercentage: number; // ej. 35
  pointsContributed: number; // ej. 4 de 35
  status: 'optimal' | 'moderate' | 'elevated';
  explanation: string;
}

export interface RiskEvaluation {
  id: 'insulin_resistance' | 'prediabetes' | 'pcos' | 'chronic_fatigue';
  name: string;
  level: RiskLevel;
  score: number; // 0 a 100
  isInsufficientData: boolean;
  dataDaysAnalyzed: number;
  minDaysRequired: number;
  dataSufficiencyMessage?: string;
  variablesBreakdown: RiskVariableBreakdown[];
  title: string;
  summary: string;
  biologicalExplanation: string;
  consequencesIfIgnored: string;
  evidenceFactors: string[];
  gradualPlan: {
    reduceFriendly: string[];
    allowedWithModeration: string[];
    sleepAndScheduleAdjustments: string[];
    microHabits: string[];
  };
}

export interface AssistantMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  source?: 'local_rules' | 'gemini_ai';
  suggestedAction?: {
    label: string;
    routeTab?: string;
  };
}

export interface HomeExercise {
  id: string;
  dayNumber?: number; // 1 al 7 (Plan semanal de 7 días distintos)
  name: string;
  targetArea: string; // ej. "Glúteo medio, contorno de cadera y cintura"
  focusMuscles?: string; // Etiqueta corta del grupo muscular principal
  durationOrReps: string; // ej. "3 series de 10-12 reps" o "5-8 minutos"
  equipment: string; // ej. "Sin equipo (suelo/tapete)", "Una silla firme", "Una pared libre y cojín"
  whyForPhase: string; // Beneficio biológico según la fase hormonal
  explanation: string; // Explicación paso a paso de la técnica para hacer en casa
  tips: string; // Consejo de respiración, postura o seguridad
  visualPose?: {
    startPose: string;
    actionPose: string;
    breathing: string;
    keyCheckpoints: string[];
  };
  videoSearchUrl?: string;
}

export interface PhaseHormoneProfile {
  acronym: string;
  name: string;
  origin: string;
  whatItIs: string;
  phaseLevel: string;
  trend: 'peak' | 'rising' | 'steady' | 'low';
  effectToday: string;
}

export interface PhaseScienceDetails {
  phaseOverview: string;
  hormoneProfiles: PhaseHormoneProfile[];
  clinicalSources: string[];
}
