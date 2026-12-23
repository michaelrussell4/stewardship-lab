import { useMemo } from 'react';
import { Plus, Trash2, Award } from 'lucide-react';
import {
  ROTH_529_LIFETIME_ROLLOVER_CAP,
  runCollege529Model,
} from '../finance/college529';
import { fmtCurrency, fmtPercent, fmtSignedCurrency } from '../finance/format';
import type { Child529, College529Inputs } from '../finance/types';
import { NumberField } from './Field';
import { KpiCard } from './KpiCard';

interface College529ModuleProps {
  inputs: College529Inputs;
  onChange: (next: College529Inputs) => void;
  giftExclusion529: number;
}

export function College529Module({ inputs, onChange, giftExclusion529 }: College529ModuleProps) {
  const summary = useMemo(() => runCollege529Model(inputs), [inputs]);

  const updateChild = (id: string, patch: Partial<Child529>) => {
    onChange({
      ...inputs,
      children: inputs.children.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  };

  const addChild = () => {
    const nextIdx = inputs.children.length + 1;
    const newChild: Child529 = {
      id: `child-${Date.now()}`,
      name: `Child ${nextIdx}`,
      currentAge: 3,
      collegeStartAge: 18,
      yearsInCollege: 4,
      currentBalance: 5_000,
      monthlyContribution: 350,
      annualCostToday: 30_000,
    };
    onChange({ ...inputs, children: [...inputs.children, newChild] });
  };

  const removeChild = (id: string) => {
    if (inputs.children.length <= 1) return;
    onChange({
      ...inputs,
      children: inputs.children.filter((c) => c.id !== id),
    });
  };

  return (
    <div className="flex flex-col gap-5">
      {/* KPI Broadsheet Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Combined Funded Ratio"
          value={fmtPercent(summary.weightedFundedPct, 0)}
          sublabel={`${fmtCurrency(summary.totalBalanceAtStart, { compact: true })} projected at matriculation`}
          tone={summary.weightedFundedPct >= 100 ? 'forest' : 'navy'}
        />
        <KpiCard
          label="Projected Total Cost"
          value={fmtCurrency(summary.totalProjectedCost)}
          sublabel={`Inflated at ${fmtPercent(inputs.collegeInflationPct)}/yr across ${inputs.children.length} ${inputs.children.length === 1 ? 'child' : 'children'}`}
        />
        <KpiCard
          label="Net Ending Balance"
          value={fmtSignedCurrency(summary.totalSurplusOrShortfall)}
          sublabel={summary.totalSurplusOrShortfall >= 0 ? 'Aggregate surplus' : 'Aggregate shortfall'}
          tone={summary.totalSurplusOrShortfall >= 0 ? 'forest' : 'burgundy'}
        />
        <KpiCard
          label="Roth Rollover Eligible"
          value={fmtCurrency(summary.totalRothRolloverEligible)}
          sublabel={`Capped at ${fmtCurrency(ROTH_529_LIFETIME_ROLLOVER_CAP)}/beneficiary · Tax saved ${fmtCurrency(summary.totalStateTaxSavings)}`}
          tone={summary.totalRothRolloverEligible > 0 ? 'forest' : 'default'}
        />
      </div>

      {/* Shared assumptions bar */}
      <section className="journal-panel journal-rule-top p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-2.5">
          <div>
            <h2 className="font-editorial text-base font-semibold text-[var(--ink)]">
              Shared Portfolio &amp; Tax Assumptions
            </h2>
            <p className="text-[11px] text-[var(--ink-muted)] mt-0.5 tabular-nums">
              Annual gift exclusion: {fmtCurrency(giftExclusion529)}/donor · 5-yr superfund option:{' '}
              {fmtCurrency(giftExclusion529 * 5)} single / {fmtCurrency(giftExclusion529 * 10)} married.
            </p>
          </div>
          <button type="button" onClick={addChild} className="journal-btn journal-btn-primary">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Beneficiary
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <NumberField
            label="Expected Annual Return"
            suffix="%"
            value={inputs.expectedReturnPct}
            min={0}
            max={15}
            step={0.25}
            onChange={(v) => onChange({ ...inputs, expectedReturnPct: v })}
            hint="Monthly compounding applied"
          />
          <NumberField
            label="College Cost Inflation"
            suffix="%"
            value={inputs.collegeInflationPct}
            min={0}
            max={12}
            step={0.25}
            onChange={(v) => onChange({ ...inputs, collegeInflationPct: v })}
            hint="Applied through final college year"
          />
          <NumberField
            label="State Tax Deduction / Credit"
            suffix="%"
            value={inputs.stateTaxDeductionPct}
            min={0}
            max={12}
            step={0.25}
            onChange={(v) => onChange({ ...inputs, stateTaxDeductionPct: v })}
            hint="Estimated savings on new contributions"
          />
        </div>
      </section>

      {/* Per-child cards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {inputs.children.map((child) => {
          const proj = summary.children.find((p) => p.id === child.id)!;
          const barWidth = Math.min(100, Math.max(0, proj.fundedPct));
          const isFunded = proj.endingSurplusOrShortfall >= 0;

          return (
            <article key={child.id} className="journal-panel p-4 flex flex-col gap-3.5">
              <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-2.5">
                <div className="flex-1 min-w-0">
                  <label className="sr-only" htmlFor={`name-${child.id}`}>
                    Child name
                  </label>
                  <input
                    id={`name-${child.id}`}
                    type="text"
                    value={child.name}
                    onChange={(e) => updateChild(child.id, { name: e.target.value })}
                    className="font-editorial text-lg font-semibold bg-transparent border-b border-transparent hover:border-[var(--border-strong)] focus:border-[var(--navy-ink)] focus:outline-none text-[var(--ink)] w-full max-w-[240px]"
                  />
                  <div className="text-[11px] text-[var(--ink-muted)] mt-0.5 tabular-nums">
                    {proj.yearsUntilCollege} yrs until college · {child.yearsInCollege}-yr horizon · Start bal:{' '}
                    <strong>{fmtCurrency(proj.projectedBalanceAtStart)}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={inputs.children.length <= 1}
                  onClick={() => removeChild(child.id)}
                  className="journal-btn p-1.5 disabled:opacity-35"
                  aria-label={`Remove ${child.name}`}
                  title="Remove child"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* Funded Progress Bar */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
                  <span className="font-semibold text-[var(--ink)]">
                    {fmtPercent(proj.fundedPct, 0)} Funded at Matriculation
                  </span>
                  <span className={isFunded ? 'text-[var(--forest)] font-semibold' : 'text-[var(--burgundy)] font-semibold'}>
                    {isFunded ? 'Surplus: ' : 'Shortfall: '}
                    {fmtCurrency(Math.abs(proj.endingSurplusOrShortfall))}
                  </span>
                </div>
                <div
                  className="h-2.5 w-full bg-[var(--surface-subtle)] border border-[var(--border)] overflow-hidden"
                  role="progressbar"
                  aria-valuenow={Math.round(proj.fundedPct)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${child.name} college funding percentage`}
                >
                  <div
                    className="h-full transition-all duration-200"
                    style={{
                      width: `${barWidth}%`,
                      backgroundColor: isFunded ? 'var(--forest)' : proj.fundedPct >= 75 ? 'var(--navy-ink)' : 'var(--burgundy)',
                    }}
                  />
                </div>
                {!isFunded && proj.yearsUntilCollege > 0 && (
                  <span className="text-[11px] text-[var(--ink-faint)] tabular-nums">
                    Required monthly contribution for 100% funding:{' '}
                    <strong className="text-[var(--ink)]">{fmtCurrency(proj.monthlyNeededForFullFunding)}/mo</strong>
                  </span>
                )}
              </div>

              {/* Inputs grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <NumberField
                  label="Current Age"
                  value={child.currentAge}
                  min={0}
                  max={25}
                  onChange={(v) => updateChild(child.id, { currentAge: v })}
                />
                <NumberField
                  label="College Start Age"
                  value={child.collegeStartAge}
                  min={14}
                  max={30}
                  onChange={(v) => updateChild(child.id, { collegeStartAge: v })}
                />
                <NumberField
                  label="Years in College"
                  value={child.yearsInCollege}
                  min={1}
                  max={8}
                  onChange={(v) => updateChild(child.id, { yearsInCollege: v })}
                />
                <NumberField
                  label="Current 529 Bal."
                  prefix="$"
                  value={child.currentBalance}
                  min={0}
                  step={1000}
                  onChange={(v) => updateChild(child.id, { currentBalance: v })}
                />
                <NumberField
                  label="Monthly Contrib."
                  prefix="$"
                  value={child.monthlyContribution}
                  min={0}
                  step={50}
                  onChange={(v) => updateChild(child.id, { monthlyContribution: v })}
                />
                <NumberField
                  label="Annual Cost (Today)"
                  prefix="$"
                  value={child.annualCostToday}
                  min={0}
                  step={1000}
                  onChange={(v) => updateChild(child.id, { annualCostToday: v })}
                />
              </div>

              {/* SECURE 2.0 Roth IRA Rollover Callout */}
              <div
                className={`border px-3 py-2.5 text-xs rounded-[2px] flex flex-col gap-1 tabular-nums ${
                  proj.rothRolloverEligible > 0
                    ? 'border-[var(--forest)] bg-[var(--surface-subtle)]'
                    : 'border-[var(--border)] bg-[var(--surface-subtle)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink)]">
                    <Award
                      className="h-3.5 w-3.5"
                      style={{ color: proj.rothRolloverEligible > 0 ? 'var(--forest)' : 'var(--ink-faint)' }}
                      aria-hidden="true"
                    />
                    SECURE 2.0 Roth IRA Rollover Eligibility
                  </span>
                  <span className={`font-semibold ${proj.rothRolloverEligible > 0 ? 'text-[var(--forest)]' : 'text-[var(--ink-muted)]'}`}>
                    {fmtCurrency(proj.rothRolloverEligible)} / $35,000
                  </span>
                </div>
                <span className="text-[11px] text-[var(--ink-muted)] leading-snug">
                  {proj.rothRolloverEligible > 0
                    ? proj.nonEligibleSurplus > 0
                      ? `Full $35,000 lifetime cap available; ${fmtCurrency(proj.nonEligibleSurplus)} excess remains subject to beneficiary change or non-qualified withdrawal rules.`
                      : `Leftover balance qualifies for tax-free rollover into ${child.name}'s Roth IRA (subject to 15-yr account age & annual IRA limits).`
                    : 'No projected surplus yet. Overfunding up to $35,000 per child can seed a beneficiary Roth IRA.'}
                </span>
              </div>
            </article>
          );
        })}
      </div>

      {/* Projected Tuition Schedule Table */}
      <section className="journal-panel p-4 flex flex-col gap-2.5">
        <h3 className="font-editorial text-sm font-semibold text-[var(--ink)] border-b border-[var(--border)] pb-2">
          Per-Child Projection Summary
        </h3>
        <div tabIndex={0} role="region" aria-label="Per-child 529 projection summary" className="table-wrapper">
          <table className="text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] text-[10.5px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                <th className="py-2 px-2.5 text-left font-semibold">Beneficiary</th>
                <th className="py-2 px-2.5 text-right font-semibold">Yrs Out</th>
                <th className="py-2 px-2.5 text-right font-semibold">Projected 529</th>
                <th className="py-2 px-2.5 text-right font-semibold">Infl. Total Cost</th>
                <th className="py-2 px-2.5 text-right font-semibold">State Tax Saved</th>
                <th className="py-2 px-2.5 text-right font-semibold">Roth Rollover</th>
                <th className="py-2 px-2.5 text-right font-semibold">Ending Net</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {summary.children.map((p) => (
                <tr key={p.id} className="border-b border-[var(--border)] last:border-b-0">
                  <th className="py-2 px-2.5 text-left font-semibold">{p.name}</th>
                  <td className="py-2 px-2.5 text-right text-[var(--ink-muted)]">{p.yearsUntilCollege}</td>
                  <td className="py-2 px-2.5 text-right">{fmtCurrency(p.projectedBalanceAtStart)}</td>
                  <td className="py-2 px-2.5 text-right">{fmtCurrency(p.totalProjectedCost)}</td>
                  <td className="py-2 px-2.5 text-right text-[var(--navy-ink)]">{fmtCurrency(p.totalStateTaxSavings)}</td>
                  <td className="py-2 px-2.5 text-right text-[var(--forest)]">
                    {p.rothRolloverEligible > 0 ? fmtCurrency(p.rothRolloverEligible) : '—'}
                  </td>
                  <td
                    className={`py-2 px-2.5 text-right font-semibold ${
                      p.endingSurplusOrShortfall >= 0 ? 'text-[var(--forest)]' : 'text-[var(--burgundy)]'
                    }`}
                  >
                    {fmtSignedCurrency(p.endingSurplusOrShortfall)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
