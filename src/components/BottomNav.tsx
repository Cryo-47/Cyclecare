import React from 'react';
import { Calendar, Utensils, Activity, History, UserCheck } from 'lucide-react';

export type TabKey = 'calendar' | 'habits' | 'risks' | 'history' | 'settings';

interface BottomNavProps {
  currentTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  unresolvedRisksCount?: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentTab,
  onSelectTab,
  unresolvedRisksCount = 0,
}) => {
  const tabs = [
    {
      key: 'calendar' as TabKey,
      label: 'Calendario',
      icon: Calendar,
    },
    {
      key: 'habits' as TabKey,
      label: 'Hábitos',
      icon: Utensils,
    },
    {
      key: 'risks' as TabKey,
      label: 'Prevención',
      icon: Activity,
      badge: unresolvedRisksCount > 0 ? unresolvedRisksCount : undefined,
    },
    {
      key: 'history' as TabKey,
      label: 'Historial',
      icon: History,
    },
    {
      key: 'settings' as TabKey,
      label: 'Perfil',
      icon: UserCheck,
    },
  ];

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed bottom-0 left-0 right-0 z-40 glass-bar border-t border-white/70 dark:border-slate-800/80 transition-colors pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-8px_30px_-10px_rgba(244,63,94,0.14)]"
    >
      <div className="max-w-lg mx-auto px-2 flex items-center justify-around h-16">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = currentTab === tab.key;

          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onSelectTab(tab.key)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex-1 flex flex-col items-center justify-center py-1 px-1 relative transition-all duration-200 active:scale-95 rounded-2xl cursor-pointer ${
                isActive
                  ? 'text-rose-600 dark:text-rose-400 font-extrabold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-semibold'
              }`}
            >
              {/* Top active TabBar indicator */}
              <span
                className={`absolute top-0.5 h-1 rounded-full transition-all duration-200 ${
                  isActive ? 'w-7 bg-gradient-to-r from-rose-500 to-pink-500 opacity-100' : 'w-0 opacity-0'
                }`}
              />

              <div
                className={`relative px-3 py-1 rounded-xl transition-all duration-200 flex items-center justify-center ${
                  isActive ? 'bg-rose-100/75 dark:bg-rose-950/75 scale-105 shadow-2xs' : ''
                }`}
              >
                <Icon className={`w-5 h-5 transition-transform duration-200 ${isActive ? 'stroke-[2.4px]' : 'stroke-[1.9px]'}`} />
                {tab.badge && (
                  <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-amber-500 text-white text-[9px] font-extrabold tabular-nums flex items-center justify-center shadow-xs">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span className="text-[11px] mt-0.5 tracking-tight leading-none whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
