/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useCallback, useEffect } from 'react';
import { useCycleCare } from './hooks/useCycleCare';
import { useTheme } from './hooks/useTheme';
import { useScrollParallax } from './hooks/useScrollParallax';
import { Header } from './components/Header';
import { BottomNav, TabKey } from './components/BottomNav';
import { OfflineIndicator } from './components/common/OfflineIndicator';
import { CalendarView } from './components/calendar/CalendarView';
import { HabitsView } from './components/habits/HabitsView';
import { RiskEngineView } from './components/risks/RiskEngineView';
import { CycleHistoryView } from './components/history/CycleHistoryView';
import { SettingsView } from './components/settings/SettingsView';
import { AssistantDrawer } from './components/assistant/AssistantDrawer';
import { OnboardingModal } from './components/onboarding/OnboardingModal';
import { SnackbarProvider, useSnackbar } from './components/ui/SnackbarContext';
import { PullToRefresh } from './components/ui/PullToRefresh';
import { QuickActionFAB } from './components/ui/QuickActionFAB';
import { HomeExercisesModal } from './components/common/HomeExercisesModal';

function AppContent() {
  const {
    profile,
    dayRecords,
    habits,
    historicalCycles,
    prediction,
    risks,
    selectedDate,
    setSelectedDate,
    updateProfile,
    saveDayRecord,
    deleteDayRecord,
    saveDayHabits,
    logExerciseForDate,
    addHistoricalCycle,
    resetAllData,
    importBackup,
    refreshAllData,
    exportBackupJSON,
    exportCSV,
  } = useCycleCare();

  const { isDark, toggleTheme } = useTheme();
  const { showSnackbar } = useSnackbar();
  const parallaxSlow = useScrollParallax(0.14, 70);
  const parallaxFast = useScrollParallax(0.24, 110);

  const [currentTab, setCurrentTab] = useState<TabKey>('calendar');
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(!profile.hasCompletedOnboarding);
  const [openDayModalSignal, setOpenDayModalSignal] = useState(0);
  const [habitsFocusSignal, setHabitsFocusSignal] = useState(0);
  const [isFabExercisesOpen, setIsFabExercisesOpen] = useState(false);

  const scrollToTopInstant = useCallback(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, []);

  useEffect(() => {
    scrollToTopInstant();
    const raf = requestAnimationFrame(scrollToTopInstant);
    return () => cancelAnimationFrame(raf);
  }, [currentTab, scrollToTopInstant]);

  const handleSelectTab = useCallback(
    (tab: TabKey) => {
      if (tab === currentTab) {
        window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
        return;
      }
      setCurrentTab(tab);
    },
    [currentTab]
  );

  const unresolvedRisksCount = risks.filter(
    (r) => !r.isInsufficientData && (r.level === 'elevated' || r.level === 'high')
  ).length;

  const handleOnboardingComplete = (profileUpdates: any, lastPeriodStartDate?: string) => {
    updateProfile(profileUpdates);
    if (lastPeriodStartDate) {
      saveDayRecord({
        date: lastPeriodStartDate,
        flow: 'medium',
        symptoms: [],
      });
    }
    setShowOnboarding(false);
    showSnackbar({
      message: '¡Bienvenida! Tu perfil de CycleCare quedó listo.',
      type: 'success',
    });
  };

  const handlePullToRefresh = useCallback(async () => {
    const result = await refreshAllData();
    showSnackbar({
      message: result.synced
        ? 'Datos actualizados y sincronizados con Supabase'
        : 'Vista actualizada con tus registros guardados',
      type: 'info',
    });
  }, [refreshAllData, showSnackbar]);

  return (
    <div className="min-h-screen bg-gradient-mesh text-slate-800 dark:text-slate-100 flex flex-col font-sans transition-colors selection:bg-rose-200 dark:selection:bg-rose-900/40 relative overflow-x-clip">
      {/* Parallax Atmospheric Gradient Mesh Orbs (GPU compositor transform only) */}
      <div aria-hidden="true" className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div
          style={{ transform: `translate3d(0, ${-parallaxSlow}px, 0)` }}
          className="absolute -top-28 -right-24 w-80 h-80 sm:w-[28rem] sm:h-[28rem] rounded-full bg-rose-300/25 dark:bg-rose-700/15 blur-3xl will-change-transform"
        />
        <div
          style={{ transform: `translate3d(0, ${parallaxFast}px, 0)` }}
          className="absolute top-1/3 -left-28 w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-purple-300/20 dark:bg-purple-700/15 blur-3xl will-change-transform"
        />
        <div
          style={{ transform: `translate3d(0, ${-Math.round(parallaxSlow * 0.7)}px, 0)` }}
          className="absolute bottom-12 right-10 w-64 h-64 rounded-full bg-amber-200/20 dark:bg-amber-700/10 blur-3xl will-change-transform"
        />
      </div>

      {/* Offline Status Badge */}
      <OfflineIndicator />

      {/* Main Top Header */}
      <Header
        prediction={prediction}
        isDark={isDark}
        toggleTheme={toggleTheme}
      />

      {/* Main Scrollable View Area wrapped in Pull-To-Refresh */}
      <PullToRefresh onRefresh={handlePullToRefresh}>
        <main className="relative z-10 flex-1 max-w-5xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-[calc(6.75rem+env(safe-area-inset-bottom,0px))]">
          {currentTab === 'calendar' && (
            <CalendarView
              prediction={prediction}
              dayRecords={dayRecords}
              selectedDate={selectedDate}
              setSelectedDate={setSelectedDate}
              onSaveRecord={saveDayRecord}
              onDeleteRecord={deleteDayRecord}
              historicalCycles={historicalCycles}
              profile={profile}
              openModalSignal={openDayModalSignal}
            />
          )}

          {currentTab === 'habits' && (
            <HabitsView
              habits={habits}
              selectedDate={selectedDate}
              onSaveHabits={saveDayHabits}
              onLogExercise={logExerciseForDate}
              profile={profile}
              currentPhase={prediction.currentPhase}
              focusTodaySignal={habitsFocusSignal}
            />
          )}

          {currentTab === 'risks' && (
            <RiskEngineView
              risks={risks}
              profile={profile}
              onUpdateProfile={updateProfile}
            />
          )}

          {currentTab === 'history' && (
            <CycleHistoryView
              historicalCycles={historicalCycles}
              prediction={prediction}
              profile={profile}
              onAddCycle={addHistoricalCycle}
              onExportCSV={exportCSV}
              onExportJSON={exportBackupJSON}
            />
          )}

          {currentTab === 'settings' && (
            <SettingsView
              profile={profile}
              onUpdateProfile={updateProfile}
              onExportJSON={exportBackupJSON}
              onImportJSON={importBackup}
              onExportCSV={exportCSV}
              onResetData={resetAllData}
            />
          )}
        </main>
      </PullToRefresh>

      {/* Quick Action FAB (Mobile + Desktop) */}
      <QuickActionFAB
        onLogDay={() => {
          setCurrentTab('calendar');
          setOpenDayModalSignal((n) => n + 1);
        }}
        onLogHabit={() => {
          setCurrentTab('habits');
          setHabitsFocusSignal((n) => n + 1);
          scrollToTopInstant();
        }}
        onLogExercise={() => setIsFabExercisesOpen(true)}
        onOpenAssistant={() => setIsAssistantOpen(true)}
      />

      {/* Bottom TabBar Navigation */}
      <BottomNav
        currentTab={currentTab}
        onSelectTab={handleSelectTab}
        unresolvedRisksCount={unresolvedRisksCount}
      />

      {/* Quick Home Exercises Modal from FAB */}
      <HomeExercisesModal
        isOpen={isFabExercisesOpen}
        onClose={() => setIsFabExercisesOpen(false)}
        currentPhase={prediction.currentPhase}
        onSelectExerciseToLog={(exerciseName, duration, exerciseId, targetArea) => {
          logExerciseForDate(selectedDate, {
            id: exerciseId || `ex_${Date.now()}`,
            name: exerciseName,
            durationOrReps: duration,
            targetArea,
            completedAt: new Date().toISOString(),
          });
          showSnackbar({
            message: `Ejercicio "${exerciseName}" guardado en ${selectedDate}`,
            type: 'success',
          });
        }}
      />

      {/* Intelligent Health Assistant Drawer */}
      <AssistantDrawer
        isOpen={isAssistantOpen}
        onClose={() => setIsAssistantOpen(false)}
        profile={profile}
        prediction={prediction}
        todayRecord={dayRecords[selectedDate]}
        todayHabits={habits[selectedDate]}
        risks={risks}
        recentRecords={dayRecords}
        recentHabits={habits}
        onSaveInsightToDay={(date, insightText) => {
          const existing = dayRecords[date] || { date, flow: 'none', symptoms: [] };
          const condensed = insightText.replace(/\s+/g, ' ').trim().slice(0, 320);
          const tag = `💬 Asistente: ${condensed}`;
          const nextNotes = existing.notes
            ? existing.notes.includes(condensed.slice(0, 40))
              ? existing.notes
              : `${existing.notes}\n\n${tag}`
            : tag;
          saveDayRecord({
            ...existing,
            notes: nextNotes,
          });
          showSnackbar({
            message: 'Nota del asistente guardada en tu calendario',
            type: 'success',
          });
        }}
      />

      {/* First-time Onboarding Modal */}
      <OnboardingModal
        isOpen={showOnboarding}
        onComplete={handleOnboardingComplete}
      />
    </div>
  );
}

export default function App() {
  return (
    <SnackbarProvider>
      <AppContent />
    </SnackbarProvider>
  );
}
