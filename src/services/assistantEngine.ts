/**
 * CycleCare Assistant Engine
 * Arquitectura híbrida ultra-eficiente:
 * 1. Capa Local de Reglas Clínicas y Reconocimiento de Contexto en Tiempo Real (0 tokens, instantánea, 100% offline).
 * 2. Capa LLM Fallback (Gemini 3.8 Flash en /api/assistant/chat) únicamente cuando se requiere síntesis avanzada.
 * 
 * Regla de oro: Respuestas concisas (máximo 3-4 oraciones), empáticas y fundamentadas en los datos de la usuaria.
 */

import { CyclePrediction, DailyHabits, DayRecord, RiskEvaluation, UserProfile } from '../types';
import { CycleEngine } from './cycleEngine';
import { buildApiUrl } from '../utils/apiBase';

export interface AssistantContext {
  profile: UserProfile;
  prediction: CyclePrediction;
  todayRecord?: DayRecord;
  todayHabits?: DailyHabits;
  risks: RiskEvaluation[];
  recentRecords: Record<string, DayRecord>;
  recentHabits: Record<string, DailyHabits>;
}

export class AssistantEngine {
  /**
   * Intenta responder la pregunta con el motor local de reglas clínicas y datos del usuario.
   * Retorna { reply: string, source: 'local_rules' } si hace match, o null si amerita LLM.
   */
  static matchLocalRule(query: string, context: AssistantContext): { reply: string; source: 'local_rules' } | null {
    const q = query.toLowerCase().trim();
    const phase = context.prediction.currentPhase;
    const cycleDay = context.prediction.cycleDay;
    const userName = context.profile.name || 'Jaqueline';

    // 1. Pregunta sobre fase actual, recomendaciones de hoy y alimentación de fase
    if (
      q.includes('fase') || 
      q.includes('en que fase estoy') || 
      (q.includes('hoy') && (q.includes('que comer') || q.includes('que hacer') || q.includes('recomendacion')))
    ) {
      const phaseData: Record<string, { name: string; advice: string }> = {
        menstrual: {
          name: 'Menstrual',
          advice: 'Tus hormonas están en su punto más bajo: prioriza caldos calientes ricos en hierro (lentejas, espinacas) y descanso reparador para renovar el endometrio sin fatiga.',
        },
        follicular: {
          name: 'Folicular',
          advice: 'Tus estrógenos ascienden y la sensibilidad a la insulina es óptima: aprovecha para entrenar fuerza con mayor intensidad y consumir vegetales crucíferos y fermentados.',
        },
        ovulatory: {
          name: 'Ovulatoria (Ventana Fértil)',
          advice: 'Estás en tu pico hormonal y de vitalidad: mantén una hidratación rica en electrolitos y apoya al hígado con antioxidantes (arándanos) para metabolizar los estrógenos.',
        },
        luteal: {
          name: 'Lútea',
          advice: 'La progesterona eleva tu gasto calórico (~150 kcal): añade magnesio (cacao 85%), batata y grasas saludables para estabilizar la serotonina y evitar antojos de azúcar.',
        },
      };

      const current = phaseData[phase] || phaseData.follicular;
      if (context.prediction.hasCycleData === false || cycleDay === 0) {
        return {
          reply: `Hola ${userName}, aún no tienes un inicio de periodo registrado en tu Calendario para calcular tu fase exacta. Si anotas tu último periodo (o el de hoy), al instante adaptaré tus consejos de nutrición y energía 🌸`,
          source: 'local_rules',
        };
      }
      return {
        reply: `Hola ${userName}, hoy estás en el día ${cycleDay} de tu ciclo, en plena fase ${current.name}. ${current.advice} Escuchar el ritmo biológico de cada fase previene la fatiga reactiva.`,
        source: 'local_rules',
      };
    }

    // 1.b Alerta médica real sobre Coca-Cola, refrescos y bebidas azucaradas (azúcar líquida)
    if (
      q.includes('coca') || 
      q.includes('refresco') || 
      q.includes('soda') || 
      q.includes('pepsi') || 
      q.includes('bebida azucarada') ||
      q.includes('dos cocas') ||
      q.includes('tomar coca') ||
      q.includes('jarabe de maiz')
    ) {
      return {
        reply: `⚠️ Ojo con esto con todo el amor, ${userName}: Tomarte dos Coca-Colas a la semana no es un simple antojito inocente; son ~75g de azúcar líquida de alta fructosa (casi 20 cucharadas de azúcar) directo a tus venas sin nada de fibra.

1) Tu hígado es el único que procesa la fructosa y, al no poder con tanta de golpe, la convierte en grasa visceral (hígado graso).
2) Provoca un pico salvaje de insulina que luego se desploma, dejándote con fatiga extrema y más antojos voraces 90 min después.
3) Lo más delicado para nosotras: la insulina alta estimula a tus ovarios a producir más testosterona libre, lo que provoca la aparición de vello o bozo oscuro en la zona del bigote, caída de cabello en la coronilla y cólicos menstruales mucho más inflamatorios.

💡 Alternativa rica y segura: Cuando se te antoje algo con gas, prepárate agua mineral helada con bastante limón y una pizca de sal, o una kombucha. Y si de plano tomas refresco, elige versión Zero de forma ocasional y nunca con la pancita vacía.`,
        source: 'local_rules',
      };
    }

    // 1.c Triaje empático y preguntas activas de seguimiento en malestar agudo (estómago, náusea, vómito, llanto)
    if (
      q.includes('duele el estomago') ||
      q.includes('dolor de estomago') ||
      q.includes('pancita') ||
      q.includes('ganas de llorar') ||
      q.includes('vomitar') ||
      q.includes('vomito') ||
      q.includes('nausea') ||
      q.includes('nauseas') ||
      q.includes('asco') ||
      q.includes('retortijon') ||
      q.includes('me siento muy mal')
    ) {
      return {
        reply: `¡Ay ${userName}! Qué feo se siente cuando la pancita te duele, tienes náuseas y te dan ganas de llorar. Te entiendo muchísimo y es completamente normal: cuando el estómago se inflama, se activa el nervio vago y las emociones se ponen a flor de piel. 🌸

Para ayudarte con precisión, cuéntame:
1. ¿Qué fue lo último que comiste o tomaste hoy?
2. ¿Ya te tomaste alguna pastilla para el dolor o te has preparado algún tecito?
3. ¿Sientes que el vómito es por indigestión o por un cólico menstrual muy intenso?

✨ Mientras tanto, haz esto ahorita mismo:
• Postura de rescate: Recuéstate sobre tu costado izquierdo en posición fetal con un cojín entre las rodillas (esto ayuda a que el estómago se vacíe y no haya reflujo) o en postura del niño con una almohada tibia en el vientre.
• Respiración 4-7-8: Inhala en 4 seg por la nariz, sostén 7 seg y exhala suave en 8 seg por la boca para calmar el reflejo nauseoso y el llanto.
• Té medicinal: Prepara manzanilla con una rebanadita de jengibre y tómala a sorbitos mínimos cada 3-5 minutos (nunca un vaso lleno de golpe).
• Alimentos suaves: Cuando baje el asco, come solo caldito tibio o arroz blanco cocido.
🚨 Si el dolor es insoportable en el lado derecho abajo o vomitas sangre o no retienes agua por más de 6 horas, avísale a tu novio o a un médico de inmediato.`,
        source: 'local_rules',
      };
    }

    // 1.d Compensador amable de comilonas (Pre-comida y Post-comida para domingos, fiestas o atracones)
    if (
      q.includes('comer mucho') ||
      q.includes('comi mucho') ||
      q.includes('comere mucho') ||
      q.includes('comi demasiado') ||
      q.includes('comere demasiado') ||
      q.includes('comer pesado') ||
      q.includes('comi pesado') ||
      q.includes('comilona') ||
      q.includes('atracon') ||
      q.includes('comi de mas') ||
      q.includes('voy a comer de mas') ||
      q.includes('fiesta el domingo') ||
      q.includes('el domingo comi') ||
      q.includes('el domingo voy a comer') ||
      q.includes('comi pizza') ||
      q.includes('comi tacos') ||
      q.includes('me atasque') ||
      q.includes('comi un buen') ||
      q.includes('voy a comer un buen')
    ) {
      const isPre = q.includes('voy a') || q.includes('va a') || q.includes('el domingo voy') || q.includes('tengo una fiesta') || q.includes('manana voy');
      if (isPre) {
        return {
          reply: `¡Mi niña hermosa! Ante todo: ¡a disfrutar con todo tu corazón! Un domingo en familia o una salida rica no arruina nada de tu salud ni de tu peso. Para que lo disfrutes al máximo y tu cuerpo no sufra pesadez ni picos de glucosa, cuéntame qué cosas calculas que vas a comer (¿tacos, pizza, pastel, refresco?).

✨ Mientras tanto, ten en mente estas 3 reglas de oro:
1. ¡JAMÁS llegues en ayunas!: Desayuna huevito o proteína normal. Llegar con hambre voraz dispara la insulina al triple y te hace comer con ansiedad.
2. Pre-carga de fibra 15 min antes: Tómate 1 vaso de agua con 1 cucharada de chía o come un pepino/hojas verdes antes de salir. Su fibra soluble forma una red en tu estómago que frena la absorción rápida de grasas y azúcares.
3. Al terminar: Platica caminando 10 minutitos con alguien en vez de sentarte de golpe.

💡 Recuerda que en la pestaña de **Hábitos** tienes el «Compensador Amable de Comilonas» donde puedes activar este protocolo con un solo toque.`,
          source: 'local_rules',
        };
      } else {
        return {
          reply: `¡Tranquila ${userName}, hermosa! Respira hondo y suelta toda culpa: un domingo de comilona NO te hace subir grasa corporal. 🌸

🔬 Lo que ocurre biológicamente:
Por cada gramo de carbohidrato que comiste, tu cuerpo almacena de 3 a 4 gramos de agua intracelular y el sodio de los condimentos retiene líquidos. Si te pesas y ves 1 o 2 kilos de más, ¡es 100% agua retenida!

Para que tu cuerpo lo compense hoy de forma amable y científica, cuéntame qué cosas comiste (¿tacos, pizza, refresco, botanas, postre?). Y aplica este protocolo:
1. 🚶‍♀️ Caminata GLUT4 de 15 minutos: Caminar suave abre compuertas en tus músculos (receptores GLUT4) que absorben el exceso de glucosa SIN requerir más insulina.
2. 💧 2.5 Litros de agua con limón: El ácido cítrico y los minerales activan tus riñones para soltar el agua y sodio retenidos.
3. 🥗 Próxima comida: Cero castigos de pasar hambre. Come proteína limpia (huevito o pechuga) con verduras al vapor o caldo calientito.
4. 🍵 Para la pesadez: Un té calientito de manzanilla con jengibre o menta.

💡 Puedes tocar en la pestaña **Hábitos** el «Compensador Amable de Comilonas» para activar estos ajustes automáticamente en tu día.`,
          source: 'local_rules',
        };
      }
    }

    // 2. Antojos de dulce, azúcar, postres y cómo comer dulce libremente
    if (q.includes('antojo') || q.includes('azucar') || q.includes('dulce') || q.includes('chocolate') || q.includes('postre') || q.includes('pan') || q.includes('harina')) {
      const sleepHours = context.todayHabits?.sleepHours && context.todayHabits.sleepHours > 0 ? context.todayHabits.sleepHours : null;
      const hadSlumps = context.todayHabits?.meals?.some(m => m.postMealEnergy === 'slump');
      const favSweets = context.profile.favoriteSweets?.join(', ') || 'tus postres favoritos';
      const favMeals = context.profile.favoriteMeals?.join(', ') || 'tus platos preferidos';

      if (q.includes('como comer dulce') || q.includes('dulce favorito') || q.includes('postre') || q.includes('sin pico') || q.includes('libre de comer') || q.includes('antojo de dulce')) {
        return {
          reply: `¡Puedes disfrutar libremente de ${favSweets}! Aplica la regla del postre vestido: consúmelo justo tras almorzar o cenar (con fibra y proteína previas), camina 10 min y hazlo antes de las 20:00 hs para que la glucosa no bloquee tu melatonina nocturna ni fragmente tu sueño.`,
          source: 'local_rules',
        };
      }

      if (sleepHours !== null && sleepHours < 6.5) {
        return {
          reply: `Registraste ${sleepHours}h de sueño anoche; el descanso corto eleva la grelina y el cortisol, obligando a tu cerebro a pedir glucosa rápida. Si tienes apetencia por ${favSweets}, acompáñalo de un vaso grande de agua y cómelos tras tu comida principal para amortiguar el pico en 15 minutos sin generar rebote.`,
          source: 'local_rules',
        };
      }

      if (hadSlumps) {
        return {
          reply: `Tuviste somnolencia tras una comida previa hoy, indicando una hipoglucemia reactiva que despierta antojo de azúcar. Para cortar el círculo vicioso, camina 10 minutos y reserva ${favSweets} para después de una comida sólida rica en proteína.`,
          source: 'local_rules',
        };
      }

      if (phase === 'luteal') {
        return {
          reply: `En tu fase lútea actual, la progesterona disminuye levemente la serotonina y estimula el apetito por carbohidratos. Puedes incluir ${favSweets} o carbohidratos complejos de tus comidas favoritas (${favMeals}) acompañados de canela o cacao 70% sin descompensar tu curva insulínica.`,
          source: 'local_rules',
        };
      }

      return {
        reply: `Para disfrutar de ${favSweets} sin consecuencias negativas, consúmelo como postre tras una comida con fibra y proteína sólida, nunca en ayunas. Y evita tomarlo después de las 20:00 hs para proteger la regeneración celular durante el sueño profundo.`,
        source: 'local_rules',
      };
    }

    // 2.b Preferencias de comidas, cosas que no le gustan y rutina alimentaria
    if (
      q.includes('no me gusta') || 
      q.includes('comida favorita') || 
      q.includes('plato favorito') || 
      q.includes('que puedo comer') || 
      q.includes('rutina de comida') ||
      q.includes('que no me gusta')
    ) {
      const dislikes = context.profile.dislikedFoods?.length ? context.profile.dislikedFoods.join(', ') : 'los ingredientes que no toleras';
      const favMeals = context.profile.favoriteMeals?.length ? context.profile.favoriteMeals.join(', ') : 'tus platos principales habituales';
      const favSweets = context.profile.favoriteSweets?.length ? context.profile.favoriteSweets.join(', ') : 'tus dulces preferidos';

      return {
        reply: `En tu plan personalizado tienes total libertad de excluir ${dislikes}. Priorizamos tus comidas favoritas (${favMeals}) estructuradas con vegetales y proteína limpia, y puedes darte el gusto de comer ${favSweets} como postre antes de las 20:00 hs para que tu descanso nocturno sea impecable.`,
        source: 'local_rules',
      };
    }

    // 2.c Pregunta sobre vellito en el bozo/bigote, sospecha de resistencia a la insulina o test
    if (
      q.includes('vellito') ||
      q.includes('bozo') ||
      q.includes('bigote') ||
      q.includes('barbilla') ||
      q.includes('hirsutismo') ||
      q.includes('tengo resistencia') ||
      q.includes('test de insulina') ||
      q.includes('homa')
    ) {
      const pastTest = context.profile.insulinResistanceTest;
      const testStatus = pastTest 
        ? `En tu última autoevaluación identificaste ${pastTest.symptomsCount} de 8 señales (${pastTest.level === 'low' ? '🟢 Baja probabilidad' : pastTest.level === 'moderate' ? '🟡 Alerta temprana' : '🔴 Indicios notorios'}).`
        : 'Puedes realizar el nuevo Test de Autoevaluación de 8 preguntas en la pestaña de Prevención.';

      return {
        reply: `¡Excelente pregunta ${userName}! Tu observación es muy certera: cuando el cuerpo produce insulina de más para controlar la glucosa, esa insulina estimula directamente a los ovarios a secretar testosterona libre (andrógenos). Esto provoca que aparezca vellito más grueso u oscuro en el bozo/bigote, barbilla o patillas, además de retrasar los ciclos y provocar somnolencia tras comer. ${testStatus} En la pestaña Prevención puedes hacer el test completo y descargar la lista exacta de estudios de sangre (Índice HOMA-IR) para llevar a tu doctor sin pena.`,
        source: 'local_rules',
      };
    }

    // 2.d Motivos reales para mejorar sueño y dieta (Beneficios tangibles a corto plazo: 24h, 3d, 7d, ciclo)
    if (
      q.includes('motivos para') ||
      q.includes('que gano') ||
      q.includes('para que sirve dormir') ||
      q.includes('para que sirve comer bien') ||
      q.includes('no tengo motivacion') ||
      q.includes('por que esforzarme') ||
      q.includes('de que sirve') ||
      q.includes('vale la pena') ||
      q.includes('beneficios a corto plazo') ||
      q.includes('para que mejorar') ||
      q.includes('que gano si') ||
      q.includes('que gana mi cuerpo')
    ) {
      return {
        reply: `¡Vale absolutamente cada segundo, ${userName} hermosa! Y lo más motivante es que NO tienes que esperar 6 meses para notar cambios. Tu cuerpo te premia casi de inmediato:

⚡ EN 24 HORAS (Mañana mismo):
• Adiós al bajón aplastante de las 4 PM: la grelina se calma y no tienes esa urgencia desesperada por azúcar.
• Te despiertas con la mente despejada y ojos ligeros (sin hinchazón en párpados ni manos).

🪞 EN 3 DÍAS:
• Piel más luminosa y con menos grasa en la barbilla y mandíbula.
• Vientre visiblemente deshinchado: tu intestino deja de fermentar gases irritantes y tu ropa te queda súper cómoda.
• Emociones estables: sin esa sensación de querer llorar de la nada por la tarde.

🌸 EN 7 DÍAS:
• Freno a los andrógenos ováricos: la insulina baja evita que el vellito del bozo/bigote se engrose y frena la caída de cabello.
• Tu cuerpo empieza a quemar la grasa acumulada en el bajo vientre en vez de almacenarla.
• Sueño continuo sin despertarte a mitad de la noche.

🩸 EN TU PRÓXIMO CICLO:
• Cólicos entre 50% y 70% más suaves (menos prostaglandinas inflamatorias).
• Ciclo puntual sin retrasos angustiantes de 40 días.

💖 Puedes ver todos los detalles interactivos en el módulo «✨ Beneficios a Corto Plazo» en la pestaña de Hábitos. ¡Estoy contigo en cada paso!`,
        source: 'local_rules',
      };
    }

    // 3. Riesgos metabólicos: Insulina, Prediabetes, SOP, Fatiga
    if (q.includes('riesgo') || q.includes('insulina') || q.includes('sop') || q.includes('prediabetes') || q.includes('fatiga') || q.includes('metabolico')) {
      const ir = context.risks.find(r => r.id === 'insulin_resistance');
      const pcos = context.risks.find(r => r.id === 'pcos');
      const fatigue = context.risks.find(r => r.id === 'chronic_fatigue');

      if (ir?.isInsufficientData || pcos?.isInsufficientData) {
        return {
          reply: `Tu motor de riesgos está en periodo de calibración confiable porque se requieren al menos 7 días de hábitos continuos y 3 ciclos registrados. Con tus datos actuales no se aprecian signos de alarma. Sigue registrando tus comidas y descanso para afinar la evaluación.`,
          source: 'local_rules',
        };
      }

      const activeAlerts = context.risks.filter(r => r.level === 'elevated' || r.level === 'high');
      if (activeAlerts.length === 0) {
        return {
          reply: `Tus scores de salud metabólica están en rangos óptimos: Resistencia a la Insulina (${ir?.score || 10}%), SOP (${pcos?.score || 12}%) y Fatiga (${fatigue?.score || 8}%). Tus hábitos actuales de sueño y comidas protegen adecuadamente tu equilibrio neuroendocrino.`,
          source: 'local_rules',
        };
      }

      const topRisk = activeAlerts[0];
      return {
        reply: `El área que muestra mayor atención preventiva es ${topRisk.name} (${topRisk.score}%). El factor clave a optimizar es: ${topRisk.evidenceFactors[0] || 'la regularidad de tus horarios y comidas'}. La recomendación principal es caminar 10-15 min tras almorzar y asegurar 7.5h de descanso.`,
        source: 'local_rules',
      };
    }

    // 4. Fertilidad, ovulación y posibilidad de embarazo
    if (q.includes('embarazo') || q.includes('embarazar') || q.includes('fertil') || q.includes('ovulacion') || q.includes('puedo quedar')) {
      if (context.prediction.hasCycleData === false || cycleDay === 0) {
        return {
          reply: `Aún no has registrado fechas de menstruación en tu Calendario para estimar tu ventana fértil u ovulación. Recuerda usar siempre protección confiable si no buscas un embarazo.`,
          source: 'local_rules',
        };
      }
      const isFertile = phase === 'ovulatory';
      return {
        reply: isFertile
          ? `Te encuentras en tu ventana fértil (alrededor del día ${cycleDay}). La probabilidad de concepción es elevada en estos días; si no buscas un embarazo, utiliza siempre método de barrera confiable.`
          : `Hoy tu probabilidad de fertilidad es baja (fase ${phase}, día ${cycleDay}). No obstante, ningún calendario algorítmico garantiza anticoncepción al 100% debido a posibles ovulaciones extemporáneas. Mantén siempre protección si no deseas concebir.`,
        source: 'local_rules',
      };
    }

    // 5. Dolor, cólicos, inflamación o síntomas menstruales
    if (q.includes('dolor') || q.includes('colico') || q.includes('colicos') || q.includes('cramps') || q.includes('inflamacion') || q.includes('hinchazon') || q.includes('va mas alla')) {
      const crampsLevel = context.todayRecord?.crampsPainLevel || 0;
      if (crampsLevel > 10) {
        return {
          reply: `Registraste cólicos en nivel ${crampsLevel}/20. En CycleCare, los valores de 11 a 20 representan dolor que va más allá de lo convencional e incapacitante. El dolor que te impide levantarte nunca debe normalizarse: acude con tu especialista para evaluar endometriosis o adenomiosis, y mientras tanto recurre a calor local y magnesio bisglicinato.`,
          source: 'local_rules',
        };
      }
      return {
        reply: `Nuestra escala de cólicos va del 1 al 20: 1 a 10 es dolor común, y más de 10 es dolor extremo que va más allá. Para cólicos leves o moderados (${crampsLevel > 0 ? `nivel ${crampsLevel}/20` : 'habituales'}), aplica calor local en el bajo vientre, toma infusión de jengibre y 200 mg de magnesio para relajar el miometrio.`,
        source: 'local_rules',
      };
    }

    // 6. Sueño, descanso y pantallas nocturnas
    if (q.includes('sueño') || q.includes('dormir') || q.includes('insomnio') || q.includes('pantalla') || q.includes('pantallas') || q.includes('despertar')) {
      const sleepHours = context.todayHabits?.sleepHours && context.todayHabits.sleepHours > 0 ? context.todayHabits.sleepHours : null;
      return {
        reply: `${sleepHours !== null ? `Tu último registro fue de ${sleepHours}h de sueño.` : 'Aún no has registrado tus horas de sueño hoy.'} Para optimizar la regeneración suprarrenal, cena 2.5 horas antes de acostarte y reduce luces frías a partir de las 21:30 hs. Desconectar pantallas 45 min antes favorece la melatonina, pero lo más importante es sostener un horario fijo de despertar.`,
        source: 'local_rules',
      };
    }

    // 7. Regularidad del ciclo menstrual
    if (q.includes('regular') || q.includes('irregular') || q.includes('mi ciclo') || q.includes('duracion')) {
      const hasEnough = context.prediction.hasSufficientCycles;
      if (!hasEnough) {
        return {
          reply: `Llevas ${context.prediction.totalCyclesCount} ciclo(s) registrado(s). Para determinar una regularidad matemática confiable se requieren al menos 3 a 4 ciclos consecutivos. Por ahora, tu duración estimada es de ${context.prediction.cycleLength} días, dentro del rango fisiológico normal.`,
          source: 'local_rules',
        };
      }
      return {
        reply: `Tus ciclos promedian ${context.prediction.cycleLength} días, lo cual entra en el estándar ovulatorio saludable (24 a 35 días). Tu próximo periodo está proyectado para el ${context.prediction.nextPeriodDate}. Continuar anotando tu temperatura basal confirma la presencia de ovulación real.`,
        source: 'local_rules',
      };
    }

    // 8. Ejercicios en casa y rutinas físicas según la fase del ciclo
    if (
      q.includes('ejercicio') ||
      q.includes('ejercicios') ||
      q.includes('rutina') ||
      q.includes('entrenamiento') ||
      q.includes('entrenar') ||
      q.includes('actividad fisica') ||
      q.includes('deporte') ||
      q.includes('moverme') ||
      q.includes('calistenia') ||
      q.includes('en casa') ||
      q.includes('gym')
    ) {
      const phaseDetails = CycleEngine.getPhaseDetails(phase);
      const ex1 = phaseDetails.homeExercises[0];
      const ex2 = phaseDetails.homeExercises[1];

      return {
        reply: `Para tu ${phaseDetails.title}, priorizamos ejercicios 100% en casa: 1) "${ex1.name}" (${ex1.durationOrReps}, usando ${ex1.equipment.toLowerCase()}): ${ex1.explanation} 2) "${ex2.name}" (${ex2.durationOrReps}): ${ex2.explanation} Consejo clave: ${ex1.tips}`,
        source: 'local_rules',
      };
    }

    // Si no coincide con ninguna regla clínica local, devolver null para activar Gemini LLM
    return null;
  }

  /**
   * Envía la consulta al asistente conversacional (Gemini 4 Hydrogen en /api/assistant/chat),
   * y únicamente recurre al motor local de reglas si está en modo offline o el servidor no responde.
   */
  static async askAssistant(
    query: string,
    context: AssistantContext,
    conversationHistory: { role: 'user' | 'assistant'; content: string }[],
    offlineRulesOnly = false
  ): Promise<{ reply: string; source: 'local_rules' | 'gemini_ai' }> {
    const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;

    if (!offlineRulesOnly && isOnline) {
      try {
        const response = await fetch(buildApiUrl('/api/assistant/chat'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: query,
            context: {
              currentPhase: context.prediction.currentPhase,
              cycleDay: context.prediction.cycleDay,
              avgCycleLength: context.prediction.cycleLength,
              todayFlow: context.todayRecord?.flow || 'none',
              crampsPainLevel: context.todayRecord?.crampsPainLevel,
              energyLevel: context.todayRecord?.energyLevel,
              mood: context.todayRecord?.mood,
              todayNotes: context.todayRecord?.notes,
              recentSymptoms: context.todayRecord?.symptoms?.map((s) => s.name) || [],
              todayExercises:
                (context.todayRecord?.exercises || context.todayHabits?.exercises || []).map(
                  (ex) => `${ex.name} (${ex.durationOrReps})`
                ),
              todayMeals:
                context.todayHabits?.meals?.map((m) => `${m.type}: ${m.description}`) || [],
              todayCravings: context.todayHabits?.specificCravings || [],
              waterLiters: context.todayHabits?.waterLiters,
              habits: {
                sleepHours: context.todayHabits?.sleepHours && context.todayHabits.sleepHours > 0 ? context.todayHabits.sleepHours : null,
                sleepQuality: context.todayHabits?.sleepHours && context.todayHabits.sleepHours > 0 ? context.todayHabits.sleepQuality : null,
                activityLevel: context.todayHabits?.activityLevel || 'sin registrar',
              },
              activeRisks: context.risks
                .filter((r) => !r.isInsufficientData && r.level !== 'low')
                .map((r) => `${r.name}: ${r.level} (${r.score}%)`),
              profile: {
                name: context.profile.name,
                age: context.profile.age,
                birthDate: context.profile.birthDate,
                bmi:
                  context.profile.heightCm > 0
                    ? (
                        context.profile.currentWeightKg /
                        Math.pow(context.profile.heightCm / 100, 2)
                      ).toFixed(1)
                    : '22.0',
                dislikedFoods: context.profile.dislikedFoods || [],
                favoriteMeals: context.profile.favoriteMeals || [],
                favoriteSweets: context.profile.favoriteSweets || [],
              },
            },
            history: conversationHistory,
          }),
        });

        const contentType = response.headers.get('content-type') || '';
        if (response.ok && contentType.toLowerCase().includes('application/json')) {
          const data = await response.json();
          if (data.reply) {
            return {
              reply: data.reply,
              source: 'gemini_ai',
            };
          }
        }
      } catch (e) {
        console.warn('Llamada a Gemini LLM no disponible. Usando fallback local contextual:', e);
      }
    }

    // Fallback offline / sin conexión: usar reglas clínicas locales si aplican
    const localResult = this.matchLocalRule(query, context);
    if (localResult) {
      return localResult;
    }

    // Fallback conversacional amigable si tampoco hubo match offline
    const userName = context.profile.name || 'Jaqui';
    const cycleContextText =
      context.prediction.hasCycleData !== false && context.prediction.cycleDay > 0
        ? `tomando en cuenta que estás en tu día ${context.prediction.cycleDay} (fase ${context.prediction.currentPhase})`
        : 'mientras comienzas a registrar tus días en la app';
    return {
      reply: `Te escucho, ${userName} 🌸. Ahora mismo estoy sin conexión con el asistente inteligente, pero ${cycleContextText}, te sugiero mantener buena hidratación, priorizar alimentos con proteína y descansar según tu energía de hoy. Intenta enviarme tu mensaje de nuevo en cuanto vuelva la conexión para platicarlo a detalle.`,
      source: 'local_rules',
    };
  }
}
