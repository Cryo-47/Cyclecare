import React from 'react';

interface RangeSliderProps {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  accentColor?: string;
  gradientTrack?: string;
  minLabel?: string;
  midLabel?: string;
  maxLabel?: string;
  ariaLabel?: string;
  className?: string;
}

export const RangeSlider: React.FC<RangeSliderProps> = ({
  value,
  onChange,
  min,
  max,
  step = 1,
  accentColor = '#e11d48',
  gradientTrack,
  minLabel,
  midLabel,
  maxLabel,
  ariaLabel,
  className = '',
}) => {
  const percent = max > min ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100)) : 0;

  const trackBackground = gradientTrack
    ? gradientTrack
    : `linear-gradient(90deg, ${accentColor} 0%, ${accentColor} ${percent}%, rgba(148, 163, 184, 0.25) ${percent}%, rgba(148, 163, 184, 0.25) 100%)`;

  return (
    <div className={`space-y-1.5 ${className}`}>
      <div className="relative flex items-center py-2">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={ariaLabel}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          style={
            {
              background: trackBackground,
              '--slider-accent': accentColor,
            } as React.CSSProperties
          }
          className="cc-slider w-full cursor-pointer"
        />
      </div>

      {(minLabel || midLabel || maxLabel) && (
        <div className="flex justify-between items-center text-[10px] text-slate-500 dark:text-slate-400 font-medium tabular-nums">
          <span>{minLabel}</span>
          {midLabel && <span className="font-semibold text-rose-600 dark:text-rose-400">{midLabel}</span>}
          <span className="font-bold">{maxLabel}</span>
        </div>
      )}
    </div>
  );
};
