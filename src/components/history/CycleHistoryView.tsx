import React, { useState } from 'react';
import { HistoricalCycle, UserProfile, CyclePrediction } from '../../types';
import { 
  History, 
  Plus, 
  Calendar, 
  CheckCircle, 
  AlertCircle, 
  Clock, 
  TrendingUp, 
  X,
  Info,
  ChevronDown,
  ChevronUp,
  Sparkles
} from 'lucide-react';
import { BottomSheet } from '../ui/BottomSheet';
import { DatePicker } from '../ui/DatePicker';
import { Stepper } from '../ui/Stepper';
import { useSnackbar } from '../ui/SnackbarContext';
import { getLocalDateString } from '../../utils/dateUtils';

interface CycleHistoryViewProps {
  historicalCycles: HistoricalCycle[];
  prediction: CyclePrediction;
  profile: UserProfile;
  onAddCycle: (cycle: HistoricalCycle) => void;
  onExportCSV?: () => string;
  onExportJSON?: () => string;
}

export const CycleHistoryView: React.FC<CycleHistoryViewProps> = ({
  historicalCycles,
  prediction,
  profile,
  onAddCycle,
}) => {
  const { showSnackbar } = useSnackbar();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isMedicalDetailOpen, setIsMedicalDetailOpen] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [periodDays, setPeriodDays] = useState(5);
  const todayStr = getLocalDateString();

  const handleSaveCycle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate) return;

    const start = new Date(startDate + 'T00:00:00');
    const end = new Date(endDate + 'T00:00:00');
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const lengthDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

    const isIrregular = lengthDays < 21 || lengthDays > 35;

    onAddCycle({
      startDate,
      endDate,
      lengthDays,
      periodDurationDays: periodDays,
      isIrregular,
    });

    setIsAddModalOpen(false);
    setStartDate('');
    setEndDate('');
    showSnackbar({
      message: `Ciclo histórico de ${lengthDays} días guardado`,
      type: 'success',
    });
  };

  // Cálculos estadísticos
  const allLengths = historicalCycles.map(c => c.lengthDays);
  const minLength = allLengths.length > 0 ? Math.min(...allLengths) : prediction.cycleLength;
  const maxLength = allLengths.length > 0 ? Math.max(...allLengths) : prediction.cycleLength;
  const variationDays = maxLength - minLength;
  const hasSufficientCycles = historicalCycles.length >= 3;

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
            🌸 Tu Calendario de Meses Pasados
          </span>
          <h2 className="text-xl sm:text-2xl font-bold font-serif-title text-slate-900 dark:text-white">
            Historial de tus Ciclos
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Guarda meses pasados para afinar tus fechas y tener todo listo cuando vayas a consulta.
          </p>
        </div>

        <div className="w-full sm:w-auto flex items-center justify-end">
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 active:scale-95 text-white text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 shadow-sm shadow-rose-500/25 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar ciclo anterior</span>
          </button>
        </div>
      </div>

      {/* Banner amigable si < 3 ciclos */}
      {!hasSufficientCycles && (
        <div className="p-4 rounded-3xl bg-gradient-to-r from-rose-50 to-pink-50 dark:from-rose-950/40 dark:to-slate-900 border border-rose-200/80 dark:border-rose-900/40 flex items-start gap-3 shadow-xs">
          <div className="w-8 h-8 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 mt-0.5">
            <span className="text-sm">🌸</span>
          </div>
          <div className="text-xs text-rose-950 dark:text-rose-200 space-y-0.5">
            <strong className="font-bold text-slate-900 dark:text-white">
              Afinando tu ritmo ({historicalCycles.length}/3 ciclos guardados)
            </strong>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-[11px] sm:text-xs">
              Con 3 ciclos registrados calculamos tu puntualidad real. Si un mes varía unos días, es totalmente normal.
            </p>
          </div>
        </div>
      )}

      {/* Tarjetas de Estadísticas del Ciclo */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-3xl glass-card border border-rose-100/80 dark:border-slate-800 shadow-xs">
          <span className="text-xs text-slate-400 font-semibold block mb-1">Tus Ciclos Duran</span>
          <div className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {prediction.cycleLength} <span className="text-xs font-normal text-slate-400">días</span>
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">Habitual: 24 a 35 días</span>
        </div>

        <div className="p-4 rounded-3xl glass-card border border-rose-100/80 dark:border-slate-800 shadow-xs">
          <span className="text-xs text-slate-400 font-semibold block mb-1">Días de Sangrado</span>
          <div className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {profile.averagePeriodLength || 5} <span className="text-xs font-normal text-slate-400">días</span>
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">Lo común: 3 a 7 días</span>
        </div>

        <div className="p-4 rounded-3xl glass-card border border-rose-100/80 dark:border-slate-800 shadow-xs">
          <span className="text-xs text-slate-400 font-semibold block mb-1">Tu Puntualidad</span>
          <div className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-snug break-words">
            {hasSufficientCycles
              ? variationDays <= 5
                ? '✓ Muy regular'
                : 'Con variaciones'
              : 'Conociéndote'}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">
            {hasSufficientCycles
              ? `Margen: ±${Math.round(variationDays / 2)} días`
              : 'Con 3 ciclos sabrás tu ritmo'}
          </span>
        </div>

        <div className="p-4 rounded-3xl glass-card border border-rose-100/80 dark:border-slate-800 shadow-xs">
          <span className="text-xs text-slate-400 font-semibold block mb-1">Tu Récord</span>
          <div className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
            {minLength} - {maxLength} <span className="text-xs font-normal text-slate-400">días</span>
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">{historicalCycles.length} ciclos registrados</span>
        </div>
      </div>

      {/* Lista de Ciclos Pasados */}
      <div className="glass-card rounded-3xl border border-rose-100/80 dark:border-slate-800 p-5 shadow-sm space-y-3">
        <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
          Línea de Tiempo de Ciclos
        </h3>

        {historicalCycles.length > 0 ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {historicalCycles.map((cycle, idx) => (
              <div key={idx} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold text-xs shrink-0">
                    {cycle.lengthDays}d
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white">
                      Del {cycle.startDate} al {cycle.endDate}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {cycle.periodDurationDays} días de sangrado menstrual
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                    cycle.isIrregular
                      ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300'
                  }`}>
                    {cycle.isIrregular ? 'Ciclo atípico / irregular' : 'Ciclo regular'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 text-center space-y-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Aún no guardas ciclos anteriores. Si recuerdas fechas de meses pasados, súmalas aquí.
            </p>
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer active:scale-95 inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Anotar primer ciclo pasado</span>
            </button>
          </div>
        )}
      </div>

      {/* Capa 2: Información Médica y Explicación Científica (Opcional y Desplegable) */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-rose-100 dark:border-slate-800 p-4 sm:p-5 shadow-xs">
        <button
          type="button"
          onClick={() => setIsMedicalDetailOpen(!isMedicalDetailOpen)}
          className="w-full flex items-center justify-between text-left cursor-pointer group"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Info className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 group-hover:text-rose-600 transition">
                ¿Por qué tener este historial es oro cuando vas al médico o ginecólogo?
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Toca aquí para ver la explicación médica detallada (sin tecnicismos que confundan)
              </p>
            </div>
          </div>
          <div className="p-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 shrink-0">
            {isMedicalDetailOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </button>

        {isMedicalDetailOpen && (
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 space-y-3 animate-fadeIn">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-2xl bg-rose-50/50 dark:bg-slate-800/50 border border-rose-100/70 dark:border-slate-700/60 space-y-1">
                <strong className="text-slate-900 dark:text-white font-bold block text-xs">
                  🩸 1. Tu fase lútea siempre es estable
                </strong>
                <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                  La segunda mitad de tu ciclo (después de ovular) casi siempre dura entre 12 y 14 días. Cuando un ciclo se retrasa o adelanta, casi siempre es porque la ovulación ocurrió antes o después por estrés, desvelo o cambios de alimentación.
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-purple-50/50 dark:bg-slate-800/50 border border-purple-100/70 dark:border-slate-700/60 space-y-1">
                <strong className="text-slate-900 dark:text-white font-bold block text-xs">
                  📋 2. Lo primero que te pide un doctor
                </strong>
                <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                  En cualquier chequeo te preguntan tu <em>FUM</em> (Fecha de Última Menstruación) y si tus ciclos varían más de 7 días. Con esta pantalla solo le muestras tu teléfono y tienen el cuadro clínico completo al instante.
                </p>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 italic bg-slate-50 dark:bg-slate-800/30 p-2.5 rounded-xl">
              💡 <strong>Dato de tranquilidad:</strong> Que un mes tu ciclo dure 26 días y otro 30 no significa que estés enferma. Una variación de hasta 5 días es totalmente normal y saludable en mujeres de 20 a 30 años.
            </p>
          </div>
        )}
      </div>

      {/* BottomSheet para añadir ciclo manual */}
      <BottomSheet
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        maxWidthClass="sm:max-w-md"
      >
        <div className="px-6 py-4 border-b border-rose-100 dark:border-slate-800 flex items-center justify-between bg-rose-50/50 dark:bg-slate-800/50">
          <div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white">
              Registrar Ciclo Anterior
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Un ciclo completo va desde el Día 1 de tu regla hasta un día antes de que empiece la siguiente.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsAddModalOpen(false)}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSaveCycle} className="p-6 space-y-4 text-xs overflow-y-auto">
          <DatePicker
            label="Fecha de inicio del periodo (Día 1)"
            value={startDate}
            onChange={setStartDate}
            maxDate={todayStr}
            showQuickChips={false}
          />

          <DatePicker
            label="Fecha de fin del ciclo (Día antes del siguiente sangrado)"
            value={endDate}
            onChange={setEndDate}
            minDate={startDate || undefined}
            maxDate={todayStr}
            showQuickChips={false}
          />

          <Stepper
            label="Días de sangrado menstrual"
            value={periodDays}
            onChange={setPeriodDays}
            min={2}
            max={12}
            unit="días"
            accent="rose"
          />

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!startDate || !endDate}
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-semibold shadow-sm cursor-pointer active:scale-95 transition"
            >
              Guardar Ciclo
            </button>
          </div>
        </form>
      </BottomSheet>

    </div>
  );
};
