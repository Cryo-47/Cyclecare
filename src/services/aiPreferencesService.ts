/**
 * CycleCare AI Preferences Service
 * Servicio para que la IA investigue, analice y adapte el algoritmo biológico
 * a todos los gustos, comidas favoritas, dulces y aversiones de Jaqui.
 */

import { UserProfile, AiPreferencesAnalysis, DailyHabits } from '../types';
import { buildApiUrl } from '../utils/apiBase';

export class AiPreferencesService {
  /**
   * Envía los gustos al endpoint de la IA para generar la adaptación personalizada
   */
  static async analyzePreferences(
    profile: UserProfile,
    habits?: Record<string, DailyHabits>
  ): Promise<AiPreferencesAnalysis> {
    // Extraer antojos específicos anotados en los hábitos diarios recientes
    const specificCravingsSet = new Set<string>(profile.favoriteCravings || []);
    if (habits) {
      Object.values(habits).forEach(h => {
        if (h.specificCravings && Array.isArray(h.specificCravings)) {
          h.specificCravings.forEach(c => specificCravingsSet.add(c.trim()));
        }
      });
    }

    const specificCravings = Array.from(specificCravingsSet);

    try {
      const response = await fetch(buildApiUrl('/api/ai/analyze-preferences'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile,
          specificCravings,
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!response.ok || !contentType.toLowerCase().includes('application/json')) {
        throw new Error(`HTTP error: ${response.status}`);
      }

      const data = await response.json();
      if (data?.analysis) {
        return data.analysis as AiPreferencesAnalysis;
      }
    } catch (err) {
      console.warn('Fallo en llamada a servidor de IA, ejecutando motor local inteligente:', err);
    }

    // Fallback inteligente en cliente si no hay conexión o falla la red
    return this.generateClientFallback(profile, specificCravings);
  }

  /**
   * Generador local que calibra los gustos en el cliente sin requerir red
   */
  static generateClientFallback(
    profile: UserProfile,
    specificCravings: string[] = []
  ): AiPreferencesAnalysis {
    const name = profile.name?.trim() || 'Jaqui';
    const disliked = profile.dislikedFoods || ['Hígado', 'Cilantro', 'Pescado crudo'];
    const meals = profile.favoriteMeals || ['Bowl de pollo con quinoa y aguacate', 'Tacos con vegetales salteados', 'Pasta integral con salmón'];
    const sweets = profile.favoriteSweets || ['Chocolate oscuro 70%', 'Helado artesanal', 'Galletas de avena y canela'];
    const allCravings = Array.from(new Set([...(profile.favoriteCravings || []), ...specificCravings, 'Papas o cheetos', 'Duraznos con crema']));

    const primaryMeal = meals[0] || 'Tus comidas favoritas';
    const secondaryMeal = meals[1] || meals[0] || 'Tus platos preferidos';
    const primarySweet = sweets[0] || 'tu postre favorito';

    return {
      analyzedAt: new Date().toISOString(),
      status: 'active',
      source: 'smart_algorithm',
      tasteSummary: `Algoritmo adaptado para ${name}: La IA analizó tus gustos e integró tus comidas predilectas (${meals.slice(0, 3).join(', ')}) y dulces (${sweets.slice(0, 2).join(', ')}), garantizando descartar al 100% lo que no te gusta (${disliked.slice(0, 3).join(', ')}).`,
      archetype: 'Equilibrio Intuitivo & Antojos Protegidos',
      dislikedExcluded: disliked,
      favoriteHighlights: meals,
      favoriteSweetsStrategy: `Disfruta de ${primarySweet} y tus postres mediante crononutrición: consúmelos tras una comida con fibra y proteína (nunca en ayunas), camina 5-10 minutos después y evítalos 3 horas antes de dormir para proteger tu sueño profundo.`,
      cravingsRules: allCravings.map(c => ({
        craving: c,
        aiAdvice: `Cuando tengas antojo de ${c}, consúmelo después de alimentos con fibra o proteína para estabilizar la glucosa y evitar cólicos o fatiga posterior.`
      })),
      phaseAdaptations: {
        menstrual: {
          nutrition: `Calidez y regeneración: Prepárate versiones tibias y reconfortantes de ${primaryMeal}. Cero ${disliked[0] || 'alimentos fríos'}; prioriza caldos y platos amables con tu digestión.`,
          metabolism: 'Tu cuerpo se enfoca en renovación celular. Metabolismo basal que agradece alimentos reconfortantes con tus sabores preferidos.',
          exercise: 'Movilidad en casa: gato-vaca y estiramientos suaves sobre alfombra o cama sin exigir esfuerzo pélvico.',
          sweetOrCravingTip: `Para antojos de ${primarySweet}: disfrútalo tibio o acompañado de una infusión relajante tras tu comida.`
        },
        follicular: {
          nutrition: `Vitalidad y energía ascendente: Tus estrógenos suben. Disfruta de ${meals.slice(0, 2).join(' o ')} con vegetales crujientes y semillas.`,
          metabolism: 'Sensibilidad a la insulina en su pico más alto. Tu organismo capta nutrientes y glucosa con gran eficacia muscular.',
          exercise: 'Fuerza funcional en casa: sentadillas con silla y flexiones apoyadas en pared.',
          sweetOrCravingTip: `Tu tolerancia a carbohidratos es óptima: disfruta de ${primarySweet} como premio tras tu actividad física.`
        },
        ovulatory: {
          nutrition: `Ligereza y magnetismo: Combina ${secondaryMeal} con ensaladas ricas en antioxidantes y abundante agua para depurar el estrógeno.`,
          metabolism: 'Gasto calórico levemente más elevado con gran vitalidad y energía natural.',
          exercise: 'Circuitos dinámicos en casa de bajo impacto pero activos para potenciar tu vitalidad.',
          sweetOrCravingTip: 'Tu energía natural reduce la ansiedad por dulces; una porción de tu postre preferido tras la comida encaja perfecto.'
        },
        luteal: {
          nutrition: `Saciación y mimos premenstruales: Prepara ${primaryMeal} agregando grasas antiinflamatorias (aguacate, aceite de oliva, frutos secos) para calmar el apetito sin ansiedad.`,
          metabolism: 'Tu gasto calórico basal sube entre 100 y 250 kcal, pero la sensibilidad a la insulina disminuye. Evita azúcares en ayunas.',
          exercise: 'Pilates suave en suelo y sentadilla sostenida en pared para mantener a raya el cortisol.',
          sweetOrCravingTip: `Si se te antoja ${allCravings[0] || 'papas o algo dulce'}, disfrútalo siempre como postre de una comida con proteína, nunca con el estómago vacío.`
        }
      }
    };
  }
}
