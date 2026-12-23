import { describe, expect, it } from 'vitest';
import {
  computeMonthlyLoanPayment,
  runCarPaybackModel,
  runCleanEnergyPaybackModel,
} from '../src/finance/paybackModel';

describe('paybackModel', () => {
  it('computes clean energy NPV and exact simple/discounted break-even year', () => {
    // Net cost = $10,000, savings = $2,500/yr, 0% escalation, 0% maint, 0% discount -> payback = 4.0 yrs exactly
    const zeroDisc = runCleanEnergyPaybackModel({
      grossCost: 10_000,
      taxCreditPct: 0,
      flatRebate: 0,
      year1Savings: 2_500,
      annualEscalationPct: 0,
      annualMaintenance: 0,
      discountRatePct: 0,
      lifespanYears: 10,
      label: 'Test',
    });

    expect(zeroDisc.netUpfrontCost).toBe(10_000);
    expect(zeroDisc.simplePaybackYear).toBeCloseTo(4.0, 5);
    expect(zeroDisc.discountedPaybackYear).toBeCloseTo(4.0, 5);
    expect(zeroDisc.finalNPV).toBeCloseTo(15_000, 4);

    // With 30% tax credit and 8% discount rate, NPV matches manual sum
    const withDisc = runCleanEnergyPaybackModel({
      grossCost: 20_000,
      taxCreditPct: 30,
      flatRebate: 2_000,
      year1Savings: 3_000,
      annualEscalationPct: 0,
      annualMaintenance: 0,
      discountRatePct: 8,
      lifespanYears: 10,
      label: 'Solar',
    });
    expect(withDisc.netUpfrontCost).toBe(12_000);
    let expectedNPV = -12_000;
    for (let y = 1; y <= 10; y++) {
      expectedNPV += 3_000 / Math.pow(1.08, y);
    }
    expect(withDisc.finalNPV).toBeCloseTo(expectedNPV, 4);
    expect(withDisc.simplePaybackYear).toBeCloseTo(4.0, 4);
    expect(withDisc.discountedPaybackYear!).toBeGreaterThan(withDisc.simplePaybackYear!);
  });

  it('computes monthly loan payment accurately including 0% APR', () => {
    expect(computeMonthlyLoanPayment(24_000, 0, 4)).toBeCloseTo(500, 4);
    // Standard amortization: $20,000 at 6% APR over 5 years
    const r = 0.06 / 12;
    const expected = (20_000 * r) / (1 - Math.pow(1 + r, -60));
    expect(computeMonthlyLoanPayment(20_000, 6, 5)).toBeCloseTo(expected, 4);
  });

  it('recommends keeping when upgrade carries high debt and minimal operating savings', () => {
    const res = runCarPaybackModel({
      horizonYears: 8,
      annualMiles: 10_000,
      gasPricePerGallon: 3.5,
      opportunityReturnPct: 7,
      keepCurrentValue: 12_000,
      keepResaleValueEnd: 4_000,
      keepMpg: 28,
      keepAnnualMaintenance: 1_200,
      keepAnnualInsurance: 1_300,
      upgradePurchasePrice: 48_000,
      upgradeTradeInCredit: 12_000,
      upgradeResaleValueEnd: 18_000,
      upgradeLoanAprPct: 6.5,
      upgradeLoanTermYears: 5,
      upgradeMpg: 34,
      upgradeAnnualMaintenance: 700,
      upgradeAnnualInsurance: 1_900,
    });
    expect(res.recommendation).toBe('keep');
    expect(res.upgradeNetAdvantageNPV).toBeLessThan(0);
    expect(res.series).toHaveLength(9);
  });
});
