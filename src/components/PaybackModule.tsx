import { useMemo, useState } from 'react';
import { Car, Sun } from 'lucide-react';
import { runCarPaybackModel, runCleanEnergyPaybackModel } from '../finance/paybackModel';
import { fmtCurrency, fmtSignedCurrency, fmtYears } from '../finance/format';
import type { CarPaybackInputs, CleanEnergyPaybackInputs } from '../finance/types';
import { NumberField, RangeField } from './Field';
import { KpiCard } from './KpiCard';
import { CarPaybackChart, CleanEnergyNpvChart } from './charts/SvgCharts';

interface PaybackModuleProps {
  carInputs: CarPaybackInputs;
  onChangeCar: (next: CarPaybackInputs) => void;
  cleanInputs: CleanEnergyPaybackInputs;
  onChangeClean: (next: CleanEnergyPaybackInputs) => void;
}

const CLEAN_PRESETS: Array<{ label: string; data: Partial<CleanEnergyPaybackInputs> }> = [
  {
    label: 'Solar 8 kW',
    data: {
      label: 'Rooftop Solar Array (8 kW)',
      grossCost: 26_000,
      taxCreditPct: 30,
      flatRebate: 1_500,
      year1Savings: 2_350,
      annualEscalationPct: 3.5,
      annualMaintenance: 150,
      lifespanYears: 25,
    },
  },
  {
    label: 'EV Upgrade',
    data: {
      label: 'EV vs. Gas Price Premium',
      grossCost: 9_000,
      taxCreditPct: 0,
      flatRebate: 2_500,
      year1Savings: 1_450,
      annualEscalationPct: 2.5,
      annualMaintenance: -250,
      lifespanYears: 12,
    },
  },
  {
    label: 'Heat Pump',
    data: {
      label: 'Cold-Climate Heat Pump',
      grossCost: 14_500,
      taxCreditPct: 30,
      flatRebate: 1_200,
      year1Savings: 1_100,
      annualEscalationPct: 3.0,
      annualMaintenance: 100,
      lifespanYears: 18,
    },
  },
];

export function PaybackModule({
  carInputs,
  onChangeCar,
  cleanInputs,
  onChangeClean,
}: PaybackModuleProps) {
  const [subTab, setSubTab] = useState<'car' | 'clean'>('car');

  const carResult = useMemo(() => runCarPaybackModel(carInputs), [carInputs]);
  const cleanResult = useMemo(() => runCleanEnergyPaybackModel(cleanInputs), [cleanInputs]);

  const setCar = <K extends keyof CarPaybackInputs>(k: K, v: CarPaybackInputs[K]) =>
    onChangeCar({ ...carInputs, [k]: v });
  const setClean = <K extends keyof CleanEnergyPaybackInputs>(k: K, v: CleanEnergyPaybackInputs[K]) =>
    onChangeClean({ ...cleanInputs, [k]: v });

  return (
    <div className="flex flex-col gap-5">
      {/* Sub-tab bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)]">
        <div role="tablist" aria-label="Payback calculator mode" className="flex gap-1">
          <button
            type="button"
            role="tab"
            id="payback-tab-car"
            aria-selected={subTab === 'car'}
            onClick={() => setSubTab('car')}
            className="module-tab inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
          >
            <Car className="h-4 w-4" aria-hidden="true" />
            Keep vs. Upgrade Car
          </button>
          <button
            type="button"
            role="tab"
            id="payback-tab-clean"
            aria-selected={subTab === 'clean'}
            onClick={() => setSubTab('clean')}
            className="module-tab inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
          >
            <Sun className="h-4 w-4" aria-hidden="true" />
            EV / Solar Payback
          </button>
        </div>

        {subTab === 'clean' && (
          <div className="flex flex-wrap items-center gap-1.5 pb-1.5">
            <span className="text-[10.5px] uppercase tracking-[0.06em] text-[var(--ink-faint)] mr-1">
              Presets:
            </span>
            {CLEAN_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => onChangeClean({ ...cleanInputs, ...p.data })}
                className="journal-btn py-1 px-2.5 text-[11px]"
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {subTab === 'car' ? (
        <div role="tabpanel" aria-labelledby="payback-tab-car" className="flex flex-col gap-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiCard
              label="Economic Verdict (NPV)"
              value={
                carResult.recommendation === 'even'
                  ? 'Near Tie'
                  : carResult.recommendation === 'keep'
                    ? 'Keep Current Car'
                    : 'Upgrade Wins'
              }
              sublabel={`${fmtSignedCurrency(carResult.upgradeNetAdvantageNPV)} NPV (Upgrade − Keep)`}
              tone={carResult.recommendation === 'keep' ? 'forest' : carResult.recommendation === 'upgrade' ? 'navy' : 'default'}
            />
            <KpiCard
              label="Upgrade Loan Payment"
              value={`${fmtCurrency(carResult.monthlyLoanPayment)}/mo`}
              sublabel={`${fmtCurrency(carResult.loanAmount)} financed · ${carInputs.upgradeLoanTermYears} yrs @ ${carInputs.upgradeLoanAprPct}%`}
            />
            <KpiCard
              label="Annual Fuel Savings"
              value={fmtSignedCurrency(carResult.annualFuelKeep - carResult.annualFuelUpgrade)}
              sublabel={`Keep ${fmtCurrency(carResult.annualFuelKeep)} vs. Upg ${fmtCurrency(carResult.annualFuelUpgrade)}`}
              tone={carResult.annualFuelKeep > carResult.annualFuelUpgrade ? 'forest' : 'default'}
            />
            <KpiCard
              label="Opportunity Cost (FV)"
              value={fmtSignedCurrency(carResult.upgradeNetAdvantageFV)}
              sublabel={`Over ${carInputs.horizonYears} yrs @ ${carInputs.opportunityReturnPct}% VOO return`}
              tone={carResult.upgradeNetAdvantageFV >= 0 ? 'navy' : 'burgundy'}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-5 items-start">
            <section className="journal-panel journal-rule-top p-4 flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <RangeField
                  label="Horizon"
                  min={3}
                  max={15}
                  value={carInputs.horizonYears}
                  valueDisplay={`${carInputs.horizonYears} yrs`}
                  onChange={(v) => setCar('horizonYears', v)}
                />
                <NumberField
                  label="VOO Opp. Return"
                  suffix="%"
                  value={carInputs.opportunityReturnPct}
                  min={0}
                  max={15}
                  step={0.25}
                  onChange={(v) => setCar('opportunityReturnPct', v)}
                />
                <NumberField
                  label="Annual Miles"
                  value={carInputs.annualMiles}
                  min={0}
                  step={1000}
                  onChange={(v) => setCar('annualMiles', v)}
                />
                <NumberField
                  label="Gas $/gal"
                  prefix="$"
                  value={carInputs.gasPricePerGallon}
                  min={0}
                  step={0.1}
                  onChange={(v) => setCar('gasPricePerGallon', v)}
                />
              </div>

              <div className="border-t border-[var(--border)] pt-3 flex flex-col gap-2.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--forest)]">
                  Keep Current Vehicle
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  <NumberField label="Current Value" prefix="$" value={carInputs.keepCurrentValue} step={500} onChange={(v) => setCar('keepCurrentValue', v)} />
                  <NumberField label="End Resale" prefix="$" value={carInputs.keepResaleValueEnd} step={500} onChange={(v) => setCar('keepResaleValueEnd', v)} />
                  <NumberField label="MPG" value={carInputs.keepMpg} min={5} step={1} onChange={(v) => setCar('keepMpg', v)} />
                  <NumberField label="Maint. / yr" prefix="$" value={carInputs.keepAnnualMaintenance} step={100} onChange={(v) => setCar('keepAnnualMaintenance', v)} />
                  <NumberField label="Insurance / yr" prefix="$" value={carInputs.keepAnnualInsurance} step={100} onChange={(v) => setCar('keepAnnualInsurance', v)} />
                </div>
              </div>

              <div className="border-t border-[var(--border)] pt-3 flex flex-col gap-2.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--burgundy)]">
                  Upgrade Vehicle
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  <NumberField label="Purchase Price" prefix="$" value={carInputs.upgradePurchasePrice} step={1000} onChange={(v) => setCar('upgradePurchasePrice', v)} />
                  <NumberField label="Trade-In / Down" prefix="$" value={carInputs.upgradeTradeInCredit} step={500} onChange={(v) => setCar('upgradeTradeInCredit', v)} />
                  <NumberField label="End Resale" prefix="$" value={carInputs.upgradeResaleValueEnd} step={500} onChange={(v) => setCar('upgradeResaleValueEnd', v)} />
                  <NumberField label="Loan APR" suffix="%" value={carInputs.upgradeLoanAprPct} min={0} step={0.25} onChange={(v) => setCar('upgradeLoanAprPct', v)} />
                  <NumberField label="Loan Term (yrs)" value={carInputs.upgradeLoanTermYears} min={1} max={8} onChange={(v) => setCar('upgradeLoanTermYears', v)} />
                  <NumberField label="MPG" value={carInputs.upgradeMpg} min={5} step={1} onChange={(v) => setCar('upgradeMpg', v)} />
                  <NumberField label="Maint. / yr" prefix="$" value={carInputs.upgradeAnnualMaintenance} step={100} onChange={(v) => setCar('upgradeAnnualMaintenance', v)} />
                  <NumberField label="Insurance / yr" prefix="$" value={carInputs.upgradeAnnualInsurance} step={100} onChange={(v) => setCar('upgradeAnnualInsurance', v)} />
                </div>
              </div>
            </section>

            <section className="journal-panel p-4 flex flex-col gap-3">
              <div className="border-b border-[var(--border)] pb-2 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-editorial text-base font-semibold text-[var(--ink)]">
                  Cumulative Economic Cost (Incl. Opportunity Cost &amp; Depreciation)
                </h2>
                <span className="text-[11px] text-[var(--ink-faint)] tabular-nums">
                  Lower line wins · NPV break-even: {fmtYears(carResult.breakEvenYear)}
                </span>
              </div>
              <CarPaybackChart series={carResult.series} />
              <div className="border-t border-[var(--border)] pt-2.5 text-xs text-[var(--ink-muted)] leading-relaxed tabular-nums">
                Present-value total cost of ownership over {carInputs.horizonYears} years:{' '}
                <strong className="text-[var(--forest)]">Keep {fmtCurrency(carResult.totalKeepCostNPV)}</strong> vs.{' '}
                <strong className="text-[var(--burgundy)]">Upgrade {fmtCurrency(carResult.totalUpgradeCostNPV)}</strong>.
                Includes financing, depreciation, fuel, maintenance, insurance, and foregone investment return at {carInputs.opportunityReturnPct}%.
              </div>
            </section>
          </div>
        </div>
      ) : (
        <div role="tabpanel" aria-labelledby="payback-tab-clean" className="flex flex-col gap-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiCard
              label="Net Upfront Cost"
              value={fmtCurrency(cleanResult.netUpfrontCost)}
              sublabel={`Credit ${fmtCurrency(cleanResult.taxCreditDollar)} · Rebate ${fmtCurrency(cleanInputs.flatRebate)}`}
            />
            <KpiCard
              label="Simple Payback"
              value={fmtYears(cleanResult.simplePaybackYear)}
              sublabel="Undiscounted cumulative savings"
              tone={cleanResult.simplePaybackYear !== null ? 'forest' : 'burgundy'}
            />
            <KpiCard
              label="Discounted Break-Even"
              value={fmtYears(cleanResult.discountedPaybackYear)}
              sublabel={`vs. ${cleanInputs.discountRatePct}% VOO opportunity rate`}
              tone={cleanResult.discountedPaybackYear !== null ? 'navy' : 'burgundy'}
            />
            <KpiCard
              label={`Lifecycle NPV (${cleanInputs.lifespanYears} yrs)`}
              value={fmtSignedCurrency(cleanResult.finalNPV)}
              sublabel={`Nominal net savings ${fmtCurrency(cleanResult.totalNominalSavings)}`}
              tone={cleanResult.finalNPV >= 0 ? 'forest' : 'burgundy'}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-5 items-start">
            <section className="journal-panel journal-rule-top p-4 flex flex-col gap-3">
              <div className="border-b border-[var(--border)] pb-2">
                <h2 className="font-editorial text-base font-semibold text-[var(--ink)]">
                  {cleanInputs.label}
                </h2>
                <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                  Evaluate clean-energy capex against investing the net outlay in equities.
                </p>
              </div>

              <NumberField
                label="Gross Installed Cost"
                prefix="$"
                value={cleanInputs.grossCost}
                min={0}
                step={500}
                onChange={(v) => setClean('grossCost', v)}
              />
              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  label="Tax Credit"
                  suffix="%"
                  value={cleanInputs.taxCreditPct}
                  min={0}
                  max={100}
                  step={1}
                  onChange={(v) => setClean('taxCreditPct', v)}
                />
                <NumberField
                  label="Utility / State Rebate"
                  prefix="$"
                  value={cleanInputs.flatRebate}
                  min={0}
                  step={250}
                  onChange={(v) => setClean('flatRebate', v)}
                />
              </div>
              <NumberField
                label="Year-1 Fuel / Utility Savings"
                prefix="$"
                value={cleanInputs.year1Savings}
                min={0}
                step={100}
                onChange={(v) => setClean('year1Savings', v)}
              />
              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  label="Annual Escalation"
                  suffix="%"
                  value={cleanInputs.annualEscalationPct}
                  min={-5}
                  max={15}
                  step={0.25}
                  onChange={(v) => setClean('annualEscalationPct', v)}
                />
                <NumberField
                  label="Annual Maint."
                  prefix="$"
                  value={cleanInputs.annualMaintenance}
                  step={50}
                  onChange={(v) => setClean('annualMaintenance', v)}
                  hint="Negative = saves maint."
                />
              </div>
              <NumberField
                label="Discount / VOO Rate"
                suffix="%"
                value={cleanInputs.discountRatePct}
                min={0}
                max={20}
                step={0.25}
                onChange={(v) => setClean('discountRatePct', v)}
              />
              <RangeField
                label="Expected Lifespan"
                min={5}
                max={30}
                value={cleanInputs.lifespanYears}
                valueDisplay={`${cleanInputs.lifespanYears} yrs`}
                onChange={(v) => setClean('lifespanYears', v)}
              />
            </section>

            <section className="journal-panel p-4 flex flex-col gap-3">
              <div className="border-b border-[var(--border)] pb-2 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-editorial text-base font-semibold text-[var(--ink)]">
                  Cumulative Discounted NPV vs. Nominal Payback
                </h2>
                <span className="text-[11px] text-[var(--ink-faint)]">
                  Diamond marks exact discounted break-even
                </span>
              </div>
              <CleanEnergyNpvChart
                series={cleanResult.series}
                discountedBreakEven={cleanResult.discountedPaybackYear}
              />
              <div className="border-t border-[var(--border)] pt-2.5 text-xs text-[var(--ink-muted)] leading-relaxed tabular-nums">
                {cleanResult.finalNPV >= 0 ? (
                  <span>
                    <strong className="text-[var(--forest)]">Value-accretive investment:</strong> Clears a {cleanInputs.discountRatePct}% opportunity hurdle in{' '}
                    <strong>{fmtYears(cleanResult.discountedPaybackYear)}</strong> and generates{' '}
                    <strong>{fmtCurrency(cleanResult.finalNPV)}</strong> in net present value above investing the {fmtCurrency(cleanResult.netUpfrontCost)} outlay.
                  </span>
                ) : (
                  <span>
                    <strong className="text-[var(--burgundy)]">Below hurdle rate:</strong> Even if nominal savings recover upfront cost in {fmtYears(cleanResult.simplePaybackYear)}, discounting at {cleanInputs.discountRatePct}% leaves an NPV of{' '}
                    <strong>{fmtSignedCurrency(cleanResult.finalNPV)}</strong> over {cleanInputs.lifespanYears} years.
                  </span>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
