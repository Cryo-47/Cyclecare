import React, { useState } from 'react';
import { DayRecord } from '../../types';
import { AlertTriangle, ShieldAlert, Trash2, X } from 'lucide-react';

interface DeleteConfirmModalProps {
  date: string;
  record?: DayRecord;
  onConfirmDelete: () => void;
  onCancel: () => void;
}

export const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  date,
  record,
  onConfirmDelete,
  onCancel,
}) => {
  // Paso 1: Primera ventana de advertencia; Paso 2: Doble advertencia definitiva
  const [step, setStep] = useState<1 | 2>(1);

  const dateParts = date.split('-');
  const formattedDate =
    dateParts.length === 3
      ? new Date(
          parseInt(dateParts[0], 10),
          parseInt(dateParts[1], 10) - 1,
          parseInt(dateParts[2], 10)
        ).toLocaleDateString('es-ES', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : date;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4 overflow-hidden animate-in fade-in duration-150"
      onClick={onCancel}
    >
      <div
        className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-rose-200 dark:border-rose-900/60 shadow-2xl overflow-hidden animate-in slide-in-from-bottom sm:zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Indicador superior móvil */}
        <div className="pt-2 pb-1 sm:hidden flex justify-center bg-rose-50/70 dark:bg-rose-950/30">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Encabezado */}
        <div className="px-5 py-3.5 border-b border-rose-100 dark:border-slate-800 flex items-center justify-between bg-rose-50/60 dark:bg-rose-950/30">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                step === 1
                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                  : 'bg-rose-600 text-white'
              }`}
            >
              {step === 1 ? (
                <AlertTriangle className="w-4 h-4" />
              ) : (
                <ShieldAlert className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400 block">
                {step === 1 ? 'Advertencia 1 de 2 · Eliminar Registro' : '⚠️ Doble Advertencia · Confirmación Final'}
              </span>
              <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-tight break-words">
                {step === 1 ? '¿Eliminar registro del calendario?' : '¿Estás completamente segura?'}
              </h4>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0 cursor-pointer"
            aria-label="Cerrar ventana de eliminar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Contenido */}
        <div className="px-5 py-4 space-y-3.5">
          {/* Fecha del registro */}
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Fecha seleccionada
            </span>
            <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white capitalize">
              {formattedDate}
            </p>
            {record && (
              <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] text-slate-600 dark:text-slate-300">
                {record.flow && record.flow !== 'none' && (
                  <span className="px-2 py-0.5 rounded-lg bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 font-semibold">
                    Flujo registrado
                  </span>
                )}
                {record.symptoms && record.symptoms.length > 0 && (
                  <span className="px-2 py-0.5 rounded-lg bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 font-semibold">
                    {record.symptoms.length} síntoma(s)
                  </span>
                )}
                {record.intercourse?.hadSex && (
                  <span className="px-2 py-0.5 rounded-lg bg-pink-100 dark:bg-pink-950/70 text-pink-700 dark:text-pink-300 font-semibold">
                    Intimidad
                  </span>
                )}
                {record.notes && (
                  <span className="px-2 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 font-semibold">
                    Con notas del día
                  </span>
                )}
              </div>
            )}
          </div>

          {step === 1 ? (
            <div className="p-3.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-950 dark:text-amber-200 space-y-1.5 leading-relaxed">
              <p className="font-bold">
                Estás a punto de eliminar los datos guardados de este día.
              </p>
              <p className="text-[11px] opacity-90">
                Se borrarán el flujo, síntomas, nivel de cólicos, energía, intimidad y notas de esta fecha tanto en el calendario como en Supabase.
              </p>
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border-2 border-rose-300 dark:border-rose-700 text-xs text-rose-950 dark:text-rose-100 space-y-1.5 leading-relaxed animate-in fade-in duration-150">
              <p className="font-extrabold flex items-center gap-1.5 text-rose-700 dark:text-rose-300">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>¿Estás segura de eliminar este registro permanentemente?</span>
              </p>
              <p className="text-[11px]">
                Esta acción <strong>no se puede deshacer</strong>. Al confirmar por segunda vez, el registro se eliminará definitivamente de la base de datos y tus predicciones de ciclo se recalcularán.
              </p>
            </div>
          )}
        </div>

        {/* Acciones */}
        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pb-[calc(0.85rem+env(safe-area-inset-bottom,0px))] sm:pb-3.5">
          {step === 1 ? (
            <>
              <button
                type="button"
                onClick={onCancel}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Sí, eliminar registro</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                No, conservar registro
              </button>
              <button
                type="button"
                onClick={onConfirmDelete}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white shadow-md shadow-red-600/25 transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Sí, estoy segura, eliminar</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
