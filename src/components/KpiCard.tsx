interface KpiCardProps {
  label: string;
  value: string;
  sublabel?: string;
  tone?: 'default' | 'navy' | 'forest' | 'burgundy';
}

const toneClass: Record<NonNullable<KpiCardProps['tone']>, string> = {
  default: 'text-[var(--ink)]',
  navy: 'text-[var(--navy-ink)]',
  forest: 'text-[var(--forest)]',
  burgundy: 'text-[var(--burgundy)]',
};

export function KpiCard({ label, value, sublabel, tone = 'default' }: KpiCardProps) {
  return (
    <div className="flex flex-col gap-1 border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3 rounded-[2px]">
      <span className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[var(--ink-muted)]">
        {label}
      </span>
      <span className={`font-editorial text-[1.4rem] leading-tight font-semibold tabular-nums ${toneClass[tone]}`}>
        {value}
      </span>
      {sublabel && (
        <span className="text-[11px] text-[var(--ink-faint)] leading-snug tabular-nums">
          {sublabel}
        </span>
      )}
    </div>
  );
}
