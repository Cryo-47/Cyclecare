import React, { useState, useEffect, useRef } from 'react';
import { 
  DayRecord, 
  CyclePrediction, 
  HistoricalCycle, 
  UserProfile
} from '../../types';
import { CyclePhaseCard } from './CyclePhaseCard';
import { CalendarInfoFAB } from './CalendarInfoFAB';
import { DayDetailModal } from './DayDetailModal';
import { getLocalDateString } from '../../utils/dateUtils';
import { getMexicoHoliday } from '../../utils/mexicoHolidays';
import { 
  ChevronLeft, 
  ChevronRight, 
  Droplet, 
  Heart, 
  Sparkles, 
  Thermometer, 
  Calendar as CalendarIcon,
  CalendarDays,
  CalendarRange,
  Clock,
  Edit3,
  Trash2,
  Dumbbell
} from 'lucide-react';
import { DeleteConfirmModal } from './DeleteConfirmModal';
import { TabBar } from '../ui/TabBar';
import { SwipeableRow } from '../ui/SwipeableRow';
import { useSnackbar } from '../ui/SnackbarContext';

interface CalendarViewProps {
  prediction: CyclePrediction;
  dayRecords: Record<string, DayRecord>;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  onSaveRecord: (record: DayRecord) => void;
  onDeleteRecord: (date: string) => void;
  historicalCycles: HistoricalCycle[];
  profile: UserProfile;
  openModalSignal?: number;
}

type CalendarViewMode = 'month' | 'week' | 'day';

export const CalendarView: React.FC<CalendarViewProps> = ({
  prediction,
  dayRecords,
  selectedDate,
  setSelectedDate,
  onSaveRecord,
  onDeleteRecord,
  historicalCycles,
  profile,
  openModalSignal = 0,
}) => {
  const [viewDate, setViewDate] = useState<Date>(() => new Date(selectedDate + 'T00:00:00'));
  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteTargetDate, setDeleteTargetDate] = useState<string | null>(null);
  const [lastTap, setLastTap] = useState<{ date: string; time: number }>({ date: '', time: 0 });
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const { showSnackbar } = useSnackbar();

  useEffect(() => {
    if (openModalSignal > 0) {
      setIsModalOpen(true);
    }
  }, [openModalSignal]);

  // Manejo de toque / doble toque para abrir el registro diario
  const handleDayClick = (dateStr: string) => {
    const now = Date.now();
    // Si se toca dos veces rápido (menos de 380ms) o se pulsa sobre el día ya seleccionado
    if (lastTap.date === dateStr && (now - lastTap.time < 380 || selectedDate === dateStr)) {
      setSelectedDate(dateStr);
      setIsModalOpen(true);
      setLastTap({ date: '', time: 0 });
    } else {
      setSelectedDate(dateStr);
      setLastTap({ date: dateStr, time: now });
    }
  };

  const todayStr = getLocalDateString();
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const monthNames = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];

  const weekDayNames = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

  // Obtener lunes de la semana
  const getMondayOfWeek = (d: Date) => {
    const date = new Date(d);
    const day = date.getDay(); // 0 es Domingo, 1 es Lunes
    const diff = date.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(date.getFullYear(), date.getMonth(), diff);
  };

  // Navegación estilo Google Calendar
  const prevPeriod = () => {
    if (viewMode === 'month') {
      setViewDate(new Date(year, month - 1, 1));
    } else if (viewMode === 'week') {
      const d = new Date(viewDate);
      d.setDate(d.getDate() - 7);
      setViewDate(d);
    } else {
      const curr = new Date(selectedDate + 'T00:00:00');
      curr.setDate(curr.getDate() - 1);
      const prevDateStr = getLocalDateString(curr);
      setSelectedDate(prevDateStr);
      setViewDate(curr);
    }
  };

  const nextPeriod = () => {
    if (viewMode === 'month') {
      setViewDate(new Date(year, month + 1, 1));
    } else if (viewMode === 'week') {
      const d = new Date(viewDate);
      d.setDate(d.getDate() + 7);
      setViewDate(d);
    } else {
      const curr = new Date(selectedDate + 'T00:00:00');
      curr.setDate(curr.getDate() + 1);
      const nextDateStr = getLocalDateString(curr);
      setSelectedDate(nextDateStr);
      setViewDate(curr);
    }
  };

  const goToToday = () => {
    const now = new Date();
    setViewDate(now);
    setSelectedDate(todayStr);
  };

  // Título según la vista activa
  const getHeaderTitle = () => {
    if (viewMode === 'month') {
      return `${monthNames[month]} ${year}`;
    } else if (viewMode === 'week') {
      const monday = getMondayOfWeek(viewDate);
      const sunday = new Date(monday);
      sunday.setDate(sunday.getDate() + 6);
      if (monday.getMonth() === sunday.getMonth()) {
        return `${monday.getDate()} - ${sunday.getDate()} de ${monthNames[monday.getMonth()]} ${sunday.getFullYear()}`;
      }
      return `${monday.getDate()} ${monthNames[monday.getMonth()].slice(0, 3)} - ${sunday.getDate()} ${monthNames[sunday.getMonth()].slice(0, 3)} ${sunday.getFullYear()}`;
    } else {
      const curr = new Date(selectedDate + 'T00:00:00');
      return curr.toLocaleDateString('es-ES', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    }
  };

  // Cuadrícula del mes
  const firstDayOfMonth = new Date(year, month, 1);
  const lastDayOfMonth = new Date(year, month + 1, 0);
  
  let startDayOfWeek = firstDayOfMonth.getDay() - 1;
  if (startDayOfWeek === -1) startDayOfWeek = 6;

  const totalDays = lastDayOfMonth.getDate();
  const calendarCells: { dateStr: string; dayNumber: number; isCurrentMonth: boolean }[] = [];

  for (let i = startDayOfWeek; i > 0; i--) {
    const d = new Date(year, month, 1 - i);
    calendarCells.push({
      dateStr: getLocalDateString(d),
      dayNumber: d.getDate(),
      isCurrentMonth: false,
    });
  }

  for (let i = 1; i <= totalDays; i++) {
    const d = new Date(year, month, i);
    calendarCells.push({
      dateStr: getLocalDateString(d),
      dayNumber: i,
      isCurrentMonth: true,
    });
  }

  const remainingCells = 7 - (calendarCells.length % 7);
  if (remainingCells < 7) {
    for (let i = 1; i <= remainingCells; i++) {
      const d = new Date(year, month + 1, i);
      calendarCells.push({
        dateStr: getLocalDateString(d),
        dayNumber: i,
        isCurrentMonth: false,
      });
    }
  }

  // Días de la semana para vista 'week'
  const weekStart = getMondayOfWeek(viewDate);
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return {
      date: d,
      dateStr: getLocalDateString(d),
      dayName: weekDayNames[i],
      dayNumber: d.getDate(),
    };
  });

  // Datos del día seleccionado
  const selectedRecord = dayRecords[selectedDate];

  const handleGridTouchStart = (e: React.TouchEvent) => {
    swipeStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleGridTouchEnd = (e: React.TouchEvent) => {
    if (!swipeStartRef.current) return;
    const dx = e.changedTouches[0].clientX - swipeStartRef.current.x;
    const dy = e.changedTouches[0].clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) nextPeriod();
      else prevPeriod();
    }
  };

  return (
    <div className="space-y-6 relative">
      {/* FAB Informativo Exclusivo de Calendario (Superior Izquierda) */}
      <div className="sticky top-[calc(4.15rem+env(safe-area-inset-top,0px))] z-30 h-0 overflow-visible pointer-events-none flex justify-start">
        <div className="pointer-events-auto mt-2.5 ml-2.5 sm:mt-3.5 sm:ml-3.5">
          <CalendarInfoFAB prediction={prediction} />
        </div>
      </div>

      {/* 1. Tarjeta de Fase Actual y Biología */}
      <CyclePhaseCard
        prediction={prediction}
        profile={profile}
      />

      {/* 2. Calendario Interactivo con Vistas Mes / Semana / Día */}
      <div
        onTouchStart={viewMode === 'month' ? handleGridTouchStart : undefined}
        onTouchEnd={viewMode === 'month' ? handleGridTouchEnd : undefined}
        className="glass-card rounded-3xl p-3.5 sm:p-6 shadow-sm shadow-rose-950/5 max-w-full overflow-hidden"
      >
        
        {/* Barra Superior: Selector de Modo (Mes, Semana, Día) + Navegación */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-5">
          
          {/* Título de la vista y Botón 'Hoy' */}
          <div className="flex items-center justify-between sm:justify-start gap-2 w-full sm:w-auto min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl neu-surface border border-rose-200/60 dark:border-rose-900/40 flex items-center justify-center text-rose-500 shrink-0">
                {viewMode === 'month' && <CalendarIcon className="w-4 h-4 sm:w-5 sm:h-5" />}
                {viewMode === 'week' && <CalendarRange className="w-4 h-4 sm:w-5 sm:h-5" />}
                {viewMode === 'day' && <CalendarDays className="w-4 h-4 sm:w-5 sm:h-5" />}
              </div>
              <div className="min-w-0">
                <h3 className="font-serif-title text-sm sm:text-lg font-bold text-slate-900 dark:text-white capitalize leading-tight break-words">
                  {getHeaderTitle()}
                </h3>
                <p className="text-[10px] sm:text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                  {viewMode === 'month'
                    ? 'Vista Mensual'
                    : viewMode === 'week'
                    ? 'Vista Semanal'
                    : 'Vista Diaria Detallada'}
                </p>
              </div>
            </div>
            <button
              onClick={goToToday}
              className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-700 px-2.5 py-1 rounded-full bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200/50 hover:bg-rose-100/60 transition active:scale-95 shrink-0 cursor-pointer ml-auto sm:ml-2"
            >
              Hoy
            </button>
          </div>

          {/* Selector de Modo (TabBar) y Flechas de Navegación */}
          <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
            <TabBar<CalendarViewMode>
              activeId={viewMode}
              onChange={setViewMode}
              className="flex-1 sm:flex-initial sm:min-w-[230px]"
              items={[
                { id: 'month', label: 'Mes' },
                { id: 'week', label: 'Semana' },
                { id: 'day', label: 'Día' },
              ]}
            />

            {/* Flechas Anterior / Siguiente */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={prevPeriod}
                className="p-1.5 sm:p-2 rounded-2xl border border-rose-100 dark:border-slate-700 bg-rose-50/40 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-slate-700 active:scale-95 transition cursor-pointer"
                title="Anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={nextPeriod}
                className="p-1.5 sm:p-2 rounded-2xl border border-rose-100 dark:border-slate-700 bg-rose-50/40 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-slate-700 active:scale-95 transition cursor-pointer"
                title="Siguiente"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* ------------------- VISTA 1: MES COMPLETO ------------------- */}
        {viewMode === 'month' && (
          <div>
            {/* Nombres de los Días */}
            <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
              {weekDayNames.map((day) => (
                <div key={day} className="text-[11px] sm:text-xs font-extrabold text-slate-600 dark:text-slate-200 py-1">
                  {day}
                </div>
              ))}
            </div>

            {/* Cuadrícula de Días */}
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {calendarCells.map((cell) => {
                const isSelected = cell.dateStr === selectedDate;
                const isToday = cell.dateStr === todayStr;
                const rec = dayRecords[cell.dateStr];

                const hasBleeding = rec?.flow && rec.flow !== 'none';
                const isHeavy = rec?.flow === 'heavy';
                const isSpotting = rec?.flow === 'spotting';

                const hasActivePredictions =
                  prediction.hasCycleData !== false &&
                  Boolean(prediction.nextPeriodDate) &&
                  Boolean(prediction.fertileWindowStart);

                const isPredictedPeriod =
                  hasActivePredictions &&
                  cell.dateStr >= prediction.nextPeriodDate &&
                  cell.dateStr <= prediction.nextPeriodEndDate;

                const isPredictedOvulation =
                  hasActivePredictions && cell.dateStr === prediction.ovulationDate;
                const isFertileWindow =
                  hasActivePredictions &&
                  cell.dateStr >= prediction.fertileWindowStart &&
                  cell.dateStr <= prediction.fertileWindowEnd;

                const hadSex = rec?.intercourse?.hadSex;
                const hasSymptoms = (rec?.symptoms?.length || 0) > 0;
                const hasExercises = (rec?.exercises?.length || 0) > 0;
                const hasTemp = rec?.temperature !== undefined;
                const mexicoHoliday = getMexicoHoliday(cell.dateStr);

                return (
                  <button
                    key={cell.dateStr}
                    onClick={() => handleDayClick(cell.dateStr)}
                    onDoubleClick={() => {
                      setSelectedDate(cell.dateStr);
                      setIsModalOpen(true);
                    }}
                    className={`relative min-h-[48px] sm:min-h-[64px] p-1 sm:p-1.5 rounded-xl sm:rounded-2xl flex flex-col items-center justify-between transition-all active:scale-95 cursor-pointer ${
                      !cell.isCurrentMonth
                        ? 'opacity-35 hover:opacity-75'
                        : 'opacity-100'
                    } ${
                      isSelected
                        ? 'ring-2 ring-rose-500 shadow-md scale-[1.03] z-10 bg-rose-50/80 dark:bg-rose-950/40'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    } ${
                      hasBleeding
                        ? isHeavy
                          ? 'bg-rose-600/25 text-rose-950 dark:text-rose-100 border border-rose-500/50 shadow-2xs'
                          : isSpotting
                          ? 'bg-amber-500/20 text-amber-950 dark:text-amber-100 border border-amber-500/40'
                          : 'bg-rose-500/20 text-rose-950 dark:text-rose-100 border border-rose-400/40'
                        : isPredictedPeriod
                        ? 'border-2 border-dashed border-rose-400 dark:border-rose-500 bg-rose-50/50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-100 font-bold'
                        : isPredictedOvulation
                        ? 'bg-purple-500/20 text-purple-950 dark:text-purple-100 border border-purple-400/60'
                        : isFertileWindow
                        ? 'bg-purple-100/40 dark:bg-purple-950/20'
                        : ''
                    } ${
                      mexicoHoliday && !hasBleeding && !isPredictedPeriod
                        ? 'border border-emerald-400/50 dark:border-emerald-600/50'
                        : ''
                    }`}
                  >
                    <span
                      className={`text-[11px] sm:text-xs font-semibold w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center ${
                        isToday
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold shadow-2xs'
                          : isSelected
                          ? 'text-rose-600 dark:text-rose-400 font-extrabold'
                          : 'text-slate-800 dark:text-slate-100 font-semibold'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>

                    {/* Badge Feriado Ley Federal del Trabajo (México) */}
                    {mexicoHoliday && (
                      <span
                        className="inline-flex items-center justify-center gap-0.5 px-1 py-0.2 rounded-md bg-emerald-100/90 text-emerald-900 dark:bg-emerald-950/90 dark:text-emerald-200 font-extrabold text-[8px] leading-tight border border-emerald-300 dark:border-emerald-700 max-w-full shadow-2xs"
                        title={`${mexicoHoliday.name} - Descanso obligatorio por Ley Federal del Trabajo en México`}
                      >
                        <span className="shrink-0">🇲🇽</span>
                        <span className="sm:hidden">LFT</span>
                        <span className="hidden sm:inline break-words text-center">{mexicoHoliday.shortName}</span>
                      </span>
                    )}

                    <div className="flex items-center gap-0.5 sm:gap-1 mt-0.5 flex-wrap justify-center">
                      {hasBleeding && (
                        <span title="Sangrado registrado">
                          <Droplet
                            className={`w-2.5 h-2.5 ${
                              isHeavy
                                ? 'text-rose-600 fill-rose-600'
                                : isSpotting
                                ? 'text-amber-500 fill-amber-500'
                                : 'text-rose-500 fill-rose-500'
                            }`}
                          />
                        </span>
                      )}

                      {hadSex && (
                        <span title="Intimidad">
                          <Heart className="w-2.5 h-2.5 text-pink-500 fill-pink-500" />
                        </span>
                      )}

                      {hasSymptoms && (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500"
                          title={`${rec?.symptoms?.length} síntomas registrados`}
                        />
                      )}

                      {hasExercises && (
                        <span title={`${rec?.exercises?.length} ejercicio(s) registrado(s)`}>
                          <Dumbbell className="w-2.5 h-2.5 text-emerald-500" />
                        </span>
                      )}

                      {hasTemp && (
                        <span title={`Temp: ${rec?.temperature}°C`}>
                          <Thermometer className="w-2 h-2 text-amber-500" />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Leyenda Visual Sutil */}
            <div className="mt-4 pt-3 border-t border-rose-100/60 dark:border-slate-800 flex flex-wrap items-center justify-center gap-3 sm:gap-4 text-[11px] text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                <span>Periodo real</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full border-2 border-dashed border-rose-500" />
                <span>Periodo predicho</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-purple-600" />
                <span>Ovulación</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-purple-200 dark:bg-purple-900" />
                <span>Ventana fértil</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Heart className="w-3 h-3 text-pink-500 fill-pink-500" />
                <span>Intimidad</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Dumbbell className="w-3 h-3 text-emerald-500" />
                <span>Ejercicio</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs">🇲🇽</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-300">Descanso por Ley (LFT México)</span>
              </div>
            </div>

            {/* Barra de resumen y acción directa para la fecha seleccionada */}
            <div className="mt-3 pt-3 border-t border-rose-100/50 dark:border-slate-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="text-left space-y-0.5 min-w-0">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100 capitalize">
                  {new Date(selectedDate + 'T00:00:00').toLocaleDateString('es-ES', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'short',
                  })}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug break-words">
                  {selectedRecord
                    ? [
                        selectedRecord.flow && selectedRecord.flow !== 'none' ? 'Sangrado registrado' : null,
                        selectedRecord.symptoms.length > 0 ? `${selectedRecord.symptoms.length} síntoma(s)` : null,
                        selectedRecord.exercises?.length ? `${selectedRecord.exercises.length} ejercicio(s)` : null,
                        selectedRecord.crampsPainLevel ? `Cólicos ${selectedRecord.crampsPainLevel}/20` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Día con notas guardadas'
                    : 'Sin datos guardados · anota flujo, síntomas o ejercicio'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(true)}
                  className="flex-1 sm:flex-initial min-h-[42px] px-4 py-2 rounded-2xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white text-xs font-bold shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{selectedRecord ? 'Editar día' : 'Anotar en este día'}</span>
                </button>
                {selectedRecord && (
                  <button
                    type="button"
                    onClick={() => setDeleteTargetDate(selectedDate)}
                    title="Eliminar registro de este día"
                    aria-label="Eliminar registro de este día"
                    className="min-h-[42px] min-w-[42px] px-3 py-2 rounded-2xl bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/70 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70 active:scale-95 transition flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ------------------- VISTA 2: SEMANAL (7 DÍAS) ------------------- */}
        {viewMode === 'week' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-7 gap-2.5">
              {weekDays.map((wDay) => {
                const isSelected = wDay.dateStr === selectedDate;
                const isToday = wDay.dateStr === todayStr;
                const rec = dayRecords[wDay.dateStr];

                const hasBleeding = rec?.flow && rec.flow !== 'none';
                const hasActivePredictions =
                  prediction.hasCycleData !== false &&
                  Boolean(prediction.nextPeriodDate) &&
                  Boolean(prediction.fertileWindowStart);

                const isPredictedPeriod =
                  hasActivePredictions &&
                  wDay.dateStr >= prediction.nextPeriodDate &&
                  wDay.dateStr <= prediction.nextPeriodEndDate;
                const isOvulation =
                  hasActivePredictions && wDay.dateStr === prediction.ovulationDate;
                const isFertile =
                  hasActivePredictions &&
                  wDay.dateStr >= prediction.fertileWindowStart &&
                  wDay.dateStr <= prediction.fertileWindowEnd;
                const mexicoHoliday = getMexicoHoliday(wDay.dateStr);

                return (
                  <SwipeableRow
                    key={wDay.dateStr}
                    onSwipeDelete={rec ? () => setDeleteTargetDate(wDay.dateStr) : undefined}
                    onSwipeRightAction={() => {
                      setSelectedDate(wDay.dateStr);
                      setIsModalOpen(true);
                    }}
                    rightActionLabel={rec ? 'Editar' : 'Anotar'}
                    leftActionLabel="Eliminar"
                  >
                    <div
                      onClick={() => handleDayClick(wDay.dateStr)}
                      onDoubleClick={() => {
                        setSelectedDate(wDay.dateStr);
                        setIsModalOpen(true);
                      }}
                      className={`p-3 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between min-h-[140px] sm:min-h-[180px] ${
                        isSelected
                          ? 'ring-2 ring-rose-500 shadow-md bg-rose-50/70 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800'
                          : mexicoHoliday
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800 hover:border-emerald-400'
                          : 'bg-white dark:bg-slate-800/40 border-rose-100/70 dark:border-slate-800 hover:border-rose-200 dark:hover:border-slate-700'
                      }`}
                    >
                      {/* Encabezado del Día */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                            {wDay.dayName}
                          </span>
                          {isToday && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded-md bg-rose-600 text-white font-extrabold uppercase">
                              Hoy
                            </span>
                          )}
                        </div>
                        
                        <div className="flex items-baseline gap-1">
                          <span className={`text-xl font-bold tabular-nums ${isSelected ? 'text-rose-600 dark:text-rose-400' : 'text-slate-800 dark:text-slate-100'}`}>
                            {wDay.dayNumber}
                          </span>
                        </div>

                        {/* Pill de Estado Fértil/Sangrado & Feriado Ley en México */}
                        <div className="mt-1.5 space-y-1">
                          {mexicoHoliday && (
                            <div 
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/90 text-emerald-800 dark:text-emerald-200 text-[10px] font-extrabold border border-emerald-300 dark:border-emerald-700 max-w-full"
                              title={`${mexicoHoliday.name} - Descanso obligatorio por Ley Federal del Trabajo en México`}
                            >
                              <span className="shrink-0">🇲🇽</span>
                              <span className="break-words">{mexicoHoliday.shortName}</span>
                            </div>
                          )}
                          {hasBleeding && (
                            <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                              <Droplet className="w-2.5 h-2.5 fill-rose-600 text-rose-600" />
                              <span>Menstruación</span>
                            </div>
                          )}
                          {!hasBleeding && isPredictedPeriod && (
                            <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-[10px] font-semibold border border-dashed border-rose-300">
                              <span>Estimado</span>
                            </div>
                          )}
                          {isOvulation && (
                            <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 text-[10px] font-bold">
                              <Sparkles className="w-2.5 h-2.5 text-purple-600" />
                              <span>Ovulación</span>
                            </div>
                          )}
                          {!isOvulation && isFertile && (
                            <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-300 text-[10px] font-medium">
                              <span>Fértil</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Registros del Día */}
                      <div className="mt-2 pt-2 border-t border-rose-50 dark:border-slate-800/80 space-y-1 text-[11px]">
                        {rec ? (
                          <>
                            {rec.crampsPainLevel !== undefined && (
                              <div className="text-slate-700 dark:text-slate-300 flex items-center gap-1">
                                <span>⚡</span> Cólicos: <strong>{rec.crampsPainLevel}/20</strong>
                              </div>
                            )}
                            {rec.energyLevel !== undefined && (
                              <div className="text-amber-700 dark:text-amber-400 flex items-center gap-1">
                                <span>✨</span> Energía: <strong>{rec.energyLevel}/10</strong>
                              </div>
                            )}
                            {rec.symptoms && rec.symptoms.length > 0 && (
                              <div className="text-slate-500 dark:text-slate-400 break-words">
                                🌸 {rec.symptoms.length} síntoma(s)
                              </div>
                            )}
                            {rec.exercises && rec.exercises.length > 0 && (
                              <div className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-medium">
                                <Dumbbell className="w-3 h-3 shrink-0" />
                                <span className="break-words">{rec.exercises.length} ejercicio(s)</span>
                              </div>
                            )}
                            {rec.intercourse?.hadSex && (
                              <div className="text-pink-600 flex items-center gap-1">
                                <Heart className="w-3 h-3 fill-pink-500" /> Intimidad
                              </div>
                            )}
                          </>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500 text-[10px] italic">
                            Sin notas
                          </span>
                        )}

                        <div className="flex items-center gap-1 mt-1.5">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedDate(wDay.dateStr);
                              setIsModalOpen(true);
                            }}
                            className="flex-1 py-1 px-2 rounded-lg bg-rose-50/70 hover:bg-rose-100 text-rose-700 dark:bg-slate-700 dark:hover:bg-slate-600 dark:text-rose-200 text-[10px] font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-2.5 h-2.5" />
                            <span>{rec ? 'Editar día' : '+ Registrar'}</span>
                          </button>
                          {rec && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteTargetDate(wDay.dateStr);
                              }}
                              title="Eliminar registro de este día"
                              className="p-1.5 rounded-lg bg-rose-50/70 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:hover:bg-rose-900/70 dark:text-rose-300 transition cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </SwipeableRow>
                );
              })}
            </div>
          </div>
        )}

        {/* ------------------- VISTA 3: DÍA INDIVIDUAL (AGENDA DIARIA) ------------------- */}
        {viewMode === 'day' && (
          <div className="space-y-4">
            <div className="p-4 sm:p-6 rounded-2xl bg-gradient-to-r from-rose-50/60 to-pink-50/40 dark:from-slate-800/60 dark:to-slate-800/30 border border-rose-200/60 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                  Agenda de Salud Diaria
                </span>
                <h4 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white capitalize">
                  {new Date(selectedDate + 'T00:00:00').toLocaleDateString('es-ES', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {selectedDate === todayStr
                    ? 'Resumen de hoy · edita o borra cuando lo necesites'
                    : 'Consulta, edita o borra lo guardado en esta fecha'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setIsModalOpen(true)}
                  className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600 text-white font-bold text-xs sm:text-sm active:scale-95 transition-all shadow-md shadow-rose-500/20 flex items-center gap-2 cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>{selectedRecord ? 'Editar registro de este día' : 'Registrar datos de este día'}</span>
                </button>
                {selectedRecord && (
                  <button
                    type="button"
                    onClick={() => setDeleteTargetDate(selectedDate)}
                    className="px-3.5 py-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/70 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70 font-bold text-xs sm:text-sm active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Eliminar</span>
                  </button>
                )}
              </div>
            </div>

            {/* Aviso especial si es día feriado oficial en México (Ley Federal del Trabajo) */}
            {(() => {
              const dayHoliday = getMexicoHoliday(selectedDate);
              if (!dayHoliday) return null;
              return (
                <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-emerald-500/5 to-teal-500/10 dark:from-emerald-950/40 dark:to-teal-950/20 border border-emerald-300 dark:border-emerald-800 flex items-start gap-3 shadow-xs">
                  <span className="text-2xl shrink-0 leading-none">🇲🇽</span>
                  <div className="space-y-0.5 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5 font-bold text-emerald-950 dark:text-emerald-200">
                      <span className="text-sm font-extrabold">{dayHoliday.name}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-200/90 dark:bg-emerald-800 text-emerald-900 dark:text-emerald-100 font-extrabold uppercase tracking-wider">
                        Descanso Oficial por Ley (LFT)
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-800 dark:text-emerald-300 leading-relaxed font-medium">
                      De acuerdo con el Artículo 74 de la Ley Federal del Trabajo en México, hoy es día de descanso obligatorio. Si tu centro laboral requiere actividades, corresponde pago triple legal. ¡Ideal para relajarte y cuidar tu energía!
                    </p>
                  </div>
                </div>
              );
            })()}

            {/* Fichas detalladas del día */}
            {selectedRecord ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                {/* 1. Flujo & Dolor Pélvico */}
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/70 border border-rose-100 dark:border-slate-800 space-y-2.5 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase tracking-wider text-slate-400 text-[11px]">
                      Flujo & Dolor Pélvico
                    </span>
                    <Droplet className="w-4 h-4 text-rose-500" />
                  </div>

                  <div className="font-medium text-slate-800 dark:text-slate-200">
                    Flujo Menstrual:{' '}
                    <strong className="text-rose-600 dark:text-rose-400 capitalize">
                      {selectedRecord.flow ? (selectedRecord.flow === 'none' ? 'Sin sangrado' : selectedRecord.flow) : 'No registrado'}
                    </strong>
                  </div>

                  {selectedRecord.crampsPainLevel !== undefined && (
                    <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/40 space-y-1">
                      <div className="flex items-center justify-between font-semibold">
                        <span>⚡ Nivel de Cólicos:</span>
                        <span className={selectedRecord.crampsPainLevel > 10 ? 'text-purple-600 dark:text-purple-400 font-bold' : 'text-rose-600 font-bold'}>
                          {selectedRecord.crampsPainLevel} / 20
                        </span>
                      </div>
                      {selectedRecord.crampsPainLevel > 10 && (
                        <p className="text-[10px] text-purple-600 dark:text-purple-300 font-medium">
                          ⚠️ Dolor que va más allá de lo habitual. Descansa y cuídate con cariño.
                        </p>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1 text-slate-700 dark:text-slate-300">
                    <Heart className="w-3.5 h-3.5 text-pink-500 fill-pink-500/20" />
                    <span>
                      {selectedRecord.intercourse?.hadSex
                        ? `Intimidad (${selectedRecord.intercourse.protected ? 'con protección' : 'sin protección'})`
                        : 'Sin intimidad registrada'}
                    </span>
                  </div>
                </div>

                {/* 2. Síntomas experimentados */}
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/70 border border-rose-100 dark:border-slate-800 space-y-2.5 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase tracking-wider text-slate-400 text-[11px]">
                      Síntomas Registrados ({selectedRecord.symptoms.length})
                    </span>
                    <Sparkles className="w-4 h-4 text-purple-500" />
                  </div>

                  {selectedRecord.symptoms.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {selectedRecord.symptoms.map(s => (
                        <span key={s.id} className="px-2.5 py-1 rounded-xl bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 font-medium text-[11px] border border-rose-200/50">
                          {s.name}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-slate-400 italic text-xs pt-1">
                      Sin síntomas anotados para este día.
                    </p>
                  )}
                </div>

                {/* 3. Biometría & Notas */}
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/70 border border-rose-100 dark:border-slate-800 space-y-2.5 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase tracking-wider text-slate-400 text-[11px]">
                      Biometría & Energía
                    </span>
                    <Clock className="w-4 h-4 text-amber-500" />
                  </div>

                  {selectedRecord.energyLevel !== undefined && (
                    <div className="p-2 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/50 flex items-center justify-between">
                      <span className="text-amber-800 dark:text-amber-300 font-semibold text-[11px]">
                        ✨ Energía:
                      </span>
                      <strong className="text-amber-700 dark:text-amber-300 text-xs">
                        {selectedRecord.energyLevel} / 10
                      </strong>
                    </div>
                  )}

                  <div className="text-slate-700 dark:text-slate-300 space-y-1 text-[11px]">
                    <div>
                      {selectedRecord.temperature ? `🌡️ Temp. basal: ${selectedRecord.temperature}°C` : '🌡️ Temp. no registrada'}
                    </div>
                    {selectedRecord.cervicalMucus && (
                      <div>💧 Moco cervical: {selectedRecord.cervicalMucus}</div>
                    )}
                  </div>

                  {selectedRecord.exercises && selectedRecord.exercises.length > 0 && (
                    <div className="pt-2 border-t border-rose-100/60 dark:border-slate-700/60 space-y-1.5">
                      <span className="font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 text-[10px] flex items-center gap-1">
                        <Dumbbell className="w-3 h-3" />
                        <span>Ejercicios ({selectedRecord.exercises.length})</span>
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedRecord.exercises.map((ex) => (
                          <span
                            key={ex.id}
                            className="px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/70 font-medium text-[11px]"
                          >
                            {ex.name} ({ex.durationOrReps})
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedRecord.notes && (
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-300 italic text-[11px]">
                      "{selectedRecord.notes}"
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-rose-50/30 dark:bg-slate-800/20 border border-dashed border-rose-200 dark:border-slate-800 text-center space-y-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Aún no anotas nada en este día.
                </p>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer active:scale-95 inline-flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Anotar en este día</span>
                </button>
              </div>
            )}
          </div>
        )}

      </div>

      {/* Modal de edición de día */}
      {isModalOpen && (
        <DayDetailModal
          date={selectedDate}
          existingRecord={selectedRecord}
          currentPhase={prediction.currentPhase}
          onSave={onSaveRecord}
          onDelete={onDeleteRecord}
          onClose={() => setIsModalOpen(false)}
        />
      )}

      {/* Ventana de eliminación con doble advertencia */}
      {deleteTargetDate && (
        <DeleteConfirmModal
          date={deleteTargetDate}
          record={dayRecords[deleteTargetDate]}
          onCancel={() => setDeleteTargetDate(null)}
          onConfirmDelete={() => {
            const snapshot = dayRecords[deleteTargetDate];
            onDeleteRecord(deleteTargetDate);
            setDeleteTargetDate(null);
            showSnackbar({
              message: 'Registro eliminado del calendario',
              type: 'info',
              action: snapshot
                ? {
                    label: 'Deshacer',
                    onClick: () => onSaveRecord(snapshot),
                  }
                : undefined,
            });
          }}
        />
      )}
    </div>
  );
};
