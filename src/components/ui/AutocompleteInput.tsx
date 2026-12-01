import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Search } from 'lucide-react';

export interface AutocompleteOption {
  label: string;
  value?: string;
  hint?: string;
  icon?: string;
}

interface AutocompleteInputProps {
  value: string;
  onChange: (value: string) => void;
  onSelectOption?: (option: AutocompleteOption) => void;
  onSubmitEnter?: () => void;
  options: (string | AutocompleteOption)[];
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  showSearchIcon?: boolean;
}

export const AutocompleteInput: React.FC<AutocompleteInputProps> = ({
  value,
  onChange,
  onSelectOption,
  onSubmitEnter,
  options,
  placeholder = 'Escribe para buscar o agregar...',
  className = '',
  inputClassName = '',
  showSearchIcon = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  const normalizedOptions = useMemo<AutocompleteOption[]>(() => {
    const seen = new Set<string>();
    const list: AutocompleteOption[] = [];
    for (const opt of options) {
      const item: AutocompleteOption = typeof opt === 'string' ? { label: opt, value: opt } : opt;
      const key = (item.value || item.label).toLowerCase().trim();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(item);
      }
    }
    return list;
  }, [options]);

  const filteredOptions = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return normalizedOptions.slice(0, 6);
    return normalizedOptions
      .filter(
        (opt) =>
          opt.label.toLowerCase().includes(q) ||
          (opt.hint && opt.hint.toLowerCase().includes(q))
      )
      .slice(0, 7);
  }, [normalizedOptions, value]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const chooseOption = (opt: AutocompleteOption) => {
    const val = opt.value ?? opt.label;
    onChange(val);
    onSelectOption?.(opt);
    setIsOpen(false);
    setHighlightedIndex(-1);
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative flex items-center">
        {showSearchIcon && (
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
        )}
        <input
          type="text"
          value={value}
          placeholder={placeholder}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
            setHighlightedIndex(-1);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setIsOpen(true);
              setHighlightedIndex((prev) =>
                filteredOptions.length > 0 ? (prev + 1) % filteredOptions.length : -1
              );
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setHighlightedIndex((prev) =>
                filteredOptions.length > 0
                  ? (prev - 1 + filteredOptions.length) % filteredOptions.length
                  : -1
              );
            } else if (e.key === 'Enter') {
              if (isOpen && highlightedIndex >= 0 && filteredOptions[highlightedIndex]) {
                e.preventDefault();
                chooseOption(filteredOptions[highlightedIndex]);
              } else if (onSubmitEnter) {
                e.preventDefault();
                setIsOpen(false);
                onSubmitEnter();
              }
            } else if (e.key === 'Escape') {
              setIsOpen(false);
            }
          }}
          className={`w-full ${
            showSearchIcon ? 'pl-8 pr-3' : 'px-3.5'
          } py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/30 ${inputClassName}`}
          autoComplete="off"
        />
      </div>

      {isOpen && filteredOptions.length > 0 && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-40 glass-card rounded-2xl border border-rose-100 dark:border-slate-700 shadow-xl overflow-hidden max-h-56 overflow-y-auto animate-in fade-in duration-150">
          {filteredOptions.map((opt, idx) => {
            const isHighlighted = idx === highlightedIndex;
            return (
              <button
                key={`${opt.label}-${idx}`}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  chooseOption(opt);
                }}
                className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 transition cursor-pointer ${
                  isHighlighted
                    ? 'bg-rose-100/90 dark:bg-rose-950/70 text-rose-900 dark:text-rose-100'
                    : 'hover:bg-rose-50/70 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                  <div className="min-w-0">
                    <span className="font-semibold block break-words leading-snug">{opt.label}</span>
                    {opt.hint && (
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block break-words leading-snug">
                        {opt.hint}
                      </span>
                    )}
                  </div>
                </div>
                <span className="text-[10px] font-bold text-rose-500 shrink-0">Elegir</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
