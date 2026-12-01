import React from 'react';

export interface RadioOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  badge?: string;
}

interface RadioGroupProps<T extends string = string> {
  label?: string;
  name: string;
  options: RadioOption<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
  columnsClass?: string;
  accent?: 'rose' | 'emerald' | 'purple' | 'amber';
  allowDeselect?: boolean;
  onDeselect?: () => void;
}

export function RadioGroup<T extends string>({
  label,
  name,
  options,
  value,
  onChange,
  columnsClass = 'grid-cols-2 sm:grid-cols-3',
  accent = 'rose',
  allowDeselect = false,
  onDeselect,
}: RadioGroupProps<T>) {
  const accentRingMap: Record<string, string> = {
    rose: 'border-rose-500 bg-rose-50/85 dark:bg-rose-950/45 text-rose-950 dark:text-rose-100 ring-1 ring-rose-500/40',
    emerald: 'border-emerald-500 bg-emerald-50/85 dark:bg-emerald-950/45 text-emerald-950 dark:text-emerald-100 ring-1 ring-emerald-500/40',
    purple: 'border-purple-500 bg-purple-50/85 dark:bg-purple-950/45 text-purple-950 dark:text-purple-100 ring-1 ring-purple-500/40',
    amber: 'border-amber-500 bg-amber-50/85 dark:bg-amber-950/45 text-amber-950 dark:text-amber-100 ring-1 ring-amber-500/40',
  };

  const dotColorMap: Record<string, string> = {
    rose: 'border-rose-600 bg-rose-600',
    emerald: 'border-emerald-600 bg-emerald-600',
    purple: 'border-purple-600 bg-purple-600',
    amber: 'border-amber-600 bg-amber-600',
  };

  return (
    <div role="radiogroup" aria-label={label || name} className="space-y-1.5">
      <div className={`grid ${columnsClass} gap-2`}>
        {options.map((opt) => {
          const isSelected = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => {
                if (allowDeselect && isSelected && onDeselect) {
                  onDeselect();
                } else {
                  onChange(opt.value);
                }
              }}
              className={`min-h-[44px] p-2.5 rounded-2xl border text-left transition-all flex items-center gap-2.5 active:scale-[0.98] cursor-pointer ${
                isSelected
                  ? `${accentRingMap[accent]} shadow-xs`
                  : 'neu-surface border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:border-rose-300 dark:hover:border-slate-600'
              }`}
            >
              {/* Genuine visual Radio Circle */}
              <span
                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                  isSelected
                    ? dotColorMap[accent]
                    : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
                }`}
              >
                {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  {opt.icon && <span className="shrink-0 text-sm">{opt.icon}</span>}
                  <span className="text-xs font-bold leading-tight break-words">{opt.label}</span>
                </div>
                {opt.description && (
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5 break-words">
                    {opt.description}
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
