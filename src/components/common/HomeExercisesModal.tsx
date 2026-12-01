import React, { useState, useRef, useEffect } from 'react';
import { CyclePhase, HomeExercise } from '../../types';
import { CycleEngine } from '../../services/cycleEngine';
import { ExercisePoseIllustration } from './ExercisePoseIllustration';
import { 
  X, 
  Home, 
  CheckCircle2, 
  Clock, 
  Copy, 
  Check, 
  Flame,
  ShieldCheck,
  ChevronRight,
  ChevronLeft,
  ExternalLink,
  Video,
  Wind,
  Target,
  Eye
} from 'lucide-react';
import { BottomSheet } from '../ui/BottomSheet';
import { TabBar } from '../ui/TabBar';

interface HomeExercisesModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPhase: CyclePhase;
  onSelectExerciseToLog?: (
    exerciseName: string,
    duration: string,
    exerciseId?: string,
    targetArea?: string
  ) => void;
}

export const HomeExercisesModal: React.FC<HomeExercisesModalProps> = ({
  isOpen,
  onClose,
  currentPhase: initialPhase,
  onSelectExerciseToLog,
}) => {
  const [selectedPhase, setSelectedPhase] = useState<CyclePhase>(initialPhase);
  const [selectedExerciseIndex, setSelectedExerciseIndex] = useState<number>(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedPhase(initialPhase);
      setSelectedExerciseIndex(0);
    }
  }, [isOpen, initialPhase]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [selectedExerciseIndex, selectedPhase]);

  if (!isOpen) return null;

  const phaseDetails = CycleEngine.getPhaseDetails(selectedPhase);
  const exercises = phaseDetails.homeExercises || [];
  const currentExercise: HomeExercise | undefined = exercises[selectedExerciseIndex] || exercises[0];
  const currentDay = currentExercise?.dayNumber || Math.floor(selectedExerciseIndex / 2) + 1;
  const currentDayExercises = exercises.filter((ex) => (ex.dayNumber || 1) === currentDay);

  const handlePhaseChange = (phase: CyclePhase) => {
    setSelectedPhase(phase);
    setSelectedExerciseIndex(0);
  };

  const handleDaySelect = (dayNum: number) => {
    const firstIdx = exercises.findIndex((ex, idx) => (ex.dayNumber || idx + 1) === dayNum);
    if (firstIdx >= 0) {
      setSelectedExerciseIndex(firstIdx);
    }
  };

  const handleCopyRoutine = (ex: HomeExercise) => {
    const textToCopy = `Rutina en casa: ${ex.name} (${ex.durationOrReps}). ${ex.explanation}`;
    navigator.clipboard?.writeText(textToCopy);
    setCopiedId(ex.id);
    setTimeout(() => setCopiedId(null), 2500);

    if (onSelectExerciseToLog) {
      onSelectExerciseToLog(ex.name, ex.durationOrReps, ex.id, ex.targetArea);
    }
  };

  const phaseTabs: { phase: CyclePhase; label: string; shortLabel: string; icon: string }[] = [
    { phase: 'menstrual', label: 'Menstrual', shortLabel: 'Menst.', icon: '🌸' },
    { phase: 'follicular', label: 'Folicular', shortLabel: 'Folic.', icon: '🌱' },
    { phase: 'ovulatory', label: 'Ovulatoria', shortLabel: 'Ovul.', icon: '✨' },
    { phase: 'luteal', label: 'Lútea', shortLabel: 'Lútea', icon: '🍂' },
  ];

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose}>
        {/* Modal Header */}
        <div className="px-4 py-2.5 sm:px-5 sm:py-3 border-b border-rose-100 dark:border-slate-800 flex items-center justify-between bg-rose-50/50 dark:bg-slate-800/50 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 pr-2">
            <div className="p-2 rounded-xl bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 shrink-0">
              <Home className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-tight">
                  Plan por Fases en Casa
                </h3>
                <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-md bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-200 shrink-0">
                  {exercises.length} Rutinas · 2/día
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                4 fases × 14 rutinas variadas: glúteos, piernas, entre-pierna, cintura, abdomen y brazos
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0 cursor-pointer"
            aria-label="Cerrar guía de ejercicios"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Phase Selector TabBar */}
        <div className="px-3 sm:px-5 pt-2 pb-1.5 bg-slate-50/80 dark:bg-slate-800/60 border-b border-rose-100/60 dark:border-slate-800 shrink-0">
          <TabBar
            activeId={selectedPhase}
            onChange={(phase) => handlePhaseChange(phase as CyclePhase)}
            items={phaseTabs.map((t) => ({
              id: t.phase,
              label: t.label,
              shortLabel: t.shortLabel,
              icon: <span className="text-xs">{t.icon}</span>,
            }))}
          />
        </div>

        {/* 7-Day Selector + 2 exercises per day */}
        {exercises.length > 0 && (
          <div className="px-3 sm:px-5 pt-2 pb-2 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800/80 shrink-0 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                Elige un día ({exercises.length} rutinas en esta fase):
              </span>
              <span className="text-[10px] font-bold text-purple-600 dark:text-purple-400">
                Día {currentDay} de 7
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/80">
              {[1, 2, 3, 4, 5, 6, 7].map((dayNum) => {
                const isActive = currentDay === dayNum;
                return (
                  <button
                    key={dayNum}
                    type="button"
                    onClick={() => handleDaySelect(dayNum)}
                    className={`py-1.5 px-1 rounded-xl text-[11px] font-bold transition flex items-center justify-center cursor-pointer ${
                      isActive
                        ? 'bg-rose-600 text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-700/60'
                    }`}
                  >
                    <span>D{dayNum}</span>
                  </button>
                );
              })}
            </div>

            {currentDayExercises.length > 1 && (
              <div className="grid grid-cols-2 gap-1.5">
                {currentDayExercises.map((ex, idxInDay) => {
                  const globalIdx = exercises.findIndex((item) => item.id === ex.id);
                  const isActiveEx = selectedExerciseIndex === globalIdx;
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => setSelectedExerciseIndex(globalIdx)}
                      className={`px-2.5 py-1.5 rounded-xl text-left text-[11px] font-semibold transition border cursor-pointer ${
                        isActiveEx
                          ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                          : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-purple-300'
                      }`}
                    >
                      <span className="block text-[9px] font-extrabold uppercase opacity-80">
                        Rutina {idxInDay + 1} · {ex.focusMuscles || ex.targetArea}
                      </span>
                      <span className="block break-words leading-snug">{ex.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Modal Scrollable Content (Single Focused Exercise View) */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 sm:px-5 py-3 space-y-3.5">
          {currentExercise && (
            <div className="space-y-3.5">
              
              {/* Exercise Header & Details */}
              <div className="rounded-2xl border border-rose-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 sm:p-4 shadow-xs space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300">
                      Día {currentDay} · Rutina {selectedExerciseIndex + 1} de {exercises.length}
                    </span>
                    <span className="text-[10px] text-purple-600 dark:text-purple-400 font-bold bg-purple-50 dark:bg-purple-950/40 px-2 py-0.5 rounded-full border border-purple-200/50">
                      {currentExercise.equipment}
                    </span>
                  </div>

                  <h4 className="text-base font-bold text-slate-900 dark:text-white leading-snug break-words">
                    {currentExercise.name}
                  </h4>
                  <p className="text-xs text-rose-600 dark:text-rose-400 font-medium leading-tight">
                    Músculos enfocados: {currentExercise.targetArea}
                  </p>

                  <div className="pt-1 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 text-[11px] font-bold border border-purple-100 dark:border-purple-800">
                      <Clock className="w-3.5 h-3.5" />
                      {currentExercise.durationOrReps}
                    </span>
                    {currentExercise.focusMuscles && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold border border-emerald-100 dark:border-emerald-800">
                        💪 {currentExercise.focusMuscles}
                      </span>
                    )}
                  </div>
                </div>

                {/* 📸 DIBUJO ANATÓMICO DE LA POSTURA CORPORAL */}
                <div className="rounded-2xl border-2 border-purple-200/80 dark:border-purple-900/60 bg-gradient-to-b from-purple-50/50 via-white to-pink-50/30 dark:from-slate-800/80 dark:via-slate-900 dark:to-slate-800/60 p-2.5 sm:p-3.5 space-y-2 shadow-xs">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <div className="p-1 rounded-lg bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300">
                        <Eye className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-xs font-extrabold text-slate-900 dark:text-white block leading-tight">
                          Posición Exacta del Cuerpo:
                        </span>
                        <span className="text-[10px] text-purple-600 dark:text-purple-400 font-medium leading-tight">
                          Guía visual paso a paso
                        </span>
                      </div>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 font-bold">
                      Vista en casa
                    </span>
                  </div>

                  {/* Imagen real de la postura */}
                  <div className="w-full max-w-md mx-auto bg-white dark:bg-slate-900 rounded-xl border border-purple-100/80 dark:border-slate-800 overflow-hidden shadow-inner">
                    <ExercisePoseIllustration
                      exerciseId={currentExercise.id}
                      exerciseName={currentExercise.name}
                      className="w-full"
                    />
                  </div>

                  {/* Indicación de postura en HTML para que nunca se recorte */}
                  {currentExercise.visualPose && (
                    <div className="p-2 rounded-xl bg-purple-100/60 dark:bg-purple-950/60 border border-purple-200/50 dark:border-purple-900/40 text-xs text-purple-950 dark:text-purple-200 flex items-start gap-1.5 leading-snug break-words">
                      <span className="font-bold shrink-0">🧘‍♀️ Postura clave:</span>
                      <span>{currentExercise.visualPose.startPose}</span>
                    </div>
                  )}
                </div>

                {/* Paso a Paso de la Técnica (Inicio & Movimiento) */}
                {currentExercise.visualPose && (
                  <div className="grid grid-cols-1 gap-2 pt-1">
                    {/* Movimiento Clave */}
                    <div className="p-2.5 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 text-xs space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-indigo-950 dark:text-indigo-200">
                        <span className="w-4 h-4 rounded-full bg-indigo-200 dark:bg-indigo-900 text-indigo-800 dark:text-indigo-200 flex items-center justify-center text-[10px] font-extrabold">1</span>
                        <span>Cómo moverte:</span>
                      </div>
                      <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed pl-5 break-words">
                        {currentExercise.visualPose.actionPose}
                      </p>
                    </div>

                    {/* Respiración */}
                    <div className="p-2 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-900/40 text-[11px] text-sky-950 dark:text-sky-200 flex items-start gap-2">
                      <Wind className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
                      <div className="break-words">
                        <span className="font-bold">Respiración: </span>
                        <span>{currentExercise.visualPose.breathing}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Puntos clave de alineación */}
                {currentExercise.visualPose && (
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-800 dark:text-slate-200">
                      <Target className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      <span>Puntos clave para sentir el beneficio real:</span>
                    </div>
                    <div className="space-y-1 pl-1">
                      {currentExercise.visualPose.keyCheckpoints.map((cp, idx) => (
                        <div key={idx} className="flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                          <span className="break-words">{cp}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Tip con amor para no lastimarte */}
                <div className="p-2.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="break-words">
                    <span className="font-bold">💡 Tip con amor: </span>
                    <span>{currentExercise.tips}</span>
                  </div>
                </div>

                {/* Por qué le hace bien a tu cuerpo */}
                <div className="p-2.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/40 text-xs text-amber-950 dark:text-amber-200 flex items-start gap-2">
                  <Flame className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <div className="break-words">
                    <span className="font-bold">Por qué te hace bien hoy: </span>
                    <span>{currentExercise.whyForPhase}</span>
                  </div>
                </div>

                {/* Botones de Acción (Video de YouTube + Registrar) */}
                <div className="pt-2 flex flex-col xs:flex-row items-stretch xs:items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800/80">
                  {currentExercise.videoSearchUrl ? (
                    <a
                      href={currentExercise.videoSearchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/50 hover:bg-red-100 dark:hover:bg-red-900/60 transition group active:scale-95"
                      title="Abrir video guiado en YouTube"
                    >
                      <Video className="w-3.5 h-3.5 text-red-600 dark:text-red-400 group-hover:scale-110 transition" />
                      <span>🎬 Ver video de 30 seg</span>
                      <ExternalLink className="w-3 h-3 text-red-500 opacity-70" />
                    </a>
                  ) : <div />}

                  <button
                    onClick={() => handleCopyRoutine(currentExercise)}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer"
                  >
                    {copiedId === currentExercise.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-600 font-bold">¡Guardado en tu calendario y hábitos!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Marcar como hecho hoy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Botones de navegación entre ejercicios (Anterior / Siguiente) */}
              <div className="flex items-center justify-between gap-2 pt-1 pb-1">
                <button
                  type="button"
                  disabled={selectedExerciseIndex === 0}
                  onClick={() => setSelectedExerciseIndex(prev => Math.max(0, prev - 1))}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 disabled:opacity-30 transition flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Anterior</span>
                </button>

                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {selectedExerciseIndex + 1} de {exercises.length}
                </span>

                <button
                  type="button"
                  disabled={selectedExerciseIndex === exercises.length - 1}
                  onClick={() => setSelectedExerciseIndex(prev => Math.min(exercises.length - 1, prev + 1))}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 disabled:opacity-30 transition flex items-center gap-1 cursor-pointer"
                >
                  <span>Siguiente</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Sticky Footer */}
        <div className="px-4 py-2 border-t border-rose-100 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md flex items-center justify-between shrink-0 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))]">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden xs:inline">
            🌸 Movimiento amable sin pesas ni gimnasio
          </span>
          <button
            onClick={onClose}
            className="w-full xs:w-auto px-5 py-1.5 rounded-xl text-xs font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 transition cursor-pointer"
          >
            Cerrar Guía
          </button>
        </div>
    </BottomSheet>
  );
};
