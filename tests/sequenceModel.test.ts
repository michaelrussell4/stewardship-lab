import { describe, expect, it } from 'vitest';
import shillerJson from '../public/data/shiller_annual.json';
import { runSequenceModel } from '../src/finance/sequenceModel';
import type { AnnualMarketRow, ShillerDataset } from '../src/finance/types';

const shiller = shillerJson as ShillerDataset;

describe('sequenceModel', () => {
  it('loads 98 real historical years (1928–2025) and produces exact rolling cohort count', () => {
    expect(shiller.years.length).toBe(98);
    expect(shiller.years[0].year).toBe(1928);
    expect(shiller.years[shiller.years.length - 1].year).toBe(2025);

    const res30 = runSequenceModel(
      {
        startingPortfolio: 1_000_000,
        stockAllocationPct: 60,
        expenseRatioPct: 0.1,
        withdrawalMode: 'percent',
        annualWithdrawalDollar: 40_000,
        annualWithdrawalPct: 4.0,
        horizonYears: 30,
        inflationAdjusted: true,
      },
      shiller.years,
    );

    // 98 - 30 + 1 = 69 cohorts (1928..1996)
    expect(res30.cohortCount).toBe(69);
    expect(res30.cohorts[0].startYear).toBe(1928);
    expect(res30.cohorts[res30.cohorts.length - 1].startYear).toBe(1996);
    expect(res30.successRatePct).toBeGreaterThanOrEqual(0);
    expect(res30.successRatePct).toBeLessThanOrEqual(100);
    expect(res30.worstFiveCohorts).toHaveLength(5);
    expect(res30.fan).toHaveLength(31);
  });

  it('adjusts real returns accurately for inflation', () => {
    const synthetic: AnnualMarketRow[] = Array.from({ length: 15 }, (_, i) => ({
      year: 2000 + i,
      sp500: 10.0, // +10% nominal
      treasury10y: 10.0,
      cpi: 10.0, // +10% inflation => 0% exact real return
    }));

    const res = runSequenceModel(
      {
        startingPortfolio: 100_000,
        stockAllocationPct: 100,
        expenseRatioPct: 0,
        withdrawalMode: 'dollar',
        annualWithdrawalDollar: 0,
        annualWithdrawalPct: 0,
        horizonYears: 15,
        inflationAdjusted: true,
      },
      synthetic,
    );

    expect(res.cohortCount).toBe(1);
    expect(res.medianEndingRealWealth).toBeCloseTo(100_000, 4);
    expect(res.successRatePct).toBe(100);
  });

  it('floors depleted portfolios strictly at 0 and tracks depletion bounds', () => {
    const crashSeries: AnnualMarketRow[] = Array.from({ length: 20 }, (_, i) => ({
      year: 1990 + i,
      sp500: -15,
      treasury10y: -5,
      cpi: 3,
    }));

    const res = runSequenceModel(
      {
        startingPortfolio: 500_000,
        stockAllocationPct: 80,
        expenseRatioPct: 0.2,
        withdrawalMode: 'percent',
        annualWithdrawalDollar: 0,
        annualWithdrawalPct: 15,
        horizonYears: 15,
        inflationAdjusted: true,
      },
      crashSeries,
    );

    expect(res.successRatePct).toBe(0);
    for (const c of res.cohorts) {
      expect(c.depleted).toBe(true);
      expect(c.endingRealWealth).toBe(0);
      for (const v of c.realPath) {
        expect(v).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
