import { describe, expect, it } from 'vitest';
import benchmarksJson from '../public/data/benchmarks.json';
import {
  computeProgressiveTax,
  getMarginalBracket,
  runRothModel,
} from '../src/finance/rothModel';
import type { BenchmarksData, RothInputs } from '../src/finance/types';

const benchmarks = benchmarksJson as BenchmarksData;
const rules2026 = benchmarks.tax_years['2026'];

describe('rothModel', () => {
  it('calculates progressive federal tax accurately across 2026 single brackets', () => {
    const brackets = rules2026.brackets.single;
    // $0 -> $0
    expect(computeProgressiveTax(0, brackets)).toBe(0);
    // $12,400 -> all in 10% bracket = $1,240
    expect(computeProgressiveTax(12_400, brackets)).toBeCloseTo(1_240, 2);
    // $50,400 -> $1,240 + 0.12 * (50,400 - 12,400) = $1,240 + $4,560 = $5,800
    expect(computeProgressiveTax(50_400, brackets)).toBeCloseTo(5_800, 2);
    // $120,000 -> $5,800 + 0.22*(105,700 - 50,400) + 0.24*(120,000 - 105,700)
    const expected = 5_800 + 0.22 * (105_700 - 50_400) + 0.24 * (120_000 - 105_700);
    expect(computeProgressiveTax(120_000, brackets)).toBeCloseTo(expected, 2);
    expect(getMarginalBracket(120_000, brackets).rate).toBe(0.24);
  });

  it('guarantees exact Roth === Traditional after-tax equivalence when tax rates match', () => {
    const base: RothInputs = {
      taxYear: '2026',
      filingStatus: 'married_jointly',
      currentTaxableIncome: 180_000, // 22% federal marginal bracket
      annualContribution: 24_500,
      currentStateTaxPct: 5.0,
      retirementFederalTaxPct: 22.0, // matches current 22%
      retirementStateTaxPct: 5.0, // matches current 5%
      expectedNominalReturnPct: 7.5,
      horizonYears: 30,
      reinvestTaxSavings: true,
    };

    const result = runRothModel(base, rules2026);
    expect(result.currentMarginalFederalPct).toBe(22);
    expect(result.currentCombinedMarginalPct).toBeCloseTo(27, 6);
    expect(result.breakEvenRetirementCombinedPct).toBeCloseTo(27, 6);
    expect(result.winner).toBe('tie');
    expect(result.finalRothAfterTax).toBeCloseTo(result.finalTraditionalAfterTax, 6);
    expect(result.deltaRothMinusTrad).toBeCloseTo(0, 6);

    // Every single year in the curve should also match exactly
    for (const pt of result.curve) {
      expect(pt.rothAfterTax).toBeCloseTo(pt.traditionalAfterTax, 6);
    }
  });

  it('favors Traditional when retirement tax rate is lower than current rate (equal budget)', () => {
    const result = runRothModel(
      {
        taxYear: '2026',
        filingStatus: 'married_jointly',
        currentTaxableIncome: 300_000, // 24%
        annualContribution: 24_500,
        currentStateTaxPct: 6,
        retirementFederalTaxPct: 12,
        retirementStateTaxPct: 0,
        expectedNominalReturnPct: 7,
        horizonYears: 25,
        reinvestTaxSavings: true,
      },
      rules2026,
    );
    expect(result.currentMarginalFederalPct).toBe(24);
    expect(result.winner).toBe('traditional');
    expect(result.finalTraditionalAfterTax).toBeGreaterThan(result.finalRothAfterTax);
  });

  it('favors Roth when tax savings are spent instead of reinvested', () => {
    const result = runRothModel(
      {
        taxYear: '2026',
        filingStatus: 'single',
        currentTaxableIncome: 150_000, // 24%
        annualContribution: 7_500,
        currentStateTaxPct: 4,
        retirementFederalTaxPct: 24,
        retirementStateTaxPct: 4,
        expectedNominalReturnPct: 7,
        horizonYears: 25,
        reinvestTaxSavings: false,
      },
      rules2026,
    );
    expect(result.winner).toBe('roth');
    expect(result.finalRothAfterTax).toBeGreaterThan(result.finalTraditionalAfterTax);
  });
});
