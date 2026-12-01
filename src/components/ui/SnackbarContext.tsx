import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { CheckCircle2, Info, AlertTriangle, XCircle, X, RotateCcw } from 'lucide-react';

export type SnackbarType = 'success' | 'info' | 'warning' | 'error';

export interface SnackbarAction {
  label: string;
  onClick: () => void;
}

export interface SnackbarOptions {
  message: string;
  type?: SnackbarType;
  action?: SnackbarAction;
  durationMs?: number;
}

interface ActiveSnackbar extends SnackbarOptions {
  id: number;
}

interface SnackbarContextValue {
  showSnackbar: (options: SnackbarOptions | string) => void;
  dismissSnackbar: () => void;
}

const SnackbarContext = createContext<SnackbarContextValue | null>(null);

export const useSnackbar = (): SnackbarContextValue => {
  const ctx = useContext(SnackbarContext);
  if (!ctx) {
    return {
      showSnackbar: () => {},
      dismissSnackbar: () => {},
    };
  }
  return ctx;
};

export const SnackbarProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [snackbar, setSnackbar] = useState<ActiveSnackbar | null>(null);
  const timerRef = useRef<number | null>(null);

  const dismissSnackbar = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setSnackbar(null);
  }, []);

  const showSnackbar = useCallback(
    (options: SnackbarOptions | string) => {
      const normalized: SnackbarOptions =
        typeof options === 'string' ? { message: options, type: 'success' } : options;

      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }

      const id = Date.now();
      setSnackbar({
        ...normalized,
        type: normalized.type || 'success',
        id,
      });

      const duration = normalized.durationMs ?? (normalized.action ? 4800 : 3200);
      timerRef.current = window.setTimeout(() => {
        setSnackbar((prev) => (prev?.id === id ? null : prev));
        timerRef.current = null;
      }, duration);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const iconMap: Record<SnackbarType, React.ReactNode> = {
    success: <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />,
    info: <Info className="w-4 h-4 text-sky-500 shrink-0" />,
    warning: <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />,
    error: <XCircle className="w-4 h-4 text-rose-500 shrink-0" />,
  };

  const accentBorderMap: Record<SnackbarType, string> = {
    success: 'border-emerald-200/80 dark:border-emerald-800/70',
    info: 'border-sky-200/80 dark:border-sky-800/70',
    warning: 'border-amber-200/80 dark:border-amber-800/70',
    error: 'border-rose-200/80 dark:border-rose-800/70',
  };

  return (
    <SnackbarContext.Provider value={{ showSnackbar, dismissSnackbar }}>
      {children}

      {snackbar && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-1.5rem)] max-w-md pointer-events-none"
        >
          <div
            key={snackbar.id}
            className={`pointer-events-auto glass-card rounded-2xl px-3.5 py-2.5 shadow-xl border ${accentBorderMap[snackbar.type || 'success']} flex items-center justify-between gap-2.5 animate-in slide-in-from-bottom-4 fade-in duration-200`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-xl bg-white/80 dark:bg-slate-800/90 flex items-center justify-center shrink-0 shadow-2xs">
                {iconMap[snackbar.type || 'success']}
              </div>
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug break-words">
                {snackbar.message}
              </p>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {snackbar.action && (
                <button
                  type="button"
                  onClick={() => {
                    snackbar.action?.onClick();
                    dismissSnackbar();
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white text-[11px] font-bold flex items-center gap-1 transition cursor-pointer shadow-2xs"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{snackbar.action.label}</span>
                </button>
              )}
              <button
                type="button"
                onClick={dismissSnackbar}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition cursor-pointer"
                aria-label="Cerrar notificación"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </SnackbarContext.Provider>
  );
};
