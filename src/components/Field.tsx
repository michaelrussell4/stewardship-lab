import { useId } from 'react';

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
}: NumberFieldProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={id}
        className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]"
      >
        {label}
      </label>
      <div className="relative flex items-center">
        {prefix && (
          <span className="pointer-events-none absolute left-2.5 text-xs text-[var(--ink-faint)] tabular-nums">
            {prefix}
          </span>
        )}
        <input
          id={id}
          type="number"
          className={`journal-input ${prefix ? 'pl-6' : ''} ${suffix ? 'pr-8' : ''}`}
          value={Number.isFinite(value) ? value : ''}
          min={min}
          max={max}
          step={step}
          onChange={(e) => {
            const next = e.target.value === '' ? 0 : Number(e.target.value);
            if (Number.isFinite(next)) onChange(next);
          }}
        />
        {suffix && (
          <span className="pointer-events-none absolute right-2.5 text-xs text-[var(--ink-faint)] tabular-nums">
            {suffix}
          </span>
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
