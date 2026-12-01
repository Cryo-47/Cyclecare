import React from 'react';

export interface TabBarItem<T extends string = string> {
  id: T;
  label: string;
  shortLabel?: string;
  icon?: React.ReactNode;
  badge?: string | number;
}

interface TabBarProps<T extends string = string> {
  items: TabBarItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  variant?: 'segmented' | 'grid';
  accent?: 'rose' | 'indigo' | 'emerald' | 'purple';
  className?: string;
}

export function TabBar<T extends string>({
  items,
  activeId,
  onChange,
  variant = 'segmented',
  accent = 'rose',
  className = '',
}: TabBarProps<T>) {
  const activeStyles: Record<string, string> = {
    rose: 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-300 shadow-xs border border-rose-200/70 dark:border-rose-800/60',
    indigo: 'bg-indigo-600 text-white shadow-xs',
    emerald: 'bg-emerald-600 text-white shadow-xs',
    purple: 'bg-purple-600 text-white shadow-xs',
  };

  const colsClass =
    items.length === 2
      ? 'grid-cols-2'
      : items.length === 3
      ? 'grid-cols-3'
      : items.length === 4
      ? 'grid-cols-2 sm:grid-cols-4'
      : 'grid-cols-2 sm:grid-cols-5';

  return (
    <div
      role="tablist"
      className={`grid ${variant === 'grid' ? colsClass : colsClass} gap-1 p-1 rounded-2xl bg-rose-50/75 dark:bg-slate-800/80 border border-rose-100/80 dark:border-slate-700/80 shadow-2xs ${className}`}
    >
      {items.map((item) => {
        const isActive = activeId === item.id;
        return (
          <button
            key={item.id}
            role="tab"
            aria-selected={isActive}
            type="button"
            onClick={() => onChange(item.id)}
            className={`min-h-[38px] py-1.5 px-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 text-center cursor-pointer active:scale-[0.98] ${
              isActive
                ? activeStyles[accent]
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            {item.icon && <span className="shrink-0">{item.icon}</span>}
            {item.shortLabel ? (
              <>
                <span className="hidden sm:inline whitespace-nowrap">{item.label}</span>
                <span className="sm:hidden whitespace-nowrap">{item.shortLabel}</span>
              </>
            ) : (
              <span className="leading-tight whitespace-nowrap">{item.label}</span>
            )}
            {item.badge !== undefined && (
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold tabular-nums shrink-0 ${
                  isActive
                    ? accent === 'rose'
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                      : 'bg-white/20 text-white'
                    : 'bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
