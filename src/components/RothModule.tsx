import { useMemo } from 'react';
import { runRothModel } from '../finance/rothModel';
import { fmtCurrency, fmtPercent, fmtSignedCurrency } from '../finance/format';
import type { BenchmarksData, FilingStatus, RothInputs, TaxYear } from '../finance/types';
import { NumberField, RangeField, SelectField, ToggleField } from './Field';
import { KpiCard } from './KpiCard';
import { RothWealthChart } from './charts/SvgCharts';

interface RothModuleProps {
  inputs: RothInputs;
  onChange: (next: RothInputs) => void;
  benchmarks: BenchmarksData;
}

export function RothModule({ inputs, onChange, benchmarks }: RothModuleProps) {
  const rules = benchmarks.tax_years[inputs.taxYear];
  const result = useMemo(() => runRothModel(inputs, rules), [inputs, rules]);

  const set = <K extends keyof RothInputs>(key: K, value: RothInputs[K]) => {
    onChange({ ...inputs, [key]: value });
  };

  const verdictLabel =
    result.winner === 'tie'
      ? 'Exact Tax Parity'
      : result.winner === 'roth'
        ? 'Roth Advantage'
        : 'Traditional Advantage';

  const verdictTone =
    result.winner === 'tie'
      ? 'navy'
      : result.winner === 'roth'
        ? 'forest'
        : 'navy';

  return (
    <div className="flex flex-col gap-5">
      {/* KPI Broadsheet Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Active Marginal Bracket"
          value={fmtPercent(result.currentMarginalFederalPct, 0)}
          sublabel={`${fmtPercent(result.currentCombinedMarginalPct)} combined w/ state · ${fmtPercent(result.currentEffectiveFederalPct)} eff. fed`}
          tone="navy"
        />
        <KpiCard
          label="Break-Even Ret. Tax Rate"
          value={fmtPercent(result.breakEvenRetirementCombinedPct)}
          sublabel={`${fmtPercent(result.breakEvenRetirementFederalPct)} federal + ${fmtPercent(inputs.retirementStateTaxPct)} state`}
          tone="default"
        />
        <KpiCard
          label={`Outcome (${inputs.horizonYears} yrs)`}
          value={fmtSignedCurrency(result.deltaRothMinusTrad)}
          sublabel={`${verdictLabel} (Roth − Trad)`}
          tone={result.winner === 'roth' ? 'forest' : result.winner === 'traditional' ? 'navy' : 'default'}
        />
        <KpiCard
          label="Annual Tax Arbitrage"
          value={fmtCurrency(result.annualTaxSavings)}
          sublabel={
            inputs.reinvestTaxSavings
              ? `Roth eq. deposit ${fmtCurrency(result.effectiveRothContribution)}/yr`
              : 'Tax refund spent (not invested)'
          }
          tone={verdictTone}
        />
      </div>

      {/* Main two-column editorial split */}
      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-5 items-start">
        {/* Controls */}
        <section className="journal-panel journal-rule-top p-4 flex flex-col gap-3.5" aria-label="Roth vs Traditional Inputs">
          <div className="border-b border-[var(--border)] pb-2">
            <h2 className="font-editorial text-base font-semibold text-[var(--ink)]">
              Tax &amp; Contribution Assumptions
            </h2>
            <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
              Brackets sourced directly from IRS {inputs.taxYear} schedule.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <SelectField<TaxYear>
              label="Tax Year"
              value={inputs.taxYear}
              onChange={(v) => set('taxYear', v)}
              options={[
                { value: '2026', label: '2026 IRS' },
                { value: '2025', label: '2025 IRS' },
              ]}
            />
            <SelectField<FilingStatus>
              label="Filing Status"
              value={inputs.filingStatus}
              onChange={(v) => set('filingStatus', v)}
              options={[
                { value: 'married_jointly', label: 'Married Jointly' },
                { value: 'single', label: 'Single' },
              ]}
            />
          </div>

          <NumberField
            label="Current Taxable Income"
            prefix="$"
            value={inputs.currentTaxableIncome}
            min={0}
            step={1000}
            onChange={(v) => set('currentTaxableIncome', v)}
            hint={`After std. deduction (${fmtCurrency(rules.standard_deduction[inputs.filingStatus])})`}
          />

          <NumberField
            label="Annual Contribution"
            prefix="$"
            value={inputs.annualContribution}
            min={0}
            step={500}
            onChange={(v) => set('annualContribution', v)}
            hint={`401(k) cap ${fmtCurrency(rules.limits.k401_employee)} · IRA cap ${fmtCurrency(rules.limits.ira_contribution)}`}
          />

          <div className="grid grid-cols-2 gap-3">
            <NumberField
              label="Current State Tax"
              suffix="%"
              value={inputs.currentStateTaxPct}
              min={0}
              max={15}
              step={0.25}
              onChange={(v) => set('currentStateTaxPct', v)}
            />
            <NumberField
              label="Retirement State Tax"
              suffix="%"
              value={inputs.retirementStateTaxPct}
              min={0}
              max={15}
              step={0.25}
              onChange={(v) => set('retirementStateTaxPct', v)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <NumberField
              label="Ret. Fed Tax (Eff./Marg.)"
              suffix="%"
              value={inputs.retirementFederalTaxPct}
              min={0}
              max={50}
              step={0.5}
              onChange={(v) => set('retirementFederalTaxPct', v)}
            />
            <NumberField
              label="Expected Return"
              suffix="%"
              value={inputs.expectedNominalReturnPct}
              min={-5}
              max={20}
              step={0.25}
              onChange={(v) => set('expectedNominalReturnPct', v)}
            />
          </div>

          <RangeField
            label="Investment Horizon"
            min={5}
            max={45}
            value={inputs.horizonYears}
            valueDisplay={`${inputs.horizonYears} yrs`}
            onChange={(v) => set('horizonYears', v)}
          />

          <ToggleField
            label="Reinvest Traditional Tax Savings"
            checked={inputs.reinvestTaxSavings}
            onChange={(v) => set('reinvestTaxSavings', v)}
            description={
              inputs.reinvestTaxSavings
                ? 'Equal out-of-pocket budget: Roth receives C × (1 − t_now). Exact parity when tax rates match.'
                : 'Nominal dollar-for-dollar: tax refund is spent, creating an effective head start for Roth.'
            }
          />
        </section>

        {/* Chart & Analysis */}
        <div className="flex flex-col gap-5">
          <section className="journal-panel p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border)] pb-2">
              <h2 className="font-editorial text-base font-semibold text-[var(--ink)]">
                After-Tax Wealth Trajectory
              </h2>
              <span className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                Final Roth: <strong className="text-[var(--forest)]">{fmtCurrency(result.finalRothAfterTax)}</strong>
                {' · '}
                Final Trad. After-Tax: <strong className="text-[var(--navy-ink)]">{fmtCurrency(result.finalTraditionalAfterTax)}</strong>
              </span>
            </div>

            <RothWealthChart curve={result.curve} />

            <div className="border-t border-[var(--border)] pt-2.5 text-xs text-[var(--ink-muted)] leading-relaxed">
              {result.winner === 'tie' ? (
                <span>
                  Because your combined retirement rate ({fmtPercent(result.retirementCombinedTaxPct)}) equals your current combined marginal rate ({fmtPercent(result.currentCombinedMarginalPct)}) under equal after-tax funding, <strong>Roth and Traditional produce identical after-tax wealth</strong> in every year.
                </span>
              ) : result.winner === 'traditional' ? (
                <span>
                  <strong>Traditional leads by {fmtCurrency(Math.abs(result.deltaRothMinusTrad))}</strong> at year {inputs.horizonYears}. Every dollar shifted pre-tax avoids {fmtPercent(result.currentCombinedMarginalPct)} now and is withdrawn at {fmtPercent(result.retirementCombinedTaxPct)} later (break-even combined rate: {fmtPercent(result.breakEvenRetirementCombinedPct)}).
                </span>
              ) : (
                <span>
                  <strong>Roth leads by {fmtCurrency(result.deltaRothMinusTrad)}</strong> at year {inputs.horizonYears}.{' '}
                  {inputs.reinvestTaxSavings
                    ? `Your projected retirement combined rate (${fmtPercent(result.retirementCombinedTaxPct)}) exceeds today's marginal rate (${fmtPercent(result.currentCombinedMarginalPct)}).`
                    : 'Because Traditional tax savings are spent rather than reinvested, Roth compounds a larger net capital base.'}
                </span>
              )}
            </div>
          </section>

          {/* Marginal Bracket Table */}
          <section className="journal-panel p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border)] pb-2">
              <h3 className="font-editorial text-sm font-semibold text-[var(--ink)]">
                {inputs.taxYear} Federal Marginal Bracket Schedule ({inputs.filingStatus === 'married_jointly' ? 'Married Jointly' : 'Single'})
              </h3>
              <span className="text-[11px] text-[var(--ink-faint)] tabular-nums">
                HSA Self {fmtCurrency(rules.limits.hsa_self)} · Family {fmtCurrency(rules.limits.hsa_family)}
              </span>
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-label="Federal marginal tax bracket breakdown"
              className="table-wrapper"
            >
              <table className="text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[10.5px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                    <th className="py-2 px-2.5 text-left font-semibold">Rate</th>
                    <th className="py-2 px-2.5 text-left font-semibold">Taxable Income Band</th>
                    <th className="py-2 px-2.5 text-right font-semibold">Income in Band</th>
                    <th className="py-2 px-2.5 text-right font-semibold">Est. Tax</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {result.bracketBreakdown.map((row) => {
                    const isActive = row.rate === result.currentMarginalBracket.rate && row.taxableInBracket >= 0;
                    const isMarginal = Math.abs(row.rate - result.currentMarginalBracket.rate) < 1e-6;
                    return (
                      <tr
                        key={row.rate}
                        className={`border-b border-[var(--border)] last:border-b-0 ${
                          isMarginal ? 'bg-[var(--surface-subtle)] font-semibold' : ''
                        }`}
                      >
                        <td className="py-1.5 px-2.5 text-left">
                          {fmtPercent(row.rate * 100, 0)}
                          {isMarginal && (
                            <span className="ml-1.5 inline-block border border-[var(--navy-ink)] px-1 py-0 text-[9.5px] uppercase tracking-wider text-[var(--navy-ink)] rounded-[1px]">
                              Marginal
                            </span>
                          )}
                        </td>
                        <td className="py-1.5 px-2.5 text-left text-[var(--ink-muted)]">
                          {fmtCurrency(row.lower)} – {row.upper === null ? 'and above' : fmtCurrency(row.upper)}
                        </td>
                        <td className="py-1.5 px-2.5 text-right">
                          {isActive && row.taxableInBracket > 0 ? fmtCurrency(row.taxableInBracket) : '—'}
                        </td>
                        <td className="py-1.5 px-2.5 text-right">
                          {row.taxOwed > 0 ? fmtCurrency(row.taxOwed) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
