/**
 * CycleCare Metabolic & Hormonal Risk Engine
 * Algoritmos educativos de detección temprana de riesgos endocrinos y metabólicos en la mujer.
 *
 * Transparencia clínica y ponderación equilibrada:
 * - Detección estricta de suficiencia de datos (requiere al menos 7 días de hábitos y 3 ciclos para SOP/regularidad).
 * - Desglose detallado de variables analizadas, valores de la usuaria, umbrales y contribución por puntos.
 * - Ponderación biológica proporcional: los micro-hábitos como pantallas jamás disparan riesgos por sí solos.
 * - Enfoque 100% preventivo y educativo, nunca diagnóstico médico.
 */

import { DayRecord, DailyHabits, UserProfile, RiskEvaluation, RiskLevel, RiskVariableBreakdown, HistoricalCycle } from '../types';

export class RiskEngine {
  /**
   * Evalúa los riesgos metabólicos y hormonales combinando perfil, registros, hábitos y ciclos históricos.
   */
  static evaluateAllRisks(
    profile: UserProfile,
    dayRecords: Record<string, DayRecord>,
    habits: Record<string, DailyHabits>,
    historicalCycles: HistoricalCycle[] = []
  ): RiskEvaluation[] {
    const bmi = profile.heightCm > 0 ? profile.currentWeightKg / Math.pow(profile.heightCm / 100, 2) : 22;

    const habitEntries = Object.values(habits);
    const dataDaysAnalyzed = habitEntries.length;
    const minDaysRequired = 7;
    const isHabitsInsufficient = dataDaysAnalyzed < minDaysRequired;

    const totalCyclesCount = historicalCycles.length;
    const minCyclesRequired = 3;
    const isCyclesInsufficient = totalCyclesCount < minCyclesRequired;

    // Analizar hasta los últimos 30 días registrados
    const recentHabits = habitEntries.slice(-30);
    const recentRecords = Object.values(dayRecords).slice(-30);
    const sampleSize = Math.max(1, recentHabits.length);
    const recordsSampleSize = Math.max(1, recentRecords.length);

    // 1. Somnolencia / bajón postprandial (caída de energía tras comer)
    const slumpDaysCount = recentHabits.filter(h =>
      h.meals?.some(m => m.postMealEnergy === 'slump')
    ).length;
    const slumpRatio = slumpDaysCount / sampleSize;

    // 2. Antojos de azúcar o carbohidratos refinados
    const sugarCravingsDaysCount = recentHabits.filter(h =>
      h.cravings?.some(c => c === 'sugar' || c === 'carbs')
    ).length;
    const sugarCravingsRatio = sugarCravingsDaysCount / sampleSize;

    // 3. Calidad y horas de sueño reales (solo días donde sí registró sueño > 0)
    const sleepEntries = recentHabits.filter((h) => (h.sleepHours ?? 0) > 0);
    const avgSleepHours = sleepEntries.length > 0
      ? sleepEntries.reduce((acc, h) => acc + (h.sleepHours || 0), 0) / sleepEntries.length
      : 0;
    const avgSleepQuality = sleepEntries.length > 0
      ? sleepEntries.reduce((acc, h) => acc + (h.sleepQuality || 0), 0) / sleepEntries.length
      : 0;

    // Noches con sueño deficiente real (menos de 6.0 horas O calidad reportada <= 2)
    const poorSleepDaysCount = sleepEntries.filter(h =>
      (h.sleepHours && h.sleepHours < 6.0) || (h.sleepQuality && h.sleepQuality <= 2)
    ).length;
    const poorSleepRatio = sleepEntries.length > 0 ? poorSleepDaysCount / sleepEntries.length : 0;

    // 4. Hábito de pantallas nocturnas (solo factor de higiene coadyuvante cuando existen días registrados)
    const screenHabitCompletedCount = recentHabits.filter(h =>
      h.completedDailyHabits?.includes('no_screens_bedtime')
    ).length;
    const screenHabitMissedRatio =
      recentHabits.length > 0 ? (sampleSize - screenHabitCompletedCount) / sampleSize : 0;

    // 5. Energía baja registrada en días (escala 1 a 10: valor <= 4 indica energía baja o agotamiento)
    const lowEnergyDaysCount = recentRecords.filter(r => (r.energyLevel !== undefined ? r.energyLevel <= 4 : false)).length;
    const lowEnergyRatio = lowEnergyDaysCount / recordsSampleSize;

    // 6. Cefaleas o migrañas
    const headacheDaysCount = recentRecords.filter(r =>
      r.symptoms?.some(s => s.name.toLowerCase().includes('cabeza') || s.name.toLowerCase().includes('migraña'))
    ).length;
    const headacheRatio = headacheDaysCount / recordsSampleSize;

    // 7. Acné hormonal
    const acneDaysCount = recentRecords.filter(r =>
      r.symptoms?.some(s => s.id === 'acne' || s.name.toLowerCase().includes('acné'))
    ).length;
    const acneRatio = acneDaysCount / recordsSampleSize;

    // 8. Duración del ciclo
    const cycleLength = profile.averageCycleLength || 28;
    const isLongCycle = cycleLength > 35;
    const isShortCycle = cycleLength < 22;

    return [
      this.calculateInsulinResistance({
        bmi,
        slumpRatio,
        slumpDaysCount,
        sugarCravingsRatio,
        sugarCravingsDaysCount,
        avgSleepHours,
        poorSleepRatio,
        poorSleepDaysCount,
        cycleLength,
        isLongCycle,
        isInsufficientData: isHabitsInsufficient,
        dataDaysAnalyzed,
        minDaysRequired,
      }),
      this.calculatePrediabetes({
        bmi,
        slumpRatio,
        slumpDaysCount,
        sugarCravingsRatio,
        sugarCravingsDaysCount,
        poorSleepRatio,
        poorSleepDaysCount,
        isInsufficientData: isHabitsInsufficient,
        dataDaysAnalyzed,
        minDaysRequired,
      }),
      this.calculatePCOS({
        bmi,
        isLongCycle,
        isShortCycle,
        cycleLength,
        totalCyclesCount,
        isCyclesInsufficient,
        acneRatio,
        acneDaysCount,
        sugarCravingsRatio,
        sugarCravingsDaysCount,
        isInsufficientData: isHabitsInsufficient || isCyclesInsufficient,
        dataDaysAnalyzed,
        minDaysRequired,
      }),
      this.calculateChronicFatigue({
        avgSleepHours,
        avgSleepQuality,
        poorSleepRatio,
        poorSleepDaysCount,
        lowEnergyRatio,
        lowEnergyDaysCount,
        headacheRatio,
        headacheDaysCount,
        screenHabitMissedRatio,
        isInsufficientData: isHabitsInsufficient,
        dataDaysAnalyzed,
        minDaysRequired,
      }),
    ];
  }

  /**
   * Resistencia a la Insulina
   * Ponderación: Bajones postprandiales (35%) + Antojos azúcar (25%) + Déficit crónico sueño (20%) + IMC (10%) + Ciclo largo (10%)
   */
  private static calculateInsulinResistance(p: {
    bmi: number;
    slumpRatio: number;
    slumpDaysCount: number;
    sugarCravingsRatio: number;
    sugarCravingsDaysCount: number;
    avgSleepHours: number;
    poorSleepRatio: number;
    poorSleepDaysCount: number;
    cycleLength: number;
    isLongCycle: boolean;
    isInsufficientData: boolean;
    dataDaysAnalyzed: number;
    minDaysRequired: number;
  }): RiskEvaluation {
    const variablesBreakdown: RiskVariableBreakdown[] = [];

    // 1. Somnolencia Postprandial (35%)
    let slumpPoints = 0;
    if (p.slumpRatio >= 0.4) slumpPoints = 35;
    else if (p.slumpRatio >= 0.2) slumpPoints = 20;
    else if (p.slumpRatio > 0) slumpPoints = 8;
    variablesBreakdown.push({
      name: 'Bajones de energía postprandiales',
      userValue: `${p.slumpDaysCount} día(s) con somnolencia tras comer`,
      threshold: 'Riesgo si > 20% de las comidas generan pesadez o somnolencia reactiva',
      weightPercentage: 35,
      pointsContributed: slumpPoints,
      status: slumpPoints >= 20 ? 'elevated' : slumpPoints > 0 ? 'moderate' : 'optimal',
      explanation: 'La caída de energía 45-60 min tras comer es el síntoma cardinal de picos elevados seguidos de hipoglucemia reactiva.',
    });

    // 2. Antojos de Azúcar / Carbohidratos (25%)
    let cravingsPoints = 0;
    if (p.sugarCravingsRatio >= 0.4) cravingsPoints = 25;
    else if (p.sugarCravingsRatio >= 0.2) cravingsPoints = 14;
    else if (p.sugarCravingsRatio > 0) cravingsPoints = 5;
    variablesBreakdown.push({
      name: 'Antojos persistentes de carbohidratos',
      userValue: `${p.sugarCravingsDaysCount} día(s) con apetencia de azúcar/harinas`,
      threshold: 'Riesgo si ocurren con frecuencia en 3+ días/semana',
      weightPercentage: 25,
      pointsContributed: cravingsPoints,
      status: cravingsPoints >= 14 ? 'elevated' : cravingsPoints > 0 ? 'moderate' : 'optimal',
      explanation: 'Las células con captación deficiente de glucosa envían señales urgentes al hipotálamo pidiendo energía rápida.',
    });

    // 3. Déficit de Sueño (20%)
    let sleepPoints = 0;
    if (p.avgSleepHours > 0) {
      if (p.poorSleepRatio >= 0.4 || p.avgSleepHours < 5.8) sleepPoints = 20;
      else if (p.poorSleepRatio >= 0.2 || p.avgSleepHours < 6.4) sleepPoints = 10;
      else if (p.avgSleepHours < 6.8) sleepPoints = 3;
    }
    variablesBreakdown.push({
      name: 'Calidad e higiene del sueño',
      userValue: p.avgSleepHours > 0
        ? `${p.avgSleepHours.toFixed(1)}h promedio (${p.poorSleepDaysCount} noches cortas)`
        : 'Sin noches de sueño registradas aún',
      threshold: 'Riesgo si duermes < 6.2h de forma repetida',
      weightPercentage: 20,
      pointsContributed: sleepPoints,
      status: sleepPoints >= 14 ? 'elevated' : sleepPoints > 0 ? 'moderate' : 'optimal',
      explanation: 'El descanso insuficiente reduce la sensibilidad periférica a la insulina en los miocitos y adipocitos.',
    });

    // 4. IMC y Antropometría (10%)
    let bmiPoints = 0;
    if (p.bmi >= 30) bmiPoints = 10;
    else if (p.bmi >= 26) bmiPoints = 5;
    else if (p.bmi >= 24.5) bmiPoints = 2;
    variablesBreakdown.push({
      name: 'Composición corporal & IMC',
      userValue: `IMC ${p.bmi.toFixed(1)} kg/m²`,
      threshold: 'Rango preventivo óptimo: 18.5 - 24.9 kg/m²',
      weightPercentage: 10,
      pointsContributed: bmiPoints,
      status: bmiPoints >= 8 ? 'elevated' : bmiPoints > 0 ? 'moderate' : 'optimal',
      explanation: 'El tejido adiposo visceral secreta citoquinas proinflamatorias que interfieren con los receptores GLUT4.',
    });

    // 5. Duración del Ciclo (10%)
    let cyclePoints = 0;
    if (p.isLongCycle) cyclePoints = 10;
    else if (p.cycleLength > 33) cyclePoints = 4;
    variablesBreakdown.push({
      name: 'Duración del ciclo menstrual',
      userValue: `${p.cycleLength} días promedio`,
      threshold: 'Ciclos > 35 días pueden reflejar foliculogénesis retrasada por insulina',
      weightPercentage: 10,
      pointsContributed: cyclePoints,
      status: cyclePoints >= 8 ? 'elevated' : cyclePoints > 0 ? 'moderate' : 'optimal',
      explanation: 'La hiperinsulinemia estimula la producción ovárica de andrógenos, dilatando la fase folicular.',
    });

    const rawScore = slumpPoints + cravingsPoints + sleepPoints + bmiPoints + cyclePoints;
    const finalScore = p.isInsufficientData ? 0 : rawScore;
    const level: RiskLevel = p.isInsufficientData ? 'low' : finalScore >= 65 ? 'high' : finalScore >= 45 ? 'elevated' : finalScore >= 25 ? 'moderate' : 'low';

    const sufficiencyMessage = p.isInsufficientData
      ? `Datos insuficientes para evaluación confiable: se requieren al menos ${p.minDaysRequired} días de hábitos continuos registrados (llevas ${p.dataDaysAnalyzed} día(s)). El sistema no emitirá porcentajes hasta calibrar tu historial.`
      : undefined;

    return {
      id: 'insulin_resistance',
      name: 'Resistencia a la Insulina',
      level,
      score: finalScore,
      isInsufficientData: p.isInsufficientData,
      dataDaysAnalyzed: p.dataDaysAnalyzed,
      minDaysRequired: p.minDaysRequired,
      dataSufficiencyMessage: sufficiencyMessage,
      variablesBreakdown,
      title: 'Sensibilidad a la Insulina & Manejo Glucémico',
      summary: p.isInsufficientData
        ? 'Datos insuficientes para evaluación confiable (< 7 días registrados).'
        : level === 'low'
        ? 'Tus hábitos reflejan excelente sensibilidad celular a la insulina y glucosa estable.'
        : 'Detectamos variables que sugieren fluctuaciones en la captación celular de glucosa.',
      biologicalExplanation:
        'La insulina es la hormona que abre las compuertas celulares para que los músculos y el hígado aprovechen la glucosa. Si las comidas contienen carbohidratos refinados aislados o falta masa muscular activa, los receptores se saturan y el páncreas incrementa la producción compensatoria.',
      consequencesIfIgnored:
        'A mediano plazo (6-18 meses), puede generar dificultad persistente para mantener masa magra, acné androgénico peribucal, ciclos menstruales prolongados y mayor riesgo de prediabetes.',
      evidenceFactors: variablesBreakdown.filter(v => v.pointsContributed > 0).map(v => `${v.name}: ${v.userValue} (+${v.pointsContributed} pts)`),
      gradualPlan: {
        reduceFriendly: [
          'Harinas refinadas "desnudas" (pan blanco o galletas en ayunas sin acompañar de proteína).',
          'Bebidas azucaradas o cafés con siropes ultraprocesados.',
        ],
        allowedWithModeration: [
          'Chocolate negro (75% a 85%) tras la comida principal.',
          'Papas o arroz cocinados y refrigerados 12h (almidón resistente que nutre la microbiota y atenúa el pico glucémico).',
          'Fruta entera siempre acompañada de nueces, almendras o yogur griego.',
        ],
        sleepAndScheduleAdjustments: [
          'Cenar 2.5 horas antes de acostarte para permitir que la insulina descienda durante la noche.',
        ],
        microHabits: [
          'Caminar 10 a 15 minutos a paso ligero justo después del almuerzo o cena.',
          'Priorizar empezar las comidas por la fibra y la proteína antes que los carbohidratos.',
        ],
      },
    };
  }

  /**
   * Riesgo Glucémico & Prediabetes
   * Ponderación: Bajones de glucosa (40%) + Antojos/comidas azucaradas (30%) + Sueño fragmentado (18%) + IMC (12%)
   */
  private static calculatePrediabetes(p: {
    bmi: number;
    slumpRatio: number;
    slumpDaysCount: number;
    sugarCravingsRatio: number;
    sugarCravingsDaysCount: number;
    poorSleepRatio: number;
    poorSleepDaysCount: number;
    isInsufficientData: boolean;
    dataDaysAnalyzed: number;
    minDaysRequired: number;
  }): RiskEvaluation {
    const variablesBreakdown: RiskVariableBreakdown[] = [];

    let slumpPoints = 0;
    if (p.slumpRatio >= 0.4) slumpPoints = 40;
    else if (p.slumpRatio >= 0.2) slumpPoints = 22;
    else if (p.slumpRatio > 0) slumpPoints = 8;
    variablesBreakdown.push({
      name: 'Curva de energía postprandial (bajones)',
      userValue: `${p.slumpDaysCount} episodio(s) de pesadez/somnolencia`,
      threshold: 'Alerta si > 25% de comidas provocan somnolencia reactiva',
      weightPercentage: 40,
      pointsContributed: slumpPoints,
      status: slumpPoints >= 22 ? 'elevated' : slumpPoints > 0 ? 'moderate' : 'optimal',
      explanation: 'Indica una curva de glucosa con pico elevado seguido de hipoglucemia reactiva rápida.',
    });

    let cravingsPoints = 0;
    if (p.sugarCravingsRatio >= 0.4) cravingsPoints = 30;
    else if (p.sugarCravingsRatio >= 0.2) cravingsPoints = 16;
    else if (p.sugarCravingsRatio > 0) cravingsPoints = 5;
    variablesBreakdown.push({
      name: 'Frecuencia de antojos de azúcar',
      userValue: `${p.sugarCravingsDaysCount} día(s) con necesidad de dulce`,
      threshold: 'Riesgo si ocurren en más de 3 días a la semana',
      weightPercentage: 30,
      pointsContributed: cravingsPoints,
      status: cravingsPoints >= 16 ? 'elevated' : cravingsPoints > 0 ? 'moderate' : 'optimal',
      explanation: 'Refleja la dependencia de glucosa rápida cuando las células no captan suficiente sustrato.',
    });

    let sleepPoints = 0;
    if (p.poorSleepRatio >= 0.4) sleepPoints = 18;
    else if (p.poorSleepRatio >= 0.2) sleepPoints = 9;
    else if (p.poorSleepRatio > 0) sleepPoints = 3;
    variablesBreakdown.push({
      name: 'Estabilidad de glucosa nocturna / Sueño',
      userValue: `${p.poorSleepDaysCount} noche(s) con sueño interrumpido o < 6h`,
      threshold: 'Riesgo si > 2 noches con mal descanso por semana',
      weightPercentage: 18,
      pointsContributed: sleepPoints,
      status: sleepPoints >= 12 ? 'elevated' : sleepPoints > 0 ? 'moderate' : 'optimal',
      explanation: 'Los despertares nocturnos suelen coincidir con caídas de glucosa y descargas de adrenalina compensatoria.',
    });

    let bmiPoints = 0;
    if (p.bmi >= 29) bmiPoints = 12;
    else if (p.bmi >= 25.5) bmiPoints = 6;
    else if (p.bmi >= 24.5) bmiPoints = 2;
    variablesBreakdown.push({
      name: 'Factor antropométrico (IMC)',
      userValue: `${p.bmi.toFixed(1)} kg/m²`,
      threshold: 'Rango metabólico preventivo: < 25 kg/m²',
      weightPercentage: 12,
      pointsContributed: bmiPoints,
      status: bmiPoints >= 8 ? 'elevated' : bmiPoints > 0 ? 'moderate' : 'optimal',
      explanation: 'La adiposidad abdominal es el principal modulador de resistencia hepática a la insulina.',
    });

    const rawScore = slumpPoints + cravingsPoints + sleepPoints + bmiPoints;
    const finalScore = p.isInsufficientData ? 0 : rawScore;
    const level: RiskLevel = p.isInsufficientData ? 'low' : finalScore >= 65 ? 'high' : finalScore >= 45 ? 'elevated' : finalScore >= 25 ? 'moderate' : 'low';

    const sufficiencyMessage = p.isInsufficientData
      ? `Datos insuficientes para evaluación confiable: se requieren al menos ${p.minDaysRequired} días de hábitos registrados (llevas ${p.dataDaysAnalyzed} día(s)).`
      : undefined;

    return {
      id: 'prediabetes',
      name: 'Riesgo Glucémico & Prediabetes',
      level,
      score: finalScore,
      isInsufficientData: p.isInsufficientData,
      dataDaysAnalyzed: p.dataDaysAnalyzed,
      minDaysRequired: p.minDaysRequired,
      dataSufficiencyMessage: sufficiencyMessage,
      variablesBreakdown,
      title: 'Control de Curva Glucémica y Hemoglobina Glicosilada',
      summary: p.isInsufficientData
        ? 'Datos insuficientes para evaluación confiable (< 7 días registrados).'
        : level === 'low'
        ? 'Nivel de riesgo glucémico bajo. Tu alimentación actual mantiene la curva de glucosa en rango saludable.'
        : 'Patrones puntuales de comidas que ameritan estabilización nutricional preventiva.',
      biologicalExplanation:
        'La prediabetes se manifiesta cuando la glucosa en ayunas se sitúa sutilmente por encima de 100 mg/dL o tras las comidas supera los 140 mg/dL de forma recurrente, provocando glicación proteica e inflamación endotelial.',
      consequencesIfIgnored:
        'Sin correcciones amables, puede progresar a diabetes tipo 2 con el paso de los años, acompañada de propensión a candidiasis vaginal recurrente y fatiga vespertina.',
      evidenceFactors: variablesBreakdown.filter(v => v.pointsContributed > 0).map(v => `${v.name}: ${v.userValue} (+${v.pointsContributed} pts)`),
      gradualPlan: {
        reduceFriendly: [
          'Snacks comerciales ultraprocesados a media tarde.',
          'Cereales comerciales inflados y azucarados en el desayuno.',
        ],
        allowedWithModeration: [
          'Avena entera cocida con canela de Ceilán, semillas de chía y proteína en polvo.',
          'Dátiles con mantequilla de almendras (máximo 1 o 2 unidades).',
        ],
        sleepAndScheduleAdjustments: [
          'Cenar temprano (antes de las 21:00 hs) para sincronizar la tolerancia circadiana a la glucosa.',
        ],
        microHabits: [
          'Regla de oro del plato: la mitad de tu plato debe ser verduras y vegetales de hojas verdes.',
          'Realizar 15 sentadillas o elevaciones de gemelos (músculo sóleo) 20 min tras comer carbohidratos.',
        ],
      },
    };
  }

  /**
   * Síndrome de Ovario Poliquístico (SOP)
   * Ponderación: Duración/regularidad ciclo (45%) + Acné hormonal (25%) + Antojos azúcar (18%) + IMC (12%)
   * REQUIERE: Al menos 3 ciclos para una evaluación endocrina certera.
   */
  private static calculatePCOS(p: {
    bmi: number;
    isLongCycle: boolean;
    isShortCycle: boolean;
    cycleLength: number;
    totalCyclesCount: number;
    isCyclesInsufficient: boolean;
    acneRatio: number;
    acneDaysCount: number;
    sugarCravingsRatio: number;
    sugarCravingsDaysCount: number;
    isInsufficientData: boolean;
    dataDaysAnalyzed: number;
    minDaysRequired: number;
  }): RiskEvaluation {
    const variablesBreakdown: RiskVariableBreakdown[] = [];

    // 1. Regularidad y Duración del Ciclo (45%)
    let cyclePoints = 0;
    if (!p.isCyclesInsufficient) {
      if (p.isLongCycle) cyclePoints = 45;
      else if (p.isShortCycle) cyclePoints = 20;
      else if (p.cycleLength >= 34) cyclePoints = 10;
    }

    variablesBreakdown.push({
      name: 'Duración y ovulación del ciclo',
      userValue: `${p.cycleLength} días (${p.totalCyclesCount} ciclos registrados)`,
      threshold: 'Sospecha si duración > 35 días en al menos 3 ciclos consecutivos',
      weightPercentage: 45,
      pointsContributed: cyclePoints,
      status: cyclePoints >= 25 ? 'elevated' : cyclePoints > 0 ? 'moderate' : 'optimal',
      explanation: !p.isCyclesInsufficient
        ? 'Ciclos largos persistentes son el criterio cardinal de oligo/anovulación en el consenso de Rotterdam.'
        : 'Muestra insuficiente (< 3 ciclos). Se necesitan al menos 3 ciclos para evaluar la regularidad ovárica con rigor.',
    });

    // 2. Acné Hormonal e Hiperandrogenismo (25%)
    let acnePoints = 0;
    if (p.acneRatio >= 0.3) acnePoints = 25;
    else if (p.acneRatio >= 0.15) acnePoints = 14;
    else if (p.acneDaysCount > 0) acnePoints = 4;
    variablesBreakdown.push({
      name: 'Acné inflamatorio peribucal / andrógenos',
      userValue: `${p.acneDaysCount} día(s) con acné en mandíbula/cuello`,
      threshold: 'Presencia de lesiones quísticas persistentes en mandíbula/cuello',
      weightPercentage: 25,
      pointsContributed: acnePoints,
      status: acnePoints >= 14 ? 'elevated' : acnePoints > 0 ? 'moderate' : 'optimal',
      explanation: 'El exceso de andrógenos estimula la glándula sebácea folicular produciendo acné resistente.',
    });

    // 3. Antojos de Azúcar e Hiperinsulinemia (18%)
    let sugarPoints = 0;
    if (p.sugarCravingsRatio >= 0.4) sugarPoints = 18;
    else if (p.sugarCravingsRatio >= 0.2) sugarPoints = 9;
    else if (p.sugarCravingsDaysCount > 0) sugarPoints = 3;
    variablesBreakdown.push({
      name: 'Eje metabólico / Insulina ovárica',
      userValue: `${p.sugarCravingsDaysCount} día(s) con antojos de glucosa`,
      threshold: 'Presente en más del 70% de fenotipos de SOP metabólico',
      weightPercentage: 18,
      pointsContributed: sugarPoints,
      status: sugarPoints >= 12 ? 'elevated' : sugarPoints > 0 ? 'moderate' : 'optimal',
      explanation: 'La insulina estimula a las células de la teca ovárica para producir testosterona libre adicional.',
    });

    // 4. IMC y Peso (12%)
    let bmiPoints = 0;
    if (p.bmi >= 29) bmiPoints = 12;
    else if (p.bmi >= 25.5) bmiPoints = 6;
    else if (p.bmi >= 24.5) bmiPoints = 2;
    variablesBreakdown.push({
      name: 'Respuesta ponderal / IMC',
      userValue: `IMC ${p.bmi.toFixed(1)} kg/m²`,
      threshold: 'Rango normal: 18.5 - 24.9 kg/m²',
      weightPercentage: 12,
      pointsContributed: bmiPoints,
      status: bmiPoints >= 8 ? 'elevated' : bmiPoints > 0 ? 'moderate' : 'optimal',
      explanation: 'La dificultad para gestionar el peso suele ser consecuencia, no causa, de la alteración ovárica.',
    });

    const rawScore = cyclePoints + acnePoints + sugarPoints + bmiPoints;
    const finalScore = p.isInsufficientData ? 0 : rawScore;
    const level: RiskLevel = p.isInsufficientData ? 'low' : finalScore >= 65 ? 'high' : finalScore >= 45 ? 'elevated' : finalScore >= 25 ? 'moderate' : 'low';

    const sufficiencyMessage = p.isInsufficientData
      ? `Datos insuficientes para evaluación confiable: se requieren al menos 3 ciclos menstruales (llevas ${p.totalCyclesCount}/3) y 7 días de hábitos (llevas ${p.dataDaysAnalyzed}/7).`
      : undefined;

    return {
      id: 'pcos',
      name: 'Síndrome de Ovario Poliquístico (SOP)',
      level,
      score: finalScore,
      isInsufficientData: p.isInsufficientData,
      dataDaysAnalyzed: p.dataDaysAnalyzed,
      minDaysRequired: p.minDaysRequired,
      dataSufficiencyMessage: sufficiencyMessage,
      variablesBreakdown,
      title: 'Salud Ovárica, Andrógenos & Regularidad',
      summary: p.isInsufficientData
        ? 'Datos insuficientes para evaluación confiable (< 3 ciclos registrados).'
        : level === 'low'
        ? 'Tus ciclos se encuentran dentro de duraciones ovulatorias saludables y sin signos androgénicos marcados.'
        : 'La combinación de duración de ciclo y síntomas cutáneos sugiere vigilar la señalización androgénica ovárica.',
      biologicalExplanation:
        'El SOP es un desequilibrio neuroendocrino y metabólico donde niveles elevados de insulina o LH pueden retrasar la maduración del folículo ovárico, espaciando la ovulación.',
      consequencesIfIgnored:
        'Ciclos que se vuelven impredecibles (45-60 días), hirsutismo leve en barbilla o línea alba y mayores dificultades en la concepción futura.',
      evidenceFactors: variablesBreakdown.filter(v => v.pointsContributed > 0).map(v => `${v.name}: ${v.userValue} (+${v.pointsContributed} pts)`),
      gradualPlan: {
        reduceFriendly: [
          'Lácteos de vaca convencionales con alto contenido de factor IGF-1 si notas acné en barbilla.',
          'Aceites vegetales ultra refinados (maíz, girasol no prensado) que alimentan la cascada inflamatoria.',
        ],
        allowedWithModeration: [
          'Yogur o kéfir de cabra/oveja fermentado (más digerible y con menor impacto en acné).',
          'Frutos rojos (fresas, arándanos, frambuesas) por su alto contenido en antocianinas protectoras.',
        ],
        sleepAndScheduleAdjustments: [
          'Dormir al menos 7.5 horas: el déficit de sueño aumenta la hormona LH y los andrógenos ováricos.',
        ],
        microHabits: [
          'Consultar con tu especialista la suplementación con Mio-Inositol + D-Chiro-Inositol (40:1).',
          'Infusión de té de menta verde (spearmint) 1 taza al día (apoyo antiandrogénico suave).',
          'Entrenamiento de fuerza 2-3 veces por semana para mejorar la captación celular de glucosa.',
        ],
      },
    };
  }

  /**
   * Fatiga Crónica & Eje Suprarrenal (Cortisol / Progesterona)
   *
   * Corrección definitiva del score:
   * El score de fatiga se calibra exclusivamente con biomarcadores reales de agotamiento fisiológico:
   * 1. Sueño insuficiente o no reparador recurrente: < 6.0h o calidad <= 2/5 (40%)
   * 2. Agotamiento diurno recurrente: días con vitalidad <= 2/5 (35%)
   * 3. Cefaleas tensionales / dolor somático recurrente (17%)
   * 4. Exposición a luz azul nocturna: (8% máx)
   *    -> Si el sueño es de ~7h o más y la vitalidad es estable, las pantallas aportan 0 puntos.
   *    -> Jamás puede elevar el riesgo a "Elevado" (50%) por sí solo.
   *
   * Resultado con datos sanos (~7.1h sueño, calidad 3.6/5, 0 cefaleas, energía 3-4/5): ~0% a 5% (Riesgo Bajo / Óptimo).
   */
  private static calculateChronicFatigue(p: {
    avgSleepHours: number;
    avgSleepQuality: number;
    poorSleepRatio: number;
    poorSleepDaysCount: number;
    lowEnergyRatio: number;
    lowEnergyDaysCount: number;
    headacheRatio: number;
    headacheDaysCount: number;
    screenHabitMissedRatio: number;
    isInsufficientData: boolean;
    dataDaysAnalyzed: number;
    minDaysRequired: number;
  }): RiskEvaluation {
    const variablesBreakdown: RiskVariableBreakdown[] = [];

    // 1. Sueño Realmente Insuficiente o No Reparador (40%)
    let sleepPoints = 0;
    if (p.avgSleepHours > 0) {
      // Solo penalizar si hay noches < 6.0h o calidad <= 2/5 de forma recurrente
      if (p.poorSleepRatio >= 0.5 || p.avgSleepHours < 5.5) {
        sleepPoints = 40;
      } else if (p.poorSleepRatio >= 0.3 || p.avgSleepHours < 6.0) {
        sleepPoints = 22;
      } else if (p.poorSleepRatio >= 0.15 || p.avgSleepHours < 6.4) {
        sleepPoints = 8;
      } else if (p.avgSleepHours < 6.8) {
        sleepPoints = 2;
      }
      // Si la calidad promedio es menor a 2.5/5
      if (p.avgSleepQuality <= 2.0 && sleepPoints < 25) {
        sleepPoints += 12;
      } else if (p.avgSleepQuality < 2.8 && sleepPoints < 15) {
        sleepPoints += 4;
      }
    }

    variablesBreakdown.push({
      name: 'Horas y profundidad del descanso',
      userValue: p.avgSleepHours > 0
        ? `${p.avgSleepHours.toFixed(1)}h prom. (calidad ${p.avgSleepQuality.toFixed(1)}/5)`
        : 'Sin noches de sueño registradas aún',
      threshold: 'Riesgo si duermes < 6.0h de forma recurrente o calidad reportada <= 2/5',
      weightPercentage: 40,
      pointsContributed: sleepPoints,
      status: sleepPoints >= 22 ? 'elevated' : sleepPoints > 0 ? 'moderate' : 'optimal',
      explanation: p.avgSleepHours === 0
        ? 'Registra tus horas de descanso en Hábitos para evaluar tu eje suprarrenal.'
        : sleepPoints === 0
        ? 'Tu descanso actual permite la adecuada regeneración del eje hipotálamo-hipófisis-adrenal.'
        : 'El déficit recurrente de sueño eleva el cortisol matutino y disminuye la reserva de progesterona.',
    });

    // 2. Días de Baja Vitalidad / Agotamiento (35%)
    let energyPoints = 0;
    if (p.lowEnergyRatio >= 0.5) energyPoints = 35;
    else if (p.lowEnergyRatio >= 0.25) energyPoints = 18;
    else if (p.lowEnergyDaysCount > 0) energyPoints = 5;
    variablesBreakdown.push({
      name: 'Niveles diurnos de vitalidad',
      userValue: `${p.lowEnergyDaysCount} día(s) con energía baja (<= 2/5)`,
      threshold: 'Alerta si > 30% de los días se reporta agotamiento o fatiga severa',
      weightPercentage: 35,
      pointsContributed: energyPoints,
      status: energyPoints >= 18 ? 'elevated' : energyPoints > 0 ? 'moderate' : 'optimal',
      explanation: energyPoints === 0
        ? 'Energía diurna estable sin fatiga incapacitante.'
        : 'Refleja dificultad en la recuperación fisiológica diurna por sobrecarga psicofísica.',
    });

    // 3. Cefaleas y Tensión Neuromuscular (17%)
    let headachePoints = 0;
    if (p.headacheRatio >= 0.3) headachePoints = 17;
    else if (p.headacheRatio >= 0.15) headachePoints = 9;
    else if (p.headacheDaysCount > 0) headachePoints = 3;
    variablesBreakdown.push({
      name: 'Cefaleas tensionales / somatización',
      userValue: `${p.headacheDaysCount} episodio(s) de cefalea/tensión`,
      threshold: 'Riesgo si ocurren más de 2 episodios por semana',
      weightPercentage: 17,
      pointsContributed: headachePoints,
      status: headachePoints >= 10 ? 'elevated' : headachePoints > 0 ? 'moderate' : 'optimal',
      explanation: 'La vasoconstricción y tensión cervical suelen acompañar la hiperactivación del sistema simpático.',
    });

    // 4. Desconexión de Pantallas Nocturnas (8% máx - peso moderado de higiene, nunca dispara riesgo por sí solo)
    let screenPoints = 0;
    // Solo contribuye puntos si hay evidencia real de sueño insuficiente/no reparador registrado
    if (
      p.avgSleepHours > 0 &&
      p.screenHabitMissedRatio > 0.5 &&
      (p.avgSleepHours < 6.5 || p.avgSleepQuality < 3.0 || p.poorSleepDaysCount > 0)
    ) {
      screenPoints = 6;
    } else if (p.screenHabitMissedRatio > 0.5) {
      screenPoints = 0; // Con 7h de sueño y calidad > 3.5, el impacto clínico en fatiga es nulo
    }
    variablesBreakdown.push({
      name: 'Higiene circadiana de luz azul',
      userValue:
        p.avgSleepHours === 0
          ? 'Sin noches registradas aún'
          : p.screenHabitMissedRatio > 0.5
          ? 'Pantallas usadas antes de dormir'
          : 'Hábito de desconexión cumplido',
      threshold: 'Afecta la melatonina únicamente si se combina con insomnio o sueño fragmentado',
      weightPercentage: 8,
      pointsContributed: screenPoints,
      status: screenPoints >= 6 ? 'moderate' : 'optimal',
      explanation: 'La luz azul retrasa el pico de melatonina, pero no causa fatiga clínica por sí sola si el sueño total es reparador.',
    });

    const rawScore = sleepPoints + energyPoints + headachePoints + screenPoints;
    const finalScore = p.isInsufficientData ? 0 : rawScore;
    const level: RiskLevel = p.isInsufficientData ? 'low' : finalScore >= 65 ? 'high' : finalScore >= 45 ? 'elevated' : finalScore >= 25 ? 'moderate' : 'low';

    const sufficiencyMessage = p.isInsufficientData
      ? `Datos insuficientes para evaluación confiable: se requieren al menos ${p.minDaysRequired} días de hábitos registrados (llevas ${p.dataDaysAnalyzed} día(s)).`
      : undefined;

    return {
      id: 'chronic_fatigue',
      name: 'Fatiga Crónica & Eje Suprarrenal',
      level,
      score: finalScore,
      isInsufficientData: p.isInsufficientData,
      dataDaysAnalyzed: p.dataDaysAnalyzed,
      minDaysRequired: p.minDaysRequired,
      dataSufficiencyMessage: sufficiencyMessage,
      variablesBreakdown,
      title: 'Vitalidad, Eje HPA (Cortisol) y Progesterona',
      summary: p.isInsufficientData
        ? 'Datos insuficientes para evaluación confiable (< 7 días registrados).'
        : level === 'low'
        ? 'Excelente vitalidad diurna y descanso fisiológico adecuado. Eje suprarrenal en equilibrio.'
        : 'Señales tempranas de sobreexigencia del eje del estrés que impacta la calidad del descanso y la progesterona.',
      biologicalExplanation:
        'El estrés psicofísico crónico hace que las glándulas suprarrenales demanden pregnenolona para producir cortisol (la hormona de supervivencia), a expensas de la progesterona (la hormona de la calma).',
      consequencesIfIgnored:
        'Síndrome premenstrual más severo (irritabilidad o llanto fácil), despertares entre 2:00 y 4:00 AM y sensación de agotamiento matutino permanente.',
      evidenceFactors: variablesBreakdown.filter(v => v.pointsContributed > 0).map(v => `${v.name}: ${v.userValue} (+${v.pointsContributed} pts)`),
      gradualPlan: {
        reduceFriendly: [
          'Café en ayunas (tomarlo tras haber consumido proteína amortigua el pico de cortisol).',
          'Cardio extenuante en días en los que tu energía esté por debajo de 3/5.',
        ],
        allowedWithModeration: [
          '1 taza de café de especialidad de calidad, siempre 60-90 min después de despertar.',
          'Té verde matcha (rico en L-teanina, aminoácido modulador de la respuesta de estrés).',
        ],
        sleepAndScheduleAdjustments: [
          'Dormitorio fresco (~19-21 °C) y completamente oscuro para estimular melatonina.',
          'Tomar magnesio bisglicinato (200-300 mg) 30 minutos antes de acostarse.',
        ],
        microHabits: [
          'Respiración diafragmática 4-7-8 durante 3 minutos en pausas laborales.',
          'Añadir sal marina mineralizada y limón al agua matutina para soporte de electrolitos suprarrenales.',
        ],
      },
    };
  }
}
