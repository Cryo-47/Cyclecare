import React, { useEffect, useRef, useState } from 'react';

interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
  zIndexClass?: string;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  isOpen,
  onClose,
  children,
  maxWidthClass = 'sm:max-w-xl',
  zIndexClass = 'z-50',
}) => {
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const touchStartYRef = useRef<number | null>(null);
  const dragOffsetRef = useRef(0);

  useEffect(() => {
    if (!isOpen) {
      setDragOffset(0);
      dragOffsetRef.current = 0;
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartYRef.current = e.touches[0].clientY;
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartYRef.current === null) return;
    const delta = e.touches[0].clientY - touchStartYRef.current;
    if (delta > 0) {
      setDragOffset(delta);
      dragOffsetRef.current = delta;
    }
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
    touchStartYRef.current = null;
    if (dragOffsetRef.current > 95) {
      setDragOffset(0);
      dragOffsetRef.current = 0;
      onClose();
    } else {
      setDragOffset(0);
      dragOffsetRef.current = 0;
    }
  };

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4 overflow-hidden animate-in fade-in duration-150`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          transform: dragOffset > 0 ? `translate3d(0, ${dragOffset}px, 0)` : undefined,
          transition: isDragging ? 'none' : 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className={`w-full ${maxWidthClass} max-h-[94dvh] sm:max-h-[90vh] bg-white/98 dark:bg-slate-900/98 backdrop-blur-xl rounded-t-[28px] sm:rounded-3xl border-t sm:border border-rose-100/90 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden`}
      >
        {/* Drag Handle (Swipe down on mobile to dismiss) */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="pt-2.5 pb-1.5 sm:hidden flex flex-col items-center justify-center bg-rose-50/50 dark:bg-slate-800/50 touch-none select-none cursor-grab active:cursor-grabbing shrink-0"
          title="Desliza hacia abajo para cerrar"
        >
          <div className="w-11 h-1.5 rounded-full bg-slate-300/90 dark:bg-slate-600" />
        </div>

        {children}
      </div>
    </div>
  );
};
