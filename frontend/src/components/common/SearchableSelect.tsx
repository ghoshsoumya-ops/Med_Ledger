import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  placeholder = 'Search and select...',
  disabled = false,
  required = false,
  helperText,
}) => {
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
    return options.filter((o) => o.toLowerCase().includes(q));
  }, [options, query]);

  return (
    <div ref={containerRef} className="relative">
      <label
        htmlFor={id}
        className="mb-1 block text-xs font-semibold text-[#2F4F3E] dark:text-[#DCE7DB]"
      >
        {label} {required && <span className="text-red-600">*</span>}
      </label>

      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={`flex w-full items-center justify-between rounded-xl border border-[#2F4F3E]/18 bg-white px-3.5 py-2.5 text-left text-sm transition focus:border-[#3B624D] focus:outline-none focus:ring-2 focus:ring-[#3B624D]/20 disabled:cursor-not-allowed disabled:opacity-55 dark:border-[#C6D8C5]/20 dark:bg-[#14221B] dark:text-[#EFF4EE] ${
          value ? 'text-[#1F2D25]' : 'text-[#7B8B80]'
        }`}
      >
        <span className="truncate">{value || placeholder}</span>
        <span className="flex items-center gap-1">
          {value && !disabled && (
            <span
              role="button"
              aria-label={`Clear ${label}`}
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              className="rounded p-0.5 text-[#7B8B80] hover:bg-[#EBF1EA] hover:text-[#2F4F3E]"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDown className={`h-4 w-4 shrink-0 text-[#5F7365] transition ${open ? 'rotate-180' : ''}`} />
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
          className="animate-ml-pop absolute left-0 right-0 z-50 mt-1.5 overflow-hidden rounded-2xl border border-[#2F4F3E]/18 bg-[#FAF8F3] shadow-elevated dark:border-[#C6D8C5]/20 dark:bg-[#16261E]"
        >
          <div className="flex items-center gap-2 border-b border-[#2F4F3E]/12 bg-white px-3 py-2 dark:border-[#C6D8C5]/15 dark:bg-[#14221B]">
            <Search className="h-3.5 w-3.5 text-[#5F7365]" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${label.toLowerCase()}...`}
              className="w-full bg-transparent text-xs text-[#1F2D25] placeholder:text-[#7B8B80] focus:outline-none dark:text-[#EFF4EE]"
            />
          </div>
          <div className="max-h-52 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <div className="px-3 py-2.5 text-xs text-[#5F7365]">No matches found.</div>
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
                      ? 'bg-[#2F4F3E] font-bold text-[#FAF8F3]'
                      : 'text-[#233329] hover:bg-[#EBF1EA] dark:text-[#DCE7DB] dark:hover:bg-[#213B2D]'
                  }`}
                >
                  {opt}
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {helperText && (
        <p className="mt-1 text-[11px] text-[#5F7365] dark:text-[#A6BFA7]">{helperText}</p>
      )}
    </div>
  );
};
