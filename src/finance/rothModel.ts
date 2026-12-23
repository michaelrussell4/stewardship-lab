import type { FilingStatus, RothInputs, TaxBracket, TaxYearRules } from './types';

export interface RothYearPoint {
  year: number;
  rothAfterTax: number;
  traditionalAfterTax: number;
  traditionalPreTax: number;
  deltaRothMinusTrad: number; // positive => Roth ahead
  cumulativeContributed: number;
}

export interface RothResult {
  currentMarginalFederalPct: number;
  currentMarginalBracket: TaxBracket;
  currentEffectiveFederalPct: number;
  currentCombinedMarginalPct: number;
  retirementCombinedTaxPct: number;
  breakEvenRetirementCombinedPct: number;
  breakEvenRetirementFederalPct: number;
  effectiveRothContribution: number;
  annualTaxSavings: number;
  finalRothAfterTax: number;
  finalTraditionalAfterTax: number;
  finalTraditionalPreTax: number;
  deltaRothMinusTrad: number;
  winner: 'roth' | 'traditional' | 'tie';
  curve: RothYearPoint[];
  bracketBreakdown: Array<{
    rate: number;
    lower: number;
    upper: number | null;
    taxableInBracket: number;
    taxOwed: number;
  }>;
}

/**
 * Compute progressive federal income tax owed on taxable income (after deduction).
 */
export function computeProgressiveTax(taxableIncome: number, brackets: TaxBracket[]): number {
  const income = Math.max(0, taxableIncome);
  let tax = 0;
  let prevCap = 0;

  for (const bracket of brackets) {
    if (income <= prevCap) break;
    const ceiling = bracket.upTo ?? Number.POSITIVE_INFINITY;
    const slice = Math.min(income, ceiling) - prevCap;
    if (slice > 0) {
      tax += slice * bracket.rate;
    }
    prevCap = ceiling;
  }
  return tax;
}

/**
 * Return the active marginal bracket for a given taxable income.
 */
export function getMarginalBracket(taxableIncome: number, brackets: TaxBracket[]): TaxBracket {
  const income = Math.max(0, taxableIncome);
  for (const bracket of brackets) {
    if (bracket.upTo === null || income <= bracket.upTo) {
      return bracket;
    }
  }
  return brackets[brackets.length - 1];
}

export function computeBracketBreakdown(taxableIncome: number, brackets: TaxBracket[]) {
  const income = Math.max(0, taxableIncome);
  let prevCap = 0;
  return brackets.map((bracket) => {
    const ceiling = bracket.upTo ?? Number.POSITIVE_INFINITY;
    const taxableInBracket = Math.max(0, Math.min(income, ceiling) - prevCap);
    const taxOwed = taxableInBracket * bracket.rate;
    const row = {
      rate: bracket.rate,
      lower: prevCap,
      upper: bracket.upTo,
      taxableInBracket,
      taxOwed,
    };
    prevCap = ceiling;
    return row;
  });
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function getBracketsForStatus(rules: TaxYearRules, status: FilingStatus): TaxBracket[] {
  return rules.brackets[status];
}

/**
 * Institutional Roth vs. Traditional comparison.
 *
 * When `reinvestTaxSavings` is true (apples-to-apples equal out-of-pocket budget):
 *   - Traditional deposits `C` pre-tax (which reduces take-home pay by `C * (1 - t_now)`).
 *   - Roth deposits that exact same after-tax budget `C * (1 - t_now)`.
 *   - Result: FV_trad_after = FV_trad_pre * (1 - t_ret), FV_roth_after = FV_roth.
 *   - Exact theoretical identity: when `t_now === t_ret`, FV_roth_after === FV_trad_after
 *     in every single year.
 *
 * When `reinvestTaxSavings` is false (nominal cap comparison):
 *   - Both accounts receive the nominal contribution `C` (tax refund spent, not invested).
 *   - Break-even retirement tax rate is computed transparently for the equal-budget case
 *     so planners can always inspect their true tax-arbitrage threshold.
 */
export function runRothModel(inputs: RothInputs, rules: TaxYearRules): RothResult {
  const brackets = getBracketsForStatus(rules, inputs.filingStatus);
  const taxableIncome = Math.max(0, inputs.currentTaxableIncome);
  const contribution = Math.max(0, inputs.annualContribution);
  const horizon = Math.round(clamp(inputs.horizonYears, 5, 45));
  const r = clamp(inputs.expectedNominalReturnPct, -5, 25) / 100;

  const marginalBracket = getMarginalBracket(taxableIncome, brackets);
  const currentTaxOwed = computeProgressiveTax(taxableIncome, brackets);
  const currentEffectiveFederalPct = taxableIncome > 0 ? (currentTaxOwed / taxableIncome) * 100 : 0;

  const stateNow = clamp(inputs.currentStateTaxPct, 0, 15) / 100;
  const fedNow = marginalBracket.rate;
  const tNow = clamp(fedNow + stateNow, 0, 0.75);

  const fedRet = clamp(inputs.retirementFederalTaxPct, 0, 50) / 100;
  const stateRet = clamp(inputs.retirementStateTaxPct, 0, 15) / 100;
  const tRet = clamp(fedRet + stateRet, 0, 0.75);

  const effectiveRothContribution = inputs.reinvestTaxSavings ? contribution * (1 - tNow) : contribution;
  const annualTaxSavings = contribution * tNow;

  const curve: RothYearPoint[] = [];
  let tradPre = 0;
  let rothBal = 0;

  curve.push({
    year: 0,
    rothAfterTax: 0,
    traditionalAfterTax: 0,
    traditionalPreTax: 0,
    deltaRothMinusTrad: 0,
    cumulativeContributed: 0,
  });

  for (let year = 1; year <= horizon; year++) {
    tradPre = tradPre * (1 + r) + contribution;
    rothBal = rothBal * (1 + r) + effectiveRothContribution;
    const tradAfter = tradPre * (1 - tRet);
    curve.push({
      year,
      rothAfterTax: rothBal,
      traditionalAfterTax: tradAfter,
      traditionalPreTax: tradPre,
      deltaRothMinusTrad: rothBal - tradAfter,
      cumulativeContributed: contribution * year,
    });
  }

  const last = curve[curve.length - 1];
  const eps = 1e-6 * Math.max(1, Math.abs(last.traditionalAfterTax), Math.abs(last.rothAfterTax));
  const winner: RothResult['winner'] =
    Math.abs(last.deltaRothMinusTrad) <= eps
      ? 'tie'
      : last.deltaRothMinusTrad > 0
        ? 'roth'
        : 'traditional';

  const breakEvenCombined = tNow * 100;
  const breakEvenFederal = Math.max(0, (tNow - stateRet) * 100);

  return {
    currentMarginalFederalPct: fedNow * 100,
    currentMarginalBracket: marginalBracket,
    currentEffectiveFederalPct,
    currentCombinedMarginalPct: tNow * 100,
    retirementCombinedTaxPct: tRet * 100,
    breakEvenRetirementCombinedPct: breakEvenCombined,
    breakEvenRetirementFederalPct: breakEvenFederal,
    effectiveRothContribution,
    annualTaxSavings,
    finalRothAfterTax: last.rothAfterTax,
    finalTraditionalAfterTax: last.traditionalAfterTax,
    finalTraditionalPreTax: last.traditionalPreTax,
    deltaRothMinusTrad: last.deltaRothMinusTrad,
    winner,
    curve,
    bracketBreakdown: computeBracketBreakdown(taxableIncome, brackets),
  };
}
