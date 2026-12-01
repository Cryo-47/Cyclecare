import React, { useState } from 'react';
import { 
  DayRecord, 
  FlowIntensity, 
  DailySymptom, 
  SymptomCategory,
  LoggedExercise,
  CyclePhase
} from '../../types';
import { CycleEngine } from '../../services/cycleEngine';
import { getMexicoHoliday } from '../../utils/mexicoHolidays';
import { 
  X, 
  Droplet, 
  Heart, 
  Thermometer, 
  Sparkles, 
  Check, 
  Trash2,
  Shield,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Plus
} from 'lucide-react';
import { DeleteConfirmModal } from './DeleteConfirmModal';
import { BottomSheet } from '../ui/BottomSheet';
import { RadioGroup } from '../ui/RadioGroup';
import { RangeSlider } from '../ui/RangeSlider';
import { Stepper } from '../ui/Stepper';
import { AutocompleteInput } from '../ui/AutocompleteInput';
import { useSnackbar } from '../ui/SnackbarContext';

interface DayDetailModalProps {
  date: string; // YYYY-MM-DD
  existingRecord?: DayRecord;
  currentPhase?: CyclePhase;
  onSave: (record: DayRecord) => void;
  onDelete?: (date: string) => void;
  onClose: () => void;
}

const COMMON_SYMPTOMS: { id: string; name: string; category: SymptomCategory; emoji: string }[] = [
  // Dolor
  { id: 'cramps', name: 'Cólicos pélvicos', category: 'pain', emoji: '🌸' },
  { id: 'lower_back', name: 'Dolor de espalda baja', category: 'pain', emoji: '🧘‍♀️' },
  { id: 'headache', name: 'Dolor de cabeza / pesadez', category: 'pain', emoji: '💆‍♀️' },
  { id: 'breast_tenderness', name: 'Sensibilidad en senos', category: 'pain', emoji: '🎀' },
  { id: 'ovulation_pain', name: 'Piquete ovulatorio', category: 'pain', emoji: '✨' },
  // Digestivo
  { id: 'bloating', name: 'Pancita inflamada', category: 'digestive', emoji: '🎈' },
  { id: 'constipation', name: 'Digestión lenta', category: 'digestive', emoji: '⏳' },
  { id: 'diarrhea', name: 'Pancita suelta', category: 'digestive', emoji: '🍃' },
  { id: 'nausea', name: 'Náuseas / mareos', category: 'digestive', emoji: '🤢' },
  // Estado de ánimo
  { id: 'mood_swings', name: 'Cambios de humor', category: 'mood', emoji: '🎭' },
  { id: 'anxiety', name: 'Ansiedad o inquietud', category: 'mood', emoji: '🥺' },
  { id: 'irritability', name: 'Irritable o reactiva', category: 'mood', emoji: '😤' },
  { id: 'sadness', name: 'Sensible o con ganas de llorar', category: 'mood', emoji: '🌧️' },
  { id: 'brain_fog', name: 'Mente nublada / despistada', category: 'mood', emoji: '☁️' },
  // Piel
  { id: 'acne', name: 'Granitos o acné en la barbilla', category: 'skin', emoji: '🫧' },
  { id: 'oily_skin', name: 'Piel con más brillo', category: 'skin', emoji: '✨' },
  { id: 'dry_skin', name: 'Piel reseca o tirante', category: 'skin', emoji: '🧴' },
  // Antojos
  { id: 'craving_sugar', name: 'Antojo de dulce o pan', category: 'cravings', emoji: '🧁' },
  { id: 'craving_carbs', name: 'Antojo de papitas o harinas', category: 'cravings', emoji: '🍟' },
  { id: 'craving_salty', name: 'Antojo salado', category: 'cravings', emoji: '🥨' },
  { id: 'craving_chocolate', name: 'Antojo de chocolate', category: 'cravings', emoji: '🍫' },
  // Energía
  { id: 'fatigue', name: 'Cansancio o sueño todo el día', category: 'energy', emoji: '🥱' },
  { id: 'high_energy', name: 'Con mucha pila y ánimo', category: 'energy', emoji: '⚡' },
  { id: 'insomnia', name: 'Me costó conciliar el sueño', category: 'sleep', emoji: '🌙' },
];

export const DayDetailModal: React.FC<DayDetailModalProps> = ({
  date,
  existingRecord,
  currentPhase = 'follicular',
  onSave,
  onDelete,
  onClose,
}) => {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [flow, setFlow] = useState<FlowIntensity>(existingRecord?.flow || 'none');
  const [hadSex, setHadSex] = useState<boolean>(!!existingRecord?.intercourse?.hadSex);
  const [sexProtected, setSexProtected] = useState<boolean>(existingRecord?.intercourse?.protected ?? true);
  const [sexOrgasm, setSexOrgasm] = useState<boolean>(existingRecord?.intercourse?.orgasm ?? true);
  const [sexNotes, setSexNotes] = useState<string>(existingRecord?.intercourse?.notes || '');
  
  const [symptoms, setSymptoms] = useState<DailySymptom[]>(existingRecord?.symptoms || []);
  const [exercises, setExercises] = useState<LoggedExercise[]>(existingRecord?.exercises || []);
  const [customExerciseName, setCustomExerciseName] = useState<string>('');
  const [customExerciseDuration, setCustomExerciseDuration] = useState<string>('');
  const [temperature, setTemperature] = useState<string>(existingRecord?.temperature ? existingRecord.temperature.toString() : '');
  const [cervicalMucus, setCervicalMucus] = useState<DayRecord['cervicalMucus']>(existingRecord?.cervicalMucus || undefined);
  
  // Escala de energía del 1 al 10 (por defecto 7 o el valor previo registrado)
  const [energyLevel, setEnergyLevel] = useState<number>(existingRecord?.energyLevel || 7);
  
  // Escala de dolor de cólicos del 1 al 20 (10 es el máximo habitual, >10 dolor extremo que va más allá)
  const [crampsPainLevel, setCrampsPainLevel] = useState<number>(
    existingRecord?.crampsPainLevel !== undefined 
      ? existingRecord.crampsPainLevel 
      : existingRecord?.symptoms.some(s => s.id === 'cramps') ? 6 : 0
  );

  const [mood, setMood] = useState<DayRecord['mood']>(existingRecord?.mood || undefined);
  const [notes, setNotes] = useState<string>(existingRecord?.notes || '');
  const [isFertilityExpanded, setIsFertilityExpanded] = useState<boolean>(
    Boolean(existingRecord?.temperature || existingRecord?.cervicalMucus)
  );

  const [activeSymptomCategory, setActiveSymptomCategory] = useState<SymptomCategory | 'all'>('all');
  const { showSnackbar } = useSnackbar();

  const phaseHomeExercises = CycleEngine.getPhaseDetails(currentPhase).homeExercises || [];

  const handleToggleQuickExercise = (ex: { id: string; name: string; durationOrReps: string; targetArea?: string }) => {
    setExercises((prev) => {
      const exists = prev.some((item) => item.id === ex.id || item.name.toLowerCase() === ex.name.toLowerCase());
      if (exists) {
        return prev.filter((item) => item.id !== ex.id && item.name.toLowerCase() !== ex.name.toLowerCase());
      }
      return [
        ...prev,
        {
          id: ex.id,
          name: ex.name,
          durationOrReps: ex.durationOrReps,
          targetArea: ex.targetArea,
          completedAt: new Date().toISOString(),
        },
      ];
    });
  };

  const handleAddCustomExercise = () => {
    const trimmedName = customExerciseName.trim();
    if (!trimmedName) return;
    const duration = customExerciseDuration.trim() || '20 min';
    setExercises((prev) => [
      ...prev,
      {
        id: `custom_${Date.now()}`,
        name: trimmedName,
        durationOrReps: duration,
        completedAt: new Date().toISOString(),
      },
    ]);
    setCustomExerciseName('');
    setCustomExerciseDuration('');
  };

  const handleRemoveExercise = (id: string) => {
    setExercises((prev) => prev.filter((ex) => ex.id !== id));
  };

  const toggleSymptom = (item: { id: string; name: string; category: SymptomCategory }) => {
    setSymptoms(prev => {
      const idx = prev.findIndex(s => s.id === item.id);
      if (idx >= 0) {
        if (item.id === 'cramps') {
          setCrampsPainLevel(0);
        }
        return prev.filter(s => s.id !== item.id);
      } else {
        if (item.id === 'cramps' && crampsPainLevel === 0) {
          setCrampsPainLevel(6);
        }
        return [...prev, { id: item.id, name: item.name, category: item.category, severity: 2 }];
      }
    });
  };

  const handleCrampsChange = (val: number) => {
    setCrampsPainLevel(val);
    if (val > 0) {
      // Asegurar que el síntoma de cólicos esté agregado
      setSymptoms(prev => {
        if (prev.some(s => s.id === 'cramps')) {
          return prev.map(s => s.id === 'cramps' ? { ...s, severity: val > 10 ? 3 : val >= 6 ? 2 : 1 } : s);
        } else {
          return [...prev, { id: 'cramps', name: 'Cólicos pélvicos', category: 'pain', severity: val > 10 ? 3 : val >= 6 ? 2 : 1 }];
        }
      });
    } else {
      // Si se pone en 0, remover de síntomas
      setSymptoms(prev => prev.filter(s => s.id !== 'cramps'));
    }
  };

  const handleSave = () => {
    const record: DayRecord = {
      date,
      flow,
      intercourse: hadSex ? {
        hadSex: true,
        protected: sexProtected,
        orgasm: sexOrgasm,
        notes: sexNotes.trim() || undefined,
      } : undefined,
      symptoms,
      exercises: exercises.length > 0 ? exercises : undefined,
      temperature: temperature ? parseFloat(temperature) : undefined,
      cervicalMucus,
      energyLevel,
      crampsPainLevel: crampsPainLevel > 0 ? crampsPainLevel : undefined,
      mood,
      notes: notes.trim() || undefined,
    };
    onSave(record);
    showSnackbar({
      message: 'Registro del día guardado correctamente',
      type: 'success',
    });
    onClose();
  };

  // Formatear fecha para título completo y legible en español sin desfase
  const dateParts = date.split('-');
  const formattedDateTitle = dateParts.length === 3 
    ? new Date(parseInt(dateParts[0], 10), parseInt(dateParts[1], 10) - 1, parseInt(dateParts[2], 10)).toLocaleDateString('es-ES', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : date;

  // Descriptores clínicos para la escala de energía 1-10
  const getEnergyDescription = (lvl: number) => {
    if (lvl <= 2) return 'Agotamiento extremo (sin fuerzas)';
    if (lvl <= 4) return 'Energía baja / pesadez corporal';
    if (lvl <= 6) return 'Energía moderada / funcional';
    if (lvl <= 8) return 'Buena vitalidad y concentración';
    return 'Máxima energía, vigor y plenitud';
  };

  // Descriptores clínicos para la escala de cólicos 1-20
  const getCrampsDescription = (lvl: number) => {
    if (lvl === 0) return 'Sin cólicos registrados';
    if (lvl <= 3) return 'Leve: molestia pélvica tolerable';
    if (lvl <= 6) return 'Moderado: cólico perceptible que interfiere levemente';
    if (lvl <= 9) return 'Severo: dolor agudo punzante';
    if (lvl === 10) return 'Nivel 10: Máximo dolor menstrual convencional';
    if (lvl <= 15) return 'Dolor que va más allá: Incapacitante (supera el límite común)';
    return 'Dolor extremo / crisis: Requiere reposo absoluto y consulta médica urgente';
  };

  return (
    <>
      <BottomSheet isOpen={true} onClose={onClose}>
        {/* Header - Sin recortes ni truncados */}
        <div className="px-5 sm:px-6 py-3.5 sm:py-4 border-b border-rose-100 dark:border-slate-800 flex items-center justify-between bg-rose-50/50 dark:bg-slate-800/50 shrink-0">
          <div className="min-w-0 pr-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 block leading-tight">
              Registro del día
            </span>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white capitalize leading-snug">
              {formattedDateTitle}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
              Marca solo lo que quieras guardar hoy
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-90 transition shrink-0"
            title="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-6">
          
          {/* Banner si es día de descanso obligatorio por Ley Federal del Trabajo en México */}
          {(() => {
            const holiday = getMexicoHoliday(date);
            if (!holiday) return null;
            return (
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-emerald-500/5 to-teal-500/10 dark:from-emerald-950/40 dark:to-teal-950/20 border border-emerald-300 dark:border-emerald-700 flex items-start gap-3 shadow-xs">
                <span className="text-2xl shrink-0 leading-none">🇲🇽</span>
                <div className="text-xs space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5 font-bold text-emerald-950 dark:text-emerald-200">
                    <span className="text-sm font-extrabold">{holiday.name}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-200/90 dark:bg-emerald-800 text-emerald-900 dark:text-emerald-100 font-extrabold uppercase tracking-wider">
                      Descanso por Ley (LFT)
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-800 dark:text-emerald-300 leading-relaxed font-medium">
                    Día feriado oficial no laborable en México (Art. 74 de la Ley Federal del Trabajo). Disfruta de este día para descansar tu mente y tu cuerpo.
                  </p>
                </div>
              </div>
            );
          })()}

          {/* 1. Flujo Menstrual (RadioGroup) */}
          <div>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-2.5">
              <Droplet className="w-4 h-4 text-rose-500 shrink-0" />
              <span>Flujo Menstrual</span>
            </label>
            <RadioGroup<FlowIntensity>
              name="flow-intensity"
              label="Flujo Menstrual"
              value={flow}
              onChange={setFlow}
              columnsClass="grid-cols-2 sm:grid-cols-3"
              options={[
                { value: 'none', label: 'Sin flujo', icon: '🌿' },
                { value: 'spotting', label: 'Manchado', icon: '🔸' },
                { value: 'light', label: 'Ligero', icon: '🩸' },
                { value: 'medium', label: 'Medio', icon: '💧' },
                { value: 'heavy', label: 'Abundante', icon: '🔴' },
              ]}
            />
          </div>

          {/* 2. Relaciones Sexuales & Intimidad */}
          <div className="p-4 rounded-2xl bg-rose-50/40 dark:bg-slate-800/40 border border-rose-100/70 dark:border-slate-800">
            <div className="flex items-center justify-between mb-2">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                <Heart className="w-4 h-4 text-pink-500 fill-pink-500/20 shrink-0" />
                <span>Relaciones Sexuales</span>
              </label>
              <button
                type="button"
                onClick={() => setHadSex(!hadSex)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                  hadSex
                    ? 'bg-pink-600 text-white'
                    : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                }`}
              >
                {hadSex ? 'Sí hubo intimidad' : 'No hubo'}
              </button>
            </div>

            {hadSex && (
              <div className="mt-3 pt-3 border-t border-rose-100 dark:border-slate-700 space-y-3 animate-in fade-in">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="block text-slate-500 dark:text-slate-400 mb-1">Protección</span>
                    <button
                      type="button"
                      onClick={() => setSexProtected(!sexProtected)}
                      className={`w-full py-1.5 px-2 rounded-xl font-medium border flex items-center justify-center gap-1.5 ${
                        sexProtected
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300'
                      }`}
                    >
                      {sexProtected ? <Shield className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                      <span>{sexProtected ? 'Protegida (barrera)' : 'Sin protección'}</span>
                    </button>
                  </div>

                  <div>
                    <span className="block text-slate-500 dark:text-slate-400 mb-1">Orgasmo</span>
                    <button
                      type="button"
                      onClick={() => setSexOrgasm(!sexOrgasm)}
                      className={`w-full py-1.5 px-2 rounded-xl font-medium border flex items-center justify-center gap-1.5 ${
                        sexOrgasm
                          ? 'bg-purple-50 text-purple-700 border-purple-300 dark:bg-purple-950/40 dark:text-purple-300'
                          : 'bg-slate-100 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      <span>{sexOrgasm ? '✨ Sí hubo orgasmo' : 'No hubo'}</span>
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  placeholder="Notas de intimidad (ej. lubricación óptima, sin dolor)..."
                  value={sexNotes}
                  onChange={(e) => setSexNotes(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                />
              </div>
            )}
          </div>

          {/* 3. Escala de Dolor de Cólicos (1 al 20) */}
          <div className="p-4 rounded-2xl bg-rose-50/50 dark:bg-slate-800/50 border border-rose-200/80 dark:border-slate-700 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                <span className="text-sm">⚡</span>
                <span>Nivel de Cólicos & Dolor Pélvico (1 al 20)</span>
              </label>
              <div className="flex items-center gap-1.5">
                <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                  crampsPainLevel === 0
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 border-slate-200 dark:border-slate-700'
                    : crampsPainLevel <= 3
                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300'
                    : crampsPainLevel <= 6
                    ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300'
                    : crampsPainLevel <= 9
                    ? 'bg-orange-100 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300 border-orange-300'
                    : crampsPainLevel === 10
                    ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-400 font-extrabold'
                    : 'bg-purple-600 text-white border-purple-700 font-extrabold shadow-sm animate-pulse'
                }`}>
                  {crampsPainLevel === 0 ? 'Sin cólicos' : `Nivel ${crampsPainLevel} / 20`}
                </span>
              </div>
            </div>

            {/* Slider de 0 a 20 */}
            <RangeSlider
              min={0}
              max={20}
              step={1}
              value={crampsPainLevel}
              onChange={handleCrampsChange}
              accentColor={crampsPainLevel > 10 ? '#9333ea' : '#e11d48'}
              minLabel="0 (Sin dolor)"
              midLabel="10 (Máx habitual)"
              maxLabel="20 (Dolor extremo)"
              ariaLabel="Nivel de cólicos del 0 al 20"
            />

            {/* Selector rápido de chips para cólicos */}
            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              {[
                { val: 0, label: '0 (Ninguno)' },
                { val: 3, label: '3 (Leve)' },
                { val: 6, label: '6 (Moderado)' },
                { val: 9, label: '9 (Fuerte)' },
                { val: 10, label: '10 (Máx)' },
                { val: 13, label: '13 (Extremo)' },
                { val: 17, label: '17 (Incapacitante)' },
                { val: 20, label: '20 (Crítico)' },
              ].map(chip => (
                <button
                  key={chip.val}
                  type="button"
                  onClick={() => handleCrampsChange(chip.val)}
                  className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition active:scale-95 ${
                    crampsPainLevel === chip.val
                      ? chip.val > 10
                        ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                        : 'bg-rose-600 text-white border-rose-600 shadow-xs'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-rose-300'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Descripción del nivel de dolor */}
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {getCrampsDescription(crampsPainLevel)}
            </p>

            {/* Alerta clínica para dolor > 10 (Dolor que va más allá) */}
            {crampsPainLevel > 10 && (
              <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-xs text-purple-900 dark:text-purple-200 space-y-1 animate-in fade-in">
                <div className="flex items-center gap-1.5 font-bold text-purple-700 dark:text-purple-300">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>Dolor fuera de lo normal ({crampsPainLevel}/20)</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  Un cólico que frena tu día no debería normalizarse. Déjalo guardado con fecha para enseñárselo a tu ginecóloga si se repite.
                </p>
              </div>
            )}
          </div>

          {/* 4. Catálogo de Síntomas - TÍTULOS COMPLETOS SIN TRUNCAR */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Síntomas & Sensaciones ({symptoms.length})</span>
              </label>

              {/* Categorías filtros responsivos */}
              <div className="flex flex-wrap items-center gap-1.5 pb-1 text-[11px]">
                {(['all', 'pain', 'digestive', 'mood', 'skin', 'cravings'] as const).map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveSymptomCategory(cat)}
                    className={`px-2.5 py-1 rounded-xl whitespace-nowrap transition active:scale-95 cursor-pointer ${
                      activeSymptomCategory === cat
                        ? 'bg-rose-600 text-white font-bold shadow-2xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    {cat === 'all' ? 'Todos' : cat === 'pain' ? 'Dolor' : cat === 'digestive' ? 'Digestivo' : cat === 'mood' ? 'Humor' : cat === 'skin' ? 'Piel' : 'Antojos'}
                  </button>
                ))}
              </div>
            </div>

            {/* Grid con títulos completamente visibles sin truncar */}
            <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 gap-2">
              {COMMON_SYMPTOMS
                .filter(s => activeSymptomCategory === 'all' || s.category === activeSymptomCategory)
                .map((item) => {
                  const isSelected = symptoms.some(s => s.id === item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleSymptom(item)}
                      className={`text-left p-2.5 rounded-xl text-xs border transition flex items-center justify-between gap-2 min-h-[46px] active:scale-95 cursor-pointer ${
                        isSelected
                          ? 'bg-rose-100 dark:bg-rose-950/70 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-100 font-bold shadow-2xs'
                          : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span className="text-sm shrink-0">{item.emoji}</span>
                        <span className="leading-snug break-words hyphens-auto">
                          {item.name}
                        </span>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />}
                    </button>
                  );
                })}
            </div>
          </div>

          {/* 5. Nivel de Energía del 1 al 10 */}
          <div className="p-4 rounded-2xl bg-amber-50/40 dark:bg-slate-800/40 border border-amber-200/70 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                ⚡ Energía ({energyLevel}/10)
              </label>
              <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                {getEnergyDescription(energyLevel)}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { lvl: 3, label: '🥱 Poca pila (3)' },
                { lvl: 6, label: '🙂 Normal (6)' },
                { lvl: 9, label: '⚡ Al 100 (9)' },
              ].map((preset) => (
                <button
                  key={preset.lvl}
                  type="button"
                  onClick={() => setEnergyLevel(preset.lvl)}
                  className={`py-2 px-2.5 rounded-xl text-[11px] font-bold border transition active:scale-95 cursor-pointer ${
                    Math.abs(energyLevel - preset.lvl) <= 1
                      ? 'bg-amber-500 text-amber-950 border-amber-500 shadow-2xs'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <RangeSlider
              min={1}
              max={10}
              step={1}
              value={energyLevel}
              onChange={setEnergyLevel}
              accentColor="#f59e0b"
              minLabel="1 (Agotada)"
              midLabel="5 (Estable)"
              maxLabel="10 (Plena)"
              ariaLabel="Nivel de energía del 1 al 10"
            />
          </div>

          {/* 6. Seguimiento de Fertilidad Natural (Temperatura Basal & Moco Cervical) */}
          <div className="p-4 rounded-2xl bg-rose-50/30 dark:bg-slate-800/40 border border-rose-100/70 dark:border-slate-800 space-y-3">
            <button
              type="button"
              onClick={() => setIsFertilityExpanded(!isFertilityExpanded)}
              className="w-full flex items-center justify-between text-left cursor-pointer group"
            >
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm">🌡️</span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider group-hover:text-rose-600 transition">
                    Fertilidad Natural & Temperatura (Opcional)
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Temperatura basal y moco cervical si deseas monitorear tu ovulación con exactitud
                </p>
              </div>
              <div className="p-1 rounded-lg text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 shrink-0">
                {isFertilityExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
            </button>

            {isFertilityExpanded && (
              <div className="grid grid-cols-1 gap-4 pt-2 border-t border-rose-100/60 dark:border-slate-700/60 animate-fadeIn">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                      <Thermometer className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span>Temperatura Basal (°C)</span>
                    </label>
                    {temperature ? (
                      <button
                        type="button"
                        onClick={() => setTemperature('')}
                        className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                      >
                        Limpiar
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setTemperature('36.50')}
                        className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                      >
                        + Registrar 36.50 °C
                      </button>
                    )}
                  </div>

                  {temperature ? (
                    <Stepper
                      value={parseFloat(temperature) || 36.5}
                      onChange={(val) => setTemperature(val.toFixed(2))}
                      min={35.0}
                      max={39.0}
                      step={0.05}
                      precision={2}
                      unit="°C"
                      accent="amber"
                      size="sm"
                    />
                  ) : (
                    <input
                      type="number"
                      step="0.01"
                      min="35.0"
                      max="39.0"
                      placeholder="ej. 36.45 (o pulsa + Registrar)"
                      value={temperature}
                      onChange={(e) => setTemperature(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  )}
                  <span className="text-[10px] text-slate-400 block">Tómala al despertar antes de levantarte.</span>
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                    <Droplet className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                    <span>Moco Cervical</span>
                  </label>
                  <RadioGroup<NonNullable<DayRecord['cervicalMucus']>>
                    name="cervical-mucus"
                    label="Moco Cervical"
                    value={cervicalMucus}
                    onChange={(v) => setCervicalMucus(v)}
                    allowDeselect
                    onDeselect={() => setCervicalMucus(undefined)}
                    accent="purple"
                    columnsClass="grid-cols-2 sm:grid-cols-3"
                    options={[
                      { value: 'dry', label: 'Seco' },
                      { value: 'sticky', label: 'Pegajoso' },
                      { value: 'creamy', label: 'Cremoso' },
                      { value: 'egg_white', label: 'Clara de huevo' },
                      { value: 'watery', label: 'Acuoso' },
                    ]}
                  />
                </div>
              </div>
            )}
          </div>

          {/* 7. Estado de Ánimo Predominante (Radio Buttons) */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
              ✨ ¿Cómo estuvo tu estado de ánimo?
            </label>
            <RadioGroup<NonNullable<DayRecord['mood']>>
              name="mood-selector"
              label="Estado de ánimo"
              value={mood}
              onChange={(m) => setMood(m)}
              allowDeselect
              onDeselect={() => setMood(undefined)}
              columnsClass="grid-cols-2 sm:grid-cols-3"
              options={[
                { value: 'happy', label: 'Feliz y plena', icon: '😊' },
                { value: 'calm', label: 'En calma y serena', icon: '🧘‍♀️' },
                { value: 'energetic', label: 'Con mucha pila', icon: '⚡' },
                { value: 'anxious', label: 'Ansiosa o dudosa', icon: '🥺' },
                { value: 'irritable', label: 'Irritable o reactiva', icon: '😤' },
                { value: 'sad', label: 'Sensible o triste', icon: '🌧️' },
              ]}
            />
          </div>

          {/* 8. Ejercicios Realizados */}
          <div className="p-4 rounded-2xl bg-emerald-50/40 dark:bg-slate-800/40 border border-emerald-200/70 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                <Dumbbell className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Ejercicios Realizados ({exercises.length})</span>
              </label>
              {exercises.length > 0 && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300">
                  {exercises.length} registrado(s)
                </span>
              )}
            </div>

            {exercises.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {exercises.map((ex) => (
                  <div
                    key={ex.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-100/90 dark:bg-emerald-950/70 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs font-semibold max-w-full"
                  >
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="break-words">
                      {ex.name} <span className="opacity-80 font-normal">({ex.durationOrReps})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveExercise(ex.id)}
                      className="p-0.5 rounded-full hover:bg-emerald-200 dark:hover:bg-emerald-900 text-emerald-700 dark:text-emerald-300 shrink-0 cursor-pointer"
                      title="Quitar ejercicio"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Opciones rápidas de la fase (Plan de 7 días) */}
            <div className="space-y-2">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block">
                Tu rutina de fase (toca para marcar hecha):
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {phaseHomeExercises.map((ex, idx) => {
                  const isAdded = exercises.some(
                    (item) => item.id === ex.id || item.name.toLowerCase() === ex.name.toLowerCase()
                  );
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => handleToggleQuickExercise(ex)}
                      className={`p-2 rounded-xl text-left border transition flex items-start gap-2 active:scale-95 cursor-pointer ${
                        isAdded
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      <div className="mt-0.5 shrink-0">
                        {isAdded ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold leading-snug break-words">
                          Día {ex.dayNumber || idx + 1} · {ex.name}
                        </div>
                        <div className={`text-[10px] leading-tight mt-0.5 break-words ${isAdded ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'}`}>
                          {ex.focusMuscles || ex.targetArea} · {ex.durationOrReps}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Agregar ejercicio personalizado con Autocomplete */}
            <div className="flex flex-col xs:flex-row gap-2 pt-1">
              <AutocompleteInput
                value={customExerciseName}
                onChange={setCustomExerciseName}
                onSubmitEnter={handleAddCustomExercise}
                placeholder="Otro ejercicio (ej. Caminata, Yoga, Pilates)..."
                className="flex-1 min-w-0"
                options={[
                  { label: 'Caminata suave al aire libre', hint: 'Cardio amable • 25 min', icon: '🚶‍♀️' },
                  { label: 'Yoga restaurativo en casa', hint: 'Movilidad y relajación • 20 min', icon: '🧘‍♀️' },
                  { label: 'Pilates de suelo para abdomen y glúteos', hint: 'Tonificación • 20 min', icon: '✨' },
                  { label: 'Bicicleta estática o paseo', hint: 'Resistencia • 30 min', icon: '🚲' },
                  { label: 'Estiramientos de espalda y cadera', hint: 'Alivio pélvico • 15 min', icon: '🌸' },
                  ...phaseHomeExercises.map((ex) => ({
                    label: ex.name,
                    hint: `${ex.focusMuscles || ex.targetArea} • ${ex.durationOrReps}`,
                    icon: '💪',
                  })),
                ]}
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Duración (20 min)"
                  value={customExerciseDuration}
                  onChange={(e) => setCustomExerciseDuration(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomExercise();
                    }
                  }}
                  className="w-28 px-2.5 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="button"
                  onClick={handleAddCustomExercise}
                  disabled={!customExerciseName.trim()}
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white transition flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Añadir</span>
                </button>
              </div>
            </div>
          </div>

          {/* 9. Notas Diarias */}
          <div>
            <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-1.5">
              Notas del Día
            </label>
            <textarea
              rows={2}
              placeholder="Anota cualquier detalle relevante (medicamentos, sensaciones, eventos)..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 sm:py-4 border-t border-rose-100 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:pb-4">
          {existingRecord && onDelete ? (
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(true)}
              className="w-full sm:w-auto px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 hover:bg-rose-100 dark:hover:bg-rose-900/60 active:scale-95 transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>Eliminar registro</span>
            </button>
          ) : (
            <div className="hidden sm:block" />
          )}

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex-1 sm:flex-initial px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 active:scale-95 text-white transition shadow-sm shadow-rose-600/30 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              Guardar registro del día
            </button>
          </div>
        </div>

      </BottomSheet>

      {showDeleteConfirm && onDelete && (
        <DeleteConfirmModal
          date={date}
          record={existingRecord}
          onCancel={() => setShowDeleteConfirm(false)}
          onConfirmDelete={() => {
            const snapshot = existingRecord;
            onDelete(date);
            setShowDeleteConfirm(false);
            onClose();
            showSnackbar({
              message: 'Registro del calendario eliminado',
              type: 'info',
              action: snapshot
                ? {
                    label: 'Deshacer',
                    onClick: () => onSave(snapshot),
                  }
                : undefined,
            });
          }}
        />
      )}
    </>
  );
};
