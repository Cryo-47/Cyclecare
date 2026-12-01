/**
 * Horus Sleep Engine
 * Motor bio-circadiano inspirado en la aplicación Horus para la optimización integral del sueño:
 * - Horus Sleep Score (0-100) ponderado por duración, calidad, continuidad, regularidad y wind-down
 * - Deuda de Sueño acumulada (Sleep Debt) y plan de pago circadiano
 * - Batería Corporal (Body Battery 0-100%) y curva de energía del día
 * - Ventanas circadianas de luz, toque de queda de cafeína y de pantallas
 * - Estimación de arquitectura del sueño (sueño profundo delta, REM, ligero)
 * - Cronobiología adaptada al ciclo hormonal femenino (Fase Lútea vs Menstrual vs Folicular)
 */

import { 
  DailyHabits, 
  CyclePhase, 
  HorusSleepScoreBreakdown, 
  HorusSleepDebt, 
  HorusBodyBattery, 
  HorusCircadianWindows 
} from '../types';

export const HORUS_WIND_DOWN_HABITS = [
  { id: 'screens_off', label: 'Sin pantallas ni luz azul 45-60 min antes', icon: '📵', impact: 'Permite el pico natural de melatonina' },
  { id: 'cool_room', label: 'Habitación fresca (18°C - 20°C) y oscura', icon: '❄️', impact: 'Facilita la bajada de temperatura basal' },
  { id: 'magnesium_infusion', label: 'Magnesio bisglicinato o infusión de manzanilla/lavanda', icon: '🫖', impact: 'Activa receptores GABA relajantes' },
  { id: 'breathing_or_stretch', label: 'Respiración 4-7-8 o estiramientos suaves', icon: '🧘‍♀️', impact: 'Baja el tono simpático y cortisol' },
  { id: 'early_dinner', label: 'Cena ligera terminada 2.5h antes de dormir', icon: '🥗', impact: 'Evita digestión pesada en fase de sueño profundo' },
];

export class HorusSleepEngine {
  /**
   * Calcula la Puntuación Nocturna Horus (Sleep Score 0 a 100)
   */
  static calculateSleepScore(
    habit: Partial<DailyHabits>,
    targetHours: number = 8.0
  ): HorusSleepScoreBreakdown {
    const hours = habit.sleepHours ?? 7.5;
    const quality = habit.sleepQuality ?? 4;
    const awakenings = habit.nightAwakenings ?? 0;
    const windDownCount = habit.windDownHabits?.length ?? 0;

    // 1. Duración (Máximo 40 puntos)
    // Rango ideal: 7.5h a 8.5h
    let durationScore = 0;
    if (hours >= 7.5 && hours <= 8.5) {
      durationScore = 40;
    } else if (hours >= 7.0 && hours < 7.5) {
      durationScore = 35;
    } else if (hours > 8.5 && hours <= 9.5) {
      durationScore = 37;
    } else if (hours >= 6.0 && hours < 7.0) {
      durationScore = 26;
    } else if (hours >= 5.0 && hours < 6.0) {
      durationScore = 16;
    } else if (hours < 5.0) {
      durationScore = Math.max(5, Math.round(hours * 3));
    } else {
      // > 9.5h
      durationScore = 30;
    }

    // 2. Calidad Percibida (Máximo 25 puntos)
    // Escala 1 a 5
    const qualityMap: Record<number, number> = {
      1: 5,
      2: 10,
      3: 16,
      4: 21,
      5: 25,
    };
    const qualityScore = qualityMap[quality] || 20;

    // 3. Continuidad / Despertares nocturnos (Máximo 15 puntos)
    let continuityScore = 15;
    if (awakenings === 1) continuityScore = 12;
    else if (awakenings === 2) continuityScore = 8;
    else if (awakenings >= 3) continuityScore = 4;

    // 4. Regularidad Horaria (Máximo 10 puntos)
    // Horario habitual: dormir entre 22:00 y 00:00
    let regularityScore = 8;
    if (habit.bedTime) {
      const [h] = habit.bedTime.split(':').map(Number);
      if (h === 22 || h === 23) {
        regularityScore = 10;
      } else if (h === 0 || h === 21) {
        regularityScore = 8;
      } else {
        regularityScore = 5;
      }
    }

    // 5. Rutina Pre-Sueño Wind-Down (Máximo 10 puntos)
    const windDownScore = Math.min(10, windDownCount * 2);

    const totalScore = Math.min(100, Math.max(10, Math.round(
      durationScore + qualityScore + continuityScore + regularityScore + windDownScore
    )));

    let ratingText = 'Excelente y Reparador';
    let ratingBadgeColor = 'emerald';
    if (totalScore < 50) {
      ratingText = 'Insuficiente / Alerta de Cansancio';
      ratingBadgeColor = 'rose';
    } else if (totalScore < 70) {
      ratingText = 'Aceptable / Déficit Leve';
      ratingBadgeColor = 'amber';
    } else if (totalScore < 85) {
      ratingText = 'Bueno / Recuperación Adecuada';
      ratingBadgeColor = 'indigo';
    }

    return {
      durationScore,
      qualityScore,
      continuityScore,
      regularityScore,
      windDownScore,
      totalScore,
      ratingText,
      ratingBadgeColor,
    };
  }

  /**
   * Calcula la Deuda de Sueño acumulada de los últimos 7 días
   */
  static calculateSleepDebt(
    allHabits: Record<string, DailyHabits>,
    targetDailyHours: number = 8.0
  ): HorusSleepDebt {
    const dates = Object.keys(allHabits)
      .filter((d) => (allHabits[d]?.sleepHours ?? 0) > 0)
      .sort()
      .slice(-7);

    if (dates.length === 0) {
      return {
        accumulatedDebtHours: 0,
        weeklyAverageHours: 0,
        targetDailyHours,
        status: 'optimal',
        advice: 'Comienza a registrar tu descanso diario para calcular tu balance circadiano.',
        paybackPlan: [
          'Mantén una meta de 7.5h a 8.5h por noche',
          'Acuéstate dentro de la misma ventana de 30 minutos',
        ],
      };
    }

    let totalSleep = 0;
    let daysWithRecords = 0;

    for (const d of dates) {
      const h = allHabits[d];
      if (h?.sleepHours && h.sleepHours > 0) {
        totalSleep += h.sleepHours;
        daysWithRecords++;
      }
    }

    const count = Math.max(1, daysWithRecords);
    const weeklyAverageHours = +(totalSleep / count).toFixed(1);
    const targetWeekTotal = targetDailyHours * count;
    const diff = targetWeekTotal - totalSleep;
    const accumulatedDebtHours = +(Math.max(0, diff)).toFixed(1);

    let status: HorusSleepDebt['status'] = 'optimal';
    let advice = 'Tu balance de descanso está en rango óptimo. Mantén tus horarios circadianos para proteger tu sensibilidad a la insulina.';
    let paybackPlan = [
      'Tu reloj biológico está equilibrado',
      'Continúa con tu ventana fija de despertar para anclar el cortisol',
    ];

    if (accumulatedDebtHours > 3.5) {
      status = 'high_debt';
      advice = `Tienes una deuda acumulada de ${accumulatedDebtHours} horas de sueño. Esto eleva la hormona grelina (antojos de dulce) y reduce la concentración mental.`;
      paybackPlan = [
        'Añade 45 minutos extras de descanso cada noche durante los próximos 4 días',
        'Toma una micro-siesta de 20 minutos entre las 13:00 y las 14:30 hs (no más de 25 min para no entrar en sueño profundo)',
        'Evita dormir 4 horas extras de golpe el fin de semana, ya que causa "jet lag social" y agrava el insomnio dominical',
      ];
    } else if (accumulatedDebtHours > 1.0) {
      status = 'mild_debt';
      advice = `Deuda ligera de ${accumulatedDebtHours} horas. Tu cuerpo se recuperará fácilmente con pequeños ajustes esta semana.`;
      paybackPlan = [
        'Acuéstate 20 a 30 minutos más temprano hoy',
        'Evita cafeína después de las 13:30 hs para maximizar la fase delta profunda',
      ];
    }

    return {
      accumulatedDebtHours,
      weeklyAverageHours,
      targetDailyHours,
      status,
      advice,
      paybackPlan,
    };
  }

  /**
   * Calcula la Batería Corporal (Body Battery 0-100%)
   */
  static calculateBodyBattery(
    sleepScore: number,
    wakeTime: string = '07:00'
  ): HorusBodyBattery {
    // Al despertar, la recarga depende directamente de la puntuación de sueño
    const wakeChargePercentage = Math.min(100, Math.max(35, Math.round(sleepScore * 0.95 + 5)));

    // Calcular hora actual para estimar nivel actual
    const now = new Date();
    const currentHours = now.getHours() + now.getMinutes() / 60;
    const [wakeH, wakeM] = wakeTime.split(':').map(Number);
    const wakeDecimal = (wakeH || 7) + (wakeM || 0) / 60;

    // Horas despierta
    let hoursAwake = currentHours - wakeDecimal;
    if (hoursAwake < 0) hoursAwake += 24;

    // Tasa de consumo promedio: aprox 4-5% por hora de vigilia
    const consumed = Math.min(wakeChargePercentage - 15, Math.round(hoursAwake * 4.6));
    const currentBatteryPercentage = Math.max(10, wakeChargePercentage - Math.max(0, consumed));

    const forecast = [
      {
        period: 'Mañana (08:00 - 12:30)',
        energyState: 'Pico de Enfoque y Claridad (85% - 70%)',
        advice: 'Tu cortisol circadiano natural está en su cima. Momento óptimo para tareas demandantes y decisiones clave.',
      },
      {
        period: 'Tarde Temprana (13:30 - 15:30)',
        energyState: 'Bajón Circadiano Natural (55% - 40%)',
        advice: 'La temperatura corporal desciende levemente. Una caminata de 10 min o pausa tranquila recarga tu mente.',
      },
      {
        period: 'Tarde-Noche (17:00 - 19:30)',
        energyState: 'Segundo Aire de Energía (50% - 35%)',
        advice: 'Excelente ventana para ejercicio en casa, tiempo creativo y cena ligera.',
      },
      {
        period: 'Noche (21:30+)',
        energyState: 'Modo Restauración (< 25%)',
        advice: 'Inicia la liberación de melatonina. Apaga pantallas y activa el modo descanso de Horus.',
      },
    ];

    return {
      wakeChargePercentage,
      currentBatteryPercentage,
      depletionRate: '4.6% por hora de vigilia',
      forecast,
    };
  }

  /**
   * Calcula las ventanas circadianas clave del día
   */
  static calculateCircadianWindows(
    wakeTime: string = '07:00',
    bedTime: string = '23:00'
  ): HorusCircadianWindows {
    const [wH, wM] = wakeTime.split(':').map(Number);
    const [bH, bM] = bedTime.split(':').map(Number);

    // Luz solar: 15-45 min tras despertar
    const sunStart = `${String((wH || 7)).padStart(2, '0')}:${String((wM || 0) + 15).padStart(2, '0')}`;
    const sunEnd = `${String((wH || 7)).padStart(2, '0')}:${String((wM || 0) + 45).padStart(2, '0')}`;

    // Cafeína límite: 9.5 horas antes de acostarse
    let caffH = (bH || 23) - 9.5;
    if (caffH < 0) caffH += 24;
    const caffHInt = Math.floor(caffH);
    const caffM = Math.round((caffH - caffHInt) * 60);
    const caffeineCurfew = `${String(caffHInt).padStart(2, '0')}:${String(caffM).padStart(2, '0')} hs`;

    // Cena óptima: 2.5 a 3.5 horas antes de dormir
    let dinStartH = (bH || 23) - 3.5;
    if (dinStartH < 0) dinStartH += 24;
    let dinEndH = (bH || 23) - 2.5;
    if (dinEndH < 0) dinEndH += 24;
    const dinnerOptimalWindow = `${String(Math.floor(dinStartH)).padStart(2, '0')}:30 - ${String(Math.floor(dinEndH)).padStart(2, '0')}:00 hs`;

    // Pantallas off: 60 min antes de acostarse
    let screenH = (bH || 23) - 1;
    if (screenH < 0) screenH += 24;
    const blueLightCurfew = `${String(screenH).padStart(2, '0')}:${String(bM || 0).padStart(2, '0')} hs`;

    // Ventana óptima para meterse a la cama
    let optBedH = (bH || 23);
    const optimalSleepWindow = `${String(optBedH).padStart(2, '0')}:00 - ${String(optBedH).padStart(2, '0')}:30 hs`;

    return {
      wakeTime,
      bedTime,
      morningSunlightWindow: `${sunStart} - ${sunEnd} hs`,
      caffeineCurfew,
      dinnerOptimalWindow,
      blueLightCurfew,
      optimalSleepWindow,
    };
  }

  /**
   * Estima la arquitectura del sueño (fases)
   */
  static estimateSleepStages(hours: number, quality: number) {
    const totalMinutes = hours * 60;
    
    // El sueño profundo aumenta con buena calidad y horarios regulares
    const deepRatio = quality >= 4 ? 0.22 : quality === 3 ? 0.17 : 0.12;
    // REM suele ser 20-24%
    const remRatio = quality >= 4 ? 0.23 : 0.19;
    // Despertares
    const awakeningsMinutes = quality <= 2 ? 35 : quality === 3 ? 20 : 10;
    
    const deepMinutes = Math.round(totalMinutes * deepRatio);
    const remMinutes = Math.round(totalMinutes * remRatio);
    const lightMinutes = Math.max(0, Math.round(totalMinutes - deepMinutes - remMinutes - awakeningsMinutes));

    return {
      deepMinutes,
      remMinutes,
      lightMinutes,
      awakeningsMinutes,
    };
  }

  /**
   * Genera diagnósticos y recomendaciones específicas por fase del ciclo
   */
  static getCyclePhaseSleepInsights(phase: CyclePhase, userName: string = 'Jaqui') {
    switch (phase) {
      case 'luteal':
        return {
          title: 'Impacto de la Fase Lútea en el Sueño',
          biologicalEffect: 'La progesterona eleva tu temperatura basal corporal entre 0.3°C y 0.5°C e incrementa el gasto calórico basal. Es completamente normal tener sueños más vívidos, microdespertares y sensación de calor nocturno.',
          temperatureAdvice: 'Baja 1 o 2 grados el termostato o usa sábanas ligeras y transpirables de algodón.',
          actionableTips: [
            'Toma 200-300 mg de magnesio bisglicinato 45 min antes de dormir para reducir la tensión premenstrual.',
            'Cena con carbohidratos lentos (camote, avena o quinoa) para sostener la serotonina y evitar despertares a las 3:00 am.',
            'Duerme con ropa fresca; el cuerpo necesita enfriar su núcleo térmico para entrar en fase REM profunda.',
          ],
        };
      case 'menstrual':
        return {
          title: 'Impacto de la Fase Menstrual en el Sueño',
          biologicalEffect: 'Tanto estrógenos como progesterona están en su punto más bajo. Las prostaglandinas uterinas pueden generar molestias pélvicas y la pérdida de hierro aumenta la fatiga diurna.',
          temperatureAdvice: 'Usa una manta acogedora o bolsa de agua tibia en la zona pélvica.',
          actionableTips: [
            'Aplica calor local en el bajo vientre 20 minutos antes de dormir para relajar la musculatura lisa.',
            'No te sientas culpable si hoy necesitas 8.5h o 9h: tu sistema inmune y endometrio están en regeneración activa.',
            'Infusión de manzanilla o jengibre caliente tras cenar para calmar espasmos musculares.',
          ],
        };
      case 'follicular':
        return {
          title: 'Impacto de la Fase Folicular en el Sueño',
          biologicalEffect: 'El estrógeno en ascenso potencia la arquitectura del sueño, incrementando la eficiencia del sueño profundo y la vivacidad mental al despertar.',
          temperatureAdvice: 'Temperatura ambiente templada y estándar (19°C).',
          actionableTips: [
            'Excelente fase para consolidar tu horario de acostarte y levantarte.',
            'Aprovecha la alta calidad del sueño profundo para afianzar hábitos de ejercicio temprano.',
            'La luz natural matutina anclará tu ritmo circadiano con máxima eficacia.',
          ],
        };
      case 'ovulatory':
        return {
          title: 'Impacto de la Fase Ovulatoria en el Sueño',
          biologicalEffect: 'Pico de estrógeno y aumento de testosterona. Tu energía diurna es máxima, requiriendo a veces un poco menos de tiempo en cama sin perder sensación de vitalidad.',
          temperatureAdvice: 'Habitación bien ventilada.',
          actionableTips: [
            'Realiza la respiración 4-7-8 si notas la mente hiperactiva por el pico de vitalidad.',
            'Cena ligera y evita acostarte con la pantalla encendida para conciliar el sueño con calma.',
            'Mantén tu hidratación con electrolitos ya que el metabolismo está acelerado.',
          ],
        };
    }
  }
}
