import type { Child529, College529Inputs } from './types';

export const ROTH_529_LIFETIME_ROLLOVER_CAP = 35_000;

export interface Child529Projection {
  id: string;
  name: string;
  yearsUntilCollege: number;
  yearsInCollege: number;
  projectedBalanceAtStart: number;
  totalProjectedCost: number; // inflation-adjusted sum across college years
  annualCostsByYear: Array<{ yearNumber: number; age: number; cost: number }>;
  totalContributions: number;
  totalStateTaxSavings: number;
  endingSurplusOrShortfall: number; // positive = surplus after final year, negative = shortfall
  fundedPct: number; // 0..100+ (capped at display separately if desired)
  rothRolloverEligible: number; // min(max(0, endingSurplus), 35000)
  nonEligibleSurplus: number; // max(0, endingSurplus - 35000)
  monthlyNeededForFullFunding: number;
}

export interface College529Summary {
  children: Child529Projection[];
  totalBalanceAtStart: number;
  totalProjectedCost: number;
  totalSurplusOrShortfall: number;
  totalStateTaxSavings: number;
  totalRothRolloverEligible: number;
  weightedFundedPct: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Project an individual child's 529 account with monthly compounding
 * during accumulation and inflation-adjusted annual withdrawals during college.
 */
export function projectChild529(
  child: Child529,
  shared: Pick<College529Inputs, 'expectedReturnPct' | 'collegeInflationPct' | 'stateTaxDeductionPct'>,
): Child529Projection {
  const rAnnual = clamp(shared.expectedReturnPct, -5, 20) / 100;
  const rMonthly = Math.pow(1 + rAnnual, 1 / 12) - 1;
  const infl = clamp(shared.collegeInflationPct, 0, 15) / 100;
  const stateDed = clamp(shared.stateTaxDeductionPct, 0, 15) / 100;

  const yearsUntilCollege = Math.max(0, Math.round(child.collegeStartAge - child.currentAge));
  const yearsInCollege = Math.max(1, Math.round(child.yearsInCollege));
  const startBalance = Math.max(0, child.currentBalance);
  const monthlyContrib = Math.max(0, child.monthlyContribution);
  const annualCostToday = Math.max(0, child.annualCostToday);

  // Accumulation phase (monthly compounding with end-of-month contributions)
  const accumMonths = yearsUntilCollege * 12;
  let balance = startBalance;
  for (let m = 0; m < accumMonths; m++) {
    balance = balance * (1 + rMonthly) + monthlyContrib;
  }
  const projectedBalanceAtStart = balance;

  // College drawdown phase: beginning-of-year tuition withdrawal, remaining grows monthly
  const annualCostsByYear: Child529Projection['annualCostsByYear'] = [];
  let totalProjectedCost = 0;
  let totalDrawdownMonthsContrib = 0;
  let presentValueOfCostsAtStart = 0;

  for (let y = 0; y < yearsInCollege; y++) {
    const yearsFromNow = yearsUntilCollege + y;
    const inflatedCost = annualCostToday * Math.pow(1 + infl, yearsFromNow);
    annualCostsByYear.push({
      yearNumber: y + 1,
      age: child.collegeStartAge + y,
      cost: inflatedCost,
    });
    totalProjectedCost += inflatedCost;
    presentValueOfCostsAtStart += inflatedCost / Math.pow(1 + rAnnual, y);

    balance -= inflatedCost;
    // Continue monthly compounding across the academic year (contributions stop during college)
    for (let m = 0; m < 12; m++) {
      balance = balance * (1 + rMonthly);
    }
    totalDrawdownMonthsContrib += 0;
  }
  void totalDrawdownMonthsContrib;

  // Discount ending balance back to college start to compute funded % cleanly without distorting for growth during college
  const endingBalance = balance;
  const pvOfEnding = endingBalance / Math.pow(1 + rAnnual, yearsInCollege);
  // Funded % based on assets available at college start vs PV of tuition stream at college start
  const fundedPct =
    presentValueOfCostsAtStart > 0
      ? Math.max(0, (projectedBalanceAtStart / presentValueOfCostsAtStart) * 100)
      : 100;

  // Monthly contribution needed during accumulation to reach presentValueOfCostsAtStart
  let monthlyNeededForFullFunding = 0;
  if (yearsUntilCollege > 0 && presentValueOfCostsAtStart > 0) {
    const fvExisting = startBalance * Math.pow(1 + rMonthly, accumMonths);
    const gap = Math.max(0, presentValueOfCostsAtStart - fvExisting);
    if (gap > 0) {
      if (Math.abs(rMonthly) < 1e-9) {
        monthlyNeededForFullFunding = gap / accumMonths;
      } else {
        monthlyNeededForFullFunding = (gap * rMonthly) / (Math.pow(1 + rMonthly, accumMonths) - 1);
      }
    }
  }

  const totalContributions = startBalance + monthlyContrib * accumMonths;
  const totalStateTaxSavings = monthlyContrib * accumMonths * stateDed;

  // Exact SECURE 2.0 $35,000 lifetime Roth IRA rollover rule
  const surplus = Math.max(0, endingBalance);
  const rothRolloverEligible = Math.min(surplus, ROTH_529_LIFETIME_ROLLOVER_CAP);
  const nonEligibleSurplus = Math.max(0, surplus - ROTH_529_LIFETIME_ROLLOVER_CAP);

  // If ending balance is negative, reflect shortfall in college-start-equivalent dollars? No: actual final balance is clear & matches drawdown simulation.
  void pvOfEnding;

  return {
    id: child.id,
    name: child.name.trim() || 'Child',
    yearsUntilCollege,
    yearsInCollege,
    projectedBalanceAtStart,
    totalProjectedCost,
    annualCostsByYear,
    totalContributions,
    totalStateTaxSavings,
    endingSurplusOrShortfall: endingBalance,
    fundedPct,
    rothRolloverEligible,
    nonEligibleSurplus,
    monthlyNeededForFullFunding,
  };
}

export function runCollege529Model(inputs: College529Inputs): College529Summary {
  const projections = inputs.children.map((child) => projectChild529(child, inputs));

  const totalBalanceAtStart = projections.reduce((acc, c) => acc + c.projectedBalanceAtStart, 0);
  const totalProjectedCost = projections.reduce((acc, c) => acc + c.totalProjectedCost, 0);
  const totalSurplusOrShortfall = projections.reduce((acc, c) => acc + c.endingSurplusOrShortfall, 0);
  const totalStateTaxSavings = projections.reduce((acc, c) => acc + c.totalStateTaxSavings, 0);
  const totalRothRolloverEligible = projections.reduce((acc, c) => acc + c.rothRolloverEligible, 0);

  const totalPVTarget = projections.reduce((acc, c) => {
    const pv = c.fundedPct > 0 ? c.projectedBalanceAtStart / (c.fundedPct / 100) : 0;
    return acc + pv;
  }, 0);
  const weightedFundedPct = totalPVTarget > 0 ? (totalBalanceAtStart / totalPVTarget) * 100 : 100;

  return {
    children: projections,
    totalBalanceAtStart,
    totalProjectedCost,
    totalSurplusOrShortfall,
    totalStateTaxSavings,
    totalRothRolloverEligible,
    weightedFundedPct,
  };
}
