/**
 * CycleCare Cycle Engine
 * Cálculos matemáticos y biológicos para predicción menstrual, ventana fértil y fases ováricas.
 */

import { DayRecord, CyclePrediction, CyclePhase, HistoricalCycle, UserProfile, HomeExercise, PhaseScienceDetails } from '../types';

export class CycleEngine {
  /**
   * Determina si un día tuvo flujo menstrual activo (no solo manchado esporádico)
   */
  static isBleedingDay(flow?: DayRecord['flow']): boolean {
    return flow === 'light' || flow === 'medium' || flow === 'heavy';
  }

  /**
   * Encuentra los inicios de periodo a partir de los registros diarios.
   * Un inicio de periodo es el primer día de sangrado tras al menos 14 días sin sangrado continuo.
   */
  static detectPeriodStartDates(records: Record<string, DayRecord>): string[] {
    const dates = Object.keys(records).sort();
    const periodStarts: string[] = [];

    let lastBleedDate: Date | null = null;

    for (const dStr of dates) {
      const rec = records[dStr];
      if (this.isBleedingDay(rec.flow)) {
        const currentDate = new Date(dStr + 'T00:00:00');
        if (!lastBleedDate) {
          periodStarts.push(dStr);
          lastBleedDate = currentDate;
        } else {
          const diffDays = Math.round((currentDate.getTime() - lastBleedDate.getTime()) / (1000 * 60 * 60 * 24));
          // Si pasaron más de 12 días desde el último sangrado registrado, es un nuevo ciclo
          if (diffDays > 12) {
            periodStarts.push(dStr);
          }
          lastBleedDate = currentDate;
        }
      }
    }

    return periodStarts;
  }

  /**
   * Calcula la duración promedio del ciclo a partir de ciclos históricos y registros.
   */
  static calculateAverageCycleLength(
    records: Record<string, DayRecord>,
    profile: UserProfile,
    historicalCycles: HistoricalCycle[]
  ): number {
    const periodStarts = this.detectPeriodStartDates(records);
    const intervals: number[] = [];

    // Calcular diferencias entre periodos detectados
    for (let i = 1; i < periodStarts.length; i++) {
      const prev = new Date(periodStarts[i - 1] + 'T00:00:00');
      const curr = new Date(periodStarts[i] + 'T00:00:00');
      const days = Math.round((curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
      if (days >= 20 && days <= 60) {
        intervals.push(days);
      }
    }

    // Agregar ciclos históricos si los hay
    for (const hc of historicalCycles) {
      if (hc.lengthDays >= 20 && hc.lengthDays <= 60) {
        intervals.push(hc.lengthDays);
      }
    }

    if (intervals.length === 0) {
      return profile.averageCycleLength || 28;
    }

    const sum = intervals.reduce((a, b) => a + b, 0);
    return Math.round(sum / intervals.length);
  }

  /**
   * Genera la predicción completa del ciclo actual y próximo.
   */
  static getPrediction(
    records: Record<string, DayRecord>,
    profile: UserProfile,
    historicalCycles: HistoricalCycle[],
    targetDateStr?: string
  ): CyclePrediction {
    const realToday = new Date();
    realToday.setHours(0, 0, 0, 0);

    const today = targetDateStr ? new Date(targetDateStr + 'T00:00:00') : new Date(realToday);
    today.setHours(0, 0, 0, 0);

    const periodStarts = this.detectPeriodStartDates(records);
    const avgCycleLength = this.calculateAverageCycleLength(records, profile, historicalCycles);
    const avgPeriodLength = profile.averagePeriodLength || 5;
    const totalCyclesCount = historicalCycles.length;
    const hasSufficientCycles = totalCyclesCount >= 3;

    const formatDate = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    const targetDateFormatted = targetDateStr || formatDate(today);
    const targetDayRecord = records[targetDateFormatted];
    const isBleedingToday = !!(targetDayRecord?.flow && targetDayRecord.flow !== 'none');

    let currentBleedDay: number | undefined = undefined;
    let startedBleedDate: string | undefined = undefined;

    if (isBleedingToday) {
      let count = 1;
      const checkDate = new Date(today);
      checkDate.setDate(checkDate.getDate() - 1);
      while (true) {
        const dStr = formatDate(checkDate);
        const r = records[dStr];
        if (r?.flow && r.flow !== 'none') {
          count++;
          startedBleedDate = dStr;
          checkDate.setDate(checkDate.getDate() - 1);
        } else {
          break;
        }
      }
      currentBleedDay = count;
      if (!startedBleedDate) startedBleedDate = targetDateFormatted;
    }

    // Si la usuaria aún no registra ningún periodo (ni sangrados ni ciclos previos),
    // no inventamos fechas de ovulación, ventana fértil ni periodo predicho.
    if (periodStarts.length === 0) {
      return {
        nextPeriodDate: '',
        nextPeriodEndDate: '',
        ovulationDate: '',
        fertileWindowStart: '',
        fertileWindowEnd: '',
        cycleLength: avgCycleLength,
        periodDuration: avgPeriodLength,
        currentPhase: isBleedingToday ? 'menstrual' : 'follicular',
        cycleDay: 0,
        hasCycleData: false,
        totalCyclesCount,
        hasSufficientCycles,
        bleedingStatus: {
          isBleeding: isBleedingToday,
          dayNumber: currentBleedDay,
          currentIntensity: targetDayRecord?.flow,
          averageIntensity:
            targetDayRecord?.flow === 'heavy'
              ? 'Abundante'
              : targetDayRecord?.flow === 'medium'
              ? 'Media'
              : targetDayRecord?.flow === 'light'
              ? 'Ligera'
              : targetDayRecord?.flow === 'spotting'
              ? 'Manchado'
              : undefined,
          startedDate: startedBleedDate,
        },
      };
    }

    // Obtener la fecha del último periodo iniciado real
    const lastStr = periodStarts[periodStarts.length - 1];
    const lastPeriodStart = new Date(lastStr + 'T00:00:00');

    // Proyectar hacia adelante respecto al día actual real si el último periodo fue hace mucho
    const daysSinceLastReal = Math.round((realToday.getTime() - lastPeriodStart.getTime()) / (1000 * 60 * 60 * 24));
    let currentCycleStart = new Date(lastPeriodStart);

    if (daysSinceLastReal > avgCycleLength * 1.8) {
      while (Math.round((realToday.getTime() - currentCycleStart.getTime()) / (1000 * 60 * 60 * 24)) > avgCycleLength) {
        currentCycleStart.setDate(currentCycleStart.getDate() + avgCycleLength);
      }
    }

    const currentCycleDay = Math.max(1, Math.round((today.getTime() - currentCycleStart.getTime()) / (1000 * 60 * 60 * 24)) + 1);

    // Próximo periodo
    const nextPeriodStart = new Date(currentCycleStart);
    nextPeriodStart.setDate(currentCycleStart.getDate() + avgCycleLength);

    const nextPeriodEnd = new Date(nextPeriodStart);
    nextPeriodEnd.setDate(nextPeriodStart.getDate() + avgPeriodLength - 1);

    // Ovulación: ocurre típicamente ~14 días antes del siguiente periodo (fase lútea estándar)
    const ovulationDate = new Date(nextPeriodStart);
    ovulationDate.setDate(nextPeriodStart.getDate() - 14);

    // Ventana fértil: 5 días antes de la ovulación hasta 1 día después
    const fertileStart = new Date(ovulationDate);
    fertileStart.setDate(ovulationDate.getDate() - 5);

    const fertileEnd = new Date(ovulationDate);
    fertileEnd.setDate(ovulationDate.getDate() + 1);

    // Determinar fase del día consultado dentro del ciclo
    let currentPhase: CyclePhase = 'follicular';
    if (currentCycleDay <= avgPeriodLength) {
      currentPhase = 'menstrual';
    } else if (today >= fertileStart && today <= fertileEnd) {
      currentPhase = 'ovulatory';
    } else if (today < fertileStart) {
      currentPhase = 'follicular';
    } else {
      currentPhase = 'luteal';
    }

    return {
      nextPeriodDate: formatDate(nextPeriodStart),
      nextPeriodEndDate: formatDate(nextPeriodEnd),
      ovulationDate: formatDate(ovulationDate),
      fertileWindowStart: formatDate(fertileStart),
      fertileWindowEnd: formatDate(fertileEnd),
      cycleLength: avgCycleLength,
      periodDuration: avgPeriodLength,
      currentPhase,
      cycleDay: currentCycleDay,
      hasCycleData: true,
      totalCyclesCount,
      hasSufficientCycles,
      bleedingStatus: {
        isBleeding: isBleedingToday,
        dayNumber: currentBleedDay,
        currentIntensity: targetDayRecord?.flow,
        averageIntensity: targetDayRecord?.flow === 'heavy' ? 'Abundante' : targetDayRecord?.flow === 'medium' ? 'Media' : targetDayRecord?.flow === 'light' ? 'Ligera' : targetDayRecord?.flow === 'spotting' ? 'Manchado' : undefined,
        startedDate: startedBleedDate,
      },
    };
  }

  /**
   * Información biológica y de estilo de vida para cada fase
   * Si el perfil tiene un análisis inteligente de gustos por IA, adapta la nutrición,
   * el metabolismo y el ejercicio a las preferencias reales de la usuaria.
   */
  static getPhaseDetails(phase: CyclePhase, profile?: UserProfile): {
    title: string;
    hormones: string;
    energy: string;
    nutrition: string;
    exercise: string;
    metabolism: string;
    badgeColor: string;
    homeExercises: HomeExercise[];
    scienceDetails: PhaseScienceDetails;
    aiAdapted?: boolean;
    sweetOrCravingTip?: string;
  } {
    let details: {
      title: string;
      hormones: string;
      energy: string;
      nutrition: string;
      exercise: string;
      metabolism: string;
      badgeColor: string;
      homeExercises: HomeExercise[];
      scienceDetails: PhaseScienceDetails;
      aiAdapted?: boolean;
      sweetOrCravingTip?: string;
    };

    const clinicalSources = [
      'FIGO (Federación Internacional de Ginecología y Obstetricia): parámetros clínicos del ciclo menstrual normal (24–38 días).',
      'ACOG (Colegio Estadounidense de Obstetras y Ginecólogos): fisiología del eje hipotálamo–hipófisis–ovario y fase lútea estándar.',
      'Endocrinología reproductiva clínica: relación de estrógenos, progesterona e insulina con el gasto energético y el glucógeno muscular.',
    ];

    switch (phase) {
      case 'menstrual':
        details = {
          title: 'Fase Menstrual',
          hormones: 'Estrógenos y progesterona descienden al mínimo para renovar el endometrio; la FSH empieza a despertar suavemente para el nuevo ciclo.',
          energy: 'Introspectiva y sensible; tu cuerpo gasta energía interna en la renovación uterina y agradece movimiento suave, calor y descanso.',
          nutrition: 'Alimentos ricos en hierro (espinacas, lentejas, carnes magras), vitamina C para absorberlo mejor y caldos tibios con jengibre.',
          exercise: 'Plan de 7 días sin impacto (14 rutinas · 2 por día): descompresión pélvica, activación suave de glúteos, abdomen profundo y suelo pélvico sin fatiga.',
          metabolism: 'Sensibilidad a la insulina favorable. Tu cuerpo aprovecha bien comidas calientes con carbohidratos complejos y fibra.',
          badgeColor: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
          scienceDetails: {
            phaseOverview: 'Cuando no hay embarazo, bajan el estrógeno y la progesterona. Eso avisa al útero que libere su revestimiento (el endometrio) y al cerebro (hipófisis) que vuelva a encender la señal FSH para preparar el siguiente óvulo.',
            hormoneProfiles: [
              {
                acronym: 'FSH',
                name: 'FSH · Hormona Folículo Estimulante',
                origin: 'Se produce en la hipófisis (pequeña glándula en la base del cerebro).',
                whatItIs: 'Es la "mensajera de arranque": viaja por la sangre hacia tus ovarios para despertar y hacer crecer los folículos (las bolsitas que guardan tus óvulos).',
                phaseLevel: 'Subida inicial suave',
                trend: 'rising',
                effectToday: 'Hacia los días 3 a 5 empieza a reactivar tu claridad mental conforme termina el sangrado.',
              },
              {
                acronym: 'E2',
                name: 'Estrógenos (Estradiol)',
                origin: 'Se producen principalmente en los ovarios.',
                whatItIs: 'La hormona de la vitalidad, la piel luminosa, el ánimo arriba y la protección muscular y ósea.',
                phaseLevel: 'En su punto más bajo',
                trend: 'low',
                effectToday: 'Explica por qué buscas más calma, abrigarte o estar en casa durante los primeros días.',
              },
              {
                acronym: 'P4',
                name: 'Progesterona',
                origin: 'La produce el cuerpo lúteo del ovario después de ovular.',
                whatItIs: 'La hormona "calmante y térmica" que prepara el útero en la segunda mitad del ciclo.',
                phaseLevel: 'Nivel mínimo basal',
                trend: 'low',
                effectToday: 'Al bajar, se desinflama la retención de líquidos premenstrual y baja ligeramente tu temperatura basal.',
              },
              {
                acronym: 'PG',
                name: 'Prostaglandinas (Señal uterina)',
                origin: 'Se liberan localmente en el tejido del endometrio (útero).',
                whatItIs: 'Sustancias que ayudan al útero a contraerse suave para expulsar el tejido menstrual.',
                phaseLevel: 'Activas en días 1–2',
                trend: 'peak',
                effectToday: 'Si están altas provocan cólicos; el calor local, magnesio y movilidad pélvica las reducen rápido.',
              },
            ],
            clinicalSources,
          },
          homeExercises: [
            {
              id: 'm1_balasana',
              dayNumber: 1,
              focusMuscles: 'Suelo pélvico y lumbar',
              name: 'Postura del Niño (Balasana) con Cojín',
              targetArea: 'Suelo pélvico, caderas y descompresión lumbar',
              durationOrReps: '5 minutos continuos',
              equipment: 'Tapete o cama + 1 almohada',
              whyForPhase: 'Disminuye la presión pélvica y relaja los espasmos uterinos en el primer día de flujo.',
              explanation: 'Arrodíllate sobre una manta o tapete, junta los pulgares de los pies y abre las rodillas al ancho de tus caderas. Coloca un cojín frente a ti, inclina el torso hacia adelante apoyando pecho y frente sobre el cojín, y estira los brazos relajados al frente respirando hacia el vientre.',
              tips: 'Respira por la nariz y suelta la mandíbula; relajar la cara ayuda directamente a destensar el suelo pélvico.',
              visualPose: {
                startPose: 'Arrodillada en tapete o cama, rodillas abiertas al ancho de caderas y pies juntos detrás.',
                actionPose: 'Descansa pecho y frente sobre un cojín firme, con glúteos hacia los talones y brazos largos adelante.',
                breathing: '🌬️ Inhala inflando suave el bajo vientre (4 seg) ➔ 💨 Exhala largo soltando tensión (6 seg).',
                keyCheckpoints: [
                  'Glúteos relajados cerca de los talones',
                  'Frente apoyada sin tensión en cuello ni hombros',
                  'Respiración abdominal profunda sin forzar'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=postura+del+nino+con+cojin+balasana+para+colicos'
            },
            {
              id: 'm1_diaphragmatic_breath',
              dayNumber: 1,
              focusMuscles: 'Vientre bajo y diafragma',
              name: 'Respiración Pélvica Diafragmática Acostada',
              targetArea: 'Relajación uterina, diafragma y abdomen bajo',
              durationOrReps: '4 minutos (10 respiraciones lentas)',
              equipment: 'Cama o tapete',
              whyForPhase: 'Calma el sistema nervioso parasimpático y reduce la señal de dolor menstrual.',
              explanation: 'Acostada boca arriba con rodillas dobladas y pies apoyados, coloca una mano en el pecho y otra en el bajo vientre. Inhala 4 segundos sintiendo subir solo la mano del vientre; exhala suave en 6 segundos desinflando sin apretar.',
              tips: 'Si tienes bolsa de agua tibia o compresa térmica, colócala sobre tu vientre mientras respiras.',
              visualPose: {
                startPose: 'Boca arriba con rodillas flexionadas al ancho de caderas y hombros sueltos.',
                actionPose: 'Inhala expandiendo abdomen hacia tus manos; exhala lento vaciando tensión pélvica.',
                breathing: '🌬️ Inhala 4 seg hacia el vientre ➔ 💨 Exhala largo 6 seg por boca suave.',
                keyCheckpoints: [
                  'Pecho y hombros inmóviles y relajados',
                  'Mandíbula suelta sin apretar dientes',
                  'Ritmo pausado sin marearte'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=respiracion+diafragmatica+suelo+pelvico+colicos'
            },
            {
              id: 'm2_cat_cow',
              dayNumber: 2,
              focusMuscles: 'Espalda, pelvis y abdomen',
              name: 'Gato - Vaca en Cuatro Puntos',
              targetArea: 'Columna, abdomen bajo y flujo sanguíneo pélvico',
              durationOrReps: '2 series de 10 movimientos lentos',
              equipment: 'Tapete o alfombra',
              whyForPhase: 'Lubrica la espalda baja y mejora la circulación en la pelvis para calmar la pesadez.',
              explanation: 'Apoya manos bajo los hombros y rodillas bajo las caderas. Al inhalar, baja suavemente el ombligo abriendo el pecho al frente. Al exhalar, empuja el suelo redondeando toda la espalda hacia el techo y metiendo suave el abdomen.',
              tips: 'Guía el movimiento desde la pelvis, lento y sin tirones en el cuello.',
              visualPose: {
                startPose: 'Cuatro apoyos en el suelo: palmas bajo hombros y rodillas alineadas debajo de las caderas.',
                actionPose: 'Vaca: ombligo baja suave y pecho abre. Gato: empuja el piso arqueando columna arriba.',
                breathing: '🌬️ Inhala al bajar el ombligo ➔ 💨 Exhala al redondear la espalda.',
                keyCheckpoints: [
                  'Brazos firmes sin bloquear los codos',
                  'Pelvis inicia cada repetición',
                  'Cuello largo siguiendo la columna'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=gato+vaca+yoga+suave+colicos+menstruales'
            },
            {
              id: 'm2_knee_to_chest',
              dayNumber: 2,
              focusMuscles: 'Lumbar y caderas suaves',
              name: 'Rodillas al Pecho con Balanceo Lumbar (Apanasana)',
              targetArea: 'Zona lumbar, sacro y glúteos relajados',
              durationOrReps: '3 minutos con balanceo suave',
              equipment: 'Tapete o cama firme',
              whyForPhase: 'Masajea naturalmente la espalda baja y descomprime el sacro durante el periodo.',
              explanation: 'Boca arriba, lleva ambas rodillas dobladas hacia el pecho y abrázalas por las espinillas o detrás de los muslos. Haz círculos pequeños y un balanceo de lado a lado respirando profundo.',
              tips: 'Mantén la nuca y la parte trasera de los hombros apoyadas en el suelo todo el tiempo.',
              visualPose: {
                startPose: 'Acostada boca arriba, piernas dobladas hacia el abdomen y manos abrazando rodillas.',
                actionPose: 'Mece suavemente las caderas de izquierda a derecha masajeando la espalda baja.',
                breathing: '🌬️ Inhala aflojando abrazo ➔ 💨 Exhala acercando suave las rodillas al pecho.',
                keyCheckpoints: [
                  'Hombros pegados al tapete sin encogerlos',
                  'Balanceo lento y pequeño',
                  'Sacro relajado sobre el piso'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=rodillas+al+pecho+apanasana+dolor+lumbar+menstruacion'
            },
            {
              id: 'm3_viparita',
              dayNumber: 3,
              focusMuscles: 'Piernas descansadas y circulación',
              name: 'Piernas Elevadas contra la Pared',
              targetArea: 'Drenaje linfático de piernas, tobillos y pelvis',
              durationOrReps: '8 minutos antes de dormir',
              equipment: 'Una pared despejada y cojín',
              whyForPhase: 'Alivia piernas pesadas, reduce retención de líquidos y calma el sistema nervioso.',
              explanation: 'Siéntate de costado junto a la pared, gira recostando la espalda en el piso y sube ambas piernas apoyando talones en la pared en ángulo de 90°. Coloca las manos sobre el abdomen bajo o brazos abiertos.',
              tips: 'Si sientes tirantez detrás de las rodillas, separa un poco más los glúteos de la pared.',
              visualPose: {
                startPose: 'Sentada lateralmente pegada a una pared libre para girar con suavidad.',
                actionPose: 'Espalda apoyada en el suelo y piernas verticales descansando contra la pared a 90°.',
                breathing: '🌬️ Inhala profundo por nariz ➔ 💨 Exhala largo bajando los hombros al tapete.',
                keyCheckpoints: [
                  'Cojín fino bajo el sacro si da más comodidad',
                  'Hombros sueltos lejos de las orejas',
                  'Piernas sin tensión muscular'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=piernas+en+la+pared+viparita+karani+alivio'
            },
            {
              id: 'm3_ankle_pumps',
              dayNumber: 3,
              focusMuscles: 'Tobillos, pantorrillas y retorno venoso',
              name: 'Círculos y Bombeo de Tobillos en Pared',
              targetArea: 'Pantorrillas, tobillos y circulación de piernas',
              durationOrReps: '2 series de 12 círculos por pie',
              equipment: 'Una pared libre',
              whyForPhase: 'Evita hinchazón de pies y pesadez en pantorrillas usando contracción suave de gemelos.',
              explanation: 'Aprovechando la postura de piernas arriba contra la pared, despega un poco los talones y apunta los dedos hacia el techo y luego hacia ti (flex y punta) 10 veces, seguido de 10 círculos amplios hacia cada lado.',
              tips: 'Mantén los muslos relajados; el movimiento viene solo de los tobillos.',
              visualPose: {
                startPose: 'Piernas arriba en pared, talones ligeramente libres para mover los pies.',
                actionPose: 'Alterna punta y talón lento y dibuja círculos completos con ambos tobillos.',
                breathing: '🌬️ Inhala en punta ➔ 💨 Exhala trayendo dedos hacia ti.',
                keyCheckpoints: [
                  'Movimiento amplio sin prisa',
                  'Cintura relajada en el tapete',
                  'Alternar dirección de círculos'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=ejercicios+tobillos+piernas+hinchadas+circulacion'
            },
            {
              id: 'm4_pelvic_tilt',
              dayNumber: 4,
              focusMuscles: 'Abdomen profundo y cintura',
              name: 'Basculación Pélvica con Respiración de Cintura',
              targetArea: 'Abdomen transverso, cintura baja y suelo pélvico',
              durationOrReps: '3 series de 12 repeticiones lentas',
              equipment: 'Sin equipo (tapete o cama firme)',
              whyForPhase: 'Despierta la faja abdominal profunda sin presión ni cólicos mientras sube tu energía del día 4.',
              explanation: 'Acostada boca arriba con rodillas dobladas y pies en el piso. Al exhalar, lleva el ombligo suave hacia la columna pegando la espalda baja al suelo y elevando apenas el pubis un par de centímetros. Al inhalar, vuelve a tu curvatura neutra.',
              tips: 'No levantes los glúteos del piso: el movimiento es corto, interno y concentrado en el abdomen bajo.',
              visualPose: {
                startPose: 'Boca arriba, rodillas dobladas al ancho de cadera, pies firmes en el piso y manos en abdomen bajo.',
                actionPose: 'Exhala pegando la zona lumbar al tapete y activando la cintura hacia adentro sin despegar glúteos.',
                breathing: '🌬️ Inhala relajando pelvis ➔ 💨 Exhala activando ombligo hacia la columna.',
                keyCheckpoints: [
                  'Espalda baja toca suavemente el suelo en cada exhalación',
                  'Costillas relajadas sin contener el aire',
                  'Glúteos en contacto continuo con el piso'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=basculacion+pelvica+abdomen+transverso+suelo+pelvico'
            },
            {
              id: 'm4_dead_bug_soft',
              dayNumber: 4,
              focusMuscles: 'Core profundo sin inflamación',
              name: 'Toque Suave de Talón Alternado (Dead Bug Suave)',
              targetArea: 'Abdomen bajo y estabilidad pélvica',
              durationOrReps: '2 series de 10 toques alternados',
              equipment: 'Tapete o alfombra',
              whyForPhase: 'Tonifica el abdomen bajo protegiendo el útero porque evita encoger el cuello o comprimir el vientre.',
              explanation: 'Boca arriba con rodillas dobladas a 90° en el aire (posición de mesa) y espalda baja pegada al piso. Exhala bajando lentamente el talón derecho a rozar el suelo y vuelve arriba; alterna con el izquierdo.',
              tips: 'Si notas que tu espalda baja se arquea del suelo, baja el talón solo hasta la mitad del recorrido.',
              visualPose: {
                startPose: 'Boca arriba, piernas dobladas en mesa a 90° y brazos descansando a los lados.',
                actionPose: 'Baja alternadamente un talón al tapete manteniendo el ángulo de 90° en la rodilla.',
                breathing: '🌬️ Inhala con ambas rodillas arriba ➔ 💨 Exhala al bajar un talón lento.',
                keyCheckpoints: [
                  'Espalda lumbar adherida al tapete',
                  'Ángulo fijo de 90° en la rodilla',
                  'Sin tensión en el cuello'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=dead+bug+modificado+principiantes+abdomen+profundo'
            },
            {
              id: 'm5_butterfly_stretch',
              dayNumber: 5,
              focusMuscles: 'Aductores y apertura de cadera',
              name: 'Mariposa Acostada (Apertura de Entre-pierna)',
              targetArea: 'Aductores (cara interna del muslo), cadera y ingle',
              durationOrReps: '3 series de 60 segundos con descanso',
              equipment: 'Tapete + 2 cojines opcionales',
              whyForPhase: 'Libera la tensión acumulada en la cara interna de los muslos y caderas al final del periodo.',
              explanation: 'Acostada boca arriba, junta las plantas de tus pies y deja que ambas rodillas caigan suavemente hacia los lados formando un rombo con tus piernas. Si quieres tonificar suave, al final presiona rodillas entre sí 5 segundos y suelta.',
              tips: 'Pon un cojín debajo de cada muslo si sientes demasiado estiramiento en la ingle.',
              visualPose: {
                startPose: 'Boca arriba con plantas de los pies juntas cerca de la pelvis.',
                actionPose: 'Rodillas abiertas suavemente a los costados formando un diamante; manos sobre caderas o vientre.',
                breathing: '🌬️ Inhala expandiendo caderas ➔ 💨 Exhala dejando caer el peso de los muslos.',
                keyCheckpoints: [
                  'Plantas de los pies enfrentadas cómodamente',
                  'Sin dolor punzante en rodillas',
                  'Hombros completamente apoyados'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=mariposa+acostada+apertura+de+cadera+supta+baddha+konasana'
            },
            {
              id: 'm5_seated_straddle',
              dayNumber: 5,
              focusMuscles: 'Entre-pierna e isquiotibiales',
              name: 'Estiramiento Sentada en "V" Suave',
              targetArea: 'Aductores, parte trasera de piernas y espalda',
              durationOrReps: '2 minutos de respiración pausada',
              equipment: 'Tapete o cojín bajo glúteos',
              whyForPhase: 'Estira suavemente toda la cadena posterior y entre-pierna devolviendo ligereza al cuerpo.',
              explanation: 'Sentada sobre un cojín delgado con las piernas abiertas en una "V" cómoda (sin forzar). Alarga la espalda hacia arriba y camina las manos apenas unos centímetros al frente hasta sentir un estiramiento amable en los muslos internos.',
              tips: 'Dobla un poquito las rodillas si sientes tirantez detrás de ellas.',
              visualPose: {
                startPose: 'Sentada erguida sobre tapete o cojín, piernas abiertas cómodas en V.',
                actionPose: 'Inclina pecho recto ligeramente adelante apoyando manos suaves al centro.',
                breathing: '🌬️ Inhala alargando columna ➔ 💨 Exhala caminando dedos un milímetro más.',
                keyCheckpoints: [
                  'Espalda larga sin jorobarse',
                  'Dedos de los pies apuntando arriba',
                  'Estiramiento amable, nunca dolor'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=estiramiento+sentada+en+v+aductores+suave'
            },
            {
              id: 'm6_glute_squeeze',
              dayNumber: 6,
              focusMuscles: 'Glúteos sin impacto',
              name: 'Activación Suave de Glúteos con Cojín entre Rodillas',
              targetArea: 'Glúteo mayor, aductores y suelo pélvico',
              durationOrReps: '3 series de 15 contracciones de 3 seg',
              equipment: '1 almohada o toalla doblada',
              whyForPhase: 'Reactiva los glúteos y la parte interna del muslo sin desgaste cardiovascular.',
              explanation: 'Acostada boca arriba o de lado con rodillas flexionadas, coloca un cojín entre las rodillas. Aprieta suavemente el cojín mientras contraes ambos glúteos durante 3 segundos y exhalas; suelta 2 segundos y repite.',
              tips: 'Acompaña cada presión con la exhalación para conectar aductores, glúteos y abdomen bajo.',
              visualPose: {
                startPose: 'Boca arriba, rodillas flexionadas con una almohada o toalla sujetada entre ellas.',
                actionPose: 'Presiona el cojín hacia adentro y contrae glúteos 3 segundos con pelvis neutra sin despegar fuerte la cadera.',
                breathing: '🌬️ Inhala relajada ➔ 💨 Exhala presionando cojín y activando glúteos 3 seg.',
                keyCheckpoints: [
                  'Presión simétrica de ambas piernas sobre el cojín',
                  'Cuello y hombros totalmente relajados',
                  'Contracción limpia de glúteos sin tensar pantorrillas'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=ejercicios+suaves+gluteos+y+aductores+con+almohada'
            },
            {
              id: 'm6_clam_soft',
              dayNumber: 6,
              focusMuscles: 'Cadera lateral y glúteo medio suave',
              name: 'Almeja Lenta de Lado (Versión Suave)',
              targetArea: 'Glúteo medio y movilidad de cadera',
              durationOrReps: '2 series de 12 aperturas lentas por lado',
              equipment: 'Tapete o cama firme',
              whyForPhase: 'Despierta la estabilidad lateral de la cadera al salir del sangrado sin subir pulsaciones.',
              explanation: 'Recostada de costado con rodillas dobladas cómodamente y pies juntos. Sin mover la cintura, eleva unos centímetros la rodilla superior exhalando y baja en 2 segundos.',
              tips: 'Apoya la cabeza sobre una almohada doblada para relajar por completo el cuello.',
              visualPose: {
                startPose: 'De costado sobre el tapete, talones juntos y rodillas flexionadas al frente.',
                actionPose: 'Eleva con suavidad la rodilla superior manteniendo pelvis perpendicular al suelo.',
                breathing: '🌬️ Inhala abajo ➔ 💨 Exhala abriendo la rodilla lateralmente.',
                keyCheckpoints: [
                  'Cadera firme sin caer hacia atrás',
                  'Talones siempre en contacto',
                  'Ritmo pausado'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=almeja+lateral+gluteo+medio+principiantes'
            },
            {
              id: 'm7_scapular_wall',
              dayNumber: 7,
              focusMuscles: 'Espalda alta, postura y brazos',
              name: 'Ángeles en la Pared para Postura y Brazos',
              targetArea: 'Espalda alta, hombros, pectoral y brazos estilizados',
              durationOrReps: '3 series de 10 deslizamientos lentos',
              equipment: 'Una pared lisa',
              whyForPhase: 'Corrige la postura encorvada de los días de cansancio y prepara el tren superior para la semana folicular.',
              explanation: 'Apoya talones un paso adelante de la pared y pega glúteos, espalda media y nuca contra ella. Coloca brazos en forma de "W" con codos y dorso de manos pegados a la pared. Desliza los brazos hacia arriba en "Y" sin despegar costillas ni codos y vuelve lento.',
              tips: 'Mantén el abdomen ligeramente activo para que la espalda baja no se despegue de la pared.',
              visualPose: {
                startPose: 'De pie con espalda, cabeza y brazos en posición de "W" apoyados contra la pared.',
                actionPose: 'Desliza antebrazos y manos arriba formando una "V/Y" manteniendo codos cerca de la pared.',
                breathing: '🌬️ Inhala en "W" ➔ 💨 Exhala subiendo brazos sin despegar la cintura.',
                keyCheckpoints: [
                  'Costillas cerradas y abdomen suave adentro',
                  'Hombros lejos de las orejas al subir brazos',
                  'Movimiento lento de 3 segundos al subir y bajar'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=angeles+en+la+pared+postura+espalda+alta+hombros'
            },
            {
              id: 'm7_wall_push_soft',
              dayNumber: 7,
              focusMuscles: 'Brazos y pecho suaves',
              name: 'Flexiones Suaves en Pared para Activar Brazos',
              targetArea: 'Brazos, pecho y hombros sin carga excesiva',
              durationOrReps: '2 series de 10 repeticiones controladas',
              equipment: 'Una pared lisa',
              whyForPhase: 'Reactiva la fuerza del tren superior al final de tu semana menstrual sin cansar las articulaciones.',
              explanation: 'Párate frente a una pared a un brazo de distancia, apoya palmas a la altura del pecho. Dobla codos hacia abajo en diagonal acercando el pecho hacia la pared en 2 segundos y empuja firme para volver.',
              tips: 'Cuanto más cerca pongas los pies de la pared, más suave y fácil será; aleja un poco para más reto.',
              visualPose: {
                startPose: 'De pie frente a la pared, palmas firmes al nivel del pecho y cuerpo recto.',
                actionPose: 'Flexiona codos controlando el peso hacia la pared y empuja extendiendo brazos.',
                breathing: '🌬️ Inhala al acercarte a la pared ➔ 💨 Exhala al empujar de vuelta.',
                keyCheckpoints: [
                  'Talones apoyados todo el tiempo',
                  'Abdomen firme sin hundir cintura',
                  'Hombros bajos lejos de orejas'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=flexiones+en+la+pared+wall+pushups+principiantes'
            },
          ],
        };
        break;
      case 'follicular':
        details = {
          title: 'Fase Folicular',
          hormones: 'La FSH madura los folículos del ovario mientras los estrógenos (estradiol) suben día con día elevando tu energía y recuperación.',
          energy: 'Creciente, enfocada y con gran disposición física; es tu mejor etapa para tonificar glúteos, piernas y abdomen.',
          nutrition: 'Proteínas de calidad (huevo, pollo, pescado, legumbres), vegetales frescos, grasas buenas y semillas de lino o calabaza.',
          exercise: 'Plan de 7 días de fuerza y moldeado en casa (14 rutinas · 2 por día): glúteos, cuádriceps, entre-pierna, cintura y brazos sin pesas pesadas.',
          metabolism: 'Sensibilidad a la insulina muy alta. Tus músculos captan glucosa fácilmente para construir tono y firmeza.',
          badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
          scienceDetails: {
            phaseOverview: 'Tu cerebro envía FSH para que crezca un folículo dominante en el ovario. Al crecer, ese folículo fabrica cada vez más estrógenos, regenerando el útero y llenando tu cuerpo de energía, mejor recuperación muscular y claridad.',
            hormoneProfiles: [
              {
                acronym: 'FSH',
                name: 'FSH · Hormona Folículo Estimulante',
                origin: 'Se produce en la hipófisis (cerebro).',
                whatItIs: 'Es la señal que estimula a los ovarios para que madure el óvulo de este ciclo dentro de un folículo saludable.',
                phaseLevel: 'Activa y cumpliendo su función',
                trend: 'steady',
                effectToday: 'Permite que suban tus propios estrógenos de manera equilibrada.',
              },
              {
                acronym: 'E2',
                name: 'Estrógenos (Estradiol)',
                origin: 'Los fabrica el folículo en crecimiento dentro del ovario.',
                whatItIs: 'Tu hormona anabólica y del bienestar: mejora la fuerza, la firmeza muscular, la memoria y la respuesta a la insulina.',
                phaseLevel: 'En claro ascenso',
                trend: 'rising',
                effectToday: 'Te sientes más ágil, toleras mejor rutinas de glúteo y pierna y retienes menos líquidos.',
              },
              {
                acronym: 'INS',
                name: 'Sensibilidad a la Insulina',
                origin: 'La insulina viene del páncreas y actúa en tus músculos.',
                whatItIs: 'Es la facilidad con la que tus músculos abren sus compuertas para usar la glucosa como energía sin acumularla de más.',
                phaseLevel: 'Óptima / Alta',
                trend: 'peak',
                effectToday: 'El ejercicio de fuerza en esta semana aprovecha al máximo lo que comes.',
              },
              {
                acronym: 'P4',
                name: 'Progesterona',
                origin: 'Aún no se produce en cantidad alta (espera la ovulación).',
                whatItIs: 'Hormona de la segunda mitad del ciclo.',
                phaseLevel: 'Baja / Basal',
                trend: 'low',
                effectToday: 'Menos somnolencia y digestión más ligera que en la etapa premenstrual.',
              },
            ],
            clinicalSources,
          },
          homeExercises: [
            {
              id: 'f1_chair_squats',
              dayNumber: 1,
              focusMuscles: 'Cuádriceps y glúteo mayor',
              name: 'Sentadillas Guiadas con Silla (Box Squats)',
              targetArea: 'Cuádriceps, glúteo mayor y piernas firmes',
              durationOrReps: '4 series de 12 repeticiones',
              equipment: 'Una silla firme',
              whyForPhase: 'Los estrógenos en ascenso potencian el tono en piernas y glúteos sin fatiga excesiva.',
              explanation: 'Párate frente a una silla con pies al ancho de hombros. Lleva brazos al frente, empuja la cadera atrás y baja controlado hasta rozar el asiento 1 segundo (sin dejarte caer) y sube empujando con talones apretando glúteos.',
              tips: 'Cuida que las rodillas sigan la línea de las puntas de tus pies y no se cierren hacia adentro.',
              visualPose: {
                startPose: 'De pie frente al asiento de una silla firme, pies al ancho de hombros y brazos al frente.',
                actionPose: 'Cadera atrás hasta rozar la silla 1 seg; sube firme empujando desde los talones.',
                breathing: '🌬️ Inhala al bajar hacia la silla ➔ 💨 Exhala al subir contrayendo glúteos.',
                keyCheckpoints: [
                  'Rodillas alineadas con los dedos del pie',
                  'Pecho erguido mirando al frente',
                  'Talones apoyados todo el tiempo'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=box+squats+con+silla+tecnica+correcta'
            },
            {
              id: 'f1_glute_kickback_stand',
              dayNumber: 1,
              focusMuscles: 'Glúteo mayor de pie',
              name: 'Patada Trasera de Glúteo Apoyada en Silla',
              targetArea: 'Glúteo mayor y firmeza posterior del muslo',
              durationOrReps: '3 series de 15 patadas por pierna',
              equipment: 'Respaldo de una silla',
              whyForPhase: 'Complementa la sentadilla aislando el glúteo sin cansar las rodillas.',
              explanation: 'Párate detrás del respaldo de una silla sujetándolo suave. Con el abdomen firme, extiende una pierna recta hacia atrás unos 35° apretando el glúteo arriba 1 segundo sin arquear la cintura.',
              tips: 'El torso se queda quieto y recto; solo se mueve la pierna desde la cadera.',
              visualPose: {
                startPose: 'De pie tras respaldo de silla, torso largo y abdomen activado.',
                actionPose: 'Extiende pierna recta hacia atrás apretando el glúteo 1 seg arriba.',
                breathing: '🌬️ Inhala con pie abajo ➔ 💨 Exhala al extender atrás.',
                keyCheckpoints: [
                  'Cintura quieta sin arquear la espalda',
                  'Pierna extendida sin doblar rodilla',
                  'Pausa de 1 seg apretando glúteo'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=patada+trasera+de+gluteo+de+pie+en+silla'
            },
            {
              id: 'f2_incline_pushups',
              dayNumber: 2,
              focusMuscles: 'Brazos, pecho y abdomen',
              name: 'Flexiones Inclinadas en Mesa o Pared',
              targetArea: 'Brazos, pecho, hombros y faja abdominal',
              durationOrReps: '3 series de 10 a 12 repeticiones',
              equipment: 'Mesa estable o pared firme',
              whyForPhase: 'Tonifica brazos y tren superior de manera progresiva sin lastimar muñecas ni lumbar.',
              explanation: 'Apoya las manos al borde de una mesa firme más anchas que los hombros. Da dos pasos atrás formando una línea recta de talones a cabeza. Baja el pecho doblando codos a 45° hacia atrás y empuja fuerte para subir.',
              tips: 'Aprieta abdomen y glúteos para que la cintura no se hunda durante la bajada.',
              visualPose: {
                startPose: 'Manos firmes sobre mesa estable, cuerpo inclinado en tabla recta.',
                actionPose: 'Dobla codos a 45° acercando el pecho al borde; empuja extendiendo brazos.',
                breathing: '🌬️ Inhala al bajar el pecho ➔ 💨 Exhala al empujar arriba.',
                keyCheckpoints: [
                  'Línea recta de tobillos a cabeza',
                  'Codos a 45° (no abiertos hacia las orejas)',
                  'Cuello neutro'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=flexiones+inclinadas+en+mesa+o+pared+mujeres'
            },
            {
              id: 'f2_plank_shoulder_hold',
              dayNumber: 2,
              focusMuscles: 'Abdomen plano, hombros y brazos',
              name: 'Plancha Alta Firme en Tapete',
              targetArea: 'Core completo, hombros y espalda estable',
              durationOrReps: '3 rondas de 25 a 35 segundos',
              equipment: 'Tapete o alfombra',
              whyForPhase: 'Aprovecha la fuerza creciente folicular para fortalecer el centro del cuerpo sin impactos.',
              explanation: 'Manos apoyadas justo debajo de hombros y piernas extendidas atrás (o con rodillas apoyadas si estás iniciando). Empuja el suelo separando escápulas, mete el ombligo y sostén la línea recta.',
              tips: 'Si sientes molestia en la espalda baja, sube un centímetro la cadera y aprieta los glúteos.',
              visualPose: {
                startPose: 'Apoyo de palmas bajo hombros y puntas de los pies (o rodillas) detrás.',
                actionPose: 'Sostén tabla firme y horizontal sin dejar caer las caderas.',
                breathing: '🌬️ Inhala profundo manteniendo abdomen duro ➔ 💨 Exhala lento.',
                keyCheckpoints: [
                  'Manos alineadas con hombros',
                  'Glúteos y abdomen contraídos',
                  'Mirada al tapete entre tus manos'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=plancha+alta+tecnica+correcta+abdomen+en+casa'
            },
            {
              id: 'f3_glute_bridge',
              dayNumber: 3,
              focusMuscles: 'Glúteos e isquiotibiales',
              name: 'Puente de Glúteos con Pausa Arriba',
              targetArea: 'Glúteo mayor, parte posterior del muslo y suelo pélvico',
              durationOrReps: '3 series de 15 reps (2 seg arriba)',
              equipment: 'Tapete o toalla',
              whyForPhase: 'Aísla y eleva el glúteo mayor mientras mejora la estabilidad pélvica.',
              explanation: 'Acostada boca arriba con rodillas dobladas y pies cerca de los glúteos. Empuja el suelo con los talones y sube la cadera formando una rampa recta de rodillas a hombros. Aprieta glúteos 2 segundos arriba y baja despacio.',
              tips: 'Evita arquear la espalda baja; mete ligeramente las costillas para sentirlo 100% en glúteos.',
              visualPose: {
                startPose: 'Boca arriba, rodillas flexionadas y pies firmes al ancho de cadera.',
                actionPose: 'Eleva pelvis en línea recta hasta hombros y mantén 2 seg apretando glúteos.',
                breathing: '🌬️ Inhala abajo ➔ 💨 Exhala fuerte al subir y apretar glúteos.',
                keyCheckpoints: [
                  'Empuje desde los talones',
                  'Rodillas paralelas sin abrirse',
                  'Costillas cerradas arriba'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=puente+de+gluteos+tecnica+correcta+en+casa'
            },
            {
              id: 'f3_frog_pumps',
              dayNumber: 3,
              focusMuscles: 'Glúteo alto y redondez lateral',
              name: 'Bombeo "Rana" de Glúteos (Frog Pumps)',
              targetArea: 'Glúteo mayor y aductores en tapete',
              durationOrReps: '3 series de 20 repeticiones fluidas',
              equipment: 'Tapete o alfombra',
              whyForPhase: 'Genera gran activación y redondez en glúteos sin necesitar mancuernas ni ligas.',
              explanation: 'Boca arriba, junta las plantas de los pies dejando caer las rodillas hacia afuera (como mariposa). Empuja con los bordes externos de tus pies para elevar las caderas apretando fuerte los glúteos arriba y baja rozando el piso.',
              tips: 'Mantén la barbilla ligeramente hacia el pecho mirando tus rodillas para aislar mucho más los glúteos.',
              visualPose: {
                startPose: 'Boca arriba, plantas juntas en diamante y rodillas abiertas a los costados.',
                actionPose: 'Eleva la cadera empujando desde el borde externo de los pies apretando glúteos.',
                breathing: '🌬️ Inhala bajando pelvis ➔ 💨 Exhala rápido al subir apretando.',
                keyCheckpoints: [
                  'Plantas juntas todo el tiempo',
                  'Cintura controlada sin hiperextensión',
                  'Apriete consciente arriba'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=frog+pumps+bombeo+rana+gluteos+en+casa'
            },
            {
              id: 'f4_fire_hydrant',
              dayNumber: 4,
              focusMuscles: 'Glúteo medio y cadera lateral',
              name: 'Patada Lateral "Hidrante" en Cuatro Puntos',
              targetArea: 'Glúteo medio, contorno lateral de cadera y cintura',
              durationOrReps: '3 series de 15 repeticiones por pierna',
              equipment: 'Tapete o alfombra',
              whyForPhase: 'Moldea la parte alta y lateral del glúteo ayudando a dar forma redondeada a la cadera.',
              explanation: 'En cuatro puntos (manos bajo hombros, rodillas bajo caderas), activa el abdomen. Sin girar el torso ni doblar codos, abre una rodilla doblada hacia el costado hasta la altura de la cadera, sostén 1 segundo y baja con control.',
              tips: 'Mantén ambos codos estirados y la cadera apuntando al piso para no compensar con la espalda.',
              visualPose: {
                startPose: 'Cuatro apoyos estables en tapete con abdomen firme y espalda plana.',
                actionPose: 'Eleva una rodilla flexionada a 90° hacia el costado lateral a la altura de la cadera.',
                breathing: '🌬️ Inhala con rodilla abajo ➔ 💨 Exhala al abrir lateralmente y apretar glúteo medio.',
                keyCheckpoints: [
                  'Peso repartido en ambas manos',
                  'Espalda baja inmóvil sin rotar',
                  'Bajada lenta en 2 segundos'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=fire+hydrant+patada+lateral+gluteo+medio+casa'
            },
            {
              id: 'f4_side_leg_raise',
              dayNumber: 4,
              focusMuscles: 'Cadera lateral y muslo externo',
              name: 'Elevación Lateral de Pierna Extendida',
              targetArea: 'Glúteo medio y zona externa de muslo y cadera',
              durationOrReps: '3 series de 15 elevaciones por lado',
              equipment: 'Tapete o alfombra',
              whyForPhase: 'Estiliza y fortalece el contorno lateral de la cadera con tensión constante.',
              explanation: 'Acostada de costado con cuerpo en línea recta (pierna de abajo levemente flexionada para equilibrio). Estira la pierna superior con el pie en flex y elévala unos 45° controlado, bajando lento sin dejarla caer.',
              tips: 'Apunta ligeramente los dedos del pie hacia el frente (no hacia el techo) para enfocar el glúteo medio.',
              visualPose: {
                startPose: 'De costado en línea recta, cabeza apoyada en el brazo inferior.',
                actionPose: 'Eleva pierna superior estirada a 45° manteniendo talón alineado.',
                breathing: '🌬️ Inhala antes de subir ➔ 💨 Exhala al elevar la pierna.',
                keyCheckpoints: [
                  'Cadera perpendicular al piso sin irse atrás',
                  'Movimiento lento y controlado al bajar',
                  'Pie en flex (talón lidera la subida)'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=elevacion+lateral+de+pierna+acostada+gluteo+medio'
            },
            {
              id: 'f5_sumo_squat',
              dayNumber: 5,
              focusMuscles: 'Entre-pierna (aductores) y glúteos',
              name: 'Sentadilla Sumo Amplia sin Pesas',
              targetArea: 'Aductores (cara interna del muslo) y glúteos',
              durationOrReps: '3 series de 15 repeticiones',
              equipment: 'Sin equipo',
              whyForPhase: 'Trabaja directamente la firmeza de la entre-pierna y glúteo inferior.',
              explanation: 'Separa los pies más ancho que los hombros y gira las puntas a 45° hacia afuera. Con manos frente al pecho y espalda recta, baja verticalmente abriendo rodillas en dirección de los dedos. Sube empujando con talones y apretando entre-pierna.',
              tips: 'A diferencia de la sentadilla común, aquí el torso baja más vertical como si te pegaras a una pared imaginaria.',
              visualPose: {
                startPose: 'De pie con piernas bien abiertas y puntas de los pies giradas a 45° hacia afuera.',
                actionPose: 'Desciende verticalmente abriendo rodillas al exterior hasta quedar muslos paralelos; sube apretando.',
                breathing: '🌬️ Inhala al descender recto ➔ 💨 Exhala empujando piso al subir.',
                keyCheckpoints: [
                  'Rodillas empujan hacia afuera sobre los dedos',
                  'Torso erguido sin inclinarse adelante',
                  'Aprieta glúteos y cara interna al llegar arriba'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=sentadilla+sumo+en+casa+aductores+y+gluteos'
            },
            {
              id: 'f5_reverse_lunge',
              dayNumber: 5,
              focusMuscles: 'Glúteos y piernas sin carga en rodilla',
              name: 'Zancada Hacia Atrás Alternada (Reverse Lunge)',
              targetArea: 'Glúteo mayor, cuádriceps y estabilidad de pierna',
              durationOrReps: '3 series de 10 repeticiones por pierna',
              equipment: 'Sin equipo',
              whyForPhase: 'Protege más las rodillas que la zancada hacia adelante y activa profundamente el glúteo.',
              explanation: 'De pie con manos en la cintura, da un paso controlado hacia atrás bajando ambas rodillas a 90°. Impúlsate con el talón del pie delantero para regresar arriba y cambia de pierna.',
              tips: 'Inclina apenas 10° el pecho hacia adelante manteniendo la espalda recta para sentir más el glúteo.',
              visualPose: {
                startPose: 'De pie erguida con pies al ancho de caderas y manos en cintura.',
                actionPose: 'Da paso largo atrás bajando rodilla trasera cerca del suelo y vuelve adelante.',
                breathing: '🌬️ Inhala dando paso atrás ➔ 💨 Exhala empujando con el talón delantero.',
                keyCheckpoints: [
                  'Rodilla delantera sobre el tobillo',
                  'Separación lateral estable entre pies',
                  'Subida controlada desde el talón'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=zancada+hacia+atras+reverse+lunge+gluteos+tecnica'
            },
            {
              id: 'f6_bird_dog',
              dayNumber: 6,
              focusMuscles: 'Cintura, abdomen y postura',
              name: 'Pájaro - Perro Cruzado (Bird-Dog)',
              targetArea: 'Core profundo, cintura estrecha, espalda baja y glúteo',
              durationOrReps: '3 series de 10 extensiones por lado',
              equipment: 'Tapete o alfombra',
              whyForPhase: 'Define el abdomen transverso (efecto faja natural) y fortalece la espalda sin inflamar el vientre.',
              explanation: 'En cuatro apoyos, estira al mismo tiempo el brazo derecho hacia el frente y la pierna izquierda hacia atrás hasta formar una línea recta. Sostén 2 segundos apretando glúteo y abdomen, regresa sin balancear la cadera y alterna.',
              tips: 'No subas la pierna más alto que la cadera; piensa en "alargar" hacia adelante y atrás.',
              visualPose: {
                startPose: 'Cuatro apoyos con manos bajo hombros y rodillas bajo caderas.',
                actionPose: 'Brazo derecho extendido al frente y pierna izquierda recta atrás paralelos al suelo.',
                breathing: '🌬️ Inhala en el centro ➔ 💨 Exhala al estirar brazo y pierna contrarios.',
                keyCheckpoints: [
                  'Cadera nivelada mirando al tapete',
                  'Abdomen adentro evitando arquear lumbar',
                  'Mirada hacia el piso para cuidar el cuello'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=bird+dog+ejercicio+core+gluteos+casa'
            },
            {
              id: 'f6_plank_hip_dips',
              dayNumber: 6,
              focusMuscles: 'Oblicuos y cintura definida',
              name: 'Giros Suaves de Cintura en Plancha Baja',
              targetArea: 'Oblicuos, cintura lateral y abdomen profundo',
              durationOrReps: '3 series de 12 giros (6 por lado)',
              equipment: 'Tapete o alfombra',
              whyForPhase: 'Trabaja la cintura lateral en sinergia con el core profundo del Bird-Dog.',
              explanation: 'En plancha sobre los antebrazos (codos bajo hombros), gira suavemente la cadera hacia el lado derecho intentando acercarla al tapete sin apoyarla, pasa por el centro y baja hacia el izquierdo.',
              tips: 'Si prefieres menos intensidad, apoya las rodillas y gira únicamente la cintura lateralmente.',
              visualPose: {
                startPose: 'Plancha sobre antebrazos con codos bajo hombros y abdomen contraído.',
                actionPose: 'Inclina la cadera alternadamente hacia derecha e izquierda con control.',
                breathing: '🌬️ Inhala pasando por el centro ➔ 💨 Exhala girando cadera a un lado.',
                keyCheckpoints: [
                  'Hombros fijos sin colapsar',
                  'Movimiento controlado desde los oblicuos',
                  'Espalda alineada en todo momento'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=plank+hip+dips+plancha+giros+de+cadera+cintura'
            },
            {
              id: 'f7_tricep_dips',
              dayNumber: 7,
              focusMuscles: 'Tríceps y brazos firmes',
              name: 'Fondos de Tríceps en Silla Firme',
              targetArea: 'Parte posterior del brazo (tríceps) y hombros',
              durationOrReps: '3 series de 10 repeticiones',
              equipment: 'Silla estable o borde del sofá pegado a pared',
              whyForPhase: 'Trabaja la firmeza de la parte trasera del brazo aprovechando el buen tono folicular.',
              explanation: 'Siéntate al borde de una silla estable, apoya las manos junto a tus caderas con dedos hacia adelante. Desliza los glúteos un poco fuera del borde (rodillas dobladas para mayor control). Flexiona los codos hacia atrás bajando la espalda pegada a la silla y empuja arriba.',
              tips: 'Mantén la espalda muy cerca del borde de la silla y los hombros abajo, sin encogerlos.',
              visualPose: {
                startPose: 'Manos apoyadas al borde de silla firme, glúteos por delante del asiento y rodillas dobladas.',
                actionPose: 'Flexiona codos hacia atrás bajando cadera en vertical; extiende brazos subiendo firme.',
                breathing: '🌬️ Inhala al doblar codos y bajar ➔ 💨 Exhala al extender brazos arriba.',
                keyCheckpoints: [
                  'Codos apuntan directo hacia atrás, nunca abiertos',
                  'Espalda pegada al borde de la silla',
                  'Rodillas dobladas para proteger hombros'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=fondos+de+triceps+en+silla+principiantes+mujeres'
            },
            {
              id: 'f7_arm_circles_tone',
              dayNumber: 7,
              focusMuscles: 'Brazos, hombros y espalda estilizada',
              name: 'Pulsos y Círculos Tónicos de Brazos Sin Pesas',
              targetArea: 'Hombros, bíceps, tríceps y espalda alta',
              durationOrReps: '3 rondas de 45 segundos continuos',
              equipment: 'Sin equipo (o 2 botellitas de agua)',
              whyForPhase: 'Esculpe y da resistencia muscular a brazos y hombros sin volumen excesivo.',
              explanation: 'De pie o sentada erguida, abre los brazos en cruz paralelos al suelo. Haz 15 círculos pequeños hacia adelante, 15 hacia atrás y 15 pulsos presionando palmas hacia atrás.',
              tips: 'Baja los hombros lejos de las orejas y mantén los brazos largos hasta las puntas de los dedos.',
              visualPose: {
                startPose: 'De pie erguida, brazos extendidos en "T" a la altura de hombros.',
                actionPose: 'Dibuja círculos compactos y firmes hacia adelante y atrás sin bajar brazos.',
                breathing: '🌬️ Inhala y exhala continuo ➔ Mantén ritmo fluido sin tensar cuello.',
                keyCheckpoints: [
                  'Hombros bajos y cuello largo',
                  'Codos estirados con firmeza',
                  'Abdomen activado para proteger postura'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=ejercicios+brazos+sin+pesas+mujer+tonificar+circulos'
            },
          ],
        };
        break;
      case 'ovulatory':
        details = {
          title: 'Fase Ovulatoria (Ventana Fértil)',
          hormones: 'Pico máximo de estrógenos, LH (Hormona Luteinizante) y un breve repunte de testosterona que maximiza fuerza y confianza.',
          energy: 'Tu punto más alto de vigor, potencia muscular, agilidad y magnetismo en todo el mes.',
          nutrition: 'Vegetales crucíferos (brócoli, coliflor, col), fibra soluble y antioxidantes (frutos rojos) + buena hidratación mineral.',
          exercise: 'Plan de 7 días de potencia y definición en casa (14 rutinas · 2 por día): glúteos altos, cintura/oblicuos, piernas y cardio tónico sin saltos lesivos.',
          metabolism: 'Metabolismo más activo. Tus músculos responden rápido a rutinas dinámicas de moldeado.',
          badgeColor: 'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800',
          scienceDetails: {
            phaseOverview: 'Cuando el estrógeno alcanza su nivel máximo, envía una señal al cerebro para liberar un gran pico de LH. Ese pico rompe el folículo y libera el óvulo maduro (ovulación) durante unas 24 horas.',
            hormoneProfiles: [
              {
                acronym: 'LH',
                name: 'LH · Hormona Luteinizante',
                origin: 'Se libera de golpe desde la hipófisis (cerebro).',
                whatItIs: 'Es el "disparador de la ovulación": su pico repentino provoca que el ovario libere el óvulo maduro.',
                phaseLevel: 'Pico máximo del ciclo',
                trend: 'peak',
                effectToday: 'Marca el centro de tu ventana fértil; también estimula brevemente la energía y claridad.',
              },
              {
                acronym: 'E2',
                name: 'Estrógenos (Estradiol)',
                origin: 'Ovario (folículo maduro).',
                whatItIs: 'Responsable del moco cervical tipo clara de huevo, piel más limpia y sensación de seguridad.',
                phaseLevel: 'Pico máximo',
                trend: 'peak',
                effectToday: 'Favorece mejor flujo sanguíneo, estado de ánimo sociable y buen rendimiento muscular.',
              },
              {
                acronym: 'T',
                name: 'Testosterona (Femenina)',
                origin: 'En pequeñas cantidades en ovarios y glándulas suprarrenales.',
                whatItIs: 'No es exclusiva de hombres: en mujeres aporta impulso, fuerza física, libido saludable y firmeza muscular.',
                phaseLevel: 'Breve repunte natural',
                trend: 'peak',
                effectToday: 'Momento ideal para entrenar glúteos, zancadas y oblicuos con sensación de fuerza.',
              },
              {
                acronym: 'FSH',
                name: 'FSH · Hormona Folículo Estimulante',
                origin: 'Hipófisis (cerebro).',
                whatItIs: 'Acompaña el pico de LH brevemente para completar la liberación del óvulo y luego desciende.',
                phaseLevel: 'Segundo impulso breve',
                trend: 'steady',
                effectToday: 'Prepara el relevo hormonal hacia la fase lútea posterior.',
              },
            ],
            clinicalSources,
          },
          homeExercises: [
            {
              id: 'o1_home_hiit',
              dayNumber: 1,
              focusMuscles: 'Cardio tónico piernas y abdomen',
              name: 'Circuito Dinámico en Salón sin Saltos',
              targetArea: 'Piernas, abdomen y quema energética sin impacto',
              durationOrReps: '4 rondas de 40 seg trabajo x 20 seg pausa',
              equipment: 'Sin equipo (espacio libre 2x2 m)',
              whyForPhase: 'Canaliza el pico de estrógeno y testosterona en gasto metabólico limpio sin golpear articulaciones.',
              explanation: 'Alterna en secuencia: 1) Pasos laterales rápidos elevando brazos arriba (sin brincar), 2) Rodillas arriba cruzando codo opuesto al abdomen, 3) Sentadilla rápida con elevación de talones. Descansa 1 minuto entre rondas.',
              tips: 'En fase ovulatoria los ligamentos están más elásticos: aterriza suave y controla cada paso.',
              visualPose: {
                startPose: 'De pie en espacio despejado, postura firme y abdomen activado.',
                actionPose: 'Alterna pasos laterales rápidos con brazos en V y cruce de codo a rodilla opuesta.',
                breathing: '🌬️ Inhala nasal rítmico ➔ 💨 Exhala activo en cada paso o cruce.',
                keyCheckpoints: [
                  'Cero saltos bruscos de impacto',
                  'Abdomen contraído en los cruces de rodilla',
                  'Respeta los 20 seg de recuperación'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=hiit+en+casa+sin+saltos+bajo+impacto'
            },
            {
              id: 'o1_squat_side_kick',
              dayNumber: 1,
              focusMuscles: 'Glúteo medio, pierna y cintura',
              name: 'Sentadilla + Patada Lateral Alternada',
              targetArea: 'Glúteos, caderas laterales y piernas ágiles',
              durationOrReps: '3 series de 14 repeticiones alternadas',
              equipment: 'Sin equipo',
              whyForPhase: 'Combina fuerza de tren inferior con movilidad activa aprovechando tu energía máxima.',
              explanation: 'Baja en sentadilla cómoda con manos frente al pecho. Al subir, traslada el peso a una pierna y eleva la otra recta hacia un costado apretando la cadera lateral. Baja y repite al lado contrario.',
              tips: 'No inclines demasiado el torso hacia el costado; mantén la cintura firme al patear lateral.',
              visualPose: {
                startPose: 'De pie al ancho de hombros con manos al pecho.',
                actionPose: 'Sentadilla fluida seguida de elevación lateral controlada de una pierna.',
                breathing: '🌬️ Inhala bajando a sentadilla ➔ 💨 Exhala pateando al costado.',
                keyCheckpoints: [
                  'Torso erguido en la patada lateral',
                  'Rodilla de apoyo ligeramente suave',
                  'Control total sin balancear tronco'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=sentadilla+con+patada+lateral+gluteos+en+casa'
            },
            {
              id: 'o2_walking_lunges',
              dayNumber: 2,
              focusMuscles: 'Glúteo mayor y piernas',
              name: 'Zancadas Estables en Pasillo (Lunges)',
              targetArea: 'Glúteo mayor, cuádriceps y pierna definida',
              durationOrReps: '3 series de 10 zancadas por pierna',
              equipment: 'Un pasillo libre',
              whyForPhase: 'Trabajo unilateral profundo para esculpir pierna y glúteo en tu semana de mayor vigor.',
              explanation: 'De pie con manos en la cintura, da un paso largo hacia adelante y baja ambas rodillas a 90° (la de atrás casi roza el suelo). Empuja firme con el talón de la pierna delantera para subir y alterna avanzando o en el lugar.',
              tips: 'No des el paso sobre una línea recta estrecha; deja separación al ancho de caderas para tener gran equilibrio.',
              visualPose: {
                startPose: 'De pie erguida con manos en cintura y vista al frente.',
                actionPose: 'Paso amplio al frente bajando ambas rodillas a 90° con torso recto.',
                breathing: '🌬️ Inhala al bajar a 90° ➔ 💨 Exhala empujando con el talón frontal para subir.',
                keyCheckpoints: [
                  'Torso completamente vertical',
                  'Rodilla frontal alineada sobre el pie sin meterse',
                  'Peso repartido en talón delantero'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=zancadas+en+casa+lunges+paso+a+paso+tecnica'
            },
            {
              id: 'o2_split_squat_pulse',
              dayNumber: 2,
              focusMuscles: 'Glúteo y cuádriceps definidos',
              name: 'Pulsos Cortos en Postura de Zancada Fija',
              targetArea: 'Glúteo mayor y tono muscular en muslos',
              durationOrReps: '3 series de 12 pulsos por pierna',
              equipment: 'Tapete o pasillo',
              whyForPhase: 'Mantiene tensión continua para definir piernas en los días de mayor potencia hormonal.',
              explanation: 'Colócate en postura de zancada con una pierna adelante y la otra atrás. Baja a 90° y realiza 12 pulsos cortos de 3 a 5 cm subiendo y bajando sin extender por completo la rodilla hasta terminar la serie.',
              tips: 'Aprieta los glúteos y mantén el 70% de tu peso sobre el talón del pie delantero.',
              visualPose: {
                startPose: 'Postura dividida en zancada fija, espalda recta y vista adelante.',
                actionPose: 'Pequeños pulsos controlados en el punto medio sin rebotes bruscos.',
                breathing: '🌬️ Respira rítmico cada 2 pulsos sin bloquear el aire.',
                keyCheckpoints: [
                  'Rodilla frontal alineada con los dedos',
                  'Hombros relajados y abdomen firme',
                  'Recorrido corto pero constante'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=zancada+con+pulsos+gluteos+en+casa'
            },
            {
              id: 'o3_shoulder_taps',
              dayNumber: 3,
              focusMuscles: 'Abdomen, hombros y cintura',
              name: 'Plancha Alta con Toques de Hombro',
              targetArea: 'Core profundo, cintura firme y hombros',
              durationOrReps: '3 series de 16 toques (8 por lado)',
              equipment: 'Tapete o suelo',
              whyForPhase: 'Define cintura y fortalece hombros evitando el balanceo de cadera.',
              explanation: 'Colócate en plancha con brazos estirados (manos bajo hombros, pies abiertos al ancho de caderas para mayor estabilidad). Sin mover la cadera, toca con la mano derecha el hombro izquierdo, apoya y alterna lento.',
              tips: 'Si te resulta exigente, apoya rodillas en el tapete manteniendo una línea recta de rodillas a cabeza.',
              visualPose: {
                startPose: 'Plancha con brazos rectos, palmas bajo hombros y pies separados al ancho de hombros.',
                actionPose: 'Despega una mano para tocar el hombro contrario manteniendo la pelvis quieta.',
                breathing: '🌬️ Inhala con ambas manos apoyadas ➔ 💨 Exhala al tocar el hombro.',
                keyCheckpoints: [
                  'Cadera sin balancearse de lado a lado',
                  'Abdomen y glúteos apretados',
                  'Cuello largo mirando al tapete'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=shoulder+taps+plancha+toque+de+hombro+tecnica'
            },
            {
              id: 'o3_commando_plank_knee',
              dayNumber: 3,
              focusMuscles: 'Brazos, hombros y abdomen fuerte',
              name: 'Plancha Dinámica Comando (con o sin rodillas)',
              targetArea: 'Brazos definidos, hombros y core profundo',
              durationOrReps: '3 series de 8 subidas y bajadas',
              equipment: 'Tapete o colchoneta',
              whyForPhase: 'Esculpe brazos y core de forma dinámica en tu punto máximo de energía.',
              explanation: 'Inicia en plancha alta (puedes apoyar rodillas). Baja el antebrazo derecho, luego el izquierdo para quedar en plancha baja; vuelve a subir apoyando mano derecha y luego izquierda. Alterna el brazo que inicia.',
              tips: 'Coloca la mano exactamente en el lugar donde estaba el codo para cuidar tus hombros.',
              visualPose: {
                startPose: 'Plancha alta estable con manos bajo hombros.',
                actionPose: 'Alterna bajar a antebrazos y volver a subir a manos manteniendo torso firme.',
                breathing: '🌬️ Inhala al bajar a antebrazos ➔ 💨 Exhala al subir empujando.',
                keyCheckpoints: [
                  'Alternar brazo líder cada repetición',
                  'Caderas quietas sin balanceo exagerado',
                  'Abdomen adentro protegiendo lumbar'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=plancha+comando+brazos+y+abdomen+mujeres'
            },
            {
              id: 'o4_donkey_kicks',
              dayNumber: 4,
              focusMuscles: 'Elevación de glúteo mayor',
              name: 'Patada de Glúteo Hacia Arriba (Donkey Kicks)',
              targetArea: 'Glúteo mayor (zona de elevación) e isquiotibiales',
              durationOrReps: '3 series de 15 patadas por pierna',
              equipment: 'Tapete o alfombra',
              whyForPhase: 'Focaliza el esfuerzo directo en la zona superior del glúteo sin cargar los cuádriceps.',
              explanation: 'En cuatro apoyos con abdomen adentro, mantén la rodilla derecha doblada a 90° y empuja la planta del pie hacia el techo apretando el glúteo arriba 1 segundo. Baja sin apoyar la rodilla en el tapete y repite.',
              tips: 'Detén la patada cuando el muslo quede paralelo al suelo para no doblar la espalda baja.',
              visualPose: {
                startPose: 'Cuatro apoyos en el suelo con espalda plana y abdomen firme.',
                actionPose: 'Eleva una pierna flexionada a 90° empujando el talón hacia el techo sin arquear cintura.',
                breathing: '🌬️ Inhala bajando rodilla ➔ 💨 Exhala empujando talón arriba y apretando glúteo.',
                keyCheckpoints: [
                  'Ángulo de 90° constante en la rodilla que trabaja',
                  'Cero curvatura excesiva en espalda baja',
                  'Contracción consciente de 1 seg arriba'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=patada+de+gluteo+donkey+kicks+tecnica+correcta'
            },
            {
              id: 'o4_rainbow_kicks',
              dayNumber: 4,
              focusMuscles: 'Glúteo redondeado completo',
              name: 'Arcoíris de Glúteo en Cuatro Puntos (Rainbows)',
              targetArea: 'Glúteo mayor, glúteo medio y contorno completo',
              durationOrReps: '3 series de 12 arcos completos por pierna',
              equipment: 'Tapete o alfombra',
              whyForPhase: 'Trabaja el glúteo desde dos ángulos distintos en un mismo movimiento continuo.',
              explanation: 'En cuatro apoyos, extiende la pierna derecha recta hacia atrás apoyando la punta del pie por fuera del lado izquierdo. Elévala dibujando un arco alto (arcoíris) hasta tocar el piso hacia el lado derecho y regresa en arco.',
              tips: 'Mantén ambos codos firmes y la mirada hacia tus manos para evitar rotar el pecho.',
              visualPose: {
                startPose: 'Cuatro apoyos con una pierna estirada hacia atrás.',
                actionPose: 'Dibuja un arco amplio en el aire tocando suave el piso de izquierda a derecha.',
                breathing: '🌬️ Inhala al subir el arco ➔ 💨 Exhala al tocar cada extremo suave.',
                keyCheckpoints: [
                  'Pierna recta apretando el glúteo en todo el arco',
                  'Abdomen firme para que la cintura no cuelgue',
                  'Movimiento amplio y fluido'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=rainbow+kicks+arcoiris+gluteos+en+casa'
            },
            {
              id: 'o5_curtsy_lunge',
              dayNumber: 5,
              focusMuscles: 'Glúteo medio/menor y cadera redonda',
              name: 'Zancada Cruzada de Reverencia (Curtsy Lunge)',
              targetArea: 'Glúteo medio, glúteo menor y parte externa del muslo',
              durationOrReps: '3 series de 12 repeticiones por lado',
              equipment: 'Sin equipo',
              whyForPhase: 'Trabaja los ángulos laterales del glúteo que dan contorno y estabilidad a la cadera.',
              explanation: 'De pie con pecho erguido, lleva la pierna derecha en diagonal hacia atrás cruzando detrás de la izquierda (como una reverencia elegante). Baja doblando ambas rodillas manteniendo caderas mirando al frente y sube empujando con el talón delantero.',
              tips: 'La rodilla delantera siempre apunta al frente; no dejes que gire junto con la pierna trasera.',
              visualPose: {
                startPose: 'De pie, manos juntas frente al pecho y caderas apuntando al frente.',
                actionPose: 'Cruza una pierna atrás en diagonal flexionando ambas rodillas como reverencia.',
                breathing: '🌬️ Inhala al cruzar y bajar ➔ 💨 Exhala al subir por el glúteo de la pierna frontal.',
                keyCheckpoints: [
                  'Pelvis y hombros mirando al frente',
                  'Rodilla delantera alineada con el pie',
                  'Bajada suave sin golpear la rodilla atrás'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=zancada+cruzada+curtsy+lunge+gluteos+tecnica'
            },
            {
              id: 'o5_sumo_pulses',
              dayNumber: 5,
              focusMuscles: 'Aductores y glúteo inferior',
              name: 'Sentadilla Sumo con 3 Pulsos Abajo',
              targetArea: 'Entre-pierna firme, glúteos y resistencia',
              durationOrReps: '3 series de 12 repeticiones con triple pulso',
              equipment: 'Sin equipo',
              whyForPhase: 'Eleva la intensidad muscular sin añadir peso gracias al tiempo bajo tensión abajo.',
              explanation: 'Colócate en postura de sentadilla sumo (pies abiertos a 45°). Baja hasta que tus muslos estén paralelos al piso, realiza 3 pequeños pulsos de unos centímetros sin subir del todo y luego extiende empujando con talones.',
              tips: 'Empuja conscientemente tus rodillas hacia atrás/afuera en cada pulso.',
              visualPose: {
                startPose: 'Piernas abiertas, puntas hacia afuera 45° y espalda erguida.',
                actionPose: 'Baja a sentadilla sumo, haz 3 pulsos cortos y sube apretando entre-pierna.',
                breathing: '🌬️ Inhala en los pulsos abajo ➔ 💨 Exhala subiendo con potencia.',
                keyCheckpoints: [
                  'Torso recto sin inclinarse adelante',
                  'Rodillas alineadas con las puntas de los pies',
                  'Talones firmes todo el ejercicio'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=sentadilla+sumo+con+pulsos+aductores+gluteos'
            },
            {
              id: 'o6_bicycle_crunch',
              dayNumber: 6,
              focusMuscles: 'Cintura, oblicuos y abdomen bajo',
              name: 'Abdominales Bicicleta en Ritmo Lento',
              targetArea: 'Oblicuos, definición de cintura y abdomen bajo',
              durationOrReps: '3 series de 16 rotaciones lentas',
              equipment: 'Tapete o colchoneta',
              whyForPhase: 'Activa intensamente los oblicuos (cintura) con control y sin jalar el cuello.',
              explanation: 'Acostada boca arriba con manos detrás de las orejas (sin jalar la nuca) y piernas en mesa. Exhala girando el hombro derecho hacia la rodilla izquierda mientras estiras la derecha a 45°. Cambia lento en 2 segundos por lado.',
              tips: 'Lleva el hombro hacia la rodilla contraria, no el codo doblado; así trabaja la cintura real.',
              visualPose: {
                startPose: 'Boca arriba, espalda baja pegada al piso, manos suaves tras orejas y piernas elevadas.',
                actionPose: 'Gira torso llevando hombro hacia rodilla contraria mientras extiendes la otra pierna a 45°.',
                breathing: '💨 Exhala en cada giro cruzado ➔ 🌬️ Inhala al pasar por el centro.',
                keyCheckpoints: [
                  'Espalda baja pegada al suelo todo el tiempo',
                  'Sin tirar del cuello con las manos',
                  'Ritmo lento y controlado (calidad sobre velocidad)'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=abdominales+bicicleta+lentos+oblicuos+cintura'
            },
            {
              id: 'o6_heel_touches',
              dayNumber: 6,
              focusMuscles: 'Oblicuos y laterales de cintura',
              name: 'Toques Laterales de Talón en Tapete',
              targetArea: 'Oblicuos externos y definición lateral del abdomen',
              durationOrReps: '3 series de 20 toques alternados',
              equipment: 'Tapete o alfombra',
              whyForPhase: 'Finaliza el trabajo de cintura aislando los costados sin tensar las lumbares.',
              explanation: 'Boca arriba con rodillas dobladas y pies apoyados cerca de glúteos. Despega levemente los hombros del tapete mirando arriba y desliza el torso lateralmente para tocar tu talón derecho con la mano derecha; alterna al lado izquierdo.',
              tips: 'Deslízate de lado como limpiaparabrisas manteniendo espacio entre tu barbilla y el pecho.',
              visualPose: {
                startPose: 'Boca arriba, rodillas flexionadas, pies apoyados y hombros apenas despegados.',
                actionPose: 'Inclina lateralmente el tronco para tocar alternadamente talón derecho e izquierdo.',
                breathing: '💨 Exhala cada vez que tocas un talón ➔ 🌬️ Inhala al pasar por el centro.',
                keyCheckpoints: [
                  'Cuello relajado mirando en diagonal arriba',
                  'Zona lumbar siempre apoyada',
                  'Contracción lateral de cintura'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=toques+de+talon+heel+touches+oblicuos+cintura'
            },
            {
              id: 'o7_calf_squat_pulse',
              dayNumber: 7,
              focusMuscles: 'Pantorrillas, muslos y glúteos',
              name: 'Sentadilla Sostenida + Elevación de Talones',
              targetArea: 'Pantorrillas estilizadas, cuádriceps y glúteo inferior',
              durationOrReps: '3 series de 12 elevaciones de talón',
              equipment: 'Silla o pared opcional para equilibrio',
              whyForPhase: 'Combina resistencia de piernas con tonificación de pantorrillas y retorno venoso.',
              explanation: 'Baja a media sentadilla cómoda (puedes rozar una silla o pared con una mano si necesitas apoyo). Manteniendo la cadera fija a esa altura, despega ambos talones quedando en puntas 1 segundo y vuelve a apoyarlos.',
              tips: 'Mantén los tobillos firmes hacia arriba sin torcer los pies hacia los costados.',
              visualPose: {
                startPose: 'En media sentadilla estable con pies al ancho de caderas y espalda recta.',
                actionPose: 'Eleva talones en puntas sosteniendo la altura de la sentadilla sin subir la cabeza.',
                breathing: '🌬️ Inhala con talones abajo ➔ 💨 Exhala al subir a puntas apretando pantorrillas.',
                keyCheckpoints: [
                  'Altura de cadera constante (no rebotar)',
                  'Peso repartido en los dedos gordos de ambos pies',
                  'Pecho abierto y abdomen firme'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=sentadilla+con+elevacion+de+talones+pantorrillas+casa'
            },
            {
              id: 'o7_chair_tricep_hold',
              dayNumber: 7,
              focusMuscles: 'Brazos y tríceps definidos',
              name: 'Fondos en Silla con Pausa Isométrica de 2 Seg',
              targetArea: 'Tríceps y tono firme en parte trasera de brazos',
              durationOrReps: '3 series de 8 a 10 repeticiones con pausa',
              equipment: 'Silla firme pegada a pared',
              whyForPhase: 'Cierra la semana ovulatoria retando la resistencia de los brazos con técnica lenta.',
              explanation: 'En posición de fondos al borde de una silla firme, baja doblando codos atrás en 2 segundos, sostén 2 segundos en la parte baja con hombros relajados y empuja arriba con fuerza.',
              tips: 'Coloca la silla pegada a una pared o sofá para que nunca se deslice.',
              visualPose: {
                startPose: 'Manos al borde de silla firme, espalda cerca del asiento y pies apoyados.',
                actionPose: 'Baja lento en 2 seg, pausa isométrica abajo y sube extendiendo brazos.',
                breathing: '🌬️ Inhala al bajar y sostener ➔ 💨 Exhala al empujar arriba.',
                keyCheckpoints: [
                  'Silla completamente estable contra pared',
                  'Codos paralelos apuntando atrás',
                  'Pausa controlada sin desplomarse'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=fondos+triceps+silla+pausa+isometrica+brazos'
            },
          ],
        };
        break;
      case 'luteal':
      default:
        details = {
          title: 'Fase Lútea',
          hormones: 'Domina la progesterona (aumenta la temperatura basal y el metabolismo basal) mientras los estrógenos y la FSH bajan; desciende al final si no hay embarazo.',
          energy: 'Más serena y sensible al estrés; tu cuerpo responde mejor a pilates controlado e isometrías que a castigos intensos.',
          nutrition: 'Magnesio (cacao puro, semillas, almendras), fibra vegetal, proteína suficiente y grasas saludables para estabilizar antojos.',
          exercise: 'Plan de 7 días estilo Pilates en casa (14 rutinas · 2 por día): glúteo medio y mayor, entre-pierna, cintura lateral, espalda y control de glucosa sin elevar cortisol.',
          metabolism: 'Tu gasto calórico basal sube ~100–250 kcal, pero baja la sensibilidad a la insulina: el tono muscular suave controla antojos.',
          badgeColor: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
          scienceDetails: {
            phaseOverview: 'Tras ovular, el folículo vacío se transforma en el "cuerpo lúteo" y produce progesterona durante unos 12–14 días. Esta hormona calma el sistema nervioso, sube levemente tu temperatura corporal y hace más lenta la digestión.',
            hormoneProfiles: [
              {
                acronym: 'P4',
                name: 'Progesterona',
                origin: 'La produce el cuerpo lúteo en el ovario tras la ovulación.',
                whatItIs: 'Es la protagonista de esta fase: protege el útero, induce sueño más cálido y relaja el músculo liso (incluyendo el intestino).',
                phaseLevel: 'Dominante / Alta',
                trend: 'peak',
                effectToday: 'Explica por qué sube ~0.3°C tu temperatura basal, puede haber digestión más lenta y más necesidad de calma.',
              },
              {
                acronym: 'E2',
                name: 'Estrógenos (Estradiol)',
                origin: 'Ovario (cuerpo lúteo).',
                whatItIs: 'Tiene una segunda subida moderada a mitad de fase lútea y luego baja junto con la progesterona antes del periodo.',
                phaseLevel: 'Moderado y luego en descenso',
                trend: 'steady',
                effectToday: 'Su bajada final junto a la progesterona disminuye un poco la serotonina y genera antojos dulces/salados.',
              },
              {
                acronym: 'INS',
                name: 'Sensibilidad a la Insulina',
                origin: 'Páncreas y receptores musculares.',
                whatItIs: 'Por efecto de la progesterona, a tus células les cuesta un poco más absorber azúcar rápido sin ayuda del movimiento.',
                phaseLevel: 'Ligeramente reducida',
                trend: 'low',
                effectToday: 'Ejercicios isométricos (Wall Sit, Pilates) y caminatas cortas abren receptores musculares y evitan bajones.',
              },
              {
                acronym: 'FSH/LH',
                name: 'FSH y LH (Señales cerebrales)',
                origin: 'Hipófisis (cerebro).',
                whatItIs: 'Las mensajeras que iniciaron la maduración y liberación del óvulo quedan en pausa mientras la progesterona está alta.',
                phaseLevel: 'Suprimidas / Bajas',
                trend: 'low',
                effectToday: 'Se mantienen en reposo hasta que baje la progesterona y empiece el próximo ciclo.',
              },
            ],
            clinicalSources,
          },
          homeExercises: [
            {
              id: 'l1_clamshell',
              dayNumber: 1,
              focusMuscles: 'Glúteo medio y cadera lateral',
              name: 'Pilates: La Almeja Lateral (Clamshell)',
              targetArea: 'Glúteo medio, estabilidad de pelvis y contorno lateral',
              durationOrReps: '3 series de 15 reps por lado',
              equipment: 'Tapete o alfombra',
              whyForPhase: 'Estabiliza caderas contra la pesadez premenstrual sin elevar el cortisol.',
              explanation: 'Recostada de lado con rodillas dobladas a 90° y talones juntos. Manteniendo los pies pegados uno sobre otro, abre la rodilla superior hacia el techo sin rodar la cadera hacia atrás. Sostén 1 segundo arriba y baja lento.',
              tips: 'Pon tu mano libre sobre el hueso de la cadera para asegurarte de que no se vaya hacia atrás.',
              visualPose: {
                startPose: 'Acostada de costado, cabeza sobre brazo, rodillas dobladas y talones juntos.',
                actionPose: 'Abre la rodilla superior hacia arriba manteniendo talones pegados como almeja.',
                breathing: '🌬️ Inhala con rodillas juntas ➔ 💨 Exhala al abrir arriba y apretar glúteo lateral.',
                keyCheckpoints: [
                  'Pelvis quieta perpendicular al tapete',
                  'Talones siempre en contacto',
                  'Cero tensión en espalda baja'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=ejercicio+almeja+clamshell+pilates+gluteo+medio'
            },
            {
              id: 'l1_side_circles',
              dayNumber: 1,
              focusMuscles: 'Cadera lateral y piernas estilizadas',
              name: 'Pilates: Círculos de Pierna de Costado',
              targetArea: 'Glúteo medio, flexores de cadera y tono de pierna',
              durationOrReps: '2 series de 10 círculos en cada sentido',
              equipment: 'Tapete o alfombra',
              whyForPhase: 'Moldea la parte lateral del muslo y cadera con movimiento fluido y bajo estrés.',
              explanation: 'Sin cambiar de postura tras La Almeja, estira la pierna superior larga a la altura de la cadera y dibuja 10 círculos del tamaño de un melón hacia adelante y 10 hacia atrás sin mover el torso.',
              tips: 'Alarga la pierna como si quisieras tocar la pared lejana con los dedos del pie.',
              visualPose: {
                startPose: 'Acostada de costado, pierna de abajo flexionada y pierna superior larga.',
                actionPose: 'Dibuja círculos lentos y controlados con la pierna superior al nivel de cadera.',
                breathing: '🌬️ Inhala medio círculo ➔ 💨 Exhala cerrando el círculo.',
                keyCheckpoints: [
                  'Torso firme sin balancearse',
                  'Círculos suaves y parejos',
                  'Abdomen suavemente adentro'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=pilates+side+leg+circles+circulos+de+pierna'
            },
            {
              id: 'l2_wall_sit',
              dayNumber: 2,
              focusMuscles: 'Cuádriceps, glúteos y glucosa',
              name: 'Sentadilla Isométrica en Pared (Wall Sit)',
              targetArea: 'Cuádriceps, glúteos y control de glucosa lútea',
              durationOrReps: '3 rondas de 35 a 45 segundos',
              equipment: 'Una pared lisa',
              whyForPhase: 'Los músculos grandes consumen glucosa suavemente y mejoran la sensibilidad insulínica premenstrual.',
              explanation: 'Pega toda la espalda contra la pared y deslízate abajo hasta que tus muslos queden paralelos al piso en ángulo de 90° con rodillas sobre tobillos. Manos relajadas en la pared o en el regazo sin empujar las piernas.',
              tips: 'Mantén toda la zona lumbar apoyada en la pared y respira profundo sin aguantar el aire.',
              visualPose: {
                startPose: 'Espalda apoyada en pared lisa, pies adelantados al ancho de hombros.',
                actionPose: 'Muslos paralelos al suelo (90°) con rodillas encima de los tobillos.',
                breathing: '🌬️ Inhala por nariz ➔ 💨 Exhala largo manteniendo postura firme.',
                keyCheckpoints: [
                  'Espalda baja pegada a la pared',
                  'Rodillas sobre tobillos sin rebasar los dedos',
                  'Manos fuera de los muslos'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=wall+sit+sentadilla+isometrica+en+pared+tecnica'
            },
            {
              id: 'l2_wall_calf_lift',
              dayNumber: 2,
              focusMuscles: 'Pantorrillas y regulación de azúcar',
              name: 'Elevación Lenta de Talones Apoyada en Pared',
              targetArea: 'Sóleo, pantorrillas y retorno venoso premenstrual',
              durationOrReps: '3 series de 15 elevaciones pausadas',
              equipment: 'Una pared libre',
              whyForPhase: 'El músculo sóleo de la pantorrilla consume glucosa de forma sostenida sin fatiga corporal.',
              explanation: 'Apoya suavemente las palmas en la pared al frente con rodillas apenas flexionadas. Despega los talones alto en 2 segundos, sostén arriba 1 segundo apretando pantorrillas y baja lento sin golpear el suelo.',
              tips: 'Hacerlo lento potencia tanto el tono del tobillo como el alivio de piernas cansadas.',
              visualPose: {
                startPose: 'De pie frente a pared, palmas apoyadas suaves y rodillas relajadas.',
                actionPose: 'Sube a puntas lento en 2 seg, pausa 1 seg y baja controlado.',
                breathing: '🌬️ Inhala abajo ➔ 💨 Exhala subiendo talones.',
                keyCheckpoints: [
                  'Subida vertical sin torcer tobillos',
                  'Pausa firme arriba',
                  'Descenso lento controlado'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=elevacion+de+talones+pantorrillas+en+pared'
            },
            {
              id: 'l3_spinal_twist',
              dayNumber: 3,
              focusMuscles: 'Cintura, digestión y lumbar',
              name: 'Torsión Suave de Columna Acostada',
              targetArea: 'Descompresión digestiva, cintura y espalda baja',
              durationOrReps: '4 minutos (2 min por cada lado)',
              equipment: 'Tapete o cama antes de dormir',
              whyForPhase: 'Alivia la hinchazón abdominal por progesterona y prepara el cuerpo para sueño reparador.',
              explanation: 'Boca arriba, abre los brazos en cruz pegando hombros al piso. Lleva rodillas dobladas hacia el pecho y déjalas caer juntas hacia un lado mientras giras la cabeza hacia el lado opuesto.',
              tips: 'Coloca una almohada entre las rodillas si sientes tirón en la cintura.',
              visualPose: {
                startPose: 'Boca arriba con brazos abiertos en T y hombros relajados en el suelo.',
                actionPose: 'Rodillas juntas caen suave a un costado; mirada gira hacia la mano opuesta.',
                breathing: '🌬️ Inhala hacia las costillas ➔ 💨 Exhala soltando la espalda.',
                keyCheckpoints: [
                  'Ambos hombros pegados al tapete',
                  'Cojín opcional entre rodillas',
                  'Respiración lenta para activar descanso'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=torsion+de+columna+acostada+supine+spinal+twist+yoga'
            },
            {
              id: 'l3_legs_wall_luteal',
              dayNumber: 3,
              focusMuscles: 'Drenaje linfático y relajación lútea',
              name: 'Descanso Antirretención: Piernas Arriba en Pared',
              targetArea: 'Desinflamación de piernas y relajación nocturna',
              durationOrReps: '6 a 8 minutos antes de acostarte',
              equipment: 'Pared despejada y cojín',
              whyForPhase: 'Combate la retención de líquidos típica de la progesterona y baja el ritmo cardiaco para dormir.',
              explanation: 'Recuéstate con glúteos cerca de la pared y sube ambas piernas extendidas apoyando talones. Deja caer los brazos abiertos con palmas hacia arriba y respira profundo hacia las costillas.',
              tips: 'Ideal hacerla después de la torsión de columna justo antes de dormir.',
              visualPose: {
                startPose: 'Sentada lateralmente contra la pared para subir las piernas con suavidad.',
                actionPose: 'Piernas descansando arriba a 90° con cojín suave bajo caderas.',
                breathing: '🌬️ Inhala 4 seg ➔ 💨 Exhala 6 seg bajando pulsaciones.',
                keyCheckpoints: [
                  'Rodillas sueltas sin rigidez',
                  'Pecho abierto y hombros apoyados',
                  'Silencio y calma respiratoria'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=piernas+contra+la+pared+retencion+de+liquidos+dormir'
            },
            {
              id: 'l4_single_leg_bridge',
              dayNumber: 4,
              focusMuscles: 'Glúteo mayor profundo y femoral',
              name: 'Puente de Glúteos Alternado a Una Pierna',
              targetArea: 'Glúteo mayor profundo, isquiotibiales y simetría de cadera',
              durationOrReps: '3 series de 10 reps por cada pierna',
              equipment: 'Tapete o alfombra',
              whyForPhase: 'Reta y redondea cada glúteo por separado con ritmo pausado estilo Pilates.',
              explanation: 'Acostada boca arriba en posición de puente. Despega un pie manteniendo la rodilla flexionada arriba (en 90°). Empuja el suelo con el talón apoyado para elevar la pelvis sin inclinar la cadera y baja con control.',
              tips: 'Imagina dos faros en tus caderas mirando siempre parejos al techo sin caerse hacia el lado libre.',
              visualPose: {
                startPose: 'Boca arriba, un pie firme en el suelo y la otra pierna elevada en ángulo de 90°.',
                actionPose: 'Empuja desde el talón apoyado subiendo la pelvis nivelada; aprieta glúteo 1 seg.',
                breathing: '🌬️ Inhala bajando pelvis ➔ 💨 Exhala al subir desde el glúteo de apoyo.',
                keyCheckpoints: [
                  'Caderas niveladas sin caerse de lado',
                  'Fuerza en el talón apoyado',
                  'Bajada controlada en 2 segundos'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=puente+de+gluteo+a+una+pierna+pilates+tecnica'
            },
            {
              id: 'l4_bridge_march',
              dayNumber: 4,
              focusMuscles: 'Glúteos, femorales y estabilidad',
              name: 'Marcha Sostenida en Puente de Glúteos',
              targetArea: 'Glúteos firmes, parte trasera del muslo y faja pélvica',
              durationOrReps: '3 series de 12 pasos alternados',
              equipment: 'Tapete o alfombra',
              whyForPhase: 'Trabaja resistencia profunda de glúteos con ritmo pausado estilo Pilates.',
              explanation: 'Sube a puente de glúteos tradicional con ambos pies en el piso. Sin dejar que la pelvis baje ni un centímetro, despega un pie 5 cm elevando la rodilla, apoya de nuevo y alterna con la otra pierna como marchando lento.',
              tips: 'Aprieta el glúteo de la pierna que se queda en el suelo justo antes de levantar el otro pie.',
              visualPose: {
                startPose: 'En puente de glúteos alto con caderas alineadas de hombros a rodillas.',
                actionPose: 'Alterna despegar un pie ligeramente manteniendo la pelvis alta y nivelada.',
                breathing: '🌬️ Inhala con ambos pies apoyados ➔ 💨 Exhala al despegar una rodilla.',
                keyCheckpoints: [
                  'Pelvis no se hunde al cambiar de pie',
                  'Costillas cerradas y abdomen firme',
                  'Empuje desde el talón apoyado'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=marcha+en+puente+de+gluteos+glute+bridge+march'
            },
            {
              id: 'l5_side_plank_knee',
              dayNumber: 5,
              focusMuscles: 'Oblicuos, cintura y flancos',
              name: 'Plancha Lateral con Rodilla Apoyada',
              targetArea: 'Oblicuos, cintura definida y estabilidad lateral',
              durationOrReps: '3 series de 25 a 30 seg por lado',
              equipment: 'Tapete o colchoneta',
              whyForPhase: 'Tonifica los flancos y cintura sin presionar el abdomen inflamado premenstrual.',
              explanation: 'De costado apoyando el antebrazo justo debajo del hombro y ambas rodillas dobladas atrás. Despega la cadera del piso formando una línea diagonal recta desde rodillas hasta cabeza. Mantén firme y respira calmado.',
              tips: 'Empuja el tapete con el antebrazo para no colapsar el hombro hacia la oreja.',
              visualPose: {
                startPose: 'De lado sobre antebrazo bajo hombro, rodillas flexionadas alineadas con el torso.',
                actionPose: 'Eleva la cadera formando línea recta de rodillas a cabeza; mano libre en la cintura.',
                breathing: '🌬️ Inhala profundo manteniendo cintura firme ➔ 💨 Exhala largo sin bajar cadera.',
                keyCheckpoints: [
                  'Codo exactamente debajo del hombro',
                  'Cintura superior separada del suelo',
                  'Cuello en línea recta con la columna'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=plancha+lateral+con+rodillas+apoyadas+oblicuos+pilates'
            },
            {
              id: 'l5_side_plank_reach',
              dayNumber: 5,
              focusMuscles: 'Cintura esculpida y hombro estable',
              name: 'Plancha Lateral con Enhebrado de Aguja (Torsión Suave)',
              targetArea: 'Oblicuos profundos, cintura estrecha y movilidad dorsal',
              durationOrReps: '2 series de 8 giros por lado',
              equipment: 'Tapete o alfombra',
              whyForPhase: 'Estiliza la cintura y libera rigidez dorsal típica de la etapa premenstrual.',
              explanation: 'Desde la plancha lateral con rodillas apoyadas, estira el brazo libre arriba hacia el techo. Al exhalar, pasa ese brazo suavemente por debajo de tu cintura mirando atrás y vuelve a abrir arriba.',
              tips: 'Mantén la cadera elevada durante todo el giro del brazo.',
              visualPose: {
                startPose: 'Plancha lateral en antebrazo con rodillas apoyadas y brazo libre arriba.',
                actionPose: 'Pasa el brazo superior por debajo del torso girando suave el pecho.',
                breathing: '🌬️ Inhala abriendo brazo al techo ➔ 💨 Exhala enhebrando debajo.',
                keyCheckpoints: [
                  'Cadera alta constante',
                  'Movimiento fluido desde la espalda media',
                  'Antebrazo firme empujando el suelo'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=plancha+lateral+enhebrar+aguja+thread+the+needle+cintura'
            },
            {
              id: 'l6_inner_thigh_lift',
              dayNumber: 6,
              focusMuscles: 'Entre-pierna (aductores) y suelo pélvico',
              name: 'Elevación de Pierna Interna en Suelo (Pilates)',
              targetArea: 'Aductores (parte interna del muslo) y suelo pélvico',
              durationOrReps: '3 series de 15 elevaciones por pierna',
              equipment: 'Tapete o alfombra',
              whyForPhase: 'Moldea la cara interna de las piernas con control milimétrico mientras reduce retención.',
              explanation: 'Recostada de lado con la pierna inferior estirada por completo. Cruza el pie de la pierna superior por delante apoyándolo en el suelo (rodilla apuntando al techo). Eleva la pierna estirada de abajo hacia el techo en 2 segundos y baja sin tocar el piso.',
              tips: 'Empuja con el talón de la pierna inferior hacia arriba para activar toda la cara interna del muslo.',
              visualPose: {
                startPose: 'De costado, pierna inferior larga y pierna superior cruzada con pie apoyado al frente.',
                actionPose: 'Sube y baja lento la pierna inferior extendida activando el muslo interno.',
                breathing: '🌬️ Inhala abajo ➔ 💨 Exhala al elevar la pierna estirada.',
                keyCheckpoints: [
                  'Rodilla de pierna inferior completamente extendida',
                  'Cadera quieta sin rodar hacia atrás',
                  'Movimiento controlado sin impulso brusco'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=elevacion+pierna+interna+pilates+aductores+entrepierna'
            },
            {
              id: 'l6_inner_thigh_pulse',
              dayNumber: 6,
              focusMuscles: 'Aductores profundos',
              name: 'Pulsos Finales de Entre-pierna en Tapete',
              targetArea: 'Aductores altos y tono interno del muslo',
              durationOrReps: '2 series de 20 pulsos cortos por lado',
              equipment: 'Tapete o alfombra',
              whyForPhase: 'Completa la tonificación de aductores estilo Pilates con mínima fatiga general.',
              explanation: 'Justo al terminar las elevaciones de pierna interna, mantén la pierna inferior arriba en su punto más alto y realiza 20 pulsos cortos hacia el techo de 2 centímetros antes de descansar.',
              tips: 'Mantén los hombros relajados y la mano de apoyo ligera frente al pecho.',
              visualPose: {
                startPose: 'Misma posición lateral con pierna inferior elevada en el punto alto.',
                actionPose: 'Pequeños pulsos ascendentes desde el talón manteniendo tensión en el muslo interno.',
                breathing: '🌬️ Respira fluido y constante durante los 20 pulsos.',
                keyCheckpoints: [
                  'Pierna completamente recta',
                  'No dejar caer el pie entre pulsos',
                  'Cadera estable'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=pilates+pulsos+aductores+cara+interna+muslos'
            },
            {
              id: 'l7_superman_swim',
              dayNumber: 7,
              focusMuscles: 'Espalda alta/baja, postura y glúteos',
              name: 'Elevación "Nado Suave" Boca Abajo',
              targetArea: 'Espalda alta y baja, postura estilizada y glúteos',
              durationOrReps: '3 series de 12 alternancias lentas',
              equipment: 'Tapete o toalla doblada',
              whyForPhase: 'Descomprime la postura cansada, estiliza la espalda y activa glúteos de forma suave.',
              explanation: 'Acostada boca abajo con piernas extendidas y brazos estirados al frente, mirando al tapete. Mete ligeramente el ombligo y despega un par de centímetros el brazo derecho y la pierna izquierda al mismo tiempo. Baja suave y alterna como nadando lento.',
              tips: 'Coloca una toalla delgada bajo la cadera si sientes presión en la pelvis al estar boca abajo.',
              visualPose: {
                startPose: 'Boca abajo en el tapete, frente mirando al piso, brazos y piernas largas.',
                actionPose: 'Eleva simultáneamente brazo derecho y pierna izquierda unos centímetros sin doblar rodilla.',
                breathing: '🌬️ Inhala abajo ➔ 💨 Exhala elevando brazo y pierna contrarios.',
                keyCheckpoints: [
                  'Cuello mirando al tapete (no hacia adelante)',
                  'Glúteo se contrae para levantar la pierna',
                  'Elevación corta y controlada'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=pilates+swimming+nado+espalda+gluteos+postura'
            },
            {
              id: 'l7_pilates_hundred_soft',
              dayNumber: 7,
              focusMuscles: 'Abdomen profundo y respiración Pilates',
              name: 'El Cien Suave de Pilates (Versión Tapete)',
              targetArea: 'Abdomen transverso y control respiratorio premenstrual',
              durationOrReps: '5 respiraciones largas (50 bombeos suaves)',
              equipment: 'Tapete o colchoneta',
              whyForPhase: 'Activa el abdomen profundo y oxigena el cuerpo cerrando la semana lútea sin inflamación.',
              explanation: 'Boca arriba con espalda lumbar pegada al piso y piernas dobladas en mesa a 90° (cabeza apoyada o apenas despegada si te sientes cómoda). Estira brazos paralelos al suelo y haz pequeños bombeos hacia arriba/abajo: 5 bombeos inhalando, 5 bombeos exhalando.',
              tips: 'Si sientes el cuello cargado, apoya la cabeza en el piso todo el ejercicio: el abdomen trabaja igual.',
              visualPose: {
                startPose: 'Boca arriba, rodillas en mesa a 90° y brazos largos suspendidos junto a caderas.',
                actionPose: 'Bombea los brazos firmes unos centímetros al ritmo de 5 tiempos inhalando y 5 exhalando.',
                breathing: '🌬️ Inhala en 5 bombeos cortos ➔ 💨 Exhala en 5 bombeos largos.',
                keyCheckpoints: [
                  'Espalda baja pegada al suelo',
                  'Brazos firmes desde los hombros',
                  'Cabeza cómoda sin jalar el cuello'
                ]
              },
              videoSearchUrl: 'https://www.youtube.com/results?search_query=el+cien+pilates+principiantes+abdomen+suave'
            },
          ],
        };
        break;
    }

    // SI EXISTE ANÁLISIS DE LA IA PARA LOS GUSTOS DE LA USUARIA, SE ADAPTAN LAS RECOMENDACIONES
    const aiAdaptation = profile?.aiPreferencesAnalysis?.phaseAdaptations?.[phase];
    if (aiAdaptation) {
      return {
        ...details,
        nutrition: aiAdaptation.nutrition || details.nutrition,
        metabolism: aiAdaptation.metabolism || details.metabolism,
        exercise: aiAdaptation.exercise || details.exercise,
        sweetOrCravingTip: aiAdaptation.sweetOrCravingTip,
        aiAdapted: true,
      };
    }

    return details;
  }
}
