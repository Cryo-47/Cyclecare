import React, { useState } from 'react';
import { UserProfile, DayRecord } from '../../types';
import { Sparkles, ArrowRight, Droplets } from 'lucide-react';
import { DatePicker } from '../ui/DatePicker';
import { Stepper } from '../ui/Stepper';
import { RadioGroup } from '../ui/RadioGroup';
import { getLocalDateString } from '../../utils/dateUtils';

interface OnboardingModalProps {
  isOpen: boolean;
  onComplete: (profileUpdates: Partial<UserProfile>, lastPeriodStartDate?: string) => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  onComplete,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState('Jaqueline');
  const [age, setAge] = useState(23);
  const [birthDate, setBirthDate] = useState('2003-01-07');
  const [currentWeight, setCurrentWeight] = useState(60);
  const [heightCm, setHeightCm] = useState(165);
  
  const [cycleLength, setCycleLength] = useState(28);
  const [periodLength, setPeriodLength] = useState(5);
  const [lastPeriodDate, setLastPeriodDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 12);
    return d.toISOString().split('T')[0];
  });

  const [primaryGoal, setPrimaryGoal] = useState<'cycle' | 'metabolic' | 'sleep' | 'fertility'>('metabolic');

  if (!isOpen) return null;

  const handleFinish = () => {
    onComplete({
      name: name.trim() || 'Jaqueline',
      age: Number(age),
      birthDate,
      heightCm: Number(heightCm),
      currentWeightKg: Number(currentWeight),
      averageCycleLength: Number(cycleLength),
      averagePeriodLength: Number(periodLength),
      hasCompletedOnboarding: true,
    }, lastPeriodDate);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-in fade-in">
      <div className="w-full max-w-lg glass-card rounded-3xl border border-rose-100/90 dark:border-slate-800 shadow-2xl p-6 sm:p-8 space-y-6 animate-in zoom-in-95 max-h-[92dvh] overflow-y-auto">
        
        {/* Progress Dots */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center">
              <Droplets className="w-4 h-4 fill-white/20" />
            </div>
            <span className="font-serif-title font-bold text-lg text-slate-900 dark:text-white">
              CycleCare
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {[1, 2, 3].map((s) => (
              <span
                key={s}
                className={`w-2.5 h-2.5 rounded-full transition-all ${
                  step === s
                    ? 'w-6 bg-rose-600'
                    : step > s
                    ? 'bg-rose-300 dark:bg-rose-900'
                    : 'bg-slate-200 dark:bg-slate-800'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Paso 1: Bienvenida & Datos Básicos */}
        {step === 1 && (
          <div className="space-y-4 animate-in fade-in">
            <div>
              <h3 className="text-xl sm:text-2xl font-bold font-serif-title text-slate-900 dark:text-white">
                Bienvenida a tu espacio de salud
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Conectamos tu ciclo menstrual con tu bienestar metabólico y hormonal sin algoritmos invasivos.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  ¿Cómo te gustaría que te llamemos?
                </label>
                <input
                  type="text"
                  placeholder="Tu nombre o alias..."
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <DatePicker
                  label="Fecha de Nacimiento"
                  value={birthDate}
                  maxDate={getLocalDateString()}
                  showQuickChips={false}
                  onChange={(val) => {
                    setBirthDate(val);
                    if (val) {
                      const b = new Date(val + 'T00:00:00');
                      const now = new Date();
                      let calculatedAge = now.getFullYear() - b.getFullYear();
                      const m = now.getMonth() - b.getMonth();
                      if (m < 0 || (m === 0 && now.getDate() < b.getDate())) {
                        calculatedAge--;
                      }
                      if (calculatedAge > 10 && calculatedAge < 90) {
                        setAge(calculatedAge);
                      }
                    }
                  }}
                />
                <Stepper
                  label="Edad"
                  size="sm"
                  value={age}
                  onChange={setAge}
                  min={14}
                  max={65}
                  unit="años"
                  accent="rose"
                />
              </div>

              <div className="p-2 rounded-xl bg-rose-50/60 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900 text-[11px] text-rose-700 dark:text-rose-300 font-medium flex items-center gap-1.5">
                <span>🎂</span>
                <span>Cumpleaños: 7 de enero • Cumple 24 años el 7 de enero de 2027</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Stepper
                  label="Altura"
                  size="sm"
                  value={heightCm}
                  onChange={setHeightCm}
                  min={120}
                  max={210}
                  unit="cm"
                  accent="rose"
                />
                <Stepper
                  label="Peso actual"
                  size="sm"
                  value={currentWeight}
                  onChange={setCurrentWeight}
                  min={35}
                  max={160}
                  step={0.5}
                  precision={1}
                  unit="kg"
                  accent="rose"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full mt-4 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm transition flex items-center justify-center gap-2"
            >
              <span>Continuar</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Paso 2: Tu Ciclo Menstrual */}
        {step === 2 && (
          <div className="space-y-4 animate-in fade-in">
            <div>
              <h3 className="text-xl sm:text-2xl font-bold font-serif-title text-slate-900 dark:text-white">
                Tu ritmo biológico
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Estos valores iniciales permiten estimar tus fases ováricas de inmediato.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Stepper
                    label="Duración típica del ciclo"
                    size="sm"
                    value={cycleLength}
                    onChange={setCycleLength}
                    min={21}
                    max={45}
                    unit="días"
                    accent="rose"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">Promedio general: 28 días</span>
                </div>

                <div>
                  <Stepper
                    label="Días de sangrado"
                    size="sm"
                    value={periodLength}
                    onChange={setPeriodLength}
                    min={2}
                    max={10}
                    unit="días"
                    accent="rose"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">Promedio general: 5 días</span>
                </div>
              </div>

              <DatePicker
                label="Fecha aproximada del último periodo iniciado"
                value={lastPeriodDate}
                maxDate={getLocalDateString()}
                onChange={setLastPeriodDate}
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-1/3 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-sm transition"
              >
                Atrás
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="w-2/3 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm transition flex items-center justify-center gap-2"
              >
                <span>Continuar</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Paso 3: Objetivo Principal de Bienestar */}
        {step === 3 && (
          <div className="space-y-4 animate-in fade-in">
            <div>
              <h3 className="text-xl sm:text-2xl font-bold font-serif-title text-slate-900 dark:text-white">
                Tu objetivo prioritario
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Personalizaremos las sugerencias del asistente y las alertas de riesgo para ti.
              </p>
            </div>

            <RadioGroup
              name="onboarding_primary_goal"
              label="Objetivo prioritario"
              columnsClass="grid-cols-1"
              accent="rose"
              value={primaryGoal}
              onChange={(val) => setPrimaryGoal(val as 'cycle' | 'metabolic' | 'sleep' | 'fertility')}
              options={[
                {
                  value: 'metabolic',
                  label: 'Equilibrio Metabólico & Reducir Antojos',
                  description: 'Evitar resistencia a la insulina y picos de glucosa que generan bajones de energía.',
                },
                {
                  value: 'cycle',
                  label: 'Regularizar Ciclo & Menos Dolor',
                  description: 'Predecir ovulación y aliviar cólicos e inflamación menstrual de forma natural.',
                },
                {
                  value: 'sleep',
                  label: 'Optimizar Sueño & Fatiga Crónica',
                  description: 'Sincronizar el cortisol, calmar el estrés y recuperar vitalidad profunda.',
                },
                {
                  value: 'fertility',
                  label: 'Conocimiento de Fertilidad Natural',
                  description: 'Identificar tu ventana fértil para planificar o cuidar tu salud reproductiva.',
                },
              ]}
            />

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-1/3 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-sm transition"
              >
                Atrás
              </button>
              <button
                type="button"
                onClick={handleFinish}
                className="w-2/3 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm transition flex items-center justify-center gap-2"
              >
                <span>Comenzar CycleCare</span>
                <Sparkles className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
