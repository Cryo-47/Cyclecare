import express from 'express';
import http from 'http';
import path from 'path';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import {
  deleteCalendarRecordFromSupabase,
  listCalendarRecordsFromSupabase,
  syncMissingCalendarRecordsToSupabase,
  upsertCalendarRecordInSupabase,
} from './server/supabaseCalendar.ts';
import {
  deleteAssistantConversationFromSupabase,
  listAssistantConversationsFromSupabase,
  syncMissingAssistantConversationsToSupabase,
  upsertAssistantConversationInSupabase,
} from './server/supabaseAssistant.ts';
import {
  deleteHabitFromSupabase,
  listHabitsFromSupabase,
  syncMissingHabitsToSupabase,
  upsertHabitInSupabase,
} from './server/supabaseHabits.ts';
import {
  getProfileFromSupabase,
  upsertProfileInSupabase,
} from './server/supabaseProfile.ts';
import {
  deleteHistoricalCycleFromSupabase,
  listHistoricalCyclesFromSupabase,
  syncMissingHistoricalCyclesToSupabase,
  upsertHistoricalCycleInSupabase,
} from './server/supabaseHistory.ts';

dotenv.config();

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.use(express.json({ limit: '1mb' }));

// CORS estricto por lista blanca (útil si el frontend estático en GitHub Pages llama a este backend)
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

if (allowedOrigins.length > 0) {
  app.use('/api', (req, res, next) => {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin.replace(/\/+$/, '') : '';
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Accept');
    }
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    return next();
  });
}

// Initialize Google GenAI client if GEMINI_API_KEY is available
let ai: GoogleGenAI | null = null;
if (process.env.GEMINI_API_KEY) {
  try {
    ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  } catch (err) {
    console.error('Error initializing Gemini client:', err);
  }
}

// Health check endpoint
app.get('/api/health', (_req, res) => {
  const hasSupabaseCreds = Boolean(
    process.env.SUPABASE_URL &&
      process.env.SUPABASE_ANON_KEY &&
      process.env.SUPABASE_OWNER_TOKEN &&
      process.env.DATA_ENCRYPTION_KEY
  );
  res.json({
    status: 'ok',
    hasApiKey: !!process.env.GEMINI_API_KEY,
    hasSupabaseCalendar: hasSupabaseCreds,
    hasSupabaseHabits: hasSupabaseCreds,
    hasSupabaseAssistant: hasSupabaseCreds,
    hasSupabaseProfile: hasSupabaseCreds,
    hasSupabaseHistory: hasSupabaseCreds,
    appName: 'CycleCare',
    mode: process.env.NODE_ENV || 'development',
  });
});

// =========================================================================
// MÓDULO 1 (CALENDARIO) -> Conexión Segura a Supabase desde Backend
// Las claves SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_OWNER_TOKEN y DATA_ENCRYPTION_KEY
// permanecen exclusivamente en el servidor (.env) sin exponerse al cliente.
// =========================================================================
app.get('/api/calendar/records', async (_req, res) => {
  try {
    const result = await listCalendarRecordsFromSupabase();
    return res.json(result);
  } catch (err: any) {
    console.error('Error obteniendo registros del calendario en Supabase:', err?.message);
    return res.status(500).json({
      configured: true,
      tableReady: false,
      records: {},
      error: 'No se pudieron consultar los registros del calendario.',
    });
  }
});

app.put('/api/calendar/records/:date', async (req, res) => {
  try {
    const expectedDate = req.params.date;
    const result = await upsertCalendarRecordInSupabase(req.body, expectedDate);
    return res.json(result);
  } catch (err: any) {
    console.error('Error guardando registro del calendario en Supabase:', err?.message);
    const status = err?.message?.includes('inválid') || err?.message?.includes('coincide') ? 400 : 500;
    return res.status(status).json({
      error: err?.message || 'No se pudo guardar el registro diario.',
    });
  }
});

app.post('/api/calendar/sync', async (req, res) => {
  try {
    const records = Array.isArray(req.body?.records) ? req.body.records : [];
    const result = await syncMissingCalendarRecordsToSupabase(records);
    return res.json(result);
  } catch (err: any) {
    console.error('Error sincronizando registros iniciales del calendario:', err?.message);
    return res.status(500).json({
      error: 'No se pudo sincronizar el respaldo del calendario.',
    });
  }
});

app.delete('/api/calendar/records/:date', async (req, res) => {
  try {
    const targetDate = req.params.date;
    const result = await deleteCalendarRecordFromSupabase(targetDate);
    return res.json(result);
  } catch (err: any) {
    console.error('Error eliminando registro del calendario en Supabase:', err?.message);
    const status = err?.message?.includes('inválid') || err?.message?.includes('inexistente') ? 400 : 500;
    return res.status(status).json({
      error: err?.message || 'No se pudo eliminar el registro diario.',
    });
  }
});

// =========================================================================
// MÓDULO 2 (HÁBITOS) -> Conexión Segura a Supabase desde Backend
// =========================================================================
app.get('/api/habits/records', async (_req, res) => {
  try {
    const result = await listHabitsFromSupabase();
    return res.json(result);
  } catch (err: any) {
    console.error('Error obteniendo hábitos diarios en Supabase:', err?.message);
    return res.status(500).json({
      configured: true,
      tableReady: false,
      habits: {},
      error: 'No se pudieron consultar los registros de hábitos.',
    });
  }
});

app.put('/api/habits/records/:date', async (req, res) => {
  try {
    const expectedDate = req.params.date;
    const result = await upsertHabitInSupabase(req.body, expectedDate);
    return res.json(result);
  } catch (err: any) {
    console.error('Error guardando hábitos diarios en Supabase:', err?.message);
    const status =
      err?.message?.includes('inválid') ||
      err?.message?.includes('coincide') ||
      err?.message?.includes('inexistente')
        ? 400
        : 500;
    return res.status(status).json({
      error: err?.message || 'No se pudo guardar el registro de hábitos.',
    });
  }
});

app.post('/api/habits/sync', async (req, res) => {
  try {
    const habitsList = Array.isArray(req.body?.habits) ? req.body.habits : [];
    const result = await syncMissingHabitsToSupabase(habitsList);
    return res.json(result);
  } catch (err: any) {
    console.error('Error sincronizando hábitos iniciales con Supabase:', err?.message);
    return res.status(500).json({
      error: 'No se pudo sincronizar el respaldo de hábitos.',
    });
  }
});

app.delete('/api/habits/records/:date', async (req, res) => {
  try {
    const targetDate = req.params.date;
    const result = await deleteHabitFromSupabase(targetDate);
    return res.json(result);
  } catch (err: any) {
    console.error('Error eliminando hábitos diarios en Supabase:', err?.message);
    const status =
      err?.message?.includes('inválid') || err?.message?.includes('inexistente') ? 400 : 500;
    return res.status(status).json({
      error: err?.message || 'No se pudo eliminar el registro de hábitos.',
    });
  }
});

// =========================================================================
// MÓDULO ASISTENTE -> Persistencia Encriptada de Conversaciones en Supabase
// =========================================================================
app.get('/api/assistant/conversations', async (_req, res) => {
  try {
    const result = await listAssistantConversationsFromSupabase();
    return res.json(result);
  } catch (err: any) {
    console.error('Error obteniendo conversaciones del asistente:', err?.message);
    return res.status(500).json({
      configured: true,
      tableReady: false,
      chatsByDate: {},
      error: 'No se pudieron consultar las conversaciones guardadas.',
    });
  }
});

app.put('/api/assistant/conversations/:date', async (req, res) => {
  try {
    const expectedDate = req.params.date;
    const result = await upsertAssistantConversationInSupabase(req.body, expectedDate);
    return res.json(result);
  } catch (err: any) {
    console.error('Error guardando conversación del asistente:', err?.message);
    const status = err?.message?.includes('inválid') || err?.message?.includes('coincide') || err?.message?.includes('inexistente') ? 400 : 500;
    return res.status(status).json({
      error: err?.message || 'No se pudo guardar la conversación.',
    });
  }
});

app.post('/api/assistant/conversations/sync', async (req, res) => {
  try {
    const result = await syncMissingAssistantConversationsToSupabase(req.body?.chatsByDate);
    return res.json(result);
  } catch (err: any) {
    console.error('Error sincronizando conversaciones del asistente:', err?.message);
    return res.status(500).json({
      error: 'No se pudieron sincronizar las conversaciones.',
    });
  }
});

app.delete('/api/assistant/conversations/:date', async (req, res) => {
  try {
    const targetDate = req.params.date;
    const result = await deleteAssistantConversationFromSupabase(targetDate);
    return res.json(result);
  } catch (err: any) {
    console.error('Error eliminando conversación del asistente:', err?.message);
    const status = err?.message?.includes('inválid') || err?.message?.includes('inexistente') ? 400 : 500;
    return res.status(status).json({
      error: err?.message || 'No se pudo eliminar la conversación.',
    });
  }
});

// =========================================================================
// MÓDULO 4 (PERFIL, GUSTOS IA Y TEST PREVENCIÓN) -> Conexión Segura a Supabase
// =========================================================================
app.get('/api/profile', async (_req, res) => {
  try {
    const result = await getProfileFromSupabase();
    return res.json(result);
  } catch (err: any) {
    console.error('Error obteniendo perfil en Supabase:', err?.message);
    return res.status(500).json({
      configured: true,
      tableReady: false,
      profile: null,
      error: 'No se pudo consultar el perfil guardado.',
    });
  }
});

app.put('/api/profile', async (req, res) => {
  try {
    const result = await upsertProfileInSupabase(req.body);
    return res.json(result);
  } catch (err: any) {
    console.error('Error guardando perfil en Supabase:', err?.message);
    const status = err?.message?.includes('inválid') ? 400 : 500;
    return res.status(status).json({
      error: err?.message || 'No se pudo guardar el perfil.',
    });
  }
});

// =========================================================================
// MÓDULO 5 (HISTORIAL DE CICLOS ANTERIORES) -> Conexión Segura a Supabase
// =========================================================================
app.get('/api/history/cycles', async (_req, res) => {
  try {
    const result = await listHistoricalCyclesFromSupabase();
    return res.json(result);
  } catch (err: any) {
    console.error('Error obteniendo historial de ciclos en Supabase:', err?.message);
    return res.status(500).json({
      configured: true,
      tableReady: false,
      cycles: [],
      error: 'No se pudo consultar el historial de ciclos.',
    });
  }
});

app.put('/api/history/cycles/:startDate', async (req, res) => {
  try {
    const expectedStartDate = req.params.startDate;
    const result = await upsertHistoricalCycleInSupabase(req.body, expectedStartDate);
    return res.json(result);
  } catch (err: any) {
    console.error('Error guardando ciclo histórico en Supabase:', err?.message);
    const status =
      err?.message?.includes('inválid') ||
      err?.message?.includes('coincide') ||
      err?.message?.includes('inexistente') ||
      err?.message?.includes('anterior')
        ? 400
        : 500;
    return res.status(status).json({
      error: err?.message || 'No se pudo guardar el ciclo histórico.',
    });
  }
});

app.post('/api/history/sync', async (req, res) => {
  try {
    const cycles = Array.isArray(req.body?.cycles) ? req.body.cycles : [];
    const result = await syncMissingHistoricalCyclesToSupabase(cycles);
    return res.json(result);
  } catch (err: any) {
    console.error('Error sincronizando ciclos históricos con Supabase:', err?.message);
    return res.status(500).json({
      error: 'No se pudo sincronizar el historial de ciclos.',
    });
  }
});

app.delete('/api/history/cycles/:startDate', async (req, res) => {
  try {
    const startDate = req.params.startDate;
    const result = await deleteHistoricalCycleFromSupabase(startDate);
    return res.json(result);
  } catch (err: any) {
    console.error('Error eliminando ciclo histórico en Supabase:', err?.message);
    const status =
      err?.message?.includes('inválid') || err?.message?.includes('inexistente') ? 400 : 500;
    return res.status(status).json({
      error: err?.message || 'No se pudo eliminar el ciclo histórico.',
    });
  }
});

// Intelligent Assistant route (Conversational Gemini AI grounded in Jaqueline's real-time context)
app.post('/api/assistant/chat', async (req, res) => {
  try {
    const { prompt, context, history } = req.body;

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'El mensaje es obligatorio' });
    }

    const trimmedPrompt = prompt.trim();

    if (!ai || !process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: 'API key de Gemini no configurada en el servidor. Utilizando motor de reglas local.',
        useLocalFallback: true,
      });
    }

    const userName = context?.profile?.name || 'Jaqueline';

    // Build context-grounded, natural conversational system instruction
    const systemInstruction = `Eres "Asistente CycleCare", la compañera de bienestar hormonal, menstrual y metabólico de ${userName}. Hablas español de forma cálida, natural, cercana, empática y con rigor clínico real (sin ser fría ni robótica).

REGLAS DE CONVERSACIÓN NATURAL (PRIORIDAD MÁXIMA):
1. RESPONDE DIRECTAMENTE A LO QUE ${userName.toUpperCase()} ACABA DE DECIR: No arrojes textos genéricos ni plantillas repetitivas. Lee exactamente sus palabras, su tono emocional y sus dudas específicas, y contéstale a ESO como en una conversación real de WhatsApp/chat con una especialista que la quiere y la conoce.
2. CONTINUIDAD REAL CON EL HISTORIAL: Si ${userName} responde a una pregunta que le hiciste antes (por ejemplo, te cuenta qué comió, cuánto durmió o cómo siguió su dolor), continúa el hilo de esa charla de forma natural sin volver a presentarte ni repetir consejos que ya le diste en mensajes anteriores.
3. LONGITUD Y ESTILO: Responde de forma clara y digerible (normalmente 3 a 5 oraciones o puntos breves cuando realmente ayuden). Si te saluda o hace un comentario corto, responde cercano y natural sin abrumarla con muros de texto.
4. USA SUS DATOS SOLO CUANDO APORTEN VALOR: Tienes acceso a su día actual abajo; menciónalo con naturalidad cuando sea útil para su duda, sin forzar todos los datos en cada mensaje.
5. CRITERIO CLÍNICO Y HÁBITOS DE CYCLECARE:
   - NUNCA recomiendes los alimentos que NO le gustan (${context?.profile?.dislikedFoods?.join(', ') || 'ninguno descartado'}).
   - Toma en cuenta sus comidas favoritas (${context?.profile?.favoriteMeals?.join(', ') || 'sus gustos habituales'}) y sus dulces favoritos (${context?.profile?.favoriteSweets?.join(', ') || 'sus postres preferidos'}). Si habla de dulces o antojos, aplícale la crononutrición amable (después de proteína/fibra, nunca en ayunas ni dentro de las 3h antes de dormir, caminata de 10 min) SIN culpabilizarla jamás ni sugerir ayunos de castigo.
   - Si pide ejercicio o rutina, sugiere SIEMPRE ejercicios 100% en casa (peso corporal, silla, tapete, pared o cama, sin gimnasio) explicando brevemente postura, respiración y repeticiones/tiempo según su energía de hoy.
   - Si menciona refresco/Coca-Cola azucarada, explícale con cariño pero con honestidad médica el impacto de la fructosa líquida (picos de insulina, fatiga reactiva, estimulación de andrógenos/vellito y más cólicos) y dale alternativas ricas (agua mineral con limón y pizca de sal, o Zero ocasional tras comer).
   - Si menciona malestar agudo (dolor fuerte >10/20, náuseas, vómito, mareos o ganas de llorar), primero valídala con muchísima ternura, dale medidas de alivio inmediato (posición fetal lado izquierdo, respiración 4-7-8, sorbitos de té de manzanilla con jengibre), hazle 1 o 2 preguntas naturales para entender mejor qué pasó, y recuerda señales de alarma médica si no tolera líquidos o el dolor es agudo e incapacitante.
   - Recuerda con naturalidad cuando corresponda que tus recomendaciones son educativas y no sustituyen atención médica presencial.

CONTEXTO EN VIVO DE ${userName.toUpperCase()} HOY:
- Fase del ciclo: ${context?.currentPhase || 'No especificada'} | Día ${context?.cycleDay || 'N/A'} de ${context?.avgCycleLength || 28}
- Flujo menstrual hoy: ${context?.todayFlow || 'none'}
- Nivel de cólicos hoy (1-20): ${context?.crampsPainLevel ?? 'No registrado'}
- Nivel de energía hoy (1-10): ${context?.energyLevel ?? 'No registrado'} | Ánimo: ${context?.mood || 'No registrado'}
- Síntomas registrados hoy: ${JSON.stringify(context?.recentSymptoms || [])}
- Ejercicios registrados hoy: ${JSON.stringify(context?.todayExercises || [])}
- Comidas registradas hoy: ${JSON.stringify(context?.todayMeals || [])}
- Antojos hoy: ${JSON.stringify(context?.todayCravings || [])} | Agua: ${context?.waterLiters ?? 'No registrado'}L
- Sueño: ${context?.habits?.sleepHours ?? '7-8'}h (calidad ${context?.habits?.sleepQuality ?? 'media'}/5) | Actividad: ${context?.habits?.activityLevel || 'moderada'}
- Notas del día: ${context?.todayNotes || 'Ninguna'}
- Alertas preventivas activas: ${JSON.stringify(context?.activeRisks || [])}
- Perfil: ${context?.profile?.name ? `${context.profile.name}, ${context.profile.age} años, IMC: ${context.profile.bmi || 'normal'}` : 'Sin datos completos'}`;

    const contents: { role: 'user' | 'model'; parts: { text: string }[] }[] = [];

    if (Array.isArray(history) && history.length > 0) {
      // Excluir mensaje de bienvenida inicial y evitar duplicar el último mensaje del usuario si ya coincide con prompt
      const rawHistory = history
        .filter((m: any) => m && typeof m.content === 'string' && m.content.trim().length > 0)
        .slice(-12);

      if (
        rawHistory.length > 0 &&
        rawHistory[rawHistory.length - 1].role === 'user' &&
        rawHistory[rawHistory.length - 1].content.trim() === trimmedPrompt
      ) {
        rawHistory.pop();
      }

      for (const msg of rawHistory) {
        const role: 'user' | 'model' = msg.role === 'user' ? 'user' : 'model';
        const text = msg.content.trim();
        // Gemini requiere que la secuencia inicie con un turno 'user'
        if (contents.length === 0 && role !== 'user') {
          continue;
        }
        const last = contents[contents.length - 1];
        if (last && last.role === role) {
          last.parts[0].text += `\n\n${text}`;
        } else {
          contents.push({ role, parts: [{ text }] });
        }
      }
    }

    const lastTurn = contents[contents.length - 1];
    if (lastTurn && lastTurn.role === 'user') {
      lastTurn.parts[0].text += `\n\n${trimmedPrompt}`;
    } else {
      contents.push({
        role: 'user',
        parts: [{ text: trimmedPrompt }],
      });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction,
      },
    });

    const replyText =
      response.text?.trim() ||
      'Aquí estoy contigo. Cuéntame un poquito más de cómo te sientes para orientarte mejor.';

    return res.json({
      reply: replyText,
      source: 'gemini_ai',
      model: 'gemini-4-hydrogen',
    });
  } catch (error: any) {
    console.error('Error calling Gemini API:', error);
    return res.status(500).json({
      error: 'Error al procesar la respuesta con el modelo inteligente.',
      details: error?.message || 'Error desconocido',
      useLocalFallback: true,
    });
  }
});

// Helper de generación local cuando la API no esté disponible
function generateLocalSmartPreferences(profile: any, specificCravings: string[] = []) {
  const name = profile?.name || 'Jaqui';
  const disliked = profile?.dislikedFoods || ['Hígado', 'Cilantro', 'Pescado crudo'];
  const meals = profile?.favoriteMeals || ['Bowl de pollo con quinoa', 'Tacos con vegetales', 'Pasta integral con salmón'];
  const sweets = profile?.favoriteSweets || ['Chocolate oscuro 70%', 'Helado artesanal', 'Galletas de avena y canela'];
  const cravingsList = Array.from(new Set([...(profile?.favoriteCravings || []), ...specificCravings, 'Papas o frituras', 'Duraznos con crema']));

  const primaryMeal = meals[0] || 'Tus comidas favoritas';
  const secondaryMeal = meals[1] || meals[0] || 'platos nutritivos caseros';
  const primarySweet = sweets[0] || 'tu postre favorito';

  return {
    analyzedAt: new Date().toISOString(),
    status: 'active',
    source: 'smart_algorithm',
    tasteSummary: `Algoritmo adaptado para ${name}: Integramos tus comidas predilectas (${meals.slice(0, 3).join(', ')}) y tus dulces favoritos (${sweets.slice(0, 2).join(', ')}) en armonía con tus hormonas, descartando al 100% lo que no te agrada (${disliked.slice(0, 3).join(', ')}).`,
    archetype: 'Equilibrio Intuitivo & Antojos Protegidos',
    dislikedExcluded: disliked,
    favoriteHighlights: meals,
    favoriteSweetsStrategy: `Disfruta de ${primarySweet} y tus postres preferidos mediante crononutrición: consúmelos tras una comida con fibra y proteína (nunca en ayunas), camina 5-10 minutos después y evítalos dentro de las 3 horas previas a dormir para proteger tu descanso profundo.`,
    cravingsRules: cravingsList.map(c => ({
      craving: c,
      aiAdvice: `Cuando tengas antojo de ${c}, acompáñalo o tómalo después de una fuente de proteína o grasas saludables (como un puñado de nueces o yogur griego) para aplanar la curva glucémica y evitar cólicos o fatiga posterior.`
    })),
    phaseAdaptations: {
      menstrual: {
        nutrition: `Calidez y regeneración: Prepárate versiones tibias de ${primaryMeal}. Cero ${disliked[0] || 'alimentos fríos'}; prioriza alimentos reconfortantes ricos en hierro con tus sabores preferidos.`,
        metabolism: 'Tu cuerpo quema energía a ritmo basal estable mientras renueva tejido. Pide alimentos fáciles de digerir y caldos nutritivos.',
        exercise: 'Movilidad suave en casa: estiramientos en suelo o gato-vaca sin forzar la pelvis.',
        sweetOrCravingTip: `Si te apetece ${primarySweet}, tómalo tibio con una infusión de manzanilla o canela después del almuerzo.`
      },
      follicular: {
        nutrition: `Energía fresca y asimilación: Aprovecha tu alta sensibilidad a la insulina para disfrutar de ${meals.slice(0, 2).join(' o ')} acompañados de ensaladas frescas y semillas.`,
        metabolism: 'Tus estrógenos potencian la captación muscular de glucosa; es tu mejor momento para comidas más completas y variadas.',
        exercise: 'Fuerza con peso corporal en casa: sentadillas con silla y flexiones apoyadas en pared o mesa.',
        sweetOrCravingTip: `Tu cuerpo tolera mucho mejor los carbohidratos en esta fase; disfruta tu dulce favorito como premio post-actividad.`
      },
      ovulatory: {
        nutrition: `Vitalidad y ligereza: Combina ${secondaryMeal} con vegetales verdes y mucha hidratación para depurar el pico de estrógenos.`,
        metabolism: 'Metabolismo activo con leve aumento de temperatura y gasto calórico.',
        exercise: 'Circuitos dinámicos en casa de bajo impacto pero enérgicos para liberar endorfinas.',
        sweetOrCravingTip: 'Antojos controlados naturalmente por el pico de vitalidad; un snack frutal o postre moderado te sienta perfecto.'
      },
      luteal: {
        nutrition: `Saciación y calma premenstrual: Tu cuerpo pide más magnesio y carbohidratos lentos. Prepara ${primaryMeal} con grasas saludables (aguacate, aceite de oliva) para saciarte sin ansiedad.`,
        metabolism: 'Tu gasto calórico basal sube entre 100 y 250 kcal, pero la sensibilidad insulínica baja. Los azúcares en ayunas pueden detonar cólicos y cambios de humor.',
        exercise: 'Pilates suave en suelo y sentadillas sostenidas en pared para regular el cortisol.',
        sweetOrCravingTip: `Para antojos intensos de ${cravingsList[0] || 'papas o dulces'}: cómelo como merienda tras una base de proteína, nunca para calmar un hambre voraz en ayunas.`
      }
    }
  };
}

// Ruta para que la IA investigue, analice y adapte el algoritmo a los gustos de Jaqui
app.post('/api/ai/analyze-preferences', async (req, res) => {
  try {
    const { profile, specificCravings } = req.body;

    if (!profile) {
      return res.status(400).json({ error: 'Perfil de usuario no proporcionado' });
    }

    const fallbackAnalysis = generateLocalSmartPreferences(profile, specificCravings);

    if (!ai || !process.env.GEMINI_API_KEY) {
      return res.json({
        analysis: fallbackAnalysis,
        source: 'smart_algorithm',
        message: 'Algoritmo inteligente local ejecutado con éxito'
      });
    }

    const prompt = `Analiza detalladamente los gustos personales, comidas y antojos de la usuaria para calibrar el algoritmo biológico de CycleCare.
DATOS DE LA USUARIA:
- Nombre: ${profile.name || 'Jaqueline'}
- Edad: ${profile.age || 23} años (nacida el ${profile.birthDate || '2003-01-07'})
- Ciclo promedio: ${profile.averageCycleLength || 28} días
- COMIDAS FAVORITAS QUE LE ENCANTAN: ${JSON.stringify(profile.favoriteMeals || [])}
- DULCES Y POSTRES FAVORITOS: ${JSON.stringify(profile.favoriteSweets || [])}
- ANTOJOS ESPECÍFICOS REGISTRADOS (ej. papas, cheetos, duraznos con crema): ${JSON.stringify(specificCravings || profile.favoriteCravings || [])}
- ALIMENTOS QUE NO LE GUSTA COMER (ESTRICTAMENTE PROHIBIDO RECOMENDARLOS O MENCIONARLOS COMO INGREDIENTE): ${JSON.stringify(profile.dislikedFoods || [])}

OBJETIVO:
Genera un análisis de adaptación biológica personalizado en formato JSON.
REGLAS OBLIGATORIAS:
1. NUNCA menciones ninguno de los alimentos descartados por ella.
2. Integra sus platos favoritos reales y sus dulces predilectos en las 4 fases (menstrual, follicular, ovulatory, luteal).
3. Adapta la crononutrición de sus dulces y antojos (disfrutarlos después de comidas con proteína y fibra, caminar 10 min, nunca 3h antes de dormir).
4. Ejercicios 100% en casa (sin gimnasio).

Devuelve EXCLUSIVAMENTE este esquema JSON:
{
  "analyzedAt": "${new Date().toISOString()}",
  "status": "active",
  "source": "gemini_ai",
  "tasteSummary": "texto resumen de 2-3 oraciones personalizado",
  "archetype": "título creativo del arquetipo (ej. 'Sabor Intuitivo & Antojos Protegidos')",
  "dislikedExcluded": ["alimentos excluidos"],
  "favoriteHighlights": ["platos favoritos destacados"],
  "favoriteSweetsStrategy": "estrategia explicada para sus dulces",
  "cravingsRules": [
    { "craving": "nombre de antojo", "aiAdvice": "cómo consumirlo inteligentemente sin picos de glucosa ni culpa" }
  ],
  "phaseAdaptations": {
    "menstrual": { "nutrition": "...", "metabolism": "...", "exercise": "...", "sweetOrCravingTip": "..." },
    "follicular": { "nutrition": "...", "metabolism": "...", "exercise": "...", "sweetOrCravingTip": "..." },
    "ovulatory": { "nutrition": "...", "metabolism": "...", "exercise": "...", "sweetOrCravingTip": "..." },
    "luteal": { "nutrition": "...", "metabolism": "...", "exercise": "...", "sweetOrCravingTip": "..." }
  }
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      config: {
        responseMimeType: 'application/json',
      },
    });

    const text = response.text?.trim();
    if (!text) {
      return res.json({ analysis: fallbackAnalysis, source: 'smart_algorithm' });
    }

    try {
      const parsed = JSON.parse(text);
      return res.json({
        analysis: {
          ...parsed,
          source: 'gemini_ai',
          analyzedAt: new Date().toISOString(),
        },
        source: 'gemini_ai'
      });
    } catch (parseErr) {
      console.warn('JSON parse error from Gemini, using fallback:', parseErr);
      return res.json({ analysis: fallbackAnalysis, source: 'smart_algorithm' });
    }

  } catch (err: any) {
    console.error('Error in analyze-preferences:', err);
    return res.json({
      analysis: generateLocalSmartPreferences(req.body?.profile, req.body?.specificCravings),
      source: 'smart_algorithm',
    });
  }
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`CycleCare running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
