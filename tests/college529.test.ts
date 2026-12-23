import { describe, expect, it } from 'vitest';
import {
  projectChild529,
  ROTH_529_LIFETIME_ROLLOVER_CAP,
  runCollege529Model,
} from '../src/finance/college529';

describe('college529', () => {
  it('applies exact monthly compounding during accumulation phase', () => {
    const res = projectChild529(
      {
        id: 'c1',
        name: 'Test',
        currentAge: 8,
        collegeStartAge: 18,
        yearsInCollege: 4,
        currentBalance: 10_000,
        monthlyContribution: 500,
        annualCostToday: 25_000,
      },
      {
        expectedReturnPct: 6.0,
        collegeInflationPct: 4.0,
        stateTaxDeductionPct: 5.0,
      },
    );

    const rMonthly = Math.pow(1.06, 1 / 12) - 1;
    const n = 120;
    const expectedBal = 10_000 * Math.pow(1 + rMonthly, n) + 500 * ((Math.pow(1 + rMonthly, n) - 1) / rMonthly);

    expect(res.yearsUntilCollege).toBe(10);
    expect(res.projectedBalanceAtStart).toBeCloseTo(expectedBal, 2);
    expect(res.totalStateTaxSavings).toBeCloseTo(500 * 120 * 0.05, 2);
  });

  it('computes inflation-adjusted college costs across all years', () => {
    const res = projectChild529(
      {
        id: 'c2',
        name: 'Alex',
        currentAge: 10,
        collegeStartAge: 18,
        yearsInCollege: 4,
        currentBalance: 0,
        monthlyContribution: 0,
        annualCostToday: 20_000,
      },
      {
        expectedReturnPct: 0,
        collegeInflationPct: 5.0,
        stateTaxDeductionPct: 0,
      },
    );

    const expectedYear1 = 20_000 * Math.pow(1.05, 8);
    const expectedTotal =
      expectedYear1 +
      20_000 * Math.pow(1.05, 9) +
      20_000 * Math.pow(1.05, 10) +
      20_000 * Math.pow(1.05, 11);

    expect(res.annualCostsByYear[0].cost).toBeCloseTo(expectedYear1, 2);
    expect(res.totalProjectedCost).toBeCloseTo(expectedTotal, 2);
    expect(res.endingSurplusOrShortfall).toBeCloseTo(-expectedTotal, 2);
    expect(res.rothRolloverEligible).toBe(0);
  });

  it('caps unused balance eligible for Roth IRA rollover at exactly $35,000', () => {
    const res = projectChild529(
      {
        id: 'c3',
        name: 'Jordan',
        currentAge: 16,
        collegeStartAge: 18,
        yearsInCollege: 2,
        currentBalance: 200_000,
        monthlyContribution: 0,
        annualCostToday: 20_000,
      },
      {
        expectedReturnPct: 0,
        collegeInflationPct: 0,
        stateTaxDeductionPct: 0,
      },
    );

    // 200,000 - 40,000 = 160,000 surplus
    expect(res.endingSurplusOrShortfall).toBeCloseTo(160_000, 2);
    expect(res.rothRolloverEligible).toBe(ROTH_529_LIFETIME_ROLLOVER_CAP);
    expect(res.nonEligibleSurplus).toBeCloseTo(125_000, 2);
  });

  it('aggregates multiple children into summary metrics', () => {
    const summary = runCollege529Model({
      expectedReturnPct: 6,
      collegeInflationPct: 4,
      stateTaxDeductionPct: 5,
      children: [
        {
          id: 'a',
          name: 'A',
          currentAge: 10,
          collegeStartAge: 18,
          yearsInCollege: 4,
          currentBalance: 50_000,
          monthlyContribution: 300,
          annualCostToday: 25_000,
        },
        {
          id: 'b',
          name: 'B',
          currentAge: 6,
          collegeStartAge: 18,
          yearsInCollege: 4,
          currentBalance: 25_000,
          monthlyContribution: 400,
          annualCostToday: 25_000,
        },
      ],
    });

    expect(summary.children).toHaveLength(2);
    expect(summary.totalBalanceAtStart).toBeCloseTo(
      summary.children[0].projectedBalanceAtStart + summary.children[1].projectedBalanceAtStart,
      2,
    );
    expect(summary.totalProjectedCost).toBeCloseTo(
      summary.children[0].totalProjectedCost + summary.children[1].totalProjectedCost,
      2,
    );
  });
});
