import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';
import {
  computeNextCaretPosition,
  formatNumberWithCommas,
  parseGroupedNumber,
} from '../finance/numberInput';

interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  prefix?: string;
  suffix?: string;
  hint?: string;
  allowDecimal?: boolean;
  groupThousands?: boolean;
}

function getStepDecimals(step: number): number {
  if (!Number.isFinite(step) || step === 0) return 0;
  const text = step.toString();
  const expIndex = text.toLowerCase().indexOf('e-');
  if (expIndex !== -1) {
    return Number(text.slice(expIndex + 2));
  }
  const dotIndex = text.indexOf('.');
  return dotIndex === -1 ? 0 : text.length - dotIndex - 1;
}

function roundToPrecision(value: number, step: number): number {
  const decimals = getStepDecimals(step);
  return decimals > 0 ? Number(value.toFixed(decimals)) : value;
}

export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  prefix,
  suffix,
  hint,
  allowDecimal = true,
  groupThousands = true,
}: NumberFieldProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingCaretRef = useRef<number | null>(null);
  const allowNegative = min === undefined || min < 0;

  const formatRaw = (raw: string): string => {
    const formatted = formatNumberWithCommas(raw, allowDecimal, allowNegative);
    return groupThousands ? formatted : formatted.replace(/,/g, '');
  };

  const formatValue = (num: number): string => {
    if (!Number.isFinite(num)) return '';
    return formatRaw(String(num));
  };

  const clampValue = (num: number): number => {
    let next = num;
    if (min !== undefined && next < min) next = min;
    if (max !== undefined && next > max) next = max;
    return next;
  };

  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(() => formatValue(value));

  const displayedValue = focused ? draft : formatValue(value);

  useLayoutEffect(() => {
    const nextCaret = pendingCaretRef.current;
    if (nextCaret === null) return;
    pendingCaretRef.current = null;
    const el = inputRef.current;
    if (el && document.activeElement === el) {
      el.setSelectionRange(nextCaret, nextCaret);
    }
  }, [draft]);

  const handleFocus = () => {
    setFocused(true);
    setDraft(formatValue(value));
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const prevCaret = e.target.selectionStart ?? raw.length;
    const formatted = formatRaw(raw);
    pendingCaretRef.current = computeNextCaretPosition(raw, prevCaret, formatted);
    setDraft(formatted);

    const parsed = parseGroupedNumber(formatted);
    if (parsed !== null) {
      onChange(parsed);
    }
  };

  const handleBlur = () => {
    const parsed = parseGroupedNumber(draft);
    const clamped = clampValue(parsed ?? 0);
    if (clamped !== value) {
      onChange(clamped);
    }
    setFocused(false);
    setDraft(formatValue(clamped));
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const delta = e.key === 'ArrowUp' ? step : -step;
    const base = parseGroupedNumber(draft) ?? (Number.isFinite(value) ? value : 0);
    const next = clampValue(roundToPrecision(base + delta, step));
    const formatted = formatValue(next);
    pendingCaretRef.current = formatted.length;
    setDraft(formatted);
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={id}
        className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]"
      >
        {label}
      </label>
      <div className="journal-input-group">
        {prefix && (
          <span className="journal-input-affix journal-input-affix-prefix">{prefix}</span>
        )}
        <input
          ref={inputRef}
          id={id}
          type="text"
          inputMode={allowDecimal ? 'decimal' : 'numeric'}
          className="journal-input-inner"
          value={displayedValue}
          onFocus={handleFocus}
          onChange={handleChange}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
        />
        {suffix && (
          <span className="journal-input-affix journal-input-affix-suffix">{suffix}</span>
        )}
      </div>
      {hint && <span className="text-[11px] text-[var(--ink-faint)] leading-snug">{hint}</span>}
    </div>
  );
}

interface SelectFieldProps<T extends string> {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: Array<{ value: T; label: string }>;
  hint?: string;
}

export function SelectField<T extends string>({
  label,
  value,
  onChange,
  options,
  hint,
}: SelectFieldProps<T>) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={id}
        className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]"
      >
        {label}
      </label>
      <select
        id={id}
        className="journal-input"
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {hint && <span className="text-[11px] text-[var(--ink-faint)] leading-snug">{hint}</span>}
    </div>
  );
}

interface RangeFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  valueDisplay: string;
  hint?: string;
}

export function RangeField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  valueDisplay,
  hint,
}: RangeFieldProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label
          htmlFor={id}
          className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]"
        >
          {label}
        </label>
        <span className="text-xs font-semibold text-[var(--navy-ink)] tabular-nums">
          {valueDisplay}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full cursor-pointer"
      />
      {hint && <span className="text-[11px] text-[var(--ink-faint)] leading-snug">{hint}</span>}
    </div>
  );
}

interface ToggleFieldProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  description?: string;
}

export function ToggleField({ label, checked, onChange, description }: ToggleFieldProps) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className="flex items-start gap-2.5 border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2.5 rounded-[2px] cursor-pointer"
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0"
      />
      <span className="flex flex-col gap-0.5">
        <span className="text-xs font-semibold text-[var(--ink)]">{label}</span>
        {description && (
          <span className="text-[11px] text-[var(--ink-muted)] leading-snug">{description}</span>
        )}
      </span>
    </label>
  );
}
