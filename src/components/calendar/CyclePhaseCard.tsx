import React, { useState } from 'react';
import { CyclePrediction, UserProfile } from '../../types';
import { CycleEngine } from '../../services/cycleEngine';
import { 
  Sparkles, 
  Activity, 
  Apple, 
  Home,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { TabBar } from '../ui/TabBar';
import { useScrollParallax } from '../../hooks/useScrollParallax';

interface CyclePhaseCardProps {
  prediction: CyclePrediction;
  profile?: UserProfile;
}

export const CyclePhaseCard: React.FC<CyclePhaseCardProps> = ({
  prediction,
  profile,
}) => {
  const [activeTab, setActiveTab] = useState<'nutrition' | 'metabolism' | 'exercise'>('nutrition');
  const [isBiologyOpen, setIsBiologyOpen] = useState(false);
  const heroParallax = useScrollParallax(0.1, 36);

  const hasCycleStarted = prediction.hasCycleData !== false && prediction.cycleDay > 0;
  const details = CycleEngine.getPhaseDetails(prediction.currentPhase, profile);
  const percentCompleted = hasCycleStarted
    ? Math.min(100, Math.round((prediction.cycleDay / prediction.cycleLength) * 100))
    : 0;
  const { bleedingStatus, hasSufficientCycles, totalCyclesCount } = prediction;

  const userName = profile?.name?.trim() || 'Jaqui';

  // Mensajes breves, cálidos y afectuosos (sin párrafos abrumadores)
  const phaseAffirmations: Record<string, { 
    title: string; 
    greeting: string; 
    shortVibe: string; 
    icon: string; 
    themeGradient: string; 
    ringColor: string; 
  }> = {
    menstrual: {
      title: 'Fase Menstrual',
      greeting: 'Tiempo de descanso y renovación',
      shortVibe: 'Días para bajar el ritmo, abrigarte y recargar fuerzas 🌸',
      icon: '🌸',
      themeGradient: 'from-rose-50 via-pink-50/50 to-rose-100/30 dark:from-rose-950/30 dark:via-slate-900 dark:to-pink-950/20',
      ringColor: '#f43f5e',
    },
    follicular: {
      title: 'Fase Folicular',
      greeting: 'Tus estrógenos florecen',
      shortVibe: 'Tus niveles de energía renacen: mayor claridad y ligereza 🌱',
      icon: '🌱',
      themeGradient: 'from-emerald-50 via-teal-50/50 to-emerald-100/30 dark:from-emerald-950/30 dark:via-slate-900 dark:to-teal-950/20',
      ringColor: '#10b981',
    },
    ovulatory: {
      title: 'Fase Ovulatoria',
      greeting: 'Tu momento de máxima plenitud',
      shortVibe: 'Pico natural de vitalidad, luminosidad y magnetismo ✨',
      icon: '✨',
      themeGradient: 'from-purple-50 via-pink-50/50 to-purple-100/30 dark:from-purple-950/30 dark:via-slate-900 dark:to-pink-950/20',
      ringColor: '#a855f7',
    },
    luteal: {
      title: 'Fase Lútea',
      greeting: 'Calma, nutrición y escucha interna',
      shortVibe: 'La progesterona te pide calma, calor y mimos especiales 🍂',
      icon: '🍂',
      themeGradient: 'from-amber-50/70 via-rose-50/40 to-orange-50/30 dark:from-amber-950/30 dark:via-slate-900 dark:to-rose-950/20',
      ringColor: '#f59e0b',
    },
  };

  const currentVibe = phaseAffirmations[prediction.currentPhase] || phaseAffirmations.luteal;

  // Cálculo SVG del halo circular del ciclo
  const circleRadius = 46;
  const strokeWidth = 6;
  const circumference = 2 * Math.PI * circleRadius;
  const strokeDashoffset = circumference - (percentCompleted / 100) * circumference;

  return (
    <div className="rounded-3xl glass-card shadow-sm shadow-rose-950/5 overflow-hidden transition-all max-w-full">
      
      {/* 1. Hero Principal Femenino con Gradient Mesh & Parallax */}
      <div className={`p-3.5 sm:p-5 bg-gradient-to-br ${currentVibe.themeGradient} mesh-phase-${prediction.currentPhase} relative overflow-hidden border-b border-rose-100/60 dark:border-slate-800/60`}>
        {/* Luces sutiles de fondo con Parallax GPU */}
        <div
          style={{ transform: `translate3d(0, ${-heroParallax}px, 0)` }}
          className="absolute -top-10 -right-10 w-44 h-44 rounded-full bg-rose-300/35 dark:bg-rose-800/20 blur-2xl pointer-events-none will-change-transform"
        />
        <div
          style={{ transform: `translate3d(0, ${Math.round(heroParallax * 0.8)}px, 0)` }}
          className="absolute -bottom-8 -left-8 w-40 h-40 rounded-full bg-purple-300/25 dark:bg-purple-800/20 blur-2xl pointer-events-none will-change-transform"
        />

        <div className="relative z-10 space-y-2.5 sm:space-y-4">
          
          {/* Fila Superior: Espacio izquierdo libre para el FAB informativo + Saludo + Píldora de Fase */}
          <div className="flex items-center justify-between gap-2 pl-11 sm:pl-12">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-xs sm:text-sm font-serif italic text-rose-600 dark:text-rose-400 font-bold">
                Hola, {userName}
              </span>
              <span className="text-sm shrink-0">{currentVibe.icon}</span>
            </div>

            <div className="glass-card flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full shrink-0">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: hasCycleStarted ? currentVibe.ringColor : '#94a3b8' }}
              />
              <span className="text-[11px] sm:text-xs font-bold text-slate-800 dark:text-slate-100">
                {hasCycleStarted ? details.title : 'Ciclo sin iniciar'}
              </span>
              {hasCycleStarted && (
                <span className="text-[10px] sm:text-[11px] text-slate-400 dark:text-slate-400 font-medium hidden sm:inline">
                  • {percentCompleted}%
                </span>
              )}
            </div>
          </div>

          {/* Fila Dedicada: Título del día */}
          <h2 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-rose-100 leading-snug break-words">
            {hasCycleStarted
              ? currentVibe.greeting
              : 'Tu calendario listo'}
          </h2>

          {/* Bloque Central: Orbe Visual + Resumen Conciso */}
          <div className="flex items-center gap-3 sm:gap-6 py-0.5 min-w-0">
            
            {/* Orbe Circular / Corona del Ciclo */}
            <div className="relative flex items-center justify-center shrink-0">
              <svg className="w-20 h-20 sm:w-28 sm:h-28 -rotate-90 transform" viewBox="0 0 112 112">
                <circle
                  cx="56"
                  cy="56"
                  r={circleRadius}
                  stroke="currentColor"
                  strokeWidth={strokeWidth}
                  className="text-rose-100/80 dark:text-slate-800/90"
                  fill="transparent"
                />
                <circle
                  cx="56"
                  cy="56"
                  r={circleRadius}
                  stroke={currentVibe.ringColor}
                  strokeWidth={strokeWidth}
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  className="transition-all duration-700 ease-out"
                  fill="transparent"
                />
              </svg>

              {/* Centro de la Corona */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[8px] sm:text-[9px] font-bold tracking-wider uppercase text-rose-500 dark:text-rose-400">
                  {hasCycleStarted ? 'Día' : 'Ciclo'}
                </span>
                <span className="text-xl sm:text-3xl font-serif font-bold text-slate-900 dark:text-white leading-none tracking-tight">
                  {hasCycleStarted ? prediction.cycleDay : '--'}
                </span>
                <span className="text-[9px] sm:text-[10px] text-slate-400 dark:text-slate-400 font-medium">
                  {hasCycleStarted ? `de ${prediction.cycleLength}d` : 'Sin inicio'}
                </span>
              </div>
            </div>

            {/* Micro Resumen del Día: Conciso y Visual */}
            <div className="flex-1 min-w-0 space-y-1.5 sm:space-y-2">
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 font-normal leading-snug break-words">
                {hasCycleStarted
                  ? currentVibe.shortVibe
                  : 'Sin periodo activo registrado aún.'}
              </p>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs">
                {/* Chip Estado de Sangrado */}
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-rose-200/70 dark:border-slate-700/70 shadow-2xs">
                  <div className={`w-2 h-2 rounded-full shrink-0 ${
                    bleedingStatus.isBleeding ? 'bg-rose-500 animate-pulse' : 'bg-emerald-400'
                  }`} />
                  <span className="text-slate-800 dark:text-slate-200 font-semibold text-[10px] sm:text-[11px] whitespace-nowrap">
                    {bleedingStatus.isBleeding ? (
                      <span className="text-rose-600 dark:text-rose-400 font-bold">
                        Menstruación ({bleedingStatus.dayNumber || 1})
                      </span>
                    ) : (
                      'Sin sangrado activo'
                    )}
                  </span>
                </div>

                {/* Chip Ventana Fértil */}
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-purple-50/90 dark:bg-purple-950/50 border border-purple-200/60 dark:border-purple-800/60 text-purple-700 dark:text-purple-300 font-semibold text-[10px] sm:text-[11px]">
                  <Sparkles className="w-3 h-3 text-purple-500 shrink-0" />
                  <span className="break-words">
                    {hasCycleStarted && prediction.fertileWindowStart && prediction.fertileWindowEnd
                      ? `Fértil: ${prediction.fertileWindowStart.slice(5)} al ${prediction.fertileWindowEnd.slice(5)}`
                      : 'Fértil: pendiente de primer periodo'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Consejos de Autocuidado Dinámicos con TabBar */}
      <div className="px-3 sm:px-5 py-3.5 bg-white/80 dark:bg-slate-900/80 max-w-full overflow-hidden space-y-3">
        <TabBar
          activeId={activeTab}
          onChange={setActiveTab}
          items={[
            { id: 'nutrition', label: 'Nutrición', icon: <Apple className="w-3.5 h-3.5 text-emerald-500" /> },
            { id: 'metabolism', label: 'Metabolismo', icon: <Activity className="w-3.5 h-3.5 text-purple-500" /> },
            { id: 'exercise', label: 'En Casa', icon: <Home className="w-3.5 h-3.5 text-rose-500" /> },
          ]}
        />

        {profile?.aiPreferencesAnalysis && (
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-purple-700 dark:text-purple-300">
            <Sparkles className="w-3.5 h-3.5 text-purple-500 shrink-0" />
            <span>Personalizado con tus gustos, {userName}</span>
          </div>
        )}

        {/* Tarjeta de Consejo Activo: Siempre visible y adaptada a móvil */}
        <div className="p-3.5 rounded-2xl bg-rose-50/40 dark:bg-slate-800/60 border border-rose-100/80 dark:border-slate-700/80 animate-fadeIn max-w-full">
          {activeTab === 'nutrition' && (
            <div className="space-y-2.5">
              <div className="flex items-start gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-100/90 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 shrink-0">
                  <Apple className="w-4 h-4" />
                </div>
                <div className="text-xs space-y-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-slate-800 dark:text-slate-100 block">
                      Nutrición para tu {details.title}
                    </span>
                    {details.aiAdapted && (
                      <span className="px-1.5 py-0.2 rounded-md bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300 font-extrabold text-[9px] uppercase tracking-wide">
                        Adaptado por IA
                      </span>
                    )}
                  </div>
                  <p className="text-slate-700 dark:text-slate-200 leading-relaxed text-xs break-words">
                    {details.nutrition}
                  </p>
                </div>
              </div>

              {details.sweetOrCravingTip && (
                <div className="p-2.5 rounded-xl bg-purple-50/80 dark:bg-purple-950/50 border border-purple-200/60 dark:border-purple-800/60 text-purple-800 dark:text-purple-300 text-xs flex items-start gap-2">
                  <Sparkles className="w-4 h-4 text-purple-500 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <strong className="block text-[10px] uppercase font-bold text-purple-600 dark:text-purple-400">
                      Cómo disfrutar tus antojos o dulces hoy:
                    </strong>
                    <p className="text-slate-800 dark:text-slate-100 leading-snug break-words text-xs">
                      {details.sweetOrCravingTip}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'metabolism' && (
            <div className="flex items-start gap-2.5">
              <div className="p-2 rounded-xl bg-purple-100/90 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 shrink-0">
                <Activity className="w-4 h-4" />
              </div>
              <div className="text-xs space-y-1 min-w-0">
                <span className="font-bold text-slate-800 dark:text-slate-100 block">
                  Tu Metabolismo Hoy
                </span>
                <p className="text-slate-700 dark:text-slate-200 leading-relaxed text-xs break-words">
                  {details.metabolism}
                </p>
              </div>
            </div>
          )}

          {activeTab === 'exercise' && (
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="p-2 rounded-xl bg-rose-100/90 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 shrink-0">
                <Home className="w-4 h-4" />
              </div>
              <div className="text-xs space-y-1 min-w-0">
                <span className="font-bold text-slate-800 dark:text-slate-100 block">
                  Movimiento Suave en Casa (Sin Gym)
                </span>
                <p className="text-slate-700 dark:text-slate-200 leading-relaxed text-xs break-words">
                  {details.exercise}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Capa 2: ¿Qué le pasa a mi cuerpo por dentro? (Explicación clara de hormonas, FSH y origen de datos) */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setIsBiologyOpen(!isBiologyOpen)}
            className="w-full flex items-center justify-between gap-2 text-left py-2.5 px-3.5 rounded-2xl bg-rose-50/50 dark:bg-slate-800/60 hover:bg-rose-100/60 dark:hover:bg-slate-800/80 transition cursor-pointer border border-rose-100/60 dark:border-slate-800"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-sm shrink-0">🔬</span>
              <div className="min-w-0">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100 block leading-tight">
                  Ciencia y hormonas de tu cuerpo hoy
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block leading-tight mt-0.5">
                  {hasCycleStarted
                    ? `Qué son FSH, estrógenos y progesterona en tu ${details.title} y de dónde salen tus fechas`
                    : 'Qué es la FSH, cómo actúan tus hormonas y de dónde salen los cálculos'}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 shrink-0 whitespace-nowrap">
              <span>{isBiologyOpen ? 'Ocultar' : 'Ver guía'}</span>
              {isBiologyOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </div>
          </button>

          {isBiologyOpen && (
            <div className="mt-2 p-3.5 rounded-2xl bg-rose-50/40 dark:bg-slate-800/50 border border-rose-100/70 dark:border-slate-700/60 text-xs space-y-3 animate-fadeIn">
              {/* 1. Qué pasa hoy en palabras simples */}
              <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-rose-100/70 dark:border-slate-700/60 space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-100 text-xs">
                  <span>🧪</span>
                  <span>Qué está pasando en tu cuerpo hoy ({details.title}):</span>
                </div>
                <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                  {details.scienceDetails.phaseOverview}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed pt-1 border-t border-rose-100/50 dark:border-slate-800">
                  <strong className="text-slate-800 dark:text-slate-200">⚡ Tu energía y ánimo: </strong>
                  {details.energy}
                </p>
              </div>

              {/* 2. Guía clara de cada hormona (incluye qué es FSH, LH, Estrógenos, Progesterona) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <span>🧬</span>
                    <span>Diccionario sencillo de tus hormonas en esta etapa:</span>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {details.scienceDetails.hormoneProfiles.map((hormone) => {
                    const trendStyles: Record<string, string> = {
                      peak: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800',
                      rising: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800',
                      steady: 'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-800',
                      low: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
                    };
                    return (
                      <div
                        key={hormone.acronym}
                        className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-rose-100/80 dark:border-slate-700/70 space-y-1.5 shadow-2xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="px-1.5 py-0.5 rounded-md bg-purple-100 dark:bg-purple-950/80 text-purple-800 dark:text-purple-200 font-extrabold text-[10px] shrink-0">
                              {hormone.acronym}
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white text-[11px] leading-tight">
                              {hormone.name}
                            </span>
                          </div>
                          <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${trendStyles[hormone.trend] || trendStyles.low}`}>
                            {hormone.phaseLevel}
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug">
                          <strong className="text-slate-900 dark:text-slate-100">Qué es: </strong>
                          {hormone.whatItIs}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
                          <strong className="text-slate-700 dark:text-slate-300">Dónde nace: </strong>
                          {hormone.origin}
                        </p>
                        <p className="text-[10px] text-rose-700 dark:text-rose-300 bg-rose-50/70 dark:bg-rose-950/30 p-1.5 rounded-lg leading-snug">
                          <strong>Cómo influye hoy: </strong>
                          {hormone.effectToday}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 3. Transparencia total: ¿De dónde salen estos datos? */}
              <div className="p-3 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900/50 space-y-2">
                <div className="flex items-center gap-1.5 font-bold text-indigo-950 dark:text-indigo-200 text-[11px]">
                  <span>📊</span>
                  <span>¿De dónde salen estos datos y cálculos?</span>
                </div>

                <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                  {hasCycleStarted ? (
                    <>
                      <strong>1. De tus propios registros en el calendario:</strong> Detectamos tu último inicio de menstruación y calculamos que hoy es tu{' '}
                      <strong>día {prediction.cycleDay} de {prediction.cycleLength}</strong> ({totalCyclesCount}{' '}
                      {totalCyclesCount === 1 ? 'ciclo guardado' : 'ciclos guardados'}). Para estimar tu ovulación y ventana fértil, restamos ~14 días de fase lútea a la duración de tu ciclo.
                    </>
                  ) : (
                    <>
                      <strong>1. Referencia fisiológica base (sin datos personales aún):</strong> Todavía no has guardado ningún inicio de menstruación en tu calendario. Por eso aún no calculamos tu día de ciclo ni tus días fértiles reales; lo que ves arriba es una guía educativa estándar hasta que anotes tu primer periodo.
                    </>
                  )}
                </p>

                <div className="pt-1 border-t border-indigo-200/60 dark:border-indigo-900/40 space-y-1">
                  <strong className="text-[10px] uppercase tracking-wider text-indigo-800 dark:text-indigo-300 block">
                    2. Fuentes médicas y endocrinológicas de respaldo:
                  </strong>
                  <ul className="space-y-1 text-[10px] text-slate-600 dark:text-slate-400 list-disc list-inside leading-snug">
                    {details.scienceDetails.clinicalSources.map((src, idx) => (
                      <li key={idx}>{src}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

    </div>
  );
};
