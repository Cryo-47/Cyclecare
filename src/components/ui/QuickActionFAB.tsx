import React, { useState } from 'react';
import { Plus, X, Droplet, Utensils, Dumbbell, Sparkles } from 'lucide-react';

interface QuickActionFABProps {
  onLogDay: () => void;
  onLogHabit: () => void;
  onLogExercise: () => void;
  onOpenAssistant: () => void;
}

export const QuickActionFAB: React.FC<QuickActionFABProps> = ({
  onLogDay,
  onLogHabit,
  onLogExercise,
  onOpenAssistant,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const actions = [
    {
      label: 'Registrar día o periodo',
      icon: Droplet,
      color: 'bg-rose-600 text-white',
      onClick: onLogDay,
    },
    {
      label: 'Anotar comida o agua',
      icon: Utensils,
      color: 'bg-amber-500 text-white',
      onClick: onLogHabit,
    },
    {
      label: 'Ejercicios en casa por fase',
      icon: Dumbbell,
      color: 'bg-emerald-600 text-white',
      onClick: onLogExercise,
    },
    {
      label: 'Hablar con Asistente',
      icon: Sparkles,
      color: 'bg-purple-600 text-white',
      onClick: onOpenAssistant,
    },
  ];

  return (
    <>
      {/* Backdrop when speed dial is open */}
      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/35 backdrop-blur-[2px] animate-in fade-in duration-150"
        />
      )}

      <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] right-4 sm:right-6 z-40 flex flex-col items-end gap-2.5">
        {/* Expanded Speed-Dial Actions */}
        {isOpen && (
          <div className="flex flex-col items-end gap-2 mb-1 animate-in slide-in-from-bottom-3 fade-in duration-150">
            {actions.map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.label}
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    act.onClick();
                  }}
                  className="glass-card pl-3.5 pr-2 py-2 rounded-2xl shadow-lg border border-rose-100/90 dark:border-slate-700/80 flex items-center gap-2.5 hover:scale-[1.02] active:scale-95 transition cursor-pointer"
                >
                  <span className="text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">
                    {act.label}
                  </span>
                  <span className={`w-8 h-8 rounded-xl ${act.color} flex items-center justify-center shadow-xs shrink-0`}>
                    <Icon className="w-4 h-4" />
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Primary Floating Action Button */}
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-label={isOpen ? 'Cerrar acciones rápidas' : 'Abrir acciones rápidas'}
          aria-expanded={isOpen}
          className={`w-13 h-13 sm:w-auto sm:h-12 sm:px-4 rounded-2xl bg-gradient-to-tr from-rose-600 via-rose-500 to-pink-500 hover:from-rose-500 hover:to-pink-500 text-white font-bold text-xs shadow-xl shadow-rose-600/30 border border-white/30 flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer ${
            isOpen ? 'ring-4 ring-rose-400/30' : ''
          }`}
        >
          {isOpen ? (
            <>
              <X className="w-5 h-5 transition-transform" />
              <span className="hidden sm:inline">Cerrar</span>
            </>
          ) : (
            <>
              <Plus className="w-5 h-5" />
              <span className="hidden sm:inline">Acción rápida</span>
            </>
          )}
        </button>
      </div>
    </>
  );
};
