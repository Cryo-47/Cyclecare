import React, { useState } from 'react';
import { DailyHabits, UserProfile } from '../../types';
import { Moon, Zap, TrendingDown, CheckCircle2, Award, Sliders, ChevronDown } from 'lucide-react';

interface WeeklyProgressChartProps {
  habits: Record<string, DailyHabits>;
  profile: UserProfile;
}

export const WeeklyProgressChart: React.FC<WeeklyProgressChartProps> = ({
  habits,
  profile,
}) => {
  const [showTransparency, setShowTransparency] = useState(false);
  // Obtener los últimos 7 días
  const today = new Date();
  const last7Days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    last7Days.push(d.toISOString().split('T')[0]);
  }

  const weekHabits = last7Days.map(dateStr => habits[dateStr]);
  const daysWithData = weekHabits.filter(Boolean);
  const daysWithSleep = daysWithData.filter(h => (h.sleepHours ?? 0) > 0);
  const totalMeals = daysWithData.reduce((acc, h) => acc + (h.meals?.length || 0), 0);

  // Cálculos promedio reales (sin valores de ejemplo precargados)
  const avgSleepNum = daysWithSleep.length > 0
    ? daysWithSleep.reduce((acc, h) => acc + (h.sleepHours || 0), 0) / daysWithSleep.length
    : null;
  const avgSleep = avgSleepNum !== null ? avgSleepNum.toFixed(1) : null;

  const avgSleepQuality = daysWithSleep.length > 0
    ? (daysWithSleep.reduce((acc, h) => acc + (h.sleepQuality || 0), 0) / daysWithSleep.length).toFixed(1)
    : null;

  const totalSlumps = daysWithData.reduce((acc, h) => {
    const slumps = h.meals?.filter(m => m.postMealEnergy === 'slump').length || 0;
    return acc + slumps;
  }, 0);

  const totalCompletedHabits = daysWithData.reduce((acc, h) => {
    return acc + (h.completedDailyHabits?.length || 0);
  }, 0);

  const totalPossibleHabits = Math.max(1, daysWithData.length * 6); // 6 micro-hábitos diarios meta
  const adherenceRate = daysWithData.length > 0
    ? Math.min(100, Math.round((totalCompletedHabits / totalPossibleHabits) * 100))
    : 0;

  const bmi = profile.heightCm > 0
    ? (profile.currentWeightKg / Math.pow(profile.heightCm / 100, 2)).toFixed(1)
    : '--';

  const screensHabitCompletedDays = daysWithData.filter(h =>
    h.completedDailyHabits?.includes('no_screens_bedtime')
  ).length;

  return (
    <div className="rounded-3xl bg-white dark:bg-slate-900 border border-rose-100 dark:border-slate-800 p-5 sm:p-6 shadow-sm shadow-rose-950/5 space-y-5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
            🌸 Tu Semana en Resumen
          </span>
          <h3 className="font-serif-title text-xl font-bold text-slate-900 dark:text-white">
            Descanso, Energía & Tus Logros
          </h3>
        </div>
        <div className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold flex items-center gap-1.5">
          <Award className="w-3.5 h-3.5" />
          <span>{daysWithData.length > 0 ? `${adherenceRate}% Logrado` : 'Sin registros aún'}</span>
        </div>
      </div>

      {/* Grid de Métricas Semanales */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* Sueño Promedio */}
        <div className="p-3.5 rounded-2xl bg-indigo-50/50 dark:bg-slate-800/60 border border-indigo-100/60 dark:border-slate-800">
          <div className="flex items-center justify-between text-indigo-600 dark:text-indigo-400 mb-1">
            <span className="text-xs font-semibold">Sueño Promedio</span>
            <Moon className="w-4 h-4" />
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-white">
            {avgSleep ?? '--'} {avgSleep && <span className="text-xs font-normal text-slate-500">h/noche</span>}
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {avgSleepQuality ? `Calidad: ${avgSleepQuality}/5 ⭐` : 'Sin noches registradas aún'}
          </span>
        </div>

        {/* Somnolencia Postprandial */}
        <div className="p-3.5 rounded-2xl bg-amber-50/50 dark:bg-slate-800/60 border border-amber-100/60 dark:border-slate-800">
          <div className="flex items-center justify-between text-amber-600 dark:text-amber-400 mb-1">
            <span className="text-xs font-semibold">Pesadez tras comer</span>
            <Zap className="w-4 h-4" />
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-white">
            {totalMeals > 0 ? totalSlumps : '--'} {totalMeals > 0 && <span className="text-xs font-normal text-slate-500">episodio(s)</span>}
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {totalMeals === 0
              ? 'Anota tus comidas para evaluar'
              : totalSlumps === 0
              ? '✨ Digestión ágil y ligera'
              : 'Ojo con el exceso de harinas'}
          </span>
        </div>

        {/* Peso y Composición */}
        <div className="p-3.5 rounded-2xl bg-rose-50/50 dark:bg-slate-800/60 border border-rose-100/60 dark:border-slate-800">
          <div className="flex items-center justify-between text-rose-600 dark:text-rose-400 mb-1">
            <span className="text-xs font-semibold">Tu Peso</span>
            <TrendingDown className="w-4 h-4" />
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-white">
            {profile.currentWeightKg} <span className="text-xs font-normal text-slate-500">kg</span>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            IMC: {bmi} • Meta: {profile.targetWeightKg ? `${profile.targetWeightKg} kg` : '-'}
          </span>
        </div>

        {/* Micro-Hábitos Completados */}
        <div className="p-3.5 rounded-2xl bg-emerald-50/50 dark:bg-slate-800/60 border border-emerald-100/60 dark:border-slate-800">
          <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 mb-1">
            <span className="text-xs font-semibold">Hábitos Cumplidos</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-white">
            {totalCompletedHabits} <span className="text-xs font-normal text-slate-500">totales</span>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {daysWithData.length === 0
              ? 'Comienza marcando tus hábitos hoy'
              : adherenceRate >= 70
              ? '¡Constancia increíble!'
              : 'Paso a pasito cada día'}
          </span>
        </div>
      </div>

      {/* Gráfico Visual de Barras de Horas de Sueño */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2 block">
          Registro Diario de Horas de Sueño
        </span>
        <div className="grid grid-cols-7 gap-1.5 items-end h-24 pt-2">
          {last7Days.map((dStr) => {
            const h = habits[dStr];
            const sleepVal = h?.sleepHours && h.sleepHours > 0 ? h.sleepHours : 0;
            const hasDaySleep = sleepVal > 0;
            const barHeight = hasDaySleep ? Math.min(100, Math.round((sleepVal / 10) * 100)) : 12;
            const dayLetter = new Date(dStr + 'T00:00:00').toLocaleDateString('es-ES', { weekday: 'narrow' });

            return (
              <div key={dStr} className="flex flex-col items-center h-full justify-end group">
                <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1 group-hover:text-rose-600">
                  {hasDaySleep ? `${sleepVal}h` : '--'}
                </div>
                <div
                  className={`w-full max-w-[28px] rounded-t-lg transition-all ${
                    !hasDaySleep
                      ? 'bg-slate-200/70 dark:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-700'
                      : sleepVal >= 7.5
                      ? 'bg-emerald-500 dark:bg-emerald-400'
                      : sleepVal >= 6.5
                      ? 'bg-indigo-500 dark:bg-indigo-400'
                      : 'bg-amber-500 dark:bg-amber-400'
                  }`}
                  style={{ height: `${barHeight}%` }}
                />
                <span className="text-[10px] font-semibold text-slate-400 mt-1 capitalize">
                  {dayLetter}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Transparencia: ¿Cómo influyen tus hábitos semanales en tus Scores de Riesgo? (Desplegable) */}
      <div className="rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowTransparency((prev) => !prev)}
          className="w-full p-3.5 sm:p-4 flex items-center justify-between gap-2 text-left hover:bg-slate-100/60 dark:hover:bg-slate-800/70 transition cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span className="font-bold text-xs text-slate-800 dark:text-slate-200">
              Cómo influye tu semana en tu semáforo de salud
            </span>
          </div>
          <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-200 shrink-0 ${showTransparency ? 'rotate-180' : ''}`} />
        </button>

        {showTransparency && (
          <div className="px-3.5 sm:px-4 pb-4 pt-1 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-t border-slate-100 dark:border-slate-800">
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 space-y-1">
              <span className="font-bold text-slate-800 dark:text-slate-200 block">
                1. Sueño ({avgSleep ? `${avgSleep}h prom.` : 'Sin registros'}) → Eje Suprarrenal
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {avgSleepNum === null
                  ? 'Aún no hay noches registradas. Anota tus horas de descanso para calcular este impacto.'
                  : avgSleepNum >= 7.0
                  ? '✓ Tu promedio protege tu reserva de cortisol y progesterona (+0 pts de riesgo en Fatiga Crónica).'
                  : '⚠️ Dormir menos de 6.5h eleva el cortisol matutino y disminuye la progesterona.'}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 space-y-1">
              <span className="font-bold text-slate-800 dark:text-slate-200 block">
                2. Curva Glucémica ({totalMeals > 0 ? `${totalSlumps} bajones` : 'Sin comidas'}) → Insulina
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {totalMeals === 0
                  ? 'Aún no has registrado comidas esta semana. Anota cómo te sientes tras comer para evaluarlo.'
                  : totalSlumps === 0
                  ? '✓ 0 episodios de somnolencia reactiva reflejan óptima captación celular de glucosa (+0 pts de riesgo).'
                  : `Se registraron ${totalSlumps} bajones postprandiales; caminar 10 min tras comer reduce el pico.`}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 space-y-1">
              <span className="font-bold text-slate-800 dark:text-slate-200 block">
                3. Pantallas Nocturnas ({daysWithData.length > 0 ? `${screensHabitCompletedDays} de ${daysWithData.length} noches` : '0 días registrados'})
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Hábito de higiene circadiana coadyuvante (peso relativo calibrado al 8%). <strong>No eleva el riesgo a niveles altos por sí solo</strong> si tu sueño global es reparador.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 space-y-1">
              <span className="font-bold text-slate-800 dark:text-slate-200 block">
                4. Composición & IMC ({bmi} kg/m²)
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {bmi !== '--' && parseFloat(bmi) < 25
                  ? '✓ Rango óptimo preventivo (< 25 kg/m²). No ejerce presión inflamatoria sobre los receptores insulínicos.'
                  : 'Monitorear circunferencia de cintura y priorizar entrenamiento muscular de fuerza.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
