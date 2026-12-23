import type { AnnualMarketRow, SequenceInputs } from './types';

export interface CohortSimulation {
  startYear: number;
  endYear: number;
  realPath: number[]; // length = horizonYears + 1
  endingRealWealth: number;
  depleted: boolean;
  depletionYearIndex: number | null; // 1..horizonYears
  first5RealReturnPct: number;
}

export interface FanPoint {
  year: number;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  min: number;
  max: number;
}

export interface SequenceResult {
  horizonYears: number;
  cohortCount: number;
  annualRealWithdrawalStart: number;
  effectiveWithdrawalRatePct: number;
  successRatePct: number;
  medianEndingRealWealth: number;
  p10EndingRealWealth: number;
  p90EndingRealWealth: number;
  worstCohort: CohortSimulation | null;
  bestCohort: CohortSimulation | null;
  worstFiveCohorts: CohortSimulation[];
  fan: FanPoint[];
  cohorts: CohortSimulation[];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function percentile(sortedValues: number[], p: number): number {
  if (sortedValues.length === 0) return 0;
  if (sortedValues.length === 1) return sortedValues[0];
  const idx = clamp(p, 0, 1) * (sortedValues.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const weight = idx - lo;
  return sortedValues[lo] * (1 - weight) + sortedValues[hi] * weight;
}

/**
 * Run rolling N-year historical sequence-of-returns stress test across every
 * contiguous window in `marketData` (e.g. 1928–2025).
 *
 * All plotted portfolio balances are expressed in constant Year-0 real dollars
 * with depletion strictly floored at $0.
 */
export function runSequenceModel(
  inputs: SequenceInputs,
  marketData: AnnualMarketRow[],
): SequenceResult {
  const startPort = Math.max(1_000, inputs.startingPortfolio);
  const stockW = clamp(inputs.stockAllocationPct, 0, 100) / 100;
  const bondW = 1 - stockW;
  const fee = clamp(inputs.expenseRatioPct, 0, 3) / 100;
  const horizon = Math.round(clamp(inputs.horizonYears, 15, 40));

  const annualRealWithdrawalStart =
    inputs.withdrawalMode === 'percent'
      ? startPort * (clamp(inputs.annualWithdrawalPct, 0, 20) / 100)
      : Math.max(0, inputs.annualWithdrawalDollar);

  const effectiveWithdrawalRatePct = (annualRealWithdrawalStart / startPort) * 100;

  if (marketData.length < horizon) {
    return {
      horizonYears: horizon,
      cohortCount: 0,
      annualRealWithdrawalStart,
      effectiveWithdrawalRatePct,
      successRatePct: 0,
      medianEndingRealWealth: 0,
      p10EndingRealWealth: 0,
      p90EndingRealWealth: 0,
      worstCohort: null,
      bestCohort: null,
      worstFiveCohorts: [],
      fan: [],
      cohorts: [],
    };
  }

  const cohortCount = marketData.length - horizon + 1;
  const cohorts: CohortSimulation[] = [];

  for (let startIdx = 0; startIdx < cohortCount; startIdx++) {
    const startYear = marketData[startIdx].year;
    const endYear = marketData[startIdx + horizon - 1].year;

    const realPath: number[] = [startPort];
    let balance = startPort;
    let cumulativeInflation = 1;
    let depleted = false;
    let depletionYearIndex: number | null = null;
    let first5Factor = 1;

    for (let y = 0; y < horizon; y++) {
      const row = marketData[startIdx + y];
      const nomStock = row.sp500 / 100;
      const nomBond = row.treasury10y / 100;
      const infl = row.cpi / 100;
      const nomBlended = stockW * nomStock + bondW * nomBond - fee;
      const realReturn = (1 + nomBlended) / (1 + infl) - 1;

      if (y < 5) {
        first5Factor *= 1 + realReturn;
      }

      if (depleted || balance <= 0) {
        balance = 0;
        depleted = true;
        if (depletionYearIndex === null) depletionYearIndex = y + 1;
        realPath.push(0);
        cumulativeInflation *= 1 + infl;
        continue;
      }

      // Real withdrawal for this year: constant if inflationAdjusted,
      // otherwise fixed nominal dollar amount eroded by cumulative CPI.
      const withdrawalReal = inputs.inflationAdjusted
        ? annualRealWithdrawalStart
        : annualRealWithdrawalStart / cumulativeInflation;

      balance = balance - withdrawalReal;
      if (balance <= 0) {
        balance = 0;
        depleted = true;
        depletionYearIndex = y + 1;
        realPath.push(0);
        cumulativeInflation *= 1 + infl;
        continue;
      }

      balance = Math.max(0, balance * (1 + realReturn));
      if (balance === 0) {
        depleted = true;
        depletionYearIndex = y + 1;
      }
      realPath.push(balance);
      cumulativeInflation *= 1 + infl;
    }

    const first5RealReturnPct = (Math.pow(Math.max(0, first5Factor), 1 / Math.min(5, horizon)) - 1) * 100;

    cohorts.push({
      startYear,
      endYear,
      realPath,
      endingRealWealth: realPath[realPath.length - 1],
      depleted,
      depletionYearIndex,
      first5RealReturnPct,
    });
  }

  // Percentile fan at each year index 0..horizon
  const fan: FanPoint[] = [];
  for (let y = 0; y <= horizon; y++) {
    const vals = cohorts.map((c) => c.realPath[y]).sort((a, b) => a - b);
    fan.push({
      year: y,
      p10: percentile(vals, 0.1),
      p25: percentile(vals, 0.25),
      p50: percentile(vals, 0.5),
      p75: percentile(vals, 0.75),
      p90: percentile(vals, 0.9),
      min: vals[0],
      max: vals[vals.length - 1],
    });
  }

  const survivors = cohorts.filter((c) => !c.depleted).length;
  const successRatePct = clamp((survivors / cohortCount) * 100, 0, 100);

  const sortedByWorst = [...cohorts].sort((a, b) => {
    if (a.endingRealWealth !== b.endingRealWealth) {
      return a.endingRealWealth - b.endingRealWealth;
    }
    const depA = a.depletionYearIndex ?? Number.POSITIVE_INFINITY;
    const depB = b.depletionYearIndex ?? Number.POSITIVE_INFINITY;
    if (depA !== depB) return depA - depB;
    return a.startYear - b.startYear;
  });

  const lastFan = fan[fan.length - 1];

  return {
    horizonYears: horizon,
    cohortCount,
    annualRealWithdrawalStart,
    effectiveWithdrawalRatePct,
    successRatePct,
    medianEndingRealWealth: lastFan.p50,
    p10EndingRealWealth: lastFan.p10,
    p90EndingRealWealth: lastFan.p90,
    worstCohort: sortedByWorst[0] ?? null,
    bestCohort: sortedByWorst[sortedByWorst.length - 1] ?? null,
    worstFiveCohorts: sortedByWorst.slice(0, 5),
    fan,
    cohorts,
  };
}
