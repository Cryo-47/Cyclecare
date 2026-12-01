import React, { useState } from 'react';
import { 
  Sparkles, 
  Clock, 
  Flame, 
  Heart, 
  Moon, 
  Salad, 
  CheckCircle2, 
  ShieldCheck, 
  Zap, 
  ChevronRight, 
  Smile, 
  Sun,
  Eye,
  TrendingUp,
  Award
} from 'lucide-react';

interface BenefitItem {
  id: string;
  category: 'sleep' | 'diet' | 'both';
  icon: string;
  title: string;
  feltExperience: string; // Lo que Jaqui siente por fuera
  biologicalMechanism: string; // Lo que pasa en sus células y hormonas
  tag: string;
}

interface HorizonData {
  id: '24h' | '3d' | '7d' | 'cycle';
  label: string;
  shortLabel: string;
  icon: string;
  badge: string;
  highlightText: string;
  benefits: BenefitItem[];
}

const HORIZONS: HorizonData[] = [
  {
    id: '24h',
    label: 'En 24 Horas',
    shortLabel: '24 Horas',
    icon: '⚡',
    badge: 'Impacto Inmediato',
    highlightText: 'Tu cuerpo responde desde la primera noche y la primera comida balanceada:',
    benefits: [
      {
        id: 'b24_slump',
        category: 'both',
        icon: '⚡',
        title: 'Adiós al temido bajón de las 4 PM',
        feltExperience: 'No te dará esa somnolencia pesada ni esa urgencia desesperada por comer galletas o refresco a media tarde.',
        biologicalMechanism: 'Al evitar picos de glucosa y dormir >7h, la hormona grelina (del hambre voraz) se estabiliza y tu cerebro no entra en pánico de energía.',
        tag: 'Energía & Mente'
      },
      {
        id: 'b24_morning',
        category: 'sleep',
        icon: '☀️',
        title: 'Despertar sin sensación de estar "atropellada"',
        feltExperience: 'Te levantas con la cabeza despejada, sin pesadez en los ojos ni ganas de quedarte pegada a la cama.',
        biologicalMechanism: 'Al soltar pantallas 45 min antes, tu cerebro completa fases de sueño profundo N3 donde el líquido cefalorraquídeo limpia toxinas neuronales.',
        tag: 'Sueño Reparador'
      },
      {
        id: 'b24_debloat',
        category: 'diet',
        icon: '💧',
        title: 'Menos hinchazón en párpados, manos y tobillos',
        feltExperience: 'Tus anillos no te aprietan y la cara no se ve inflamada en el espejo matutino.',
        biologicalMechanism: 'Al no tomar refrescos azucarados ni condimentos excesivos de noche, tus riñones excretan el exceso de sodio y agua retenida.',
        tag: 'Desinflamación'
      }
    ]
  },
  {
    id: '3d',
    label: 'En 3 Días',
    shortLabel: '3 Días',
    icon: '🪞',
    badge: 'Piel & Vientre Plano',
    highlightText: 'En solo 72 horas tu sistema digestivo e insulínico experimentan un alivio enorme:',
    benefits: [
      {
        id: 'b3d_skin',
        category: 'both',
        icon: '✨',
        title: 'Piel más limpia, luminosa y con menos grasa',
        feltExperience: 'Menos brotes inflamados en la barbilla y mandíbula, y un cutis con brillo sano y fresco.',
        biologicalMechanism: 'La insulina alta estimula las glándulas sebáceas a producir sebo denso. Al bajar la glucosa en 72h, la inflamación cutánea se apaga.',
        tag: 'Piel & Belleza'
      },
      {
        id: 'b3d_belly',
        category: 'diet',
        icon: '🥑',
        title: 'Vientre visiblemente deshinchado y digestión ligera',
        feltExperience: 'Tu ropa te queda más cómoda, desaparecen los retortijones molestos y no sientes la pancita inflamada como globo.',
        biologicalMechanism: 'La microbiota intestinal se calma al recibir fibra y agua en vez de azúcares líquidos irritantes; disminuye el gas fermentativo.',
        tag: 'Digestión Feliz'
      },
      {
        id: 'b3d_mood',
        category: 'both',
        icon: '💖',
        title: 'Humor estable: sin ganas repentinas de llorar',
        feltExperience: 'Paciencia tranquila, sensación de paz mental y sin desbordes de tristeza sin explicación.',
        biologicalMechanism: 'El cortisol (estrés) y la progesterona ya no compiten por los mismos receptores; tu sistema límbico recupera equilibrio neuroquímico.',
        tag: 'Emociones & Calma'
      }
    ]
  },
  {
    id: '7d',
    label: 'En 7 Días',
    shortLabel: '7 Días (1 Semana)',
    icon: '🌸',
    badge: 'Reset Hormonal',
    highlightText: 'Una semana completa de autocuidado cambia tu perfil hormonal por dentro:',
    benefits: [
      {
        id: 'b7d_androgens',
        category: 'diet',
        icon: '🪒',
        title: 'Freno a la testosterona y al vellito/bozo en el bigote',
        feltExperience: 'El vellito facial no se engrosa ni se oscurece y notas que tu cabello se cae muchísimo menos al cepillarte.',
        biologicalMechanism: 'Tus ovarios dejan de recibir la señal de alarma de la insulina alta, reduciendo drásticamente la síntesis de testosterona libre.',
        tag: 'Hormonas & SOP'
      },
      {
        id: 'b7d_bellyfat',
        category: 'both',
        icon: '🎯',
        title: 'Tu cuerpo quema grasa en vez de almacenarla en la pancita',
        feltExperience: 'Sensación de ligereza real en el bajo vientre; la grasa visceral inflamatoria comienza a movilizarse.',
        biologicalMechanism: 'Tus células aumentan la sensibilidad insulínica; el páncreas produce menos insulina basal, permitiendo la lipólisis activa.',
        tag: 'Metabolismo Activo'
      },
      {
        id: 'b7d_deep_sleep',
        category: 'sleep',
        icon: '😴',
        title: 'Despertares nocturnos en cero y sueño continuo',
        feltExperience: 'Duermes toda la noche de corrido y te despiertas con batería al 100% sin depender de café.',
        biologicalMechanism: 'El ritmo circadiano y la melatonina nocturna se sincronizan con tu reloj biológico central (núcleo supraquiasmático).',
        tag: 'Descanso Profundo'
      }
    ]
  },
  {
    id: 'cycle',
    label: 'En tu Próximo Ciclo (30 Días)',
    shortLabel: 'Próximo Ciclo',
    icon: '🩸',
    badge: 'Victoria Menstrual',
    highlightText: 'Tu recompensa más grande: vivir tu periodo menstrual con dignidad, calma y sin sufrimiento:',
    benefits: [
      {
        id: 'bcyc_cramps',
        category: 'both',
        icon: '🌸',
        title: 'Cólicos menstruales entre 50% y 70% más suaves',
        feltExperience: 'Podrás continuar con tu día normal sin estar doblada del dolor en la cama con bolsas de agua caliente.',
        biologicalMechanism: 'Al retirar el exceso de azúcares y grasas trans, el endometrio produce hasta un 70% menos de prostaglandinas PGF2α (las causantes del cólico agudo).',
        tag: 'Menstruación sin Dolor'
      },
      {
        id: 'bcyc_timing',
        category: 'both',
        icon: '📅',
        title: 'Ciclo puntual y predecible (sin retrasos angustiantes)',
        feltExperience: 'Tu periodo llega cuando debe llegar, sin retrasos de 35, 45 o 60 días que te llenen de incertidumbre y angustia.',
        biologicalMechanism: 'La maduración del folículo ovárico ocurre a tiempo porque el pico de insulina ya no bloquea la ovulación natural.',
        tag: 'Regularidad Ovárica'
      },
      {
        id: 'bcyc_pms',
        category: 'both',
        icon: '🌿',
        title: 'Fase premestrual (SPM) en total serenidad',
        feltExperience: 'Cero dolor en los senos, cero retención extrema de líquidos y adiós a la irritabilidad con tus seres queridos.',
        biologicalMechanism: 'El cuerpo produce progesterona natural de óptima calidad tras una ovulación saludable, blindando tu sistema nervioso.',
        tag: 'Paz Premenstrual'
      }
    ]
  }
];

export const ShortTermMotivationCard: React.FC = () => {
  const [selectedHorizon, setSelectedHorizon] = useState<'24h' | '3d' | '7d' | 'cycle'>('24h');
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'sleep' | 'diet'>('all');
  const [checkedGoals, setCheckedGoals] = useState<string[]>([]);
  const [showLoveMessage, setShowLoveMessage] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const currentHorizonData = HORIZONS.find((h) => h.id === selectedHorizon) || HORIZONS[0];

  const filteredBenefits = currentHorizonData.benefits.filter((b) => {
    if (selectedCategory === 'all') return true;
    if (selectedCategory === 'sleep') return b.category === 'sleep' || b.category === 'both';
    if (selectedCategory === 'diet') return b.category === 'diet' || b.category === 'both';
    return true;
  });

  const toggleGoal = (id: string) => {
    if (checkedGoals.includes(id)) {
      setCheckedGoals(checkedGoals.filter((g) => g !== id));
    } else {
      setCheckedGoals([...checkedGoals, id]);
      setShowLoveMessage(true);
      setTimeout(() => setShowLoveMessage(false), 4500);
    }
  };

  return (
    <div className="rounded-3xl border border-rose-200/90 dark:border-slate-800 bg-gradient-to-br from-rose-50/60 via-purple-50/40 to-amber-50/40 dark:from-slate-900 dark:via-slate-900/90 dark:to-slate-900 shadow-sm overflow-hidden transition-all">
      {/* Header Banner */}
      <div 
        onClick={() => setIsExpanded(!isExpanded)}
        className="p-4 sm:p-5 flex items-center justify-between cursor-pointer hover:bg-rose-50/50 dark:hover:bg-slate-800/40 transition select-none"
      >
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-2xl bg-gradient-to-br from-rose-500 to-purple-600 text-white shadow-xs shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                ✨ ¿Por qué vale la pena cuidarte hoy? (Beneficios a Corto Plazo)
              </h3>
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200 border border-rose-200 dark:border-rose-900/80">
                Para Jaqui
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              No esperes meses: descubre lo que tu cuerpo, tu piel, tu pancita y tus hormonas ganan en 24h, 3 días y 7 días.
            </p>
          </div>
        </div>

        <button
          className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition"
          aria-label="Expandir o colapsar motivación"
        >
          <ChevronRight className={`w-5 h-5 transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`} />
        </button>
      </div>

      {/* Expanded Interactive Body */}
      {isExpanded && (
        <div className="px-4 sm:px-6 pb-5 pt-1 space-y-4 border-t border-rose-100/70 dark:border-slate-800">
          {/* Horizon Selector Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-2xl bg-slate-100/80 dark:bg-slate-800/80">
            {HORIZONS.map((h) => {
              const isSelected = selectedHorizon === h.id;
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setSelectedHorizon(h.id)}
                  className={`py-2 px-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 text-center ${
                    isSelected
                      ? 'bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 shadow-xs scale-[1.02]'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <span className="text-sm">{h.icon}</span>
                  <span className="leading-tight break-words">{h.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Filter by Focus (All, Sleep, Diet) */}
          <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Filtrar por hábito:
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-2.5 py-1 rounded-lg font-semibold transition text-[11px] ${
                  selectedCategory === 'all'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                }`}
              >
                🌟 Todo
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('sleep')}
                className={`px-2.5 py-1 rounded-lg font-semibold transition text-[11px] flex items-center gap-1 ${
                  selectedCategory === 'sleep'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                }`}
              >
                <Moon className="w-3 h-3" />
                <span>Sueño</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('diet')}
                className={`px-2.5 py-1 rounded-lg font-semibold transition text-[11px] flex items-center gap-1 ${
                  selectedCategory === 'diet'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                }`}
              >
                <Salad className="w-3 h-3" />
                <span>Alimentación</span>
              </button>
            </div>
          </div>

          {/* Current Horizon Banner */}
          <div className="p-3.5 rounded-2xl bg-white/90 dark:bg-slate-800/90 border border-rose-100 dark:border-slate-700 flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base">{currentHorizonData.icon}</span>
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {currentHorizonData.label} — {currentHorizonData.badge}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                {currentHorizonData.highlightText}
              </p>
            </div>
            <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 shrink-0">
              {filteredBenefits.length} beneficios
            </span>
          </div>

          {/* Benefit Cards Grid */}
          <div className="space-y-3">
            {filteredBenefits.map((b) => {
              const isChecked = checkedGoals.includes(b.id);
              return (
                <div
                  key={b.id}
                  className={`p-3.5 sm:p-4 rounded-2xl border transition-all space-y-2.5 ${
                    isChecked
                      ? 'bg-white dark:bg-slate-800/90 border-rose-300 dark:border-rose-900/80 shadow-xs'
                      : 'bg-white/80 dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-800 hover:border-rose-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <span className="text-xl p-2 rounded-xl bg-slate-50 dark:bg-slate-800 shrink-0">
                        {b.icon}
                      </span>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                            {b.title}
                          </h4>
                          <span className="text-[10px] font-semibold px-2 py-0.2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                            {b.tag}
                          </span>
                        </div>
                        <p className="text-xs text-rose-700 dark:text-rose-300 font-medium mt-1 leading-snug">
                          💖 <b>Lo que tú sientes:</b> {b.feltExperience}
                        </p>
                      </div>
                    </div>

                    {/* Checkbox button: "Esto es lo que más deseo notar" */}
                    <button
                      type="button"
                      onClick={() => toggleGoal(b.id)}
                      className={`p-2 rounded-xl border transition shrink-0 flex items-center gap-1.5 text-xs font-semibold ${
                        isChecked
                          ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 hover:border-rose-300'
                      }`}
                      title="Marcar como tu meta favorita"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span className="hidden sm:inline text-[11px]">
                        {isChecked ? '¡Meta Elegida!' : 'Quiero esto'}
                      </span>
                    </button>
                  </div>

                  {/* Biological science dropdown/box */}
                  <div className="p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed flex items-start gap-2">
                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        🔬 ¿Por qué ocurre en tus células?{' '}
                      </span>
                      <span>{b.biologicalMechanism}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Loving encouragement toast when a goal is selected */}
          {showLoveMessage && (
            <div className="p-3 rounded-2xl bg-gradient-to-r from-rose-500 to-pink-500 text-white text-xs font-medium flex items-center gap-2 shadow-md animate-in fade-in slide-in-from-top-1">
              <Heart className="w-4 h-4 fill-white shrink-0 animate-bounce" />
              <span>
                ¡Esa meta es hermosa para ti, mi niña! Tu cuerpo se regenera rapidísimo. Con solo 3 días constantes tu insulina y ovarios ya descansan. ¡Estoy contigo!
              </span>
            </div>
          )}

          {/* Footer note */}
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400 text-[11px]">
              <TrendingUp className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>
                Has marcado <b>{checkedGoals.length}</b> motivos favoritos. ¡Cada noche que duermes bien y cada comida sin azúcar líquida los estás construyendo!
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
