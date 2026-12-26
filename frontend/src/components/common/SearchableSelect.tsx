import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Search, X } from 'lucide-react';

interface SearchableSelectProps {
  id?: string;
  label: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  helperText?: string;
  getOptionLabel?: (option: string) => string;
}

/**
 * Accessible, keyboard-friendly searchable dropdown used for Indian States,
 * dependent Districts, and Medical Specialties.
 */
export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  id,
  label,
  options,
  value,
  onChange,
  placeholder,
  disabled = false,
  required = false,
  helperText,
  getOptionLabel,
}) => {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const resolvedPlaceholder = placeholder ?? tr('Search and select...', 'খুঁজুন ও নির্বাচন করুন...');
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery('');
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => {
      const display = getOptionLabel ? getOptionLabel(o) : o;
      return o.toLowerCase().includes(q) || display.toLowerCase().includes(q);
    });
  }, [options, query, getOptionLabel]);

  return (
    <div ref={containerRef} className="relative">
      <label
        htmlFor={id}
        className="mb-1 block text-xs font-semibold text-[#2F4A3A] dark:text-[#DCE2D6]"
      >
        {label} {required && <span className="text-[#332C24]">*</span>}
      </label>

      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={`flex w-full items-center justify-between rounded-xl border border-[#2F4A3A]/20 bg-white px-3.5 py-2.5 text-left text-sm transition focus:border-[#4B6756] focus:outline-none focus:ring-2 focus:ring-[#4B6756]/20 disabled:cursor-not-allowed disabled:opacity-55 dark:border-[#A4B297]/20 dark:bg-[#111D16] dark:text-[#EDE5D8] ${
          value ? 'text-[#2F4A3A]' : 'text-[#7D705F]'
        }`}
      >
        <span className="truncate">
          {value ? (getOptionLabel ? getOptionLabel(value) : value) : resolvedPlaceholder}
        </span>
        <span className="flex items-center gap-1">
          {value && !disabled && (
            <span
              role="button"
              aria-label={tr(`Clear ${label}`, `${label} মুছুন`)}
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              className="rounded p-0.5 text-[#7D705F] hover:bg-[#DCE2D6] hover:text-[#2F4A3A]"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDown className={`h-4 w-4 shrink-0 text-[#625749] transition ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>

      {/* Hidden native input for browser form validation */}
      {required && (
        <input
          tabIndex={-1}
          required
          value={value}
          onChange={() => {}}
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 h-0 w-0 opacity-0"
        />
      )}

      {open && (
        <div
          role="listbox"
          aria-label={label}
          className="animate-ml-pop absolute left-0 right-0 z-50 mt-1.5 overflow-hidden rounded-2xl border border-[#2F4A3A]/20 bg-[#EDE5D8] shadow-elevated dark:border-[#A4B297]/20 dark:bg-[#16251C]"
        >
          <div className="flex items-center gap-2 border-b border-[#2F4A3A]/10 bg-white px-3 py-2 dark:border-[#A4B297]/15 dark:bg-[#111D16]">
            <Search className="h-3.5 w-3.5 text-[#625749]" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr(`Search ${label.toLowerCase()}...`, `${label} খুঁজুন...`)}
              className="w-full bg-transparent text-xs text-[#2F4A3A] placeholder:text-[#7D705F] focus:outline-none dark:text-[#EDE5D8]"
            />
          </div>
          <div className="max-h-52 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <div className="px-3 py-2.5 text-xs text-[#625749]">
                {tr('No matches found.', 'কোনো মিল পাওয়া যায়নি।')}
              </div>
            ) : (
              filtered.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  role="option"
                  aria-selected={value === opt}
                  onClick={() => {
                    onChange(opt);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center px-3.5 py-2 text-left text-xs transition ${
                    value === opt
                      ? 'bg-[#2F4A3A] font-bold text-[#EDE5D8]'
                      : 'text-[#21362A] hover:bg-[#DCE2D6] dark:text-[#DCE2D6] dark:hover:bg-[#1D3025]'
                  }`}
                >
                  {getOptionLabel ? getOptionLabel(opt) : opt}
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {helperText && (
        <p className="mt-1 text-[11px] text-[#625749] dark:text-[#A4B297]">{helperText}</p>
      )}
    </div>
  );
};
