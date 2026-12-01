import React, { useState } from 'react';
import { Info, X, Flower2, Calendar as CalendarIcon, Sparkles } from 'lucide-react';
import { CyclePrediction } from '../../types';

interface CalendarInfoFABProps {
  prediction: CyclePrediction;
}

export const CalendarInfoFAB: React.FC<CalendarInfoFABProps> = ({ prediction }) => {
  const [isOpen, setIsOpen] = useState(false);

  const hasCycleStarted = prediction.hasCycleData !== false && prediction.cycleDay > 0;
  const { hasSufficientCycles, totalCyclesCount } = prediction;

  return (
    <>
      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 z-20 bg-slate-950/20 backdrop-blur-[1px]"
          aria-hidden="true"
        />
      )}

      <div className="relative inline-flex items-start">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-label={isOpen ? 'Cerrar guía del calendario' : 'Cómo usar el calendario'}
          aria-expanded={isOpen}
          title="Guía rápida del calendario"
          className={`relative w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-md border ${
            isOpen
              ? 'bg-rose-600 text-white border-rose-500 ring-4 ring-rose-400/25'
              : 'glass-card text-rose-600 dark:text-rose-300 border-rose-200/90 dark:border-rose-800/70 hover:bg-rose-50 dark:hover:bg-slate-800'
          }`}
        >
          {isOpen ? <X className="w-4 h-4" /> : <Info className="w-4 h-4" />}
          {!isOpen && !hasSufficientCycles && (
            <span
              className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-rose-500 border-2 border-white dark:border-slate-900"
              aria-hidden="true"
            />
          )}
        </button>

        {isOpen && (
          <div className="absolute top-11 left-0 z-40 w-[min(20.5rem,calc(100vw-2rem))] rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-rose-200/80 dark:border-slate-700 shadow-2xl p-4 space-y-3 text-xs animate-in fade-in slide-in-from-top-2 duration-150">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-rose-100/70 dark:border-slate-800">
              <span className="font-serif-title font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-rose-500 shrink-0" />
                <span>Guía del calendario</span>
              </span>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2.5 text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
              <div className="p-2.5 rounded-2xl bg-rose-50/70 dark:bg-rose-950/35 border border-rose-100 dark:border-rose-900/50 flex items-start gap-2">
                <Flower2 className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <div>
                  {totalCyclesCount === 0 ? (
                    <>
                      <strong className="text-slate-900 dark:text-white block">Primer paso</strong>
                      <span>
                        Toca en el calendario el día que empezó tu último periodo para activar tus predicciones.
                      </span>
                    </>
                  ) : !hasSufficientCycles ? (
                    <>
                      <strong className="text-slate-900 dark:text-white block">
                        Afinando tu ritmo ({totalCyclesCount}/3 ciclos)
                      </strong>
                      <span>
                        Tus fechas estimadas se ajustan solas con cada mes que guardas.
                      </span>
                    </>
                  ) : (
                    <>
                      <strong className="text-slate-900 dark:text-white block">Predicciones activas</strong>
                      <span>
                        Tu ciclo se recalcula automáticamente con tus registros reales.
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="p-2.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex items-start gap-2">
                <CalendarIcon className="w-4 h-4 text-purple-500 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900 dark:text-white block">
                    {hasCycleStarted ? 'Registrar o editar días' : 'Cómo guardar tu día'}
                  </strong>
                  <span>
                    Selecciona cualquier fecha en el calendario de abajo para guardar tu sangrado, síntomas, cólicos o ejercicio. También puedes hacer doble toque sobre cualquier día o deslizar hacia los lados para cambiar de mes.
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
