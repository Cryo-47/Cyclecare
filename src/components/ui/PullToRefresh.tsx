import React, { useState, useRef } from 'react';
import { RefreshCw, Check } from 'lucide-react';

interface PullToRefreshProps {
  onRefresh: () => Promise<void>;
  children: React.ReactNode;
}

const TRIGGER_THRESHOLD = 72;
const MAX_PULL = 112;

export const PullToRefresh: React.FC<PullToRefreshProps> = ({ onRefresh, children }) => {
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [justRefreshed, setJustRefreshed] = useState(false);

  const startYRef = useRef<number | null>(null);
  const pullingRef = useRef(false);
  const pullDistanceRef = useRef(0);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (isRefreshing) return;
    if (window.scrollY <= 4) {
      startYRef.current = e.touches[0].clientY;
      pullingRef.current = true;
    } else {
      startYRef.current = null;
      pullingRef.current = false;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!pullingRef.current || startYRef.current === null || isRefreshing) return;
    if (window.scrollY > 4) {
      pullingRef.current = false;
      setPullDistance(0);
      pullDistanceRef.current = 0;
      return;
    }

    const delta = e.touches[0].clientY - startYRef.current;
    if (delta > 0) {
      const damped = Math.min(MAX_PULL, Math.round(delta * 0.45));
      setPullDistance(damped);
      pullDistanceRef.current = damped;
    } else {
      setPullDistance(0);
      pullDistanceRef.current = 0;
    }
  };

  const handleTouchEnd = async () => {
    if (!pullingRef.current) return;
    pullingRef.current = false;
    startYRef.current = null;

    if (pullDistanceRef.current >= TRIGGER_THRESHOLD && !isRefreshing) {
      setIsRefreshing(true);
      setPullDistance(54);
      pullDistanceRef.current = 54;
      try {
        await onRefresh();
        setJustRefreshed(true);
        setTimeout(() => setJustRefreshed(false), 900);
      } finally {
        setIsRefreshing(false);
        setPullDistance(0);
        pullDistanceRef.current = 0;
      }
    } else {
      setPullDistance(0);
      pullDistanceRef.current = 0;
    }
  };

  const progress = Math.min(1, pullDistance / TRIGGER_THRESHOLD);
  const showIndicator = pullDistance > 12 || isRefreshing || justRefreshed;

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="relative flex-1 flex flex-col"
    >
      {/* Floating Pull-to-Refresh Indicator */}
      <div
        aria-hidden={!showIndicator}
        style={{
          transform: `translate3d(-50%, ${showIndicator ? Math.max(8, pullDistance - 24) : -48}px, 0)`,
          opacity: showIndicator ? Math.max(0.25, progress) : 0,
          transition: pullingRef.current ? 'opacity 0.1s linear' : 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease',
        }}
        className="fixed top-16 left-1/2 z-30 pointer-events-none"
      >
        <div className="glass-card rounded-full px-3.5 py-1.5 shadow-lg flex items-center gap-2 text-xs font-bold text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800/70">
          {justRefreshed ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              <span>Actualizado</span>
            </>
          ) : (
            <>
              <RefreshCw
                className={`w-3.5 h-3.5 text-rose-500 ${isRefreshing ? 'animate-spin' : ''}`}
                style={!isRefreshing ? { transform: `rotate(${Math.round(progress * 260)}deg)` } : undefined}
              />
              <span>
                {isRefreshing
                  ? 'Sincronizando...'
                  : progress >= 1
                  ? 'Suelta para actualizar'
                  : 'Desliza para actualizar'}
              </span>
            </>
          )}
        </div>
      </div>

      <div
        style={{
          transform: pullDistance > 0 ? `translate3d(0, ${Math.round(pullDistance * 0.35)}px, 0)` : undefined,
          transition: pullingRef.current ? 'none' : 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="flex-1 flex flex-col"
      >
        {children}
      </div>
    </div>
  );
};
