import React, { useEffect, useMemo, useState } from 'react';
import { UserProfile } from '../../types';
import { AiPreferencesService } from '../../services/aiPreferencesService';
import {
  User,
  Database,
  Download,
  Upload,
  FileSpreadsheet,
  RotateCcw,
  Utensils,
  Plus,
  X,
  Sparkles,
  Brain,
  RefreshCw,
  Loader2,
  CheckCircle2,
  ChevronDown,
  ShieldCheck,
} from 'lucide-react';
import { DatePicker } from '../ui/DatePicker';
import { Stepper } from '../ui/Stepper';
import { AutocompleteInput } from '../ui/AutocompleteInput';
import { TabBar } from '../ui/TabBar';
import { useSnackbar } from '../ui/SnackbarContext';
import { getLocalDateString } from '../../utils/dateUtils';

interface SettingsViewProps {
  profile: UserProfile;
  onUpdateProfile: (updates: Partial<UserProfile>) => void;
  onExportJSON: () => string;
  onImportJSON: (jsonStr: string) => boolean;
  onExportCSV: () => string;
  onResetData: () => void;
}

type SettingsTab = 'profile' | 'tastes' | 'backup';

const DEFAULT_DISLIKED_SUGGESTIONS = [
  'Hígado', 'Cilantro', 'Pescado crudo', 'Brócoli hervido',
  'Cebolla cruda', 'Mariscos', 'Lentejas', 'Berenjena', 'Champiñones',
];

const DEFAULT_FAVORITE_MEAL_SUGGESTIONS = [
  'Bowl de pollo con quinoa y aguacate',
  'Tacos con vegetales salteados',
  'Pasta integral con salmón',
  'Ensalada César con pechuga',
  'Huevos revueltos con tostada de masa madre',
  'Arroz integral con ternera y verduras',
];

const DEFAULT_SWEET_SUGGESTIONS = [
  'Chocolate oscuro 70%',
  'Helado artesanal',
  'Galletas de avena y canela',
  'Alfajor de maicena',
  'Cheesecake de frutos rojos',
  'Brownie con nueces',
];

const DEFAULT_CRAVING_SUGGESTIONS = [
  'Papas con limón y salsa',
  'Cheetos / Sabritas',
  'Duraznos con crema',
  'Palomitas de maíz',
  'Gomitas con chamoy',
  'Galletas de canela',
  'Nieve de frutas',
];

const PHASE_TITLES: Record<'menstrual' | 'follicular' | 'ovulatory' | 'luteal', string> = {
  menstrual: 'Menstrual (Días 1–5)',
  follicular: 'Folicular (Días 6–13)',
  ovulatory: 'Ovulatoria (Días 14–17)',
  luteal: 'Lútea (Días 18–28)',
};

export const SettingsView: React.FC<SettingsViewProps> = ({
  profile,
  onUpdateProfile,
  onExportJSON,
  onImportJSON,
  onExportCSV,
  onResetData,
}) => {
  const { showSnackbar } = useSnackbar();
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');

  const [name, setName] = useState(profile.name || 'Jaqueline');
  const [age, setAge] = useState(profile.age || 23);
  const [birthDate, setBirthDate] = useState(profile.birthDate || '2003-01-07');
  const [heightCm, setHeightCm] = useState(profile.heightCm || 165);
  const [currentWeightKg, setCurrentWeightKg] = useState(profile.currentWeightKg || 60);
  const [targetWeightKg, setTargetWeightKg] = useState(profile.targetWeightKg || 58);
  const [avgCycleLength, setAvgCycleLength] = useState(profile.averageCycleLength || 28);
  const [avgPeriodLength, setAvgPeriodLength] = useState(profile.averagePeriodLength || 5);

  // Preferencias alimentarias
  const [dislikedFoods, setDislikedFoods] = useState<string[]>(
    profile.dislikedFoods || ['Hígado', 'Cilantro', 'Pescado crudo']
  );
  const [favoriteMeals, setFavoriteMeals] = useState<string[]>(
    profile.favoriteMeals || [
      'Bowl de pollo con quinoa y aguacate',
      'Tacos con vegetales salteados',
      'Pasta integral con salmón',
    ]
  );
  const [favoriteSweets, setFavoriteSweets] = useState<string[]>(
    profile.favoriteSweets || ['Chocolate oscuro 70%', 'Helado artesanal', 'Galletas de avena y canela']
  );
  const [favoriteCravings, setFavoriteCravings] = useState<string[]>(
    profile.favoriteCravings || ['Papas con limón y salsa', 'Cheetos', 'Duraznos con crema']
  );

  // Inputs para agregar nuevos gustos
  const [newDisliked, setNewDisliked] = useState('');
  const [newFavoriteMeal, setNewFavoriteMeal] = useState('');
  const [newSweet, setNewSweet] = useState('');
  const [newCraving, setNewCraving] = useState('');

  // Análisis de IA y estados UI
  const [isAnalyzingAi, setIsAnalyzingAi] = useState(false);
  const [aiAnalysisMessage, setAiAnalysisMessage] = useState<string | null>(null);
  const [showPhaseBreakdown, setShowPhaseBreakdown] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [confirmResetAi, setConfirmResetAi] = useState(false);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  useEffect(() => {
    setName(profile.name || 'Jaqueline');
    setAge(profile.age || 23);
    setBirthDate(profile.birthDate || '2003-01-07');
    setHeightCm(profile.heightCm || 165);
    setCurrentWeightKg(profile.currentWeightKg || 60);
    setTargetWeightKg(profile.targetWeightKg || 58);
    setAvgCycleLength(profile.averageCycleLength || 28);
    setAvgPeriodLength(profile.averagePeriodLength || 5);
    setDislikedFoods(profile.dislikedFoods || ['Hígado', 'Cilantro', 'Pescado crudo']);
    setFavoriteMeals(
      profile.favoriteMeals || [
        'Bowl de pollo con quinoa y aguacate',
        'Tacos con vegetales salteados',
        'Pasta integral con salmón',
      ]
    );
    setFavoriteSweets(
      profile.favoriteSweets || ['Chocolate oscuro 70%', 'Helado artesanal', 'Galletas de avena y canela']
    );
    setFavoriteCravings(
      profile.favoriteCravings || ['Papas con limón y salsa', 'Cheetos', 'Duraznos con crema']
    );
  }, [profile]);

  const bmi = heightCm > 0
    ? (currentWeightKg / Math.pow(heightCm / 100, 2)).toFixed(1)
    : '22.0';

  const birthdayCaption = useMemo(() => {
    if (!birthDate) return null;
    const parsed = new Date(`${birthDate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return null;
    const formattedDate = parsed.toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'long',
    });
    const nextAge = Number(age) + 1;
    return `Cumpleaños: ${formattedDate} · ${age} años (próximo: ${nextAge})`;
  }, [birthDate, age]);

  const handleTabChange = (nextTab: SettingsTab) => {
    setActiveTab(nextTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddDisliked = (foodName?: string) => {
    const val = (foodName || newDisliked).trim();
    if (val && !dislikedFoods.includes(val)) {
      setDislikedFoods((prev) => [...prev, val]);
      if (!foodName) setNewDisliked('');
    }
  };

  const handleRemoveDisliked = (item: string) => {
    setDislikedFoods((prev) => prev.filter((f) => f !== item));
  };

  const handleAddFavoriteMeal = (mealName?: string) => {
    const val = (mealName || newFavoriteMeal).trim();
    if (val && !favoriteMeals.includes(val)) {
      setFavoriteMeals((prev) => [...prev, val]);
      if (!mealName) setNewFavoriteMeal('');
    }
  };

  const handleRemoveFavoriteMeal = (item: string) => {
    setFavoriteMeals((prev) => prev.filter((m) => m !== item));
  };

  const handleAddSweet = (sweetName?: string) => {
    const val = (sweetName || newSweet).trim();
    if (val && !favoriteSweets.includes(val)) {
      setFavoriteSweets((prev) => [...prev, val]);
      if (!sweetName) setNewSweet('');
    }
  };

  const handleRemoveSweet = (item: string) => {
    setFavoriteSweets((prev) => prev.filter((s) => s !== item));
  };

  const handleAddCraving = (cravingName?: string) => {
    const val = (cravingName || newCraving).trim();
    if (val && !favoriteCravings.includes(val)) {
      setFavoriteCravings((prev) => [...prev, val]);
      if (!cravingName) setNewCraving('');
    }
  };

  const handleRemoveCraving = (item: string) => {
    setFavoriteCravings((prev) => prev.filter((c) => c !== item));
  };

  const handleSaveProfile = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    onUpdateProfile({
      name,
      age: Number(age),
      birthDate,
      heightCm: Number(heightCm),
      currentWeightKg: Number(currentWeightKg),
      targetWeightKg: targetWeightKg ? Number(targetWeightKg) : undefined,
      averageCycleLength: Number(avgCycleLength),
      averagePeriodLength: Number(avgPeriodLength),
      dislikedFoods,
      favoriteMeals,
      favoriteSweets,
      favoriteCravings,
    });
    setSavedSuccess(true);
    showSnackbar({
      message: 'Cambios guardados en tu perfil',
      type: 'success',
    });
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  const handleAnalyzeAiPreferences = async () => {
    setIsAnalyzingAi(true);
    setAiAnalysisMessage(null);
    try {
      const currentProfileToAnalyze: UserProfile = {
        ...profile,
        name,
        age: Number(age),
        birthDate,
        heightCm: Number(heightCm),
        currentWeightKg: Number(currentWeightKg),
        targetWeightKg: targetWeightKg ? Number(targetWeightKg) : undefined,
        averageCycleLength: Number(avgCycleLength),
        averagePeriodLength: Number(avgPeriodLength),
        dislikedFoods,
        favoriteMeals,
        favoriteSweets,
        favoriteCravings,
      };

      const result = await AiPreferencesService.analyzePreferences(currentProfileToAnalyze);
      onUpdateProfile({
        dislikedFoods,
        favoriteMeals,
        favoriteSweets,
        favoriteCravings,
        aiPreferencesAnalysis: result,
      });
      setAiAnalysisMessage('Listo: tus gustos ya adaptan los consejos y menús de toda la app.');
      showSnackbar({
        message: 'Personalización guardada',
        type: 'success',
      });
      setTimeout(() => setAiAnalysisMessage(null), 6000);
    } catch (err) {
      console.error('Error analyzing preferences:', err);
      setAiAnalysisMessage('Ajustado localmente con tus gustos actuales.');
      showSnackbar({
        message: 'Ajuste local completado',
        type: 'info',
      });
      setTimeout(() => setAiAnalysisMessage(null), 4500);
    } finally {
      setIsAnalyzingAi(false);
    }
  };

  const handleResetAiAnalysis = () => {
    onUpdateProfile({
      aiPreferencesAnalysis: undefined,
    });
    setConfirmResetAi(false);
    setAiAnalysisMessage('Personalización IA restablecida al modo estándar.');
    showSnackbar({
      message: 'Personalización reiniciada',
      type: 'info',
    });
    setTimeout(() => setAiAnalysisMessage(null), 4000);
  };

  const handleDownloadJSON = () => {
    const jsonStr = onExportJSON();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `CycleCare_Backup_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadCSV = () => {
    const csvStr = onExportCSV();
    const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `CycleCare_Reporte_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const ok = onImportJSON(content);
      if (ok) {
        setImportStatus('Copia de seguridad restaurada con éxito.');
        showSnackbar({ message: 'Copia de seguridad restaurada', type: 'success' });
      } else {
        setImportStatus('Archivo de respaldo no válido.');
        showSnackbar({ message: 'Archivo no válido', type: 'error' });
      }
      setTimeout(() => setImportStatus(null), 4000);
    };
    reader.readAsText(file);
  };

  const totalTastesCount =
    dislikedFoods.length + favoriteMeals.length + favoriteSweets.length + favoriteCravings.length;

  return (
    <div className="space-y-5">
      {/* Encabezado limpio + Navegación por contexto */}
      <div className="glass-card rounded-3xl border border-rose-100/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-serif-title text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-tight break-words">
              Espacio de {name || 'Jaqueline'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {age} años · IMC {bmi} · Ciclo base {avgCycleLength}d
            </p>
          </div>
          {profile.aiPreferencesAnalysis && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Gustos sincronizados
            </span>
          )}
        </div>

        <TabBar<SettingsTab>
          accent="rose"
          activeId={activeTab}
          onChange={handleTabChange}
          items={[
            { id: 'profile', label: 'Mi Perfil', icon: <User className="w-3.5 h-3.5" /> },
            {
              id: 'tastes',
              label: 'Gustos e IA',
              shortLabel: 'Gustos',
              icon: <Utensils className="w-3.5 h-3.5" />,
              badge: totalTastesCount,
            },
            { id: 'backup', label: 'Respaldo', icon: <Database className="w-3.5 h-3.5" /> },
          ]}
        />
      </div>

      {/* =================================================================== */}
      {/* TAB 1: MI PERFIL Y MEDIDAS                                          */}
      {/* =================================================================== */}
      {activeTab === 'profile' && (
        <div className="rounded-3xl glass-card border border-rose-100/80 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-4 animate-in fade-in">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-serif-title text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Datos personales y ciclo base
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ajustan tus predicciones y cálculo de metabolismo.
              </p>
            </div>
            <div className="text-right shrink-0">
              <span className="text-[10px] font-bold text-slate-400 block uppercase">IMC actual</span>
              <span className="text-lg font-bold text-rose-600 dark:text-rose-400 tabular-nums">{bmi}</span>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Nombre o apodo
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 min-h-[42px]"
                />
              </div>

              <DatePicker
                label="Fecha de nacimiento"
                value={birthDate}
                maxDate={getLocalDateString()}
                showQuickChips={false}
                onChange={(val) => {
                  setBirthDate(val);
                  if (val) {
                    const b = new Date(`${val}T00:00:00`);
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
                min={12}
                max={65}
                unit="años"
                accent="rose"
              />

              <Stepper
                label="Altura"
                size="sm"
                value={heightCm}
                onChange={setHeightCm}
                min={100}
                max={220}
                unit="cm"
                accent="rose"
              />
            </div>

            {birthdayCaption && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                🎂 {birthdayCaption}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <Stepper
                label="Peso actual"
                size="sm"
                value={currentWeightKg}
                onChange={setCurrentWeightKg}
                min={35}
                max={160}
                step={0.5}
                precision={1}
                unit="kg"
                accent="rose"
              />

              <Stepper
                label="Peso meta (opcional)"
                size="sm"
                value={targetWeightKg}
                onChange={setTargetWeightKg}
                min={35}
                max={160}
                step={0.5}
                precision={1}
                unit="kg"
                accent="emerald"
              />

              <Stepper
                label="Duración ciclo habitual"
                size="sm"
                value={avgCycleLength}
                onChange={setAvgCycleLength}
                min={20}
                max={60}
                unit="días"
                accent="rose"
              />

              <Stepper
                label="Días de sangrado"
                size="sm"
                value={avgPeriodLength}
                onChange={setAvgPeriodLength}
                min={2}
                max={12}
                unit="días"
                accent="rose"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-rose-50 dark:border-slate-800">
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                {savedSuccess ? '✓ Perfil actualizado' : ''}
              </span>
              <button
                type="submit"
                className="min-h-[42px] px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-semibold text-xs sm:text-sm transition shadow-sm cursor-pointer whitespace-nowrap"
              >
                Guardar cambios
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: GUSTOS, COMIDAS & PERSONALIZACIÓN CON IA                     */}
      {/* =================================================================== */}
      {activeTab === 'tastes' && (
        <div className="space-y-5 animate-in fade-in">
          <div className="rounded-3xl glass-card border border-rose-100/80 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-5">
            <div>
              <h3 className="font-serif-title text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Tus gustos reales (sin dietas rígidas)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Cuéntale a la app qué amas comer y qué prefieres evitar para adaptar tus sugerencias diarias.
              </p>
            </div>

            {/* Grid 2x2 equilibrado */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* A: No me gusta */}
              <div className="p-4 rounded-2xl bg-rose-50/45 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/50 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span>🚫</span>
                    <span>Prefiero evitar</span>
                  </h4>
                  <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                    {dislikedFoods.length}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Nunca aparecerán en tus menús o ideas.
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {dislikedFoods.map((item) => (
                    <span
                      key={item}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs font-semibold"
                    >
                      <span>{item}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveDisliked(item)}
                        className="hover:text-rose-500 rounded-full p-0.5 transition cursor-pointer"
                        title="Quitar"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                  {dislikedFoods.length === 0 && (
                    <span className="text-xs text-slate-400 italic">Sin exclusiones.</span>
                  )}
                </div>

                <div className="flex gap-2">
                  <AutocompleteInput
                    className="flex-1 min-w-0"
                    placeholder="Ej. Hígado, cilantro..."
                    value={newDisliked}
                    onChange={setNewDisliked}
                    onSubmitEnter={() => handleAddDisliked()}
                    onSelectOption={(opt) => {
                      handleAddDisliked(opt.value || opt.label);
                      setNewDisliked('');
                    }}
                    options={DEFAULT_DISLIKED_SUGGESTIONS.filter((s) => !dislikedFoods.includes(s))}
                  />
                  <button
                    type="button"
                    onClick={() => handleAddDisliked()}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1 transition cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Añadir</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {DEFAULT_DISLIKED_SUGGESTIONS.filter((s) => !dislikedFoods.includes(s))
                    .slice(0, 4)
                    .map((sugg) => (
                      <button
                        key={sugg}
                        type="button"
                        onClick={() => handleAddDisliked(sugg)}
                        className="px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-[11px] text-slate-600 dark:text-slate-300 hover:border-rose-300 hover:text-rose-600 transition cursor-pointer"
                      >
                        + {sugg}
                      </button>
                    ))}
                </div>
              </div>

              {/* B: Comidas Favoritas */}
              <div className="p-4 rounded-2xl bg-emerald-50/45 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/50 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span>🥗</span>
                    <span>Comidas favoritas</span>
                  </h4>
                  <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                    {favoriteMeals.length}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Tus platos base para armar comidas fáciles y ricas.
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {favoriteMeals.map((item) => (
                    <span
                      key={item}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold"
                    >
                      <span>{item}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveFavoriteMeal(item)}
                        className="hover:text-emerald-600 rounded-full p-0.5 transition cursor-pointer"
                        title="Quitar"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>

                <div className="flex gap-2">
                  <AutocompleteInput
                    className="flex-1 min-w-0"
                    placeholder="Ej. Tacos, pasta con salmón..."
                    value={newFavoriteMeal}
                    onChange={setNewFavoriteMeal}
                    onSubmitEnter={() => handleAddFavoriteMeal()}
                    onSelectOption={(opt) => {
                      handleAddFavoriteMeal(opt.value || opt.label);
                      setNewFavoriteMeal('');
                    }}
                    options={DEFAULT_FAVORITE_MEAL_SUGGESTIONS.filter((s) => !favoriteMeals.includes(s))}
                  />
                  <button
                    type="button"
                    onClick={() => handleAddFavoriteMeal()}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 transition cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Añadir</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {DEFAULT_FAVORITE_MEAL_SUGGESTIONS.filter((s) => !favoriteMeals.includes(s))
                    .slice(0, 3)
                    .map((sugg) => (
                      <button
                        key={sugg}
                        type="button"
                        onClick={() => handleAddFavoriteMeal(sugg)}
                        className="px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-[11px] text-slate-600 dark:text-slate-300 hover:border-emerald-300 hover:text-emerald-700 transition cursor-pointer"
                      >
                        + {sugg}
                      </button>
                    ))}
                </div>
              </div>

              {/* C: Dulces y Postres */}
              <div className="p-4 rounded-2xl bg-amber-50/45 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/50 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span>🍫</span>
                    <span>Dulces y postres favoritos</span>
                  </h4>
                  <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                    {favoriteSweets.length}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Para incluirlos en el momento que mejor le cae a tu energía y sueño.
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {favoriteSweets.map((item) => (
                    <span
                      key={item}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs font-semibold"
                    >
                      <span>{item}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSweet(item)}
                        className="hover:text-amber-600 rounded-full p-0.5 transition cursor-pointer"
                        title="Quitar"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>

                <div className="flex gap-2">
                  <AutocompleteInput
                    className="flex-1 min-w-0"
                    placeholder="Ej. Helado, chocolate..."
                    value={newSweet}
                    onChange={setNewSweet}
                    onSubmitEnter={() => handleAddSweet()}
                    onSelectOption={(opt) => {
                      handleAddSweet(opt.value || opt.label);
                      setNewSweet('');
                    }}
                    options={DEFAULT_SWEET_SUGGESTIONS.filter((s) => !favoriteSweets.includes(s))}
                  />
                  <button
                    type="button"
                    onClick={() => handleAddSweet()}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1 transition cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Añadir</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {DEFAULT_SWEET_SUGGESTIONS.filter((s) => !favoriteSweets.includes(s))
                    .slice(0, 3)
                    .map((sugg) => (
                      <button
                        key={sugg}
                        type="button"
                        onClick={() => handleAddSweet(sugg)}
                        className="px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-[11px] text-slate-600 dark:text-slate-300 hover:border-amber-300 hover:text-amber-700 transition cursor-pointer"
                      >
                        + {sugg}
                      </button>
                    ))}
                </div>
              </div>

              {/* D: Antojos y Botanas */}
              <div className="p-4 rounded-2xl bg-orange-50/45 dark:bg-orange-950/20 border border-orange-100 dark:border-orange-900/50 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span>🍑</span>
                    <span>Antojos y botanas</span>
                  </h4>
                  <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                    {favoriteCravings.length}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Tus botanas reales para darte trucos prácticos sin prohibirlas.
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {favoriteCravings.map((item) => (
                    <span
                      key={item}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 border border-orange-200 dark:border-orange-800 text-orange-950 dark:text-orange-200 text-xs font-semibold"
                    >
                      <span>{item}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCraving(item)}
                        className="hover:text-orange-600 rounded-full p-0.5 transition cursor-pointer"
                        title="Quitar"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                  {favoriteCravings.length === 0 && (
                    <span className="text-xs text-slate-400 italic">Sin botanas registradas.</span>
                  )}
                </div>

                <div className="flex gap-2">
                  <AutocompleteInput
                    className="flex-1 min-w-0"
                    placeholder="Ej. Papas con limón, cheetos..."
                    value={newCraving}
                    onChange={setNewCraving}
                    onSubmitEnter={() => handleAddCraving()}
                    onSelectOption={(opt) => {
                      handleAddCraving(opt.value || opt.label);
                      setNewCraving('');
                    }}
                    options={DEFAULT_CRAVING_SUGGESTIONS.filter((s) => !favoriteCravings.includes(s))}
                  />
                  <button
                    type="button"
                    onClick={() => handleAddCraving()}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold flex items-center gap-1 transition cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Añadir</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {DEFAULT_CRAVING_SUGGESTIONS.filter((s) => !favoriteCravings.includes(s))
                    .slice(0, 4)
                    .map((sugg) => (
                      <button
                        key={sugg}
                        type="button"
                        onClick={() => handleAddCraving(sugg)}
                        className="px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-[11px] text-slate-600 dark:text-slate-300 hover:border-orange-300 hover:text-orange-700 transition cursor-pointer"
                      >
                        + {sugg}
                      </button>
                    ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-rose-50 dark:border-slate-800">
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                {savedSuccess ? '✓ Gustos guardados' : 'Guarda después de editar tus listas'}
              </span>
              <button
                type="button"
                onClick={() => handleSaveProfile()}
                className="min-h-[42px] px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-semibold text-xs sm:text-sm transition shadow-sm cursor-pointer whitespace-nowrap"
              >
                Guardar gustos
              </button>
            </div>
          </div>

          {/* Personalización con IA */}
          <div className="p-5 rounded-3xl bg-gradient-to-br from-purple-50/80 via-rose-50/40 to-amber-50/60 dark:from-purple-950/40 dark:via-slate-900 dark:to-slate-900 border border-purple-200/80 dark:border-purple-800/60 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-purple-600 text-white flex items-center justify-center shadow-sm shrink-0">
                  <Brain className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-serif-title text-base font-bold text-slate-900 dark:text-white">
                    Personalización con IA
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Traduce tus gustos en trucos y menús reales según la fase de tu ciclo.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={handleAnalyzeAiPreferences}
                  disabled={isAnalyzingAi}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 active:scale-95 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-sm cursor-pointer whitespace-nowrap"
                >
                  {isAnalyzingAi ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Analizando gustos...</span>
                    </>
                  ) : profile.aiPreferencesAnalysis ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Actualizar análisis</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Analizar mis gustos</span>
                    </>
                  )}
                </button>

                {profile.aiPreferencesAnalysis && (
                  confirmResetAi ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleResetAiAnalysis}
                        className="min-h-[40px] px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer"
                      >
                        Confirmar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetAi(false)}
                        className="min-h-[40px] px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmResetAi(true)}
                      disabled={isAnalyzingAi}
                      className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
                      title="Restablecer configuración estándar"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reiniciar</span>
                    </button>
                  )
                )}
              </div>
            </div>

            {aiAnalysisMessage && (
              <div className="p-3 rounded-2xl bg-white/90 dark:bg-slate-800/90 border border-purple-200 dark:border-purple-800 text-xs text-purple-900 dark:text-purple-200 font-medium flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-600 shrink-0" />
                <span>{aiAnalysisMessage}</span>
              </div>
            )}

            {profile.aiPreferencesAnalysis ? (
              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-white/85 dark:bg-slate-800/80 border border-purple-100 dark:border-purple-900/40 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-purple-50 dark:border-slate-700/60">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-purple-900 dark:text-purple-200">
                        Estilo actual:
                      </span>
                      <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {profile.aiPreferencesAnalysis.archetype}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400">
                      Actualizado: {new Date(profile.aiPreferencesAnalysis.analyzedAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}
                    </span>
                  </div>

                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {profile.aiPreferencesAnalysis.tasteSummary}
                  </p>

                  {profile.aiPreferencesAnalysis.favoriteSweetsStrategy && (
                    <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/70 text-xs text-amber-950 dark:text-amber-200">
                      <strong className="block text-[11px] uppercase tracking-wider font-bold text-amber-800 dark:text-amber-400 mb-0.5">
                        Tu truco para dulces y postres
                      </strong>
                      <span>{profile.aiPreferencesAnalysis.favoriteSweetsStrategy}</span>
                    </div>
                  )}
                </div>

                {profile.aiPreferencesAnalysis.cravingsRules &&
                  profile.aiPreferencesAnalysis.cravingsRules.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {profile.aiPreferencesAnalysis.cravingsRules.map((rule, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-2xl bg-white/85 dark:bg-slate-800/80 border border-purple-100/80 dark:border-purple-900/40 text-xs space-y-1"
                        >
                          <div className="font-bold text-purple-900 dark:text-purple-200">
                            {idx + 1}. {rule.craving}
                          </div>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                            {rule.aiAdvice}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                {profile.aiPreferencesAnalysis.phaseAdaptations && (
                  <div className="rounded-2xl bg-white/80 dark:bg-slate-800/70 border border-purple-100 dark:border-purple-900/40 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowPhaseBreakdown((prev) => !prev)}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200 hover:bg-purple-50/40 dark:hover:bg-slate-800 transition cursor-pointer"
                    >
                      <span>Ver cómo se adapta en cada fase de tu ciclo</span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 transition-transform ${
                          showPhaseBreakdown ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {showPhaseBreakdown && (
                      <div className="p-3.5 pt-1 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs animate-in fade-in">
                        {(['menstrual', 'follicular', 'ovulatory', 'luteal'] as const).map((ph) => {
                          const phaseData = profile.aiPreferencesAnalysis?.phaseAdaptations?.[ph];
                          if (!phaseData) return null;
                          return (
                            <div
                              key={ph}
                              className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/60 space-y-1.5"
                            >
                              <strong className="text-slate-900 dark:text-white text-xs block">
                                {PHASE_TITLES[ph]}
                              </strong>
                              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                                {phaseData.nutrition}
                              </p>
                              <div className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 p-2 rounded-lg border border-amber-200/50 dark:border-amber-900/50">
                                <strong>Antojo:</strong> {phaseData.sweetOrCravingTip}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed bg-white/70 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-purple-100 dark:border-slate-800">
                Cuando termines de agregar tus gustos ({favoriteMeals.length} comidas, {favoriteSweets.length} dulces, {favoriteCravings.length} antojos), pulsa{' '}
                <strong>Analizar mis gustos</strong> para personalizar tus consejos en toda la app.
              </p>
            )}
          </div>

          {/* 3 claves prácticas sin tecnicismos */}
          <div className="p-4 rounded-3xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/60 space-y-2.5">
            <h5 className="text-xs font-bold text-indigo-800 dark:text-indigo-300">
              3 claves para disfrutar tus antojos sin pesadez ni mal sueño
            </h5>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-slate-700 dark:text-slate-300">
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-indigo-100 dark:border-indigo-950/80">
                <strong className="text-indigo-600 dark:text-indigo-400 block mb-0.5">1. Después de comer</strong>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug block">
                  La proteína y fibra del plato previo amortiguan el pico de azúcar hasta 60%.
                </span>
              </div>
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-indigo-100 dark:border-indigo-950/80">
                <strong className="text-indigo-600 dark:text-indigo-400 block mb-0.5">2. Mejor antes de las 20:00</strong>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug block">
                  Evita azúcar justo antes de dormir para que tu melatonina haga su trabajo.
                </span>
              </div>
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-indigo-100 dark:border-indigo-950/80">
                <strong className="text-indigo-600 dark:text-indigo-400 block mb-0.5">3. Camina 10 min</strong>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug block">
                  Moverte un poco hace que tus músculos usen esa energía al instante.
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: RESPALDO, REPORTE MÉDICO Y PRIVACIDAD                        */}
      {/* =================================================================== */}
      {activeTab === 'backup' && (
        <div className="rounded-3xl glass-card border border-rose-100/80 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-5 animate-in fade-in">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-2xl bg-cyan-100 dark:bg-cyan-950/70 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif-title text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Respaldo y reporte médico
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tus registros se sincronizan con tu cuenta. Descarga una copia o exporta tu historial para consulta médica cuando quieras.
              </p>
            </div>
          </div>

          {importStatus && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 font-medium">
              {importStatus}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={handleDownloadJSON}
              className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-rose-300 dark:hover:border-slate-600 bg-slate-50/70 dark:bg-slate-800/40 text-left transition space-y-1 cursor-pointer active:scale-[0.98]"
            >
              <div className="flex items-center justify-between text-slate-800 dark:text-slate-200 font-bold text-xs">
                <span>Descargar copia (.json)</span>
                <Download className="w-4 h-4 text-rose-500 shrink-0" />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Respaldo completo de ciclos, hábitos y gustos.
              </p>
            </button>

            <button
              type="button"
              onClick={handleDownloadCSV}
              className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-slate-600 bg-slate-50/70 dark:bg-slate-800/40 text-left transition space-y-1 cursor-pointer active:scale-[0.98]"
            >
              <div className="flex items-center justify-between text-slate-800 dark:text-slate-200 font-bold text-xs">
                <span>Reporte médico (.csv)</span>
                <FileSpreadsheet className="w-4 h-4 text-emerald-500 shrink-0" />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Tabla ordenada lista para llevar a tu ginecóloga.
              </p>
            </button>

            <label className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-slate-600 bg-slate-50/70 dark:bg-slate-800/40 text-left transition space-y-1 cursor-pointer block active:scale-[0.98]">
              <div className="flex items-center justify-between text-slate-800 dark:text-slate-200 font-bold text-xs">
                <span>Restaurar copia</span>
                <Upload className="w-4 h-4 text-indigo-500 shrink-0" />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Sube un archivo .json guardado antes.
              </p>
              <input
                type="file"
                accept=".json"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>

          <div className="pt-3 border-t border-rose-50 dark:border-slate-800 flex justify-end">
            {confirmResetAll ? (
              <div className="flex flex-wrap items-center gap-2 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 rounded-2xl text-xs">
                <span className="text-rose-800 dark:text-rose-200 font-semibold">
                  ¿Borrar todo y empezar desde cero?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onResetData();
                    setConfirmResetAll(false);
                    showSnackbar({ message: 'Datos reiniciados desde cero', type: 'warning' });
                  }}
                  className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                >
                  Sí, borrar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetAll(false)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmResetAll(true)}
                className="text-xs text-slate-400 hover:text-rose-600 flex items-center gap-1.5 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Empezar desde cero (borrar datos)</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
