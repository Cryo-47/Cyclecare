import React, { useState } from 'react';
import { InsulinTestResult, UserProfile } from '../../types';
import { 
  X, 
  Sparkles, 
  ShieldCheck, 
  AlertTriangle, 
  CheckCircle2, 
  HelpCircle, 
  Download, 
  ArrowRight, 
  RotateCcw,
  Activity,
  FileText,
  ChevronDown,
  Info
} from 'lucide-react';

interface InsulinResistanceTestModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  onSaveTestResult?: (result: InsulinTestResult) => void;
}

interface TestQuestion {
  id: string;
  emoji: string;
  title: string;
  question: string;
  scienceExplanation: string;
}

const TEST_QUESTIONS: TestQuestion[] = [
  {
    id: 'hirsutism',
    emoji: '🪞',
    title: 'Vellito facial o corporal (Bozo, bigote o barbilla)',
    question: '¿Has notado vellito más grueso, visible u oscuro en la zona del bigote / bozo, barbilla, patillas o la línea del ombligo?',
    scienceExplanation: 'El exceso de insulina en sangre estimula directamente a los ovarios a producir más testosterona libre (andrógenos). Esto activa los folículos pilosos en zonas tradicionalmente androgénicas.',
  },
  {
    id: 'acanthosis',
    emoji: '🧣',
    title: 'Manchas aterciopeladas en cuello o axilas (Acantosis nigricans)',
    question: '¿Tu cuello (en la nuca), axilas o ingles se ven como si estuvieran "bronceados" o con piel más oscura y textura aterciopelada aunque te laves bien?',
    scienceExplanation: 'La insulina alta estimula la proliferación acelerada de queratinocitos y fibroblastos en los pliegues de la piel, acumulando melanina visible.',
  },
  {
    id: 'food_coma',
    emoji: '😴',
    title: '"Mal del Puerco" extremo tras comer harinas o carbohidratos',
    question: '¿Después de comer pasta, arroz, pizza, tacos, pan o refresco te da un sueño pesado e incontrolable entre 45 y 60 minutos después?',
    scienceExplanation: 'Se conoce como somnolencia postprandial por hipoglucemia reactiva: el páncreas se sobrexige liberando un pico masivo de insulina y luego la glucosa cae en picada.',
  },
  {
    id: 'sugar_cravings',
    emoji: '🧁',
    title: 'Desesperación por comer dulce a media tarde (4 a 7 pm)',
    question: '¿A media tarde sientes una urgencia casi incontrolable de comer galletas, chocolate, pan dulce o refresco para poder concentrarte?',
    scienceExplanation: 'Como tus células son resistentes a la insulina, no captan la glucosa circulante eficientemente; el cerebro cree erróneamente que estás en inanición y exige azúcar inmediata.',
  },
  {
    id: 'belly_fat',
    emoji: '🎈',
    title: 'Pancita baja inflamada o difícil de desinflamar',
    question: '¿Notas que la parte baja de tu vientre se inflama con facilidad y te cuesta mucho aplanarla aunque comas poco?',
    scienceExplanation: 'La insulina es la hormona de depósito de grasa por excelencia. Cuando permanece elevada crónicamente, bloquea la lipólisis (quema de grasa) y acumula grasa visceral.',
  },
  {
    id: 'cycle_irregularity',
    emoji: '🗓️',
    title: 'Retrasos en tu ciclo menstrual (>35 días) o meses sin regla',
    question: '¿Tus periodos tardan a veces más de 35 días en llegar, o has tenido meses donde de plano no te baja?',
    scienceExplanation: 'La insulina alta altera la señal de la hormona LH y la FSH en la hipófisis, frenando el crecimiento del folículo y postergando la ovulación normal.',
  },
  {
    id: 'jawline_acne_hair',
    emoji: '💆‍♀️',
    title: 'Granitos en mandíbula / barbilla o caída de cabello en la coronilla',
    question: '¿Te salen brotes enterrados o dolorosos en la mandíbula antes de reglar, o has notado caída de cabello más notoria al cepillarte?',
    scienceExplanation: 'Los andrógenos ováricos elevados por la insulina aumentan la grasa sebácea en el tercio inferior del rostro y miniaturizan los folículos capilares de la cabeza.',
  },
  {
    id: 'sugary_drinks',
    emoji: '🥤',
    title: 'Consumo de refrescos regulares o bebidas azucaradas (≥2 por semana)',
    question: '¿Tomas refresco normal (como Coca-Cola regular), jugos embotellados o té azucarado 2 o más veces por semana?',
    scienceExplanation: 'El jarabe de maíz de alta fructosa líquido entra directo al hígado sin freno de fibra; satura la capacidad hepática y es el detonante número uno de hígado graso y resistencia a la insulina.',
  },
];

export const InsulinResistanceTestModal: React.FC<InsulinResistanceTestModalProps> = ({
  isOpen,
  onClose,
  profile,
  onSaveTestResult,
}) => {
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [expandedExplanation, setExpandedExplanation] = useState<string | null>(null);
  const [isCompleted, setIsCompleted] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  if (!isOpen) return null;

  const answeredCount = Object.keys(answers).length;
  const progressPercent = Math.round((answeredCount / TEST_QUESTIONS.length) * 100);

  const handleSelectAnswer = (questionId: string, value: boolean) => {
    const updated = { ...answers, [questionId]: value };
    setAnswers(updated);
    if (Object.keys(updated).length === TEST_QUESTIONS.length) {
      setIsCompleted(true);
    }
  };

  const handleResetTest = () => {
    setAnswers({});
    setIsCompleted(false);
    setSavedSuccess(false);
  };

  // Cálculo de resultados
  const positiveCount = Object.values(answers).filter(Boolean).length;
  
  let riskLevel: 'low' | 'moderate' | 'high' = 'low';
  let levelTitle = '🟢 Metabolismo Ágil y Sensible a la Insulina';
  let levelColor = 'emerald';
  let levelSummary = '¡Excelente noticia! No presentas señales marcadas de resistencia a la insulina ni hiperandrogenismo. Tus células procesan la glucosa con normalidad.';

  if (positiveCount >= 3 && positiveCount <= 4) {
    riskLevel = 'moderate';
    levelTitle = '🟡 Alerta Temprana: Indicios Leves a Moderados';
    levelColor = 'amber';
    levelSummary = 'Tu cuerpo te está enviando señales amables de que tus niveles de insulina están subiendo un poco. Esto es 100% reversible con ajustes cotidianos sencillos sin dietas de hambre.';
  } else if (positiveCount >= 5) {
    riskLevel = 'high';
    levelTitle = '🔴 Indicios Notorios de Resistencia a la Insulina / Posible SOP';
    levelColor = 'rose';
    levelSummary = 'Hay signos claros de que tu cuerpo está batallando para metabolizar la glucosa y ese exceso de insulina está estimulando testosterona ovárica (causando el vellito en el bozo, retrasos y fatiga). ¡Cero miedo! Saber esto hoy es tu mayor superpoder para revertirlo.';
  }

  const recommendationsList = [
    '🚶‍♀️ Caminata suave de 10-15 min tras almorzar o cenar: activa los transportadores musculares GLUT4 para quemar glucosa sin pedirle más insulina al páncreas.',
    '🍳 Desayuno rico en proteína (huevito, queso o pollo) antes de cualquier carbohidrato: evita el pico matutino de glucosa y corta la ansiedad de la tarde.',
    '🥤 Sustituir los refrescos regulares por agua mineral helada con limón y sal marina: corta de raíz la entrada súbita de 37g de azúcar líquida por lata.',
    '🌙 Cena ligera antes de las 20:30 hs: dormir con la digestión completa previene la inflamación nocturna y mejora la sensibilidad insulínica.',
  ];

  const doctorLabTests = [
    'Glucosa en ayuno + Insulina basal en ayuno (Para calcular Índice HOMA-IR = [Glucosa x Insulina] / 405)',
    'Perfil de Lípidos completo (Triglicéridos y Colesterol HDL)',
    'Hemoglobina Glucosilada (HbA1c)',
    'Perfil Androgénico Hormonal (Testosterona libre, DHEA-S y prolactina)',
  ];

  const handleSaveResult = () => {
    const resultPayload: InsulinTestResult = {
      completedAt: new Date().toISOString(),
      score: Math.round((positiveCount / TEST_QUESTIONS.length) * 100),
      level: riskLevel,
      symptomsCount: positiveCount,
      totalQuestions: TEST_QUESTIONS.length,
      answers,
      recommendations: recommendationsList,
      doctorLabGuide: {
        recommendedTests: doctorLabTests,
        explanationForDoctor: `Paciente femenina de 23 años con sospecha de hiperinsulinemia/SOP por presencia de ${positiveCount} signos clínicos (incluyendo somnolencia postprandial, vellito androgénico y/o alteración de ciclo).`,
      },
    };

    if (onSaveTestResult) {
      onSaveTestResult(resultPayload);
    }
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleDownloadDoctorGuide = () => {
    const userName = profile.name || 'Jaqui';
    let text = `====================================================\n`;
    text += `  GUÍA DE REVISIÓN CLÍNICA PREVENTIVA - CYCLECARE\n`;
    text += `====================================================\n\n`;
    text += `Fecha: ${new Date().toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}\n`;
    text += `Paciente: ${userName} (23 años)\n`;
    text += `Resultado del Test: ${positiveCount} de 8 síntomas positivos (${levelTitle})\n\n`;

    text += `SÍNTOMAS REPORTADOS POR LA PACIENTE:\n`;
    TEST_QUESTIONS.forEach((q) => {
      const isPositive = answers[q.id];
      text += `- [${isPositive ? 'SÍ' : 'NO'}] ${q.title}: ${q.question}\n`;
    });

    text += `\nESTUDIOS DE LABORATORIO SUGERIDOS PARA DESCARTAR RESISTENCIA A LA INSULINA / SOP:\n`;
    doctorLabTests.forEach((t, idx) => {
      text += `${idx + 1}. ${t}\n`;
    });

    text += `\nGUÍA DE COMUNICACIÓN EN CONSULTA:\n`;
    text += `"Doctor(a), me realicé una autoevaluación preventiva de salud ovárica y metabólica porque he notado somnolencia tras comer, vellito en zona androgénica (bozo/barbilla) y ciertas irregularidades. Quisiera solicitar estos estudios en sangre en ayuno para evaluar mi índice HOMA-IR y descartar resistencia a la insulina o SOP."\n\n`;
    text += `====================================================\n`;
    text += `CycleCare - Salud Hormonal y Metabólica Femenina\n`;

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `CycleCare_Guia_Doctor_${userName}.txt`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4 overflow-hidden animate-in fade-in">
      <div 
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-rose-100 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] sm:max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 sm:px-5 sm:py-4 border-b border-rose-100 dark:border-slate-800 bg-rose-50/50 dark:bg-slate-800/60 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 pr-2">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-rose-500 to-pink-500 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white font-serif-title leading-tight">
                  Test Insulina & SOP
                </h3>
                <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 shrink-0">
                  8 Señales
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                8 señales rápidas de salud metabólica y hormonal
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
            aria-label="Cerrar test"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Progress Strip */}
        <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
          <span className="text-slate-600 dark:text-slate-400 font-medium">
            Progreso: <strong>{answeredCount}</strong> de {TEST_QUESTIONS.length} respondidas
          </span>
          <div className="w-32 bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
            <div 
              className="bg-gradient-to-r from-rose-500 to-pink-600 h-full transition-all duration-300 rounded-full"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          
          {/* Si todavía no completa todas o está en modo edición */}
          {!isCompleted ? (
            <div className="space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-rose-50/40 dark:bg-slate-800/40 p-3 rounded-2xl border border-rose-100 dark:border-slate-800">
                🌸 <strong>Sin presiones:</strong> Responde cómo te sientes normalmente en tu día a día. No hay respuestas malas; es solo una guía clara para entender mejor tu cuerpo.
              </p>

              <div className="space-y-3.5">
                {TEST_QUESTIONS.map((q, idx) => {
                  const currentVal = answers[q.id];
                  const isAnswered = currentVal !== undefined;
                  const isExpanded = expandedExplanation === q.id;

                  return (
                    <div 
                      key={q.id}
                      className={`p-4 rounded-2xl border transition-all ${
                        isAnswered
                          ? currentVal
                            ? 'bg-rose-50/40 dark:bg-rose-950/20 border-rose-300 dark:border-rose-900'
                            : 'bg-slate-50/50 dark:bg-slate-800/30 border-slate-200 dark:border-slate-800'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-rose-200'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span className="text-xl sm:text-2xl shrink-0 p-1 rounded-xl bg-white dark:bg-slate-800 shadow-2xs border border-slate-100 dark:border-slate-700">
                          {q.emoji}
                        </span>
                        <div className="flex-1 space-y-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.2 rounded bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300">
                              Pregunta {idx + 1}
                            </span>
                            <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                              {q.title}
                            </h4>
                          </div>

                          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed pt-0.5">
                            {q.question}
                          </p>

                          {/* Acordeón de Explicación Médica */}
                          <div className="pt-1.5">
                            <button
                              type="button"
                              onClick={() => setExpandedExplanation(isExpanded ? null : q.id)}
                              className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1"
                            >
                              <Info className="w-3 h-3" />
                              <span>{isExpanded ? 'Ocultar explicación' : '¿Por qué ocurre esto en mi cuerpo?'}</span>
                              <ChevronDown className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                            </button>

                            {isExpanded && (
                              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 bg-white/80 dark:bg-slate-800 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 leading-relaxed animate-in fade-in">
                                {q.scienceExplanation}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Botones de Selección */}
                      <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => handleSelectAnswer(q.id, true)}
                          className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                            currentVal === true
                              ? 'bg-rose-600 text-white shadow-xs scale-[1.01]'
                              : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-rose-50'
                          }`}
                        >
                          <span>✅ Sí, me pasa</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSelectAnswer(q.id, false)}
                          className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                            currentVal === false
                              ? 'bg-emerald-600 text-white shadow-xs scale-[1.01]'
                              : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-emerald-50'
                          }`}
                        >
                          <span>❌ No, casi nunca</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {answeredCount === TEST_QUESTIONS.length && (
                <div className="pt-2 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setIsCompleted(true)}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-rose-600 to-pink-600 text-white font-bold text-sm shadow-md active:scale-95 transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Ver Mi Resultado y Recomendaciones</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* Vista de Resultados */
            <div className="space-y-5 animate-in fade-in">
              
              {/* Tarjeta Principal del Semáforo */}
              <div className={`p-5 rounded-3xl border ${
                riskLevel === 'low'
                  ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
                  : riskLevel === 'moderate'
                  ? 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800'
                  : 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800'
              } space-y-2.5`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Resultado de Autoevaluación:
                  </span>
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 shadow-2xs">
                    {positiveCount} de {TEST_QUESTIONS.length} señales presentes
                  </span>
                </div>

                <h3 className="text-lg sm:text-xl font-bold font-serif-title text-slate-900 dark:text-white">
                  {levelTitle}
                </h3>

                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {levelSummary}
                </p>
              </div>

              {/* Tus Hábitos Amables para Revertir o Mantener */}
              <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-rose-100 dark:border-slate-800 space-y-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300">
                    <Activity className="w-4 h-4" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    4 Acciones Fáciles para tu Día a Día (Sin Dietas Extremas):
                  </h4>
                </div>

                <div className="space-y-2 text-xs">
                  {recommendationsList.map((rec, i) => (
                    <div key={i} className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 text-slate-700 dark:text-slate-300">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{rec}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Guía para el Doctor / Estudios de Laboratorio (Crucial si hay indicios) */}
              <div className="p-4 sm:p-5 rounded-3xl bg-slate-900 text-white space-y-3 shadow-md">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-rose-400" />
                    <h4 className="text-sm font-bold text-white">
                      Guía Médica: Estudios de Laboratorio Recomendados
                    </h4>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                    En Ayunas
                  </span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  Si deseas confirmar tus niveles con un médico o ginecóloga, estos son los estudios de sangre exactos que miden tu metabolismo real:
                </p>

                <div className="space-y-1.5 text-xs">
                  {doctorLabTests.map((t, i) => (
                    <div key={i} className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-200 flex items-start gap-2">
                      <span className="font-bold text-rose-400 shrink-0">{i + 1}.</span>
                      <span>{t}</span>
                    </div>
                  ))}
                </div>

                <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-2 border-t border-slate-800">
                  <span className="text-[11px] text-slate-400">
                    Lleva esta lista en tu celular a consulta sin pena.
                  </span>
                  <button
                    type="button"
                    onClick={handleDownloadDoctorGuide}
                    className="w-full sm:w-auto px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 shrink-0 cursor-pointer shadow-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descargar Guía para mi Doctor</span>
                  </button>
                </div>
              </div>

              {/* Botones de Acción al pie de Resultados */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleResetTest}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 text-xs font-semibold hover:bg-slate-50 transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Repetir Autoevaluación</span>
                </button>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  {savedSuccess && (
                    <span className="text-xs text-emerald-600 font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>¡Guardado con éxito!</span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveResult}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 text-white text-xs font-bold shadow-sm active:scale-95 transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>Guardar Resultado en mi Perfil</span>
                  </button>
                </div>
              </div>

            </div>
          )}

        </div>

        {/* Sticky Footer */}
        <div className="px-5 py-3 border-t border-rose-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {isCompleted ? 'Resultado guardado en tu perfil' : `${answeredCount} de ${TEST_QUESTIONS.length} respondidas`}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
