import React from 'react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { WifiOff } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full bg-slate-900/90 dark:bg-slate-100/90 text-white dark:text-slate-900 px-3.5 py-1 text-xs font-medium shadow-lg backdrop-blur-xs animate-bounce">
      <WifiOff className="w-3.5 h-3.5 text-amber-400" />
      <span>Modo sin conexión — Datos guardados localmente</span>
    </div>
  );
};
