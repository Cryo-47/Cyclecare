import React, { useState } from 'react';
import { RiskEvaluation, RiskLevel, UserProfile, InsulinTestResult } from '../../types';
import { InsulinResistanceTestModal } from './InsulinResistanceTestModal';
import { 
  ShieldAlert, 
  Activity, 
  AlertTriangle, 
  Salad, 
  Sparkles,
  Sliders,
  AlertCircle,
  HelpCircle,
  Info,
  ArrowRight
} from 'lucide-react';
import { TabBar } from '../ui/TabBar';

interface RiskEngineViewProps {
  risks: RiskEvaluation[];
  profile?: UserProfile;
  onUpdateProfile?: (updates: Partial<UserProfile>) => void;
}

export const RiskEngineView: React.FC<RiskEngineViewProps> = ({ 
  risks,
  profile,
  onUpdateProfile,
}) => {
  const [selectedRiskId, setSelectedRiskId] = useState<string>(risks[0]?.id || 'insulin_resistance');
  const [activeTab, setActiveTab] = useState<'variables' | 'plan' | 'explanation' | 'consequences'>('plan');
  const [isTestModalOpen, setIsTestModalOpen] = useState(false);

  const selectedRisk = risks.find(r => r.id === selectedRiskId) || risks[0];

  const levelBadge = (risk: RiskEvaluation) => {
    if (risk.isInsufficientData) {
      return {
        label: '🌸 Recopilando datos',
        color: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
      };
    }
    switch (risk.level) {
      case 'low':
        return {
          label: '🟢 Todo en orden',
          color: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
        };
      case 'moderate':
        return {
          label: '🟡 Ojo aquí (Ajuste suave)',
          color: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
        };
      case 'elevated':
        return {
          label: '🟠 Atención (Tu cuerpo te pide cambios)',
          color: 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800',
        };
      case 'high':
        return {
          label: '🔴 Cuidémoslo juntas (Prioritario)',
          color: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
        };
    }
  };

  const hasAnyInsufficientData = risks.some(r => r.isInsufficientData);

  return (
    <div className="space-y-6">
      
      {/* Cabecera Preventiva y Amigable */}
      <div className="rounded-3xl glass-card bg-gradient-to-r from-rose-500/10 via-purple-500/10 to-emerald-500/10 border border-rose-100/90 dark:border-slate-800 p-5 sm:p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-rose-500 to-pink-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-rose-500/20">
            <span className="text-lg">🚦</span>
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif-title text-slate-900 dark:text-white">
              Semáforo de tu Salud Futura
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-2xl leading-relaxed">
              Revisamos tus hábitos de sueño, comidas y energía para cuidar tus hormonas y detectar señales tempranas sin estrés.
            </p>
          </div>
        </div>
      </div>

      {/* Tarjeta Destacada: Test Clínico de Resistencia a la Insulina & SOP */}
      <div className="rounded-3xl glass-card bg-gradient-to-r from-purple-500/15 via-rose-500/15 to-pink-500/15 border border-purple-200/90 dark:border-purple-900/60 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-white dark:bg-slate-800 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0 shadow-xs border border-purple-100 dark:border-purple-800">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="space-y-0.5">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white font-serif-title">
              Test rápido: ¿Señales de Insulina o SOP? · 8 preguntas (2 min)
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {profile?.insulinResistanceTest
                ? `Último resultado: ${profile.insulinResistanceTest.symptomsCount} de 8 señales (${profile.insulinResistanceTest.level === 'low' ? '🟢 Baja probabilidad' : profile.insulinResistanceTest.level === 'moderate' ? '🟡 Alerta temprana' : '🔴 Indicios notorios'}).`
                : '¿Cansancio después de comer, retrasos o brotes en barbilla? Descubre si vale la pena revisarlo en consulta.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsTestModalOpen(true)}
          className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-purple-600 to-rose-600 hover:from-purple-700 hover:to-rose-700 text-white font-bold text-xs shadow-sm transition active:scale-95 flex items-center justify-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
        >
          <span>{profile?.insulinResistanceTest ? 'Ver resultado o repetir' : 'Hacer test (2 min)'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Grid de las 4 Condiciones (2x2 en móvil para vista panorámica inmediata) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {risks.map((risk) => {
          const isSelected = risk.id === selectedRiskId;
          const badge = levelBadge(risk);

          return (
            <button
              key={risk.id}
              onClick={() => setSelectedRiskId(risk.id)}
              className={`text-left p-3 sm:p-4 rounded-2xl sm:rounded-3xl border transition-all relative overflow-hidden flex flex-col justify-between active:scale-95 ${
                isSelected
                  ? 'ring-2 ring-rose-500 bg-white dark:bg-slate-900 shadow-md scale-[1.02] border-rose-200 dark:border-rose-900'
                  : 'bg-white/80 dark:bg-slate-900/80 hover:bg-white dark:hover:bg-slate-900 border-slate-200/80 dark:border-slate-800'
              }`}
            >
              <div>
                <div className="flex flex-col xs:flex-row xs:items-center justify-between gap-1 mb-1.5 sm:mb-2">
                  <span className={`px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold border leading-tight break-words max-w-full ${badge.color}`}>
                    {badge.label}
                  </span>
                  <span className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0">
                    {risk.isInsufficientData ? 'Calibrando' : `${risk.score}%`}
                  </span>
                </div>
                <h3 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white leading-snug break-words">
                  {risk.name}
                </h3>
                <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug break-words">
                  {risk.summary}
                </p>
              </div>

              {/* Barra de Score */}
              <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full mt-3 sm:mt-4 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    risk.isInsufficientData
                      ? 'bg-amber-300 dark:bg-amber-600'
                      : risk.score >= 65
                      ? 'bg-rose-500'
                      : risk.score >= 45
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: risk.isInsufficientData ? '25%' : `${Math.max(6, risk.score)}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Tarjeta de Detalle Profundo de la Condición Seleccionada */}
      {selectedRisk && (
        <div className="rounded-3xl glass-card border border-rose-100/80 dark:border-slate-800 p-5 sm:p-7 shadow-sm shadow-rose-950/5 space-y-6 animate-in fade-in">
          
          {/* Header del Riesgo */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1 flex-wrap">
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {levelBadge(selectedRisk).label}{selectedRisk.isInsufficientData ? '' : ` · ${selectedRisk.score}%`}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {selectedRisk.dataDaysAnalyzed} días analizados
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold font-serif-title text-slate-900 dark:text-white">
                {selectedRisk.title}
              </h3>
            </div>

            {/* Factores de evidencia detectados */}
            <div className="flex flex-wrap gap-1.5 max-w-md">
              {selectedRisk.isInsufficientData ? (
                <span className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
                  Sumando tus hábitos diarios para mayor precisión
                </span>
              ) : selectedRisk.evidenceFactors.length > 0 ? (
                selectedRisk.evidenceFactors.map((factor, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-600 dark:text-slate-300 font-medium"
                  >
                    ✓ {factor}
                  </span>
                ))
              ) : (
                <span className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">
                  ✓ Todas las variables en rango óptimo
                </span>
              )}
            </div>
          </div>

          {/* Si faltan datos, mensaje explícito de guía */}
          {selectedRisk.isInsufficientData && selectedRisk.dataSufficiencyMessage && (
            <div className="p-3.5 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{selectedRisk.dataSufficiencyMessage}</span>
            </div>
          )}

          {/* Selector de Pestañas de Detalle */}
          <TabBar
            accent="rose"
            variant="grid"
            activeId={activeTab}
            onChange={setActiveTab}
            items={[
              { id: 'plan', label: 'Plan Amable', icon: <Sparkles className="w-3.5 h-3.5" /> },
              { id: 'consequences', label: 'A Futuro', icon: <AlertTriangle className="w-3.5 h-3.5" /> },
              { id: 'explanation', label: 'Cómo funciona', icon: <Activity className="w-3.5 h-3.5" /> },
              { id: 'variables', label: 'Datos evaluados', icon: <Sliders className="w-3.5 h-3.5" /> },
            ]}
          />

          {/* Pestaña: Variables & Ponderación Transparente */}
          {activeTab === 'variables' && (
            <div className="space-y-4 animate-in fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-slate-500 dark:text-slate-400 pb-1 gap-1">
                <span>Variables analizadas, peso relativo y umbrales preventivos:</span>
                <span className="font-semibold text-rose-600 dark:text-rose-400">
                  {selectedRisk.isInsufficientData ? 'Muestra < 7 días (Score en espera)' : `Puntaje total: ${selectedRisk.score} / 100`}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {selectedRisk.variablesBreakdown?.map((v, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-2"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${
                          v.status === 'optimal'
                            ? 'bg-emerald-500'
                            : v.status === 'moderate'
                            ? 'bg-amber-500'
                            : 'bg-rose-500'
                        }`} />
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                          {v.name}
                        </h4>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold">
                          Peso relativo: {v.weightPercentage}%
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          {v.pointsContributed} / {v.weightPercentage} pts
                        </span>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                          v.status === 'optimal'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300'
                            : v.status === 'moderate'
                            ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300'
                            : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950 dark:text-rose-300'
                        }`}>
                          {v.status === 'optimal' ? 'Óptimo' : v.status === 'moderate' ? 'Moderado' : 'Elevado'}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-400 pt-1">
                      <div>
                        <strong className="text-slate-700 dark:text-slate-300">Tu registro:</strong> {v.userValue}
                      </div>
                      <div>
                        <strong className="text-slate-700 dark:text-slate-300">Umbral preventivo:</strong> {v.threshold}
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400 italic pt-1 border-t border-slate-200/40 dark:border-slate-700/40">
                      {v.explanation}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Contenido Pestaña 2: Plan de Corrección Gradual */}
          {activeTab === 'plan' && (
            <div className="space-y-5 animate-in fade-in">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Alimentos a reducir amablemente */}
                <div className="p-4 rounded-2xl bg-rose-50/50 dark:bg-slate-800/40 border border-rose-100 dark:border-slate-800">
                  <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 font-bold text-xs uppercase tracking-wider mb-2.5">
                    <Salad className="w-4 h-4" />
                    <span>Reducir de forma amable (sin censura extrema)</span>
                  </div>
                  <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    {selectedRisk.gradualPlan.reduceFriendly.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-rose-500 font-bold">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Alimentos permitidos con moderación */}
                <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-slate-800/40 border border-emerald-100 dark:border-slate-800">
                  <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-bold text-xs uppercase tracking-wider mb-2.5">
                    <Sparkles className="w-4 h-4" />
                    <span>Permitidos con moderación (para no perder el gusto)</span>
                  </div>
                  <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    {selectedRisk.gradualPlan.allowedWithModeration.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-emerald-500 font-bold">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Ajustes de Sueño y Micro-Hábitos */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-indigo-50/50 dark:bg-slate-800/40 border border-indigo-100 dark:border-slate-800">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-indigo-700 dark:text-indigo-400 mb-2">
                    Ajustes de Sueño & Horarios Circadianos
                  </h4>
                  <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    {selectedRisk.gradualPlan.sleepAndScheduleAdjustments.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-indigo-500 font-bold">🌙</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-2xl bg-purple-50/50 dark:bg-slate-800/40 border border-purple-100 dark:border-slate-800">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-purple-700 dark:text-purple-400 mb-2">
                    Micro-Hábitos Realistas de Alto Impacto
                  </h4>
                  <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    {selectedRisk.gradualPlan.microHabits.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-purple-500 font-bold">✨</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Contenido Pestaña 3: Explicación Biológica */}
          {activeTab === 'explanation' && (
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300 animate-in fade-in">
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-rose-100 dark:border-slate-700">
                <strong className="text-rose-600 dark:text-rose-400 block text-[11px] mb-0.5">
                  En resumen:
                </strong>
                <p className="text-slate-800 dark:text-slate-100 font-medium">
                  {selectedRisk.summary}
                </p>
              </div>
              <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2 pt-1">
                <Activity className="w-4 h-4 text-rose-600" />
                <span>¿Qué pasa por dentro?</span>
              </h4>
              <p>{selectedRisk.biologicalExplanation}</p>
              <p className="text-[11px] text-rose-800 dark:text-rose-300 bg-rose-50/70 dark:bg-slate-900/60 p-3 rounded-xl">
                <strong>Lo bueno:</strong> Con pequeños ajustes en el orden de comidas y descanso, estas señales mejoran en pocas semanas.
              </p>
            </div>
          )}

          {/* Contenido Pestaña 4: Impacto a Medio/Largo Plazo */}
          {activeTab === 'consequences' && (
            <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/40 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 space-y-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300 animate-in fade-in">
              <h4 className="font-bold text-sm text-amber-900 dark:text-amber-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>¿Por qué cuidarlo desde tus 20s?</span>
              </h4>
              <p>{selectedRisk.consequencesIfIgnored}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Detectarlo temprano te permite prevenir con hábitos sencillos, sin dietas extremas ni sustos.
              </p>
            </div>
          )}

        </div>
      )}

      {/* Modal del Test de Insulina & SOP */}
      <InsulinResistanceTestModal
        isOpen={isTestModalOpen}
        onClose={() => setIsTestModalOpen(false)}
        profile={profile || { name: 'Jaqueline', age: 23, heightCm: 164, currentWeightKg: 63.5, averageCycleLength: 29, averagePeriodLength: 5, hasCompletedOnboarding: true }}
        onSaveTestResult={(result) => {
          if (onUpdateProfile) {
            onUpdateProfile({ insulinResistanceTest: result });
          }
        }}
      />

    </div>
  );
};
