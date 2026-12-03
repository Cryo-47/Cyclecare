import { GoogleGenAI } from '@google/genai';

export default async function handler(req: any, res: any) {
  const origin = req.headers?.origin || '';
  const allowed = [
    'https://cryo-47.github.io',
    'https://cyclecare-3zze.vercel.app',
    'http://localhost:3000',
    'http://localhost:5173',
  ];
  res.setHeader(
    'Access-Control-Allow-Origin',
    allowed.includes(origin) ? origin : 'https://cryo-47.github.io'
  );
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return res.status(500).json({ error: 'Falta GEMINI_API_KEY en Vercel' });

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body ?? {});
    const prompt = body.prompt || body.message || '';
    const context = body.context || {};
    const history = Array.isArray(body.history) ? body.history : [];

    const systemInstruction = `Eres la asistente de bienestar femenino y salud metabólica de CycleCare. Responde en español, con tono empático, cálido y claro (máximo 3-4 oraciones salvo que pida detalle), basándote en estos datos actuales de la usuaria:\n${JSON.stringify(context)}`;

    const contents = [
      ...history.slice(-10).map((m: any) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(m.content || '') }],
      })),
      { role: 'user', parts: [{ text: String(prompt) }] },
    ];

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents,
      config: { systemInstruction },
    });

    return res.status(200).json({ reply: response.text });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Error en Gemini' });
  }
}
