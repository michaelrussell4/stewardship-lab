import { useState } from 'react';
import { fmtCurrency } from '../../finance/format';
import type { RothYearPoint } from '../../finance/rothModel';
import type { CohortSimulation, FanPoint } from '../../finance/sequenceModel';
import type { CarYearPoint, CleanEnergyYearPoint } from '../../finance/paybackModel';

const VB_W = 680;
const VB_H = 300;
const PAD = { top: 22, right: 20, bottom: 38, left: 66 };
const PLOT_W = VB_W - PAD.left - PAD.right;
const PLOT_H = VB_H - PAD.top - PAD.bottom;

function niceMax(rawMax: number): number {
  if (rawMax <= 0) return 100;
  const exp = Math.floor(Math.log10(rawMax));
  const frac = rawMax / Math.pow(10, exp);
  let nice = 10;
  if (frac <= 1.2) nice = 1.2;
  else if (frac <= 1.5) nice = 1.5;
  else if (frac <= 2) nice = 2;
  else if (frac <= 2.5) nice = 2.5;
  else if (frac <= 3) nice = 3;
  else if (frac <= 4) nice = 4;
  else if (frac <= 5) nice = 5;
  else if (frac <= 6) nice = 6;
  else if (frac <= 8) nice = 8;
  return nice * Math.pow(10, exp);
}

function niceBounds(rawMin: number, rawMax: number): [number, number] {
  if (rawMin >= 0) return [0, niceMax(rawMax)];
  if (rawMax <= 0) return [-niceMax(Math.abs(rawMin)), 0];
  const span = rawMax - rawMin;
  const pad = span * 0.1;
  const maxAbs = Math.max(Math.abs(rawMin - pad), Math.abs(rawMax + pad));
  const step = niceMax(maxAbs) / 4;
  return [Math.floor((rawMin - pad) / step) * step, Math.ceil((rawMax + pad) / step) * step];
}

function buildLinePath(points: Array<{ x: number; y: number }>): string {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

function buildBandPath(
  upper: Array<{ x: number; y: number }>,
  lower: Array<{ x: number; y: number }>,
): string {
  if (upper.length === 0) return '';
  const top = upper.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const bot = [...lower]
    .reverse()
    .map((p) => `L${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');
  return `${top} ${bot} Z`;
}

function xTicksForMaxYear(maxYear: number): number[] {
  const step = maxYear <= 10 ? 2 : maxYear <= 20 ? 4 : maxYear <= 32 ? 5 : 10;
  const ticks: number[] = [];
  for (let y = 0; y <= maxYear; y += step) ticks.push(y);
  if (ticks[ticks.length - 1] !== maxYear) ticks.push(maxYear);
  return ticks;
}

/* -------------------------------------------------------------------------- */
/* 1. Roth vs. Traditional Wealth Chart                                       */
/* -------------------------------------------------------------------------- */

export function RothWealthChart({ curve }: { curve: RothYearPoint[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (curve.length < 2) return null;

  const maxYear = curve[curve.length - 1].year;
  const yMax = niceMax(
    Math.max(
      ...curve.map((p) => Math.max(p.rothAfterTax, p.traditionalAfterTax, p.traditionalPreTax)),
      1_000,
    ),
  );

  const sx = (year: number) => PAD.left + (year / maxYear) * PLOT_W;
  const sy = (val: number) => PAD.top + PLOT_H - (val / yMax) * PLOT_H;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * yMax);
  const xTicks = xTicksForMaxYear(maxYear);

  const rothPath = buildLinePath(curve.map((p) => ({ x: sx(p.year), y: sy(p.rothAfterTax) })));
  const tradPath = buildLinePath(curve.map((p) => ({ x: sx(p.year), y: sy(p.traditionalAfterTax) })));
  const tradPrePath = buildLinePath(curve.map((p) => ({ x: sx(p.year), y: sy(p.traditionalPreTax) })));

  const handleMove = (e: React.MouseEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    setHoverIdx(Math.round(frac * (curve.length - 1)));
  };

  const active = hoverIdx !== null ? curve[hoverIdx] : curve[curve.length - 1];

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-[var(--ink-muted)]">
            <span className="inline-block h-0.5 w-4 bg-[var(--forest)]" />
            Roth After-Tax
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--ink-muted)]">
            <span className="inline-block h-0.5 w-4 bg-[var(--navy-ink)]" />
            Traditional After-Tax
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--ink-faint)]">
            <span className="inline-block h-0 w-4 border-t border-dashed border-[var(--slate)]" />
            Trad. Pre-Tax Gross
          </span>
        </div>
        <span className="text-[11px] font-medium text-[var(--ink)] tabular-nums">
          Yr {active.year}: Roth {fmtCurrency(active.rothAfterTax, { compact: true })} · Trad{' '}
          {fmtCurrency(active.traditionalAfterTax, { compact: true })}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Side-by-side after-tax wealth comparison chart for Roth versus Traditional contributions"
      >
        {yTicks.map((t) => (
          <g key={t}>
            <line
              x1={PAD.left}
              x2={VB_W - PAD.right}
              y1={sy(t)}
              y2={sy(t)}
              stroke="var(--gridline)"
              strokeWidth="1"
            />
            <text
              x={PAD.left - 8}
              y={sy(t) + 3.5}
              textAnchor="end"
              fontSize="10.5"
              fill="var(--ink-faint)"
              className="tabular-nums"
            >
              {fmtCurrency(t, { compact: true })}
            </text>
          </g>
        ))}

        {xTicks.map((yr) => (
          <text
            key={yr}
            x={sx(yr)}
            y={VB_H - 12}
            textAnchor="middle"
            fontSize="10.5"
            fill="var(--ink-faint)"
            className="tabular-nums"
          >
            Yr {yr}
          </text>
        ))}

        <line
          x1={PAD.left}
          x2={VB_W - PAD.right}
          y1={sy(0)}
          y2={sy(0)}
          stroke="var(--border-strong)"
          strokeWidth="1.2"
        />

        <path
          d={tradPrePath}
          fill="none"
          stroke="var(--slate)"
          strokeWidth="1.3"
          strokeDasharray="4 4"
          opacity="0.75"
        />
        <path d={tradPath} fill="none" stroke="var(--navy-ink)" strokeWidth="2.4" />
        <path d={rothPath} fill="none" stroke="var(--forest)" strokeWidth="2.4" />

        {hoverIdx !== null && (
          <g pointerEvents="none">
            <line
              x1={sx(active.year)}
              x2={sx(active.year)}
              y1={PAD.top}
              y2={PAD.top + PLOT_H}
              stroke="var(--border-strong)"
              strokeDasharray="3 3"
            />
            <circle cx={sx(active.year)} cy={sy(active.traditionalAfterTax)} r="4" fill="var(--navy-ink)" />
            <circle cx={sx(active.year)} cy={sy(active.rothAfterTax)} r="4" fill="var(--forest)" />
          </g>
        )}

        <rect
          x={PAD.left}
          y={PAD.top}
          width={PLOT_W}
          height={PLOT_H}
          fill="transparent"
          onMouseMove={handleMove}
          onMouseLeave={() => setHoverIdx(null)}
        />
      </svg>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Historical Sequence-of-Returns Percentile Fan Chart                     */
/* -------------------------------------------------------------------------- */

export function SequenceFanChart({
  fan,
  worstCohort,
  startingPortfolio,
}: {
  fan: FanPoint[];
  worstCohort: CohortSimulation | null;
  startingPortfolio: number;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (fan.length < 2) return null;

  const maxYear = fan[fan.length - 1].year;
  // Cap axis at p90 (with small headroom) so 1920s/1950s boom outliers don't crush the p10/p50 view
  const rawMax = Math.max(...fan.map((p) => p.p90), startingPortfolio * 1.1);
  const yMax = niceMax(rawMax);

  const sx = (year: number) => PAD.left + (year / maxYear) * PLOT_W;
  const sy = (val: number) => PAD.top + PLOT_H - (Math.min(val, yMax) / yMax) * PLOT_H;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * yMax);
  const xTicks = xTicksForMaxYear(maxYear);

  const band90_10 = buildBandPath(
    fan.map((p) => ({ x: sx(p.year), y: sy(p.p90) })),
    fan.map((p) => ({ x: sx(p.year), y: sy(p.p10) })),
  );
  const band75_25 = buildBandPath(
    fan.map((p) => ({ x: sx(p.year), y: sy(p.p75) })),
    fan.map((p) => ({ x: sx(p.year), y: sy(p.p25) })),
  );
  const medianPath = buildLinePath(fan.map((p) => ({ x: sx(p.year), y: sy(p.p50) })));
  const worstPath = worstCohort
    ? buildLinePath(worstCohort.realPath.map((v, i) => ({ x: sx(i), y: sy(v) })))
    : '';

  const handleMove = (e: React.MouseEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    setHoverIdx(Math.round(frac * (fan.length - 1)));
  };

  const active = hoverIdx !== null ? fan[hoverIdx] : fan[fan.length - 1];
  const worstAtActive =
    hoverIdx !== null && worstCohort
      ? worstCohort.realPath[hoverIdx]
      : worstCohort?.endingRealWealth ?? 0;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3.5">
          <span className="inline-flex items-center gap-1.5 text-[var(--ink-muted)]">
            <span className="inline-block h-2.5 w-3.5 bg-[var(--navy-ink)] opacity-20" />
            10th–90th
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--ink-muted)]">
            <span className="inline-block h-2.5 w-3.5 bg-[var(--navy-ink)] opacity-35" />
            25th–75th
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--ink-muted)]">
            <span className="inline-block h-0.5 w-4 bg-[var(--navy-ink)]" />
            50th Median
          </span>
          {worstCohort && (
            <span className="inline-flex items-center gap-1.5 text-[var(--burgundy)]">
              <span className="inline-block h-0.5 w-4 bg-[var(--burgundy)]" />
              Worst ({worstCohort.startYear})
            </span>
          )}
        </div>
        <span className="text-[11px] font-medium text-[var(--ink)] tabular-nums">
          Yr {active.year}: P10 {fmtCurrency(active.p10, { compact: true })} · P50{' '}
          {fmtCurrency(active.p50, { compact: true })} · P90 {fmtCurrency(active.p90, { compact: true })}
          {worstCohort ? ` · Worst ${fmtCurrency(worstAtActive, { compact: true })}` : ''}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Historical rolling cohort percentile fan chart in constant real dollars"
      >
        {yTicks.map((t) => (
          <g key={t}>
            <line
              x1={PAD.left}
              x2={VB_W - PAD.right}
              y1={sy(t)}
              y2={sy(t)}
              stroke="var(--gridline)"
              strokeWidth="1"
            />
            <text
              x={PAD.left - 8}
              y={sy(t) + 3.5}
              textAnchor="end"
              fontSize="10.5"
              fill="var(--ink-faint)"
              className="tabular-nums"
            >
              {fmtCurrency(t, { compact: true })}
            </text>
          </g>
        ))}

        {/* Starting portfolio reference line */}
        <line
          x1={PAD.left}
          x2={VB_W - PAD.right}
          y1={sy(startingPortfolio)}
          y2={sy(startingPortfolio)}
          stroke="var(--slate)"
          strokeDasharray="3 4"
          strokeWidth="1"
          opacity="0.7"
        />

        {xTicks.map((yr) => (
          <text
            key={yr}
            x={sx(yr)}
            y={VB_H - 12}
            textAnchor="middle"
            fontSize="10.5"
            fill="var(--ink-faint)"
            className="tabular-nums"
          >
            Yr {yr}
          </text>
        ))}

        <path d={band90_10} fill="var(--navy-ink)" fillOpacity="0.14" />
        <path d={band75_25} fill="var(--navy-ink)" fillOpacity="0.24" />
        <path d={medianPath} fill="none" stroke="var(--navy-ink)" strokeWidth="2.4" />
        {worstCohort && (
          <path d={worstPath} fill="none" stroke="var(--burgundy)" strokeWidth="2" />
        )}

        <line
          x1={PAD.left}
          x2={VB_W - PAD.right}
          y1={sy(0)}
          y2={sy(0)}
          stroke="var(--border-strong)"
          strokeWidth="1.2"
        />

        {hoverIdx !== null && (
          <g pointerEvents="none">
            <line
              x1={sx(active.year)}
              x2={sx(active.year)}
              y1={PAD.top}
              y2={PAD.top + PLOT_H}
              stroke="var(--border-strong)"
              strokeDasharray="3 3"
            />
            <circle cx={sx(active.year)} cy={sy(active.p50)} r="4" fill="var(--navy-ink)" />
            {worstCohort && (
              <circle cx={sx(active.year)} cy={sy(worstAtActive)} r="3.5" fill="var(--burgundy)" />
            )}
          </g>
        )}

        <rect
          x={PAD.left}
          y={PAD.top}
          width={PLOT_W}
          height={PLOT_H}
          fill="transparent"
          onMouseMove={handleMove}
          onMouseLeave={() => setHoverIdx(null)}
        />
      </svg>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Clean Energy / EV Cumulative NPV Chart                                  */
/* -------------------------------------------------------------------------- */

export function CleanEnergyNpvChart({
  series,
  discountedBreakEven,
}: {
  series: CleanEnergyYearPoint[];
  discountedBreakEven: number | null;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (series.length < 2) return null;

  const maxYear = series[series.length - 1].year;
  const allVals = series.flatMap((p) => [p.cumulativeNominal, p.cumulativeNPV, 0]);
  const [yMin, yMax] = niceBounds(Math.min(...allVals), Math.max(...allVals));

  const sx = (year: number) => PAD.left + (year / maxYear) * PLOT_W;
  const sy = (val: number) => PAD.top + PLOT_H - ((val - yMin) / (yMax - yMin || 1)) * PLOT_H;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => yMin + f * (yMax - yMin));
  const xTicks = xTicksForMaxYear(maxYear);

  const nomPath = buildLinePath(series.map((p) => ({ x: sx(p.year), y: sy(p.cumulativeNominal) })));
  const npvPath = buildLinePath(series.map((p) => ({ x: sx(p.year), y: sy(p.cumulativeNPV) })));

  const handleMove = (e: React.MouseEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    setHoverIdx(Math.round(frac * (series.length - 1)));
  };

  const active = hoverIdx !== null ? series[hoverIdx] : series[series.length - 1];

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-[var(--ink-muted)]">
            <span className="inline-block h-0.5 w-4 bg-[var(--navy-ink)]" />
            Cumulative NPV (Discounted)
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--ink-muted)]">
            <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--forest)]" />
            Cumulative Nominal Savings
          </span>
        </div>
        <span className="text-[11px] font-medium text-[var(--ink)] tabular-nums">
          Yr {active.year}: NPV {fmtCurrency(active.cumulativeNPV, { compact: true })} · Nom{' '}
          {fmtCurrency(active.cumulativeNominal, { compact: true })}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Cumulative NPV and nominal payback chart"
      >
        {yTicks.map((t, i) => (
          <g key={i}>
            <line
              x1={PAD.left}
              x2={VB_W - PAD.right}
              y1={sy(t)}
              y2={sy(t)}
              stroke="var(--gridline)"
              strokeWidth="1"
            />
            <text
              x={PAD.left - 8}
              y={sy(t) + 3.5}
              textAnchor="end"
              fontSize="10.5"
              fill="var(--ink-faint)"
              className="tabular-nums"
            >
              {fmtCurrency(t, { compact: true })}
            </text>
          </g>
        ))}

        {/* Zero break-even line */}
        <line
          x1={PAD.left}
          x2={VB_W - PAD.right}
          y1={sy(0)}
          y2={sy(0)}
          stroke="var(--ink-muted)"
          strokeWidth="1.2"
        />

        {xTicks.map((yr) => (
          <text
            key={yr}
            x={sx(yr)}
            y={VB_H - 12}
            textAnchor="middle"
            fontSize="10.5"
            fill="var(--ink-faint)"
            className="tabular-nums"
          >
            Yr {yr}
          </text>
        ))}

        <path
          d={nomPath}
          fill="none"
          stroke="var(--forest)"
          strokeWidth="1.9"
          strokeDasharray="5 4"
        />
        <path d={npvPath} fill="none" stroke="var(--navy-ink)" strokeWidth="2.5" />

        {discountedBreakEven !== null && discountedBreakEven <= maxYear && (
          <g>
            <polygon
              points={`${sx(discountedBreakEven)},${sy(0) - 6} ${sx(discountedBreakEven) + 6},${sy(0)} ${sx(discountedBreakEven)},${sy(0) + 6} ${sx(discountedBreakEven) - 6},${sy(0)}`}
              fill="var(--burgundy)"
            />
            <text
              x={sx(discountedBreakEven)}
              y={sy(0) - 11}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="var(--burgundy)"
              className="tabular-nums"
            >
              BE {discountedBreakEven.toFixed(1)}y
            </text>
          </g>
        )}

        {hoverIdx !== null && (
          <g pointerEvents="none">
            <line
              x1={sx(active.year)}
              x2={sx(active.year)}
              y1={PAD.top}
              y2={PAD.top + PLOT_H}
              stroke="var(--border-strong)"
              strokeDasharray="3 3"
            />
            <circle cx={sx(active.year)} cy={sy(active.cumulativeNPV)} r="4" fill="var(--navy-ink)" />
            <circle
              cx={sx(active.year)}
              cy={sy(active.cumulativeNominal)}
              r="3.5"
              fill="var(--forest)"
            />
          </g>
        )}

        <rect
          x={PAD.left}
          y={PAD.top}
          width={PLOT_W}
          height={PLOT_H}
          fill="transparent"
          onMouseMove={handleMove}
          onMouseLeave={() => setHoverIdx(null)}
        />
      </svg>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Keep vs. Upgrade Car Opportunity Cost Chart                             */
/* -------------------------------------------------------------------------- */

export function CarPaybackChart({ series }: { series: CarYearPoint[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (series.length < 2) return null;

  const maxYear = series[series.length - 1].year;
  const yMax = niceMax(
    Math.max(...series.map((p) => Math.max(p.keepTotalCostFV, p.upgradeTotalCostFV)), 1_000),
  );

  const sx = (year: number) => PAD.left + (year / maxYear) * PLOT_W;
  const sy = (val: number) => PAD.top + PLOT_H - (Math.max(0, val) / yMax) * PLOT_H;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * yMax);
  const xTicks = xTicksForMaxYear(maxYear);

  const keepPath = buildLinePath(series.map((p) => ({ x: sx(p.year), y: sy(p.keepTotalCostFV) })));
  const upgPath = buildLinePath(series.map((p) => ({ x: sx(p.year), y: sy(p.upgradeTotalCostFV) })));

  const handleMove = (e: React.MouseEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    setHoverIdx(Math.round(frac * (series.length - 1)));
  };

  const active = hoverIdx !== null ? series[hoverIdx] : series[series.length - 1];

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-[var(--ink-muted)]">
            <span className="inline-block h-0.5 w-4 bg-[var(--forest)]" />
            Keep Total Economic Cost (FV)
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--ink-muted)]">
            <span className="inline-block h-0.5 w-4 bg-[var(--burgundy)]" />
            Upgrade Total Economic Cost (FV)
          </span>
        </div>
        <span className="text-[11px] font-medium text-[var(--ink)] tabular-nums">
          Yr {active.year}: Keep {fmtCurrency(active.keepTotalCostFV, { compact: true })} · Upgrade{' '}
          {fmtCurrency(active.upgradeTotalCostFV, { compact: true })}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Cumulative economic cost comparison between keeping current car and upgrading"
      >
        {yTicks.map((t) => (
          <g key={t}>
            <line
              x1={PAD.left}
              x2={VB_W - PAD.right}
              y1={sy(t)}
              y2={sy(t)}
              stroke="var(--gridline)"
              strokeWidth="1"
            />
            <text
              x={PAD.left - 8}
              y={sy(t) + 3.5}
              textAnchor="end"
              fontSize="10.5"
              fill="var(--ink-faint)"
              className="tabular-nums"
            >
              {fmtCurrency(t, { compact: true })}
            </text>
          </g>
        ))}

        {xTicks.map((yr) => (
          <text
            key={yr}
            x={sx(yr)}
            y={VB_H - 12}
            textAnchor="middle"
            fontSize="10.5"
            fill="var(--ink-faint)"
            className="tabular-nums"
          >
            Yr {yr}
          </text>
        ))}

        <line
          x1={PAD.left}
          x2={VB_W - PAD.right}
          y1={sy(0)}
          y2={sy(0)}
          stroke="var(--border-strong)"
          strokeWidth="1.2"
        />

        <path d={keepPath} fill="none" stroke="var(--forest)" strokeWidth="2.4" />
        <path d={upgPath} fill="none" stroke="var(--burgundy)" strokeWidth="2.4" />

        {hoverIdx !== null && (
          <g pointerEvents="none">
            <line
              x1={sx(active.year)}
              x2={sx(active.year)}
              y1={PAD.top}
              y2={PAD.top + PLOT_H}
              stroke="var(--border-strong)"
              strokeDasharray="3 3"
            />
            <circle cx={sx(active.year)} cy={sy(active.keepTotalCostFV)} r="4" fill="var(--forest)" />
            <circle cx={sx(active.year)} cy={sy(active.upgradeTotalCostFV)} r="4" fill="var(--burgundy)" />
          </g>
        )}

        <rect
          x={PAD.left}
          y={PAD.top}
          width={PLOT_W}
          height={PLOT_H}
          fill="transparent"
          onMouseMove={handleMove}
          onMouseLeave={() => setHoverIdx(null)}
        />
      </svg>
    </div>
  );
}
