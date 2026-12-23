import { useMemo } from 'react';
import { runSequenceModel } from '../finance/sequenceModel';
import { fmtCurrency, fmtPercent } from '../finance/format';
import type { SequenceInputs, ShillerDataset, WithdrawalMode } from '../finance/types';
import { NumberField, RangeField, ToggleField } from './Field';
import { KpiCard } from './KpiCard';
import { SequenceFanChart } from './charts/SvgCharts';

interface SequenceModuleProps {
  inputs: SequenceInputs;
  onChange: (next: SequenceInputs) => void;
  shiller: ShillerDataset;
}

export function SequenceModule({ inputs, onChange, shiller }: SequenceModuleProps) {
  const result = useMemo(
    () => runSequenceModel(inputs, shiller.years),
    [inputs, shiller.years],
  );

  const set = <K extends keyof SequenceInputs>(key: K, value: SequenceInputs[K]) => {
    onChange({ ...inputs, [key]: value });
  };

  const successTone =
    result.successRatePct >= 95
      ? 'forest'
      : result.successRatePct >= 80
        ? 'navy'
        : 'burgundy';

  return (
    <div className="flex flex-col gap-5">
      {/* KPI Broadsheet Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Historical Success Rate"
          value={fmtPercent(result.successRatePct, 1)}
          sublabel={`Across ${result.cohortCount} rolling ${inputs.horizonYears}-yr cohorts (${shiller.range[0]}–${shiller.range[1]})`}
          tone={successTone}
        />
        <KpiCard
          label="Median Ending Real Wealth"
          value={fmtCurrency(result.medianEndingRealWealth, { compact: true })}
          sublabel={`P10: ${fmtCurrency(result.p10EndingRealWealth, { compact: true })} · P90: ${fmtCurrency(result.p90EndingRealWealth, { compact: true })}`}
          tone="navy"
        />
        <KpiCard
          label="Initial Withdrawal Rate"
          value={fmtPercent(result.effectiveWithdrawalRatePct, 2)}
          sublabel={`${fmtCurrency(result.annualRealWithdrawalStart)}/yr in Year-0 dollars`}
        />
        <KpiCard
          label="Worst Starting Year"
          value={result.worstCohort ? String(result.worstCohort.startYear) : '—'}
          sublabel={
            result.worstCohort
              ? result.worstCohort.depleted
                ? `Depleted in Year ${result.worstCohort.depletionYearIndex} (${result.worstCohort.startYear + (result.worstCohort.depletionYearIndex ?? 0) - 1})`
                : `Survived with ${fmtCurrency(result.worstCohort.endingRealWealth, { compact: true })}`
              : '—'
          }
          tone={result.worstCohort?.depleted ? 'burgundy' : 'forest'}
        />
      </div>

      {/* Main split */}
      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-5 items-start">
        <section className="journal-panel journal-rule-top p-4 flex flex-col gap-3.5" aria-label="Sequence stress test inputs">
          <div className="border-b border-[var(--border)] pb-2">
            <h2 className="font-editorial text-base font-semibold text-[var(--ink)]">
              Withdrawal &amp; Allocation Parameters
            </h2>
            <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
              Annual rebalancing across S&amp;P 500 &amp; 10-Yr US Treasuries ({shiller.count} real years).
            </p>
          </div>

          <NumberField
            label="Starting Portfolio"
            prefix="$"
            value={inputs.startingPortfolio}
            min={10_000}
            step={50_000}
            onChange={(v) => set('startingPortfolio', v)}
          />

          <RangeField
            label="Stock / Bond Allocation"
            min={0}
            max={100}
            step={5}
            value={inputs.stockAllocationPct}
            valueDisplay={`${inputs.stockAllocationPct}% / ${100 - inputs.stockAllocationPct}%`}
            onChange={(v) => set('stockAllocationPct', v)}
            hint={`${inputs.stockAllocationPct}% S&P 500 · ${100 - inputs.stockAllocationPct}% 10-Yr US Treasury`}
          />

          <NumberField
            label="Annual Expense Ratio"
            suffix="%"
            value={inputs.expenseRatioPct}
            min={0}
            max={2.5}
            step={0.02}
            onChange={(v) => set('expenseRatioPct', v)}
          />

          {/* Withdrawal Mode segmented switch */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Withdrawal Input Mode
            </span>
            <div className="grid grid-cols-2 border border-[var(--border-strong)] rounded-[2px] overflow-hidden">
              {(['percent', 'dollar'] as WithdrawalMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => set('withdrawalMode', mode)}
                  className={`py-1.5 text-xs font-medium transition-colors ${
                    inputs.withdrawalMode === mode
                      ? 'bg-[var(--navy)] text-[#FCFBFA]'
                      : 'bg-[var(--surface)] text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  {mode === 'percent' ? 'Percent (%)' : 'Dollar ($)'}
                </button>
              ))}
            </div>
          </div>

          {inputs.withdrawalMode === 'percent' ? (
            <RangeField
              label="Annual Real Withdrawal"
              min={2}
              max={8}
              step={0.1}
              value={inputs.annualWithdrawalPct}
              valueDisplay={`${inputs.annualWithdrawalPct.toFixed(1)}%`}
              onChange={(v) => set('annualWithdrawalPct', v)}
              hint={`${fmtCurrency(inputs.startingPortfolio * (inputs.annualWithdrawalPct / 100))}/yr initially`}
            />
          ) : (
            <NumberField
              label="Annual Real Withdrawal"
              prefix="$"
              value={inputs.annualWithdrawalDollar}
              min={0}
              step={2500}
              onChange={(v) => set('annualWithdrawalDollar', v)}
              hint={`${fmtPercent(result.effectiveWithdrawalRatePct, 2)} of starting portfolio`}
            />
          )}

          <RangeField
            label="Retirement Horizon"
            min={15}
            max={40}
            value={inputs.horizonYears}
            valueDisplay={`${inputs.horizonYears} yrs`}
            onChange={(v) => set('horizonYears', v)}
          />

          <ToggleField
            label="Inflation-Adjust Withdrawals"
            checked={inputs.inflationAdjusted}
            onChange={(v) => set('inflationAdjusted', v)}
            description="When enabled, spending rises with actual historical CPI each year (Trinity Study convention)."
          />
        </section>

        {/* Chart & Worst 5 Table */}
        <div className="flex flex-col gap-5">
          <section className="journal-panel p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border)] pb-2">
              <h2 className="font-editorial text-base font-semibold text-[var(--ink)]">
                Rolling Cohort Percentile Fan Chart (Real Dollars)
              </h2>
              <span className="text-[11px] text-[var(--ink-faint)] tabular-nums">
                Depletion floor at $0 · dashed line = initial principal
              </span>
            </div>

            <SequenceFanChart
              fan={result.fan}
              worstCohort={result.worstCohort}
              startingPortfolio={inputs.startingPortfolio}
            />
          </section>

          <section className="journal-panel p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border)] pb-2">
              <h3 className="font-editorial text-sm font-semibold text-[var(--ink)]">
                5 Worst Historical Starting Years
              </h3>
              <span className="text-[11px] text-[var(--ink-faint)]">
                Sorted by ending real balance, then earliest depletion
              </span>
            </div>

            <div tabIndex={0} role="region" aria-label="Five worst starting years" className="table-wrapper">
              <table className="text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[10.5px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                    <th className="py-2 px-2.5 text-left font-semibold">Cohort</th>
                    <th className="py-2 px-2.5 text-right font-semibold">First 5-Yr Real CAGR</th>
                    <th className="py-2 px-2.5 text-right font-semibold">Ending Real Wealth</th>
                    <th className="py-2 px-2.5 text-right font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {result.worstFiveCohorts.map((c) => (
                    <tr key={c.startYear} className="border-b border-[var(--border)] last:border-b-0">
                      <th className="py-2 px-2.5 text-left font-semibold">
                        {c.startYear}–{c.endYear}
                      </th>
                      <td
                        className={`py-2 px-2.5 text-right ${
                          c.first5RealReturnPct < 0 ? 'text-[var(--burgundy)]' : 'text-[var(--ink-muted)]'
                        }`}
                      >
                        {c.first5RealReturnPct >= 0 ? '+' : ''}
                        {c.first5RealReturnPct.toFixed(1)}%/yr
                      </td>
                      <td className="py-2 px-2.5 text-right font-semibold">
                        {fmtCurrency(c.endingRealWealth)}
                      </td>
                      <td className="py-2 px-2.5 text-right">
                        {c.depleted ? (
                          <span className="inline-block border border-[var(--burgundy)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--burgundy)] rounded-[1px]">
                            Depleted Yr {c.depletionYearIndex}
                          </span>
                        ) : (
                          <span className="inline-block border border-[var(--forest)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--forest)] rounded-[1px]">
                            Survived
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="text-[11px] text-[var(--ink-faint)] leading-relaxed border-t border-[var(--border)] pt-2">
              <strong>Data note:</strong> {shiller.source_note}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
