import React, { useState } from 'react';
import { FeastCompensation } from '../../types';
import { 
  Sparkles, 
  UtensilsCrossed, 
  Footprints, 
  Droplet, 
  Heart, 
  ShieldCheck, 
  Check, 
  Calendar, 
  ChevronRight, 
  AlertCircle, 
  Plus, 
  X,
  RefreshCw,
  Salad,
  Smile
} from 'lucide-react';
import { TabBar } from '../ui/TabBar';
import { useSnackbar } from '../ui/SnackbarContext';

interface FeastCompensationCardProps {
  currentCompensation?: FeastCompensation;
  onApplyCompensation: (compensation: FeastCompensation) => void;
  onRemoveCompensation: () => void;
}

const COMMON_FEAST_FOODS = [
  { id: 'tacos_meat', label: 'Tacos / Carnes / Alitas', icon: '🌮' },
  { id: 'pizza_burger', label: 'Pizza / Hamburguesa / Papas', icon: '🍕' },
  { id: 'mexican_fried', label: 'Antojitos / Garnachas / Frito', icon: '🫓' },
  { id: 'desserts', label: 'Pastel / Helado / Postres', icon: '🍰' },
  { id: 'sodas', label: 'Refresco / Coca-Cola', icon: '🥤' },
  { id: 'chips_snacks', label: 'Cheetos / Papas / Botanas', icon: '🍟' },
  { id: 'pasta_bread', label: 'Pastas / Pan blanco', icon: '🍝' },
  { id: 'alcohol', label: 'Cerveza / Tragos con alcohol', icon: '🍻' },
];

export const FeastCompensationCard: React.FC<FeastCompensationCardProps> = ({
  currentCompensation,
  onApplyCompensation,
  onRemoveCompensation,
}) => {
  const { showSnackbar } = useSnackbar();
  const [isOpen, setIsOpen] = useState<boolean>(!!currentCompensation);
  const [mode, setMode] = useState<'pre' | 'post'>(currentCompensation?.mode || 'post');
  const [timing, setTiming] = useState<string>(currentCompensation?.timingDescription || '');
  const [selectedFoods, setSelectedFoods] = useState<string[]>(currentCompensation?.selectedFoods || []);
  const [customFoodInput, setCustomFoodInput] = useState<string>('');
  const [customNotes, setCustomNotes] = useState<string>(currentCompensation?.customNotes || '');
  const [justApplied, setJustApplied] = useState<boolean>(false);

  const toggleFood = (foodLabel: string) => {
    if (selectedFoods.includes(foodLabel)) {
      setSelectedFoods(selectedFoods.filter((f) => f !== foodLabel));
    } else {
      setSelectedFoods([...selectedFoods, foodLabel]);
    }
  };

  const handleAddCustomFood = () => {
    const trimmed = customFoodInput.trim();
    if (trimmed && !selectedFoods.includes(trimmed)) {
      setSelectedFoods([...selectedFoods, trimmed]);
      setCustomFoodInput('');
    }
  };

  const handleApply = () => {
    const newCompensation: FeastCompensation = {
      mode,
      timingDescription: timing,
      selectedFoods: selectedFoods.length > 0 ? selectedFoods : ['Comida pesada o antojos'],
      customNotes: customNotes.trim() || undefined,
      appliedAdjustments: {
        hydrationTarget: '2.5 Litros de agua con rodaja de limón y pizca de sal marina o agua de jamaica natural',
        glut4WalkMinutes: 15,
        digestiveRemedy: 'Té caliente de manzanilla con jengibre o infusión de hierbabuena/menta',
        nextMealRecommendation: 'Proteína limpia (huevito o pechuga) + vegetales cocidos o ensalada verde (Cero pasar hambre)',
        scientificReassurance: 'Recuerda que 1 gramo de glucógeno almacena de 3 a 4 gramos de agua intracelular. El aumento en la báscula no es grasa corporal ganada de ayer a hoy; es pura agua y sodio retenidos que se eliminarán en 48 horas al hidratarte amablemente.',
      },
      isActive: true,
      loggedAt: new Date().toISOString(),
    };

    onApplyCompensation(newCompensation);
    setJustApplied(true);
    showSnackbar({
      message: 'Protocolo amable activado: meta de agua en 2.5L y caminata GLUT4 agregada',
      type: 'success',
    });
    setTimeout(() => setJustApplied(false), 3000);
  };

  return (
    <div className="glass-card rounded-3xl border border-rose-200/80 dark:border-slate-800 shadow-sm overflow-hidden transition-all">
      {/* Header Banner */}
      <div 
        onClick={() => setIsOpen(!isOpen)}
        className="p-4 sm:p-5 flex items-center justify-between cursor-pointer hover:bg-rose-50/40 dark:hover:bg-slate-800/40 transition select-none"
      >
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 shrink-0">
            <UtensilsCrossed className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                🍽️ Compensador Amable de Comilonas (Para Jaqui)
              </h3>
              {currentCompensation?.isActive && (
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800">
                  Protocolo Activo Hoy
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Si el domingo comiste mucho o vas a comer pesado: cero culpas, cero dietas de hambre. Ajustamos la fisiología con amor.
            </p>
          </div>
        </div>

        <button 
          className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition"
          aria-label="Expandir o colapsar compensador"
        >
          <ChevronRight className={`w-5 h-5 transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`} />
        </button>
      </div>

      {/* Expanded Content */}
      {isOpen && (
        <div className="px-4 sm:px-6 pb-5 pt-1 space-y-4 border-t border-rose-100/70 dark:border-slate-800">
          {/* Mode Switch Tabs */}
          <TabBar
            accent="rose"
            activeId={mode}
            onChange={(nextMode) => {
              setMode(nextMode);
              setTiming(
                nextMode === 'post'
                  ? 'Comí de más el domingo o ayer'
                  : 'Este domingo / Hoy en fiesta familiar'
              );
            }}
            items={[
              {
                id: 'post',
                label: 'Comí de más (domingo/ayer/hoy)',
                shortLabel: 'Comí de más',
                icon: <span>🌿</span>,
              },
              {
                id: 'pre',
                label: 'Voy a comer pesado hoy o domingo',
                shortLabel: 'Comeré pesado',
                icon: <span>🌟</span>,
              },
            ]}
          />

          {/* Emotional Validation Callout */}
          <div className="p-3 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/40 text-xs text-rose-950 dark:text-rose-200 flex items-start gap-2.5">
            <Heart className="w-4 h-4 text-rose-500 shrink-0 mt-0.5 fill-rose-500" />
            <div className="leading-relaxed">
              {mode === 'post' ? (
                <span>
                  <strong>Cero culpa:</strong> Una comida pesada no borra tu progreso ni se convierte en grasa de la noche a la mañana. Hoy solo ayudamos a tu cuerpo a desinflamarse rápido, sin saltarte comidas.
                </span>
              ) : (
                <span>
                  <strong>Disfruta tranquila:</strong> Con estos 3 pasos sencillos antes y después de comer, evitas pesadez y picos bruscos de glucosa sin restringirte.
                </span>
              )}
            </div>
          </div>

          {/* Foods Selector */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <span>{mode === 'post' ? '¿Qué comiste?' : '¿Qué planeas comer?'}</span>
              <span className="text-[11px] font-normal text-slate-500">(Opcional · toca lo que aplique)</span>
            </label>

            <div className="flex flex-wrap gap-1.5">
              {COMMON_FEAST_FOODS.map((item) => {
                const isSelected = selectedFoods.includes(item.label);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleFood(item.label)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium transition flex items-center gap-1.5 cursor-pointer active:scale-95 ${
                      isSelected
                        ? 'bg-rose-600 text-white font-bold shadow-xs'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-rose-300'
                    }`}
                  >
                    <span>{item.icon}</span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Custom food add */}
            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={customFoodInput}
                onChange={(e) => setCustomFoodInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddCustomFood())}
                placeholder="¿Otro platillo? Ej. birria, pozole, crepas..."
                className="flex-1 px-3 py-2 rounded-xl text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-rose-400"
              />
              <button
                type="button"
                onClick={handleAddCustomFood}
                disabled={!customFoodInput.trim()}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 transition cursor-pointer"
              >
                Añadir
              </button>
            </div>
          </div>

          {/* PROTOCOL BREAKDOWN - Escaneable en 4 pasos */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-800/70 border border-rose-100 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>
                {mode === 'post' ? 'Tu plan suave en 4 pasos' : '3 trucos antes de comer'}
              </span>
            </div>

            {mode === 'post' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/40 text-purple-950 dark:text-purple-200 flex items-start gap-2">
                  <Footprints className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block">1. Camina 15 min</strong>
                    <span className="text-[11px] opacity-90">Tus músculos absorben la glucosa extra sin esfuerzo.</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-900/40 text-sky-950 dark:text-sky-200 flex items-start gap-2">
                  <Droplet className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block">2. Toma 2.5L con limón</strong>
                    <span className="text-[11px] opacity-90">Ayuda a soltar el sodio y agua retenida.</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 text-emerald-950 dark:text-emerald-200 flex items-start gap-2">
                  <Salad className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block">3. Siguiente comida ligera</strong>
                    <span className="text-[11px] opacity-90">No te saltes comidas: elige huevo, pollo y verdura.</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/40 text-amber-950 dark:text-amber-200 flex items-start gap-2">
                  <Smile className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block">4. Té digestivo</strong>
                    <span className="text-[11px] opacity-90">Manzanilla, jengibre o menta para desinflamar.</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 text-emerald-950 dark:text-emerald-200 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block">1. No llegues en ayunas</strong>
                    <span className="text-[11px] opacity-90">Desayuna algo con proteína para llegar tranquila.</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-900/40 text-sky-950 dark:text-sky-200 flex items-start gap-2">
                  <Droplet className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block">2. Fibra 15 min antes</strong>
                    <span className="text-[11px] opacity-90">Pepino, ensalada o agua con chía amortiguan la glucosa.</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/40 text-purple-950 dark:text-purple-200 flex items-start gap-2">
                  <Footprints className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block">3. Camina 10 min al cerrar</strong>
                    <span className="text-[11px] opacity-90">Un paseo corto evita el bajón de sueño después.</span>
                  </div>
                </div>
              </div>
            )}

            <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
              <strong>Dato real:</strong> Si ves +1 kg al día siguiente, es agua retenida por sodio y glucógeno; se va en ~48h.
            </p>
          </div>

          {/* Action Button & Active status */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
            {currentCompensation?.isActive ? (
              <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 font-bold">
                <Check className="w-4 h-4 text-emerald-600" />
                <span>Ajuste activo hoy</span>
                <button
                  type="button"
                  onClick={() => {
                    onRemoveCompensation();
                    showSnackbar({ message: 'Ajuste retirado de hoy', type: 'info' });
                  }}
                  className="ml-2 text-slate-400 hover:text-rose-500 underline text-[11px] font-normal transition cursor-pointer"
                >
                  Quitar
                </button>
              </div>
            ) : (
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Sube tu meta de agua a 2.5L y añade la caminata de 15 min.
              </div>
            )}

            <button
              type="button"
              onClick={handleApply}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 active:scale-95 text-white shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
            >
              {justApplied ? (
                <>
                  <Check className="w-4 h-4 text-white" />
                  <span>¡Ajuste activado!</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-white" />
                  <span>Activar ajuste de hoy</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
