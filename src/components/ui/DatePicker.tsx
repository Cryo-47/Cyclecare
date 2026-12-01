import React, { useState, useMemo } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { getLocalDateString } from '../../utils/dateUtils';
import { BottomSheet } from './BottomSheet';

interface DatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (dateStr: string) => void;
  label?: string;
  placeholder?: string;
  maxDate?: string;
  minDate?: string;
  showQuickChips?: boolean;
  compact?: boolean;
  className?: string;
}

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const WEEK_DAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export const DatePicker: React.FC<DatePickerProps> = ({
  value,
  onChange,
  label,
  placeholder = 'Seleccionar fecha',
  maxDate,
  minDate,
  showQuickChips = true,
  compact = false,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const initialDate = useMemo(() => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return new Date(value + 'T00:00:00');
    }
    return new Date();
  }, [value]);

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  const openPicker = () => {
    const base = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(value + 'T00:00:00') : new Date();
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());
    setIsOpen(true);
  };

  const todayStr = getLocalDateString();

  const cells = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1);
    const last = new Date(viewYear, viewMonth + 1, 0);
    let startOffset = first.getDay() - 1;
    if (startOffset === -1) startOffset = 6;

    const arr: { dateStr: string; day: number; isCurrentMonth: boolean }[] = [];
    for (let i = startOffset; i > 0; i--) {
      const d = new Date(viewYear, viewMonth, 1 - i);
      arr.push({ dateStr: getLocalDateString(d), day: d.getDate(), isCurrentMonth: false });
    }
    for (let i = 1; i <= last.getDate(); i++) {
      const d = new Date(viewYear, viewMonth, i);
      arr.push({ dateStr: getLocalDateString(d), day: i, isCurrentMonth: true });
    }
    const rem = 7 - (arr.length % 7);
    if (rem < 7) {
      for (let i = 1; i <= rem; i++) {
        const d = new Date(viewYear, viewMonth + 1, i);
        arr.push({ dateStr: getLocalDateString(d), day: i, isCurrentMonth: false });
      }
    }
    return arr;
  }, [viewYear, viewMonth]);

  const formattedDisplay = useMemo(() => {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return placeholder;
    const d = new Date(value + 'T00:00:00');
    return d.toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }, [value, placeholder]);

  const handleSelectDate = (dateStr: string) => {
    if (minDate && dateStr < minDate) return;
    if (maxDate && dateStr > maxDate) return;
    onChange(dateStr);
    setIsOpen(false);
  };

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 75 }, (_, i) => currentYear - i);

  return (
    <div className={className}>
      {label && (
        <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
          {label}
        </span>
      )}
      <button
        type="button"
        onClick={openPicker}
        className={`w-full ${
          compact ? 'px-3 py-2 text-xs' : 'px-3.5 py-2.5 text-xs sm:text-sm'
        } rounded-xl border border-rose-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-rose-400 dark:hover:border-rose-600 text-slate-800 dark:text-slate-100 font-semibold flex items-center justify-between gap-2 transition active:scale-[0.99] cursor-pointer shadow-2xs min-h-[42px]`}
      >
        <span className="truncate capitalize">{formattedDisplay}</span>
        <Calendar className="w-4 h-4 text-rose-500 shrink-0" />
      </button>

      <BottomSheet isOpen={isOpen} onClose={() => setIsOpen(false)} maxWidthClass="sm:max-w-sm" zIndexClass="z-[70]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-rose-100 dark:border-slate-800 flex items-center justify-between bg-rose-50/60 dark:bg-slate-800/60">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 block">
              Selector de Fecha
            </span>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              {label || 'Elige un día'}
            </h4>
          </div>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {/* Quick Jump Chips */}
          {showQuickChips && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { label: 'Hoy', offset: 0 },
                { label: 'Ayer', offset: -1 },
                { label: 'Hace 7 días', offset: -7 },
                { label: 'Hace 28 días', offset: -28 },
              ].map((chip) => {
                const d = new Date();
                d.setDate(d.getDate() + chip.offset);
                const target = getLocalDateString(d);
                const disabled = Boolean((minDate && target < minDate) || (maxDate && target > maxDate));
                if (disabled) return null;
                return (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => handleSelectDate(target)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      value === target
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-rose-50/70 dark:bg-slate-800 border-rose-200/70 dark:border-slate-700 text-rose-700 dark:text-rose-300 hover:bg-rose-100'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Month & Year Controls */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                if (viewMonth === 0) {
                  setViewMonth(11);
                  setViewYear((y) => y - 1);
                } else {
                  setViewMonth((m) => m - 1);
                }
              }}
              className="p-2 rounded-xl neu-button border border-slate-200/70 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
              aria-label="Mes anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5">
              <select
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="px-2 py-1 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white cursor-pointer"
              >
                {MONTH_NAMES.map((m, idx) => (
                  <option key={m} value={idx}>
                    {m}
                  </option>
                ))}
              </select>

              <select
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="px-2 py-1 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white tabular-nums cursor-pointer"
              >
                {!yearOptions.includes(viewYear) && <option value={viewYear}>{viewYear}</option>}
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                if (viewMonth === 11) {
                  setViewMonth(0);
                  setViewYear((y) => y + 1);
                } else {
                  setViewMonth((m) => m + 1);
                }
              }}
              className="p-2 rounded-xl neu-button border border-slate-200/70 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
              aria-label="Mes siguiente"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Calendar Grid */}
          <div>
            <div className="grid grid-cols-7 gap-1 text-center mb-1">
              {WEEK_DAYS.map((wd, i) => (
                <span key={i} className="text-[11px] font-bold text-slate-400 py-1">
                  {wd}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {cells.map((cell) => {
                const isSelected = cell.dateStr === value;
                const isToday = cell.dateStr === todayStr;
                const isDisabled = Boolean(
                  (minDate && cell.dateStr < minDate) || (maxDate && cell.dateStr > maxDate)
                );
                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => handleSelectDate(cell.dateStr)}
                    className={`h-9 rounded-xl text-xs font-bold tabular-nums transition flex items-center justify-center cursor-pointer disabled:opacity-25 ${
                      !cell.isCurrentMonth ? 'opacity-35' : ''
                    } ${
                      isSelected
                        ? 'bg-rose-600 text-white shadow-sm scale-105'
                        : isToday
                        ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
};
