export function fmtCurrency(value: number, opts?: { compact?: boolean; decimals?: number }): string {
  const { compact = false, decimals = 0 } = opts ?? {};
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  const sign = value < 0 ? '−' : '';

  if (compact) {
    if (abs >= 1_000_000) {
      return `${sign}$${(abs / 1_000_000).toFixed(abs >= 10_000_000 ? 1 : 2)}M`;
    }
    if (abs >= 10_000) {
      return `${sign}$${(abs / 1_000).toFixed(abs >= 100_000 ? 0 : 1)}k`;
    }
  }

  return (
    sign +
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(abs)
  );
}

export function fmtSignedCurrency(value: number, opts?: { compact?: boolean }): string {
  if (!Number.isFinite(value)) return '—';
  if (Math.abs(value) < 0.5) return '$0';
  const prefix = value > 0 ? '+' : '';
  return prefix + fmtCurrency(value, opts);
}

export function fmtPercent(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '—';
  return `${value.toFixed(decimals)}%`;
}

export function fmtYears(years: number | null): string {
  if (years === null || !Number.isFinite(years)) return 'Never';
  if (years <= 0) return 'Immediate';
  return `${years.toFixed(1)} yrs`;
}
