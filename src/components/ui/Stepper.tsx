import React from 'react';
import { Minus, Plus } from 'lucide-react';

interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  precision?: number;
  label?: string;
  accent?: 'rose' | 'indigo' | 'cyan' | 'emerald' | 'amber';
  size?: 'sm' | 'md';
  className?: string;
}

export const Stepper: React.FC<StepperProps> = ({
  value,
  onChange,
  min,
  max,
  step = 1,
  unit = '',
  precision = 0,
  label,
  accent = 'rose',
  size = 'md',
  className = '',
}) => {
  const clamp = (v: number) => {
    const rounded = Number(v.toFixed(precision));
    return Math.max(min, Math.min(max, rounded));
  };

  const handleDecrement = () => {
    onChange(clamp(value - step));
  };

  const handleIncrement = () => {
    onChange(clamp(value + step));
  };

  const textAccentMap: Record<string, string> = {
    rose: 'text-rose-600 dark:text-rose-400',
    indigo: 'text-indigo-600 dark:text-indigo-400',
    cyan: 'text-cyan-600 dark:text-cyan-400',
    emerald: 'text-emerald-600 dark:text-emerald-400',
    amber: 'text-amber-600 dark:text-amber-400',
  };

  const btnDim = size === 'sm' ? 'w-9 h-9 min-w-[36px] min-h-[36px]' : 'w-11 h-11 min-w-[44px] min-h-[44px]';

  return (
    <div className={`space-y-1 ${className}`}>
      {label && (
        <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          {label}
        </span>
      )}
      <div className="neu-inset rounded-2xl p-1 border border-rose-100/70 dark:border-slate-700/70 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleDecrement}
          disabled={value <= min}
          aria-label={`Disminuir ${label || 'valor'}`}
          className={`${btnDim} neu-button rounded-xl border border-slate-200/70 dark:border-slate-700/70 text-slate-700 dark:text-slate-200 flex items-center justify-center disabled:opacity-35 cursor-pointer shrink-0`}
        >
          <Minus className="w-4 h-4" />
        </button>

        <div className="flex-1 text-center select-none px-1">
          <span className={`text-sm sm:text-base font-extrabold tabular-nums ${textAccentMap[accent]}`}>
            {precision > 0 ? value.toFixed(precision) : value}
          </span>
          {unit && (
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 ml-1">
              {unit}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleIncrement}
          disabled={value >= max}
          aria-label={`Aumentar ${label || 'valor'}`}
          className={`${btnDim} neu-button rounded-xl border border-slate-200/70 dark:border-slate-700/70 text-slate-700 dark:text-slate-200 flex items-center justify-center disabled:opacity-35 cursor-pointer shrink-0`}
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
