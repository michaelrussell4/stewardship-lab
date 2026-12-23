import type { CarPaybackInputs, CleanEnergyPaybackInputs } from './types';

export interface CarYearPoint {
  year: number;
  keepTotalCostFV: number; // cumulative future value of operating costs (incl. lost resale)
  upgradeTotalCostFV: number;
  keepNetAdvantage: number; // positive => keeping saves money in FV terms
  upgradeCumulativeNPV: number; // cumulative NPV of upgrading vs. keeping (positive => upgrade wins)
}

export interface CarPaybackResult {
  loanAmount: number;
  monthlyLoanPayment: number;
  annualFuelKeep: number;
  annualFuelUpgrade: number;
  totalKeepCostNPV: number;
  totalUpgradeCostNPV: number;
  upgradeNetAdvantageNPV: number; // positive => upgrade wins, negative => keep wins
  upgradeNetAdvantageFV: number;
  breakEvenYear: number | null;
  recommendation: 'keep' | 'upgrade' | 'even';
  series: CarYearPoint[];
}

export interface CleanEnergyYearPoint {
  year: number;
  annualNetCashflow: number;
  cumulativeNominal: number;
  cumulativeNPV: number;
}

export interface CleanEnergyPaybackResult {
  netUpfrontCost: number;
  taxCreditDollar: number;
  simplePaybackYear: number | null;
  discountedPaybackYear: number | null;
  totalNominalSavings: number;
  finalNPV: number;
  series: CleanEnergyYearPoint[];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function computeMonthlyLoanPayment(principal: number, annualAprPct: number, termYears: number): number {
  if (principal <= 0 || termYears <= 0) return 0;
  const n = Math.round(termYears * 12);
  const r = annualAprPct / 100 / 12;
  if (Math.abs(r) < 1e-9) return principal / n;
  return (principal * r) / (1 - Math.pow(1 + r, -n));
}

function remainingLoanBalance(
  principal: number,
  annualAprPct: number,
  termYears: number,
  monthsPaid: number,
): number {
  if (principal <= 0 || termYears <= 0) return 0;
  const n = Math.round(termYears * 12);
  if (monthsPaid >= n) return 0;
  const r = annualAprPct / 100 / 12;
  if (Math.abs(r) < 1e-9) return principal * (1 - monthsPaid / n);
  const pmt = computeMonthlyLoanPayment(principal, annualAprPct, termYears);
  return Math.max(0, principal * Math.pow(1 + r, monthsPaid) - pmt * ((Math.pow(1 + r, monthsPaid) - 1) / r));
}

function detectCrossingYear(points: Array<{ year: number; value: number }>): number | null {
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    if (prev.value < 0 && curr.value >= 0) {
      const span = curr.value - prev.value;
      if (Math.abs(span) < 1e-9) return curr.year;
      const frac = -prev.value / span;
      return prev.year + frac * (curr.year - prev.year);
    }
  }
  return null;
}

export function runCarPaybackModel(inputs: CarPaybackInputs): CarPaybackResult {
  const horizon = Math.round(clamp(inputs.horizonYears, 3, 15));
  const r = clamp(inputs.opportunityReturnPct, 0, 20) / 100;
  const miles = Math.max(0, inputs.annualMiles);
  const gas = Math.max(0, inputs.gasPricePerGallon);

  const annualFuelKeep = inputs.keepMpg > 0 ? (miles / inputs.keepMpg) * gas : 0;
  const annualFuelUpgrade = inputs.upgradeMpg > 0 ? (miles / inputs.upgradeMpg) * gas : 0;

  const netPurchaseAfterTrade = Math.max(0, inputs.upgradePurchasePrice - inputs.upgradeTradeInCredit);
  const loanTerm = Math.max(1, Math.round(inputs.upgradeLoanTermYears));
  const monthlyPayment = computeMonthlyLoanPayment(
    netPurchaseAfterTrade,
    Math.max(0, inputs.upgradeLoanAprPct),
    loanTerm,
  );
  const annualLoanPayment = monthlyPayment * 12;

  // Cash flow perspective of UPGRADING vs. KEEPING:
  // If you keep your current car, you retain `keepCurrentValue` (no new debt) and pay Keep operating costs.
  // If you upgrade, you surrender `upgradeTradeInCredit` (typically your current car's trade-in),
  // pay annual loan payments for `loanTerm` yrs, pay Upgrade operating costs, and receive resale minus remaining loan at end.
  // To stay apples-to-apples on Day 0:
  //   Upgrade Day 0 cash out = max(0, keepCurrentValue - upgradeTradeInCredit) is retained (negative cash out if trade-in < value? Actually handle cleanly:
  //   Keep starts with car valued at `keepCurrentValue`. Upgrade starts with car valued at `upgradePurchasePrice` funded by trade-in + loan.
  //   Difference in cash invested up front = upgradeTradeInCredit - keepCurrentValue (wait: if you sell keepCurrentValue and put trade-in down, cash surplus is keepCurrentValue - upgradeTradeInCredit).
  const day0UpgradeCashDelta = inputs.keepCurrentValue - inputs.upgradeTradeInCredit; // positive => cash freed up at t=0

  let keepCostPV = 0;
  let upgradeCostPV = 0;
  let keepCostFV = 0;
  let upgradeCostFV = 0;
  let cumNPVUpgradeMinusKeep = day0UpgradeCashDelta;

  const series: CarYearPoint[] = [
    {
      year: 0,
      keepTotalCostFV: 0,
      upgradeTotalCostFV: 0,
      keepNetAdvantage: -day0UpgradeCashDelta,
      upgradeCumulativeNPV: cumNPVUpgradeMinusKeep,
    },
  ];

  // Linear depreciation curve for intermediate-year resale estimates
  for (let y = 1; y <= horizon; y++) {
    const df = 1 / Math.pow(1 + r, y);
    const keepOp = annualFuelKeep + Math.max(0, inputs.keepAnnualMaintenance) + Math.max(0, inputs.keepAnnualInsurance);
    const loanThisYear = y <= loanTerm ? annualLoanPayment : 0;
    const upgradeOp =
      loanThisYear +
      annualFuelUpgrade +
      Math.max(0, inputs.upgradeAnnualMaintenance) +
      Math.max(0, inputs.upgradeAnnualInsurance);

    keepCostPV += keepOp * df;
    upgradeCostPV += upgradeOp * df;

    keepCostFV = keepCostFV * (1 + r) + keepOp;
    upgradeCostFV = upgradeCostFV * (1 + r) + upgradeOp;

    // Incremental cash flow of Upgrade minus Keep in year y (positive = upgrade saves cash)
    const annualDelta = keepOp - upgradeOp;
    cumNPVUpgradeMinusKeep += annualDelta * df;

    // Estimate intermediate equity differential for NPV trajectory
    const frac = y / horizon;
    const keepResaleY = inputs.keepCurrentValue + (inputs.keepResaleValueEnd - inputs.keepCurrentValue) * frac;
    const upgradeResaleY =
      inputs.upgradePurchasePrice + (inputs.upgradeResaleValueEnd - inputs.upgradePurchasePrice) * frac;
    const remLoanY = remainingLoanBalance(
      netPurchaseAfterTrade,
      Math.max(0, inputs.upgradeLoanAprPct),
      loanTerm,
      y * 12,
    );
    const equityDeltaY = upgradeResaleY - remLoanY - keepResaleY;

    const totalKeepCostAtY = keepCostFV + (inputs.keepCurrentValue - keepResaleY);
    const totalUpgradeCostAtY =
      upgradeCostFV + (inputs.upgradeTradeInCredit - (upgradeResaleY - remLoanY));

    series.push({
      year: y,
      keepTotalCostFV: totalKeepCostAtY,
      upgradeTotalCostFV: totalUpgradeCostAtY,
      keepNetAdvantage: totalUpgradeCostAtY - totalKeepCostAtY,
      upgradeCumulativeNPV: cumNPVUpgradeMinusKeep + equityDeltaY * df,
    });
  }

  const endDF = 1 / Math.pow(1 + r, horizon);
  const remLoanEnd = remainingLoanBalance(
    netPurchaseAfterTrade,
    Math.max(0, inputs.upgradeLoanAprPct),
    loanTerm,
    horizon * 12,
  );
  const totalKeepCostNPV = keepCostPV + inputs.keepCurrentValue - inputs.keepResaleValueEnd * endDF;
  const totalUpgradeCostNPV =
    upgradeCostPV + inputs.upgradeTradeInCredit - (inputs.upgradeResaleValueEnd - remLoanEnd) * endDF;

  const last = series[series.length - 1];
  const upgradeNetAdvantageNPV = totalKeepCostNPV - totalUpgradeCostNPV;
  const upgradeNetAdvantageFV = upgradeNetAdvantageNPV * Math.pow(1 + r, horizon);

  const breakEvenYear = detectCrossingYear(
    series.map((p) => ({ year: p.year, value: p.upgradeCumulativeNPV })),
  );

  const recommendation: CarPaybackResult['recommendation'] =
    Math.abs(upgradeNetAdvantageNPV) < 250
      ? 'even'
      : upgradeNetAdvantageNPV > 0
        ? 'upgrade'
        : 'keep';

  void last;

  return {
    loanAmount: netPurchaseAfterTrade,
    monthlyLoanPayment: monthlyPayment,
    annualFuelKeep,
    annualFuelUpgrade,
    totalKeepCostNPV,
    totalUpgradeCostNPV,
    upgradeNetAdvantageNPV,
    upgradeNetAdvantageFV,
    breakEvenYear,
    recommendation,
    series,
  };
}

export function runCleanEnergyPaybackModel(inputs: CleanEnergyPaybackInputs): CleanEnergyPaybackResult {
  const gross = Math.max(0, inputs.grossCost);
  const creditPct = clamp(inputs.taxCreditPct, 0, 100) / 100;
  const taxCreditDollar = gross * creditPct;
  const netUpfrontCost = Math.max(0, gross - taxCreditDollar - Math.max(0, inputs.flatRebate));
  const year1 = Math.max(0, inputs.year1Savings);
  const esc = clamp(inputs.annualEscalationPct, -5, 15) / 100;
  const maint = Math.max(0, inputs.annualMaintenance);
  const disc = clamp(inputs.discountRatePct, 0, 25) / 100;
  const lifespan = Math.round(clamp(inputs.lifespanYears, 5, 30));

  let cumNominal = -netUpfrontCost;
  let cumNPV = -netUpfrontCost;
  let totalNominalSavings = 0;

  const series: CleanEnergyYearPoint[] = [
    {
      year: 0,
      annualNetCashflow: -netUpfrontCost,
      cumulativeNominal: cumNominal,
      cumulativeNPV: cumNPV,
    },
  ];

  for (let y = 1; y <= lifespan; y++) {
    const grossSavings = year1 * Math.pow(1 + esc, y - 1);
    const netCash = grossSavings - maint;
    const discounted = netCash / Math.pow(1 + disc, y);
    cumNominal += netCash;
    cumNPV += discounted;
    totalNominalSavings += netCash;

    series.push({
      year: y,
      annualNetCashflow: netCash,
      cumulativeNominal: cumNominal,
      cumulativeNPV: cumNPV,
    });
  }

  const simplePaybackYear =
    netUpfrontCost === 0
      ? 0
      : detectCrossingYear(series.map((p) => ({ year: p.year, value: p.cumulativeNominal })));

  const discountedPaybackYear =
    netUpfrontCost === 0
      ? 0
      : detectCrossingYear(series.map((p) => ({ year: p.year, value: p.cumulativeNPV })));

  return {
    netUpfrontCost,
    taxCreditDollar,
    simplePaybackYear,
    discountedPaybackYear,
    totalNominalSavings,
    finalNPV: cumNPV,
    series,
  };
}
