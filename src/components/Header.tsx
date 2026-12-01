import React from 'react';
import { Sun, Moon, Droplets } from 'lucide-react';
import { PWAInstallButton } from './common/PWAInstallButton';
import { CyclePrediction } from '../types';
import { useRealTimeClock } from '../utils/dateUtils';

interface HeaderProps {
  prediction: CyclePrediction;
  isDark: boolean;
  toggleTheme: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  prediction,
  isDark,
  toggleTheme,
}) => {
  const { timeStr, formattedFullDate } = useRealTimeClock();

  const phaseColors: Record<string, string> = {
    menstrual: 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
    follicular: 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    ovulatory: 'bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800',
    luteal: 'bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  };

  const phaseLabels: Record<string, string> = {
    menstrual: 'Menstrual',
    follicular: 'Folicular',
    ovulatory: 'Ovulatoria',
    luteal: 'Lútea',
  };

  const hasCycleStarted = prediction.hasCycleData !== false && prediction.cycleDay > 0;

  return (
    <header className="sticky top-0 z-30 glass-bar border-b border-white/60 dark:border-slate-800/80 shadow-[0_4px_24px_-12px_rgba(244,63,94,0.14)] transition-colors pt-[env(safe-area-inset-top,0px)]">
      <div className="max-w-5xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
        {/* Brand */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-rose-500 via-rose-400 to-amber-300 p-0.5 shadow-sm shadow-rose-500/20 flex items-center justify-center shrink-0">
            <div className="w-full h-full bg-white dark:bg-slate-900 rounded-[10px] flex items-center justify-center">
              <Droplets className="w-4 h-4 text-rose-500 fill-rose-500/30" />
            </div>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="font-serif-title font-bold text-base sm:text-xl tracking-tight text-slate-900 dark:text-white leading-none truncate">
                CycleCare
              </h1>
              <span className="hidden sm:inline-block text-[9px] font-bold tracking-wider uppercase px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200/60 dark:border-rose-800/60">
                PWA
              </span>
            </div>
            {/* Mobile phase subtitle con hora en tiempo real */}
            <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1.5">
              <span className="sm:hidden font-medium text-rose-600 dark:text-rose-400">
                {hasCycleStarted
                  ? `Día ${prediction.cycleDay} · ${phaseLabels[prediction.currentPhase] || 'Activa'}`
                  : 'Sin ciclo iniciado'}
              </span>
              <span className="hidden sm:inline">
                Salud ovárica & metabólica
              </span>
              <span className="text-slate-300 dark:text-slate-600">•</span>
              <span className="font-mono font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {timeStr}
              </span>
            </p>
          </div>
        </div>

        {/* Phase Pill (Desktop / Tablet) */}
        <div className="hidden lg:flex items-center gap-2">
          {hasCycleStarted ? (
            <div className={`px-3 py-1 rounded-full text-xs font-semibold border flex items-center gap-2 ${phaseColors[prediction.currentPhase] || ''}`}>
              <span className="w-2 h-2 rounded-full bg-current animate-pulse" />
              <span>Día {prediction.cycleDay} • Fase {phaseLabels[prediction.currentPhase]}</span>
            </div>
          ) : (
            <div className="px-3 py-1 rounded-full text-xs font-semibold border flex items-center gap-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700">
              <span className="w-2 h-2 rounded-full bg-slate-400" />
              <span>Sin registros de ciclo aún</span>
            </div>
          )}
          <div className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 capitalize">
            {formattedFullDate}
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* PWA Install Button */}
          <PWAInstallButton compact />

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="p-1.5 sm:p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-90 transition"
            title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            aria-label="Alternar tema"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
          </button>
        </div>
      </div>
    </header>
  );
};
