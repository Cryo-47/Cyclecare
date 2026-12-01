import React, { useRef, useState } from 'react';
import { Trash2, RotateCcw } from 'lucide-react';

interface SwipeableRowProps {
  children: React.ReactNode;
  onSwipeDelete?: () => void;
  onSwipeRightAction?: () => void;
  rightActionLabel?: string;
  leftActionLabel?: string;
  className?: string;
}

export const SwipeableRow: React.FC<SwipeableRowProps> = ({
  children,
  onSwipeDelete,
  onSwipeRightAction,
  rightActionLabel = 'Repetir',
  leftActionLabel = 'Eliminar',
  className = '',
}) => {
  const [offsetX, setOffsetX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);

  const startXRef = useRef<number | null>(null);
  const startYRef = useRef<number | null>(null);
  const axisLockRef = useRef<'x' | 'y' | null>(null);
  const offsetXRef = useRef(0);

  const handleTouchStart = (e: React.TouchEvent) => {
    startXRef.current = e.touches[0].clientX;
    startYRef.current = e.touches[0].clientY;
    axisLockRef.current = null;
    setIsSwiping(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startXRef.current === null || startYRef.current === null) return;
    const dx = e.touches[0].clientX - startXRef.current;
    const dy = e.touches[0].clientY - startYRef.current;

    if (!axisLockRef.current) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      axisLockRef.current = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }

    if (axisLockRef.current !== 'x') return;

    const maxLeft = onSwipeDelete ? -104 : 0;
    const maxRight = onSwipeRightAction ? 104 : 0;
    const clamped = Math.max(maxLeft, Math.min(maxRight, dx));
    setOffsetX(clamped);
    offsetXRef.current = clamped;
  };

  const handleTouchEnd = () => {
    setIsSwiping(false);
    startXRef.current = null;
    startYRef.current = null;
    const current = offsetXRef.current;

    if (current <= -80 && onSwipeDelete) {
      setOffsetX(0);
      offsetXRef.current = 0;
      onSwipeDelete();
      return;
    }

    if (current >= 80 && onSwipeRightAction) {
      setOffsetX(0);
      offsetXRef.current = 0;
      onSwipeRightAction();
      return;
    }

    setOffsetX(0);
    offsetXRef.current = 0;
  };

  return (
    <div className={`relative overflow-hidden rounded-2xl ${className}`}>
      {/* Left Background (Swipe Right -> Repeat/Action) */}
      {onSwipeRightAction && offsetX > 6 && (
        <div className="absolute inset-y-0 left-0 w-28 bg-emerald-500 text-white flex items-center justify-start pl-4 gap-1.5 text-xs font-bold rounded-l-2xl">
          <RotateCcw className="w-4 h-4 shrink-0" />
          <span>{rightActionLabel}</span>
        </div>
      )}

      {/* Right Background (Swipe Left -> Delete) */}
      {onSwipeDelete && offsetX < -6 && (
        <div className="absolute inset-y-0 right-0 w-28 bg-rose-600 text-white flex items-center justify-end pr-4 gap-1.5 text-xs font-bold rounded-r-2xl">
          <span>{leftActionLabel}</span>
          <Trash2 className="w-4 h-4 shrink-0" />
        </div>
      )}

      {/* Foreground Content */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{
          transform: offsetX !== 0 ? `translate3d(${offsetX}px, 0, 0)` : undefined,
          transition: isSwiping ? 'none' : 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="relative z-10"
      >
        {children}
      </div>
    </div>
  );
};
