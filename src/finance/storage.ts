import type { ScenarioState } from './types';

export const STORAGE_KEY = 'stewardship-lab.scenario.v1';

export function createDefaultScenario(): ScenarioState {
  return {
    version: 1,
    savedAt: new Date().toISOString(),
    roth: {
      taxYear: '2026',
      filingStatus: 'married_jointly',
      currentTaxableIncome: 195_000,
      annualContribution: 24_500,
      currentStateTaxPct: 5.0,
      retirementFederalTaxPct: 22.0,
      retirementStateTaxPct: 4.0,
      expectedNominalReturnPct: 7.5,
      horizonYears: 25,
      reinvestTaxSavings: true,
    },
    college: {
      expectedReturnPct: 6.5,
      collegeInflationPct: 4.5,
      stateTaxDeductionPct: 5.0,
      children: [
        {
          id: 'child-1',
          name: 'Maya',
          currentAge: 8,
          collegeStartAge: 18,
          yearsInCollege: 4,
          currentBalance: 42_000,
          monthlyContribution: 450,
          annualCostToday: 32_000,
        },
        {
          id: 'child-2',
          name: 'Leo',
          currentAge: 5,
          collegeStartAge: 18,
          yearsInCollege: 4,
          currentBalance: 19_500,
          monthlyContribution: 400,
          annualCostToday: 32_000,
        },
      ],
    },
    sequence: {
      startingPortfolio: 1_500_000,
      stockAllocationPct: 70,
      expenseRatioPct: 0.08,
      withdrawalMode: 'percent',
      annualWithdrawalDollar: 60_000,
      annualWithdrawalPct: 4.0,
      horizonYears: 30,
      inflationAdjusted: true,
    },
    paybackCar: {
      horizonYears: 8,
      annualMiles: 12_000,
      gasPricePerGallon: 3.45,
      opportunityReturnPct: 7.5,
      keepCurrentValue: 13_500,
      keepResaleValueEnd: 4_000,
      keepMpg: 25,
      keepAnnualMaintenance: 1_850,
      keepAnnualInsurance: 1_450,
      upgradePurchasePrice: 40_000,
      upgradeTradeInCredit: 13_500,
      upgradeResaleValueEnd: 16_000,
      upgradeLoanAprPct: 5.9,
      upgradeLoanTermYears: 5,
      upgradeMpg: 46,
      upgradeAnnualMaintenance: 650,
      upgradeAnnualInsurance: 1_850,
    },
    paybackClean: {
      grossCost: 26_000,
      taxCreditPct: 30,
      flatRebate: 1_500,
      year1Savings: 2_350,
      annualEscalationPct: 3.5,
      annualMaintenance: 150,
      discountRatePct: 7.0,
      lifespanYears: 25,
      label: 'Rooftop Solar Array (8 kW)',
    },
  };
}

export function loadScenarioFromStorage(): ScenarioState {
  const defaults = createDefaultScenario();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<ScenarioState>;
    return mergeScenario(defaults, parsed);
  } catch {
    return defaults;
  }
}

export function saveScenarioToStorage(state: ScenarioState): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...state, savedAt: new Date().toISOString() }),
    );
  } catch {
    // Ignore storage quota or privacy-mode errors cleanly
  }
}

export function mergeScenario(defaults: ScenarioState, parsed: Partial<ScenarioState>): ScenarioState {
  if (!parsed || typeof parsed !== 'object') return defaults;
  return {
    version: 1,
    savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : defaults.savedAt,
    roth: { ...defaults.roth, ...(parsed.roth ?? {}) },
    college: {
      ...defaults.college,
      ...(parsed.college ?? {}),
      children:
        Array.isArray(parsed.college?.children) && parsed.college.children.length > 0
          ? parsed.college.children.map((c, idx) => ({
              id: typeof c.id === 'string' && c.id ? c.id : `child-${idx + 1}`,
              name: typeof c.name === 'string' ? c.name : `Child ${idx + 1}`,
              currentAge: Number.isFinite(Number(c.currentAge)) ? Number(c.currentAge) : 8,
              collegeStartAge: Number.isFinite(Number(c.collegeStartAge)) ? Number(c.collegeStartAge) : 18,
              yearsInCollege: Number.isFinite(Number(c.yearsInCollege)) ? Number(c.yearsInCollege) : 4,
              currentBalance: Number.isFinite(Number(c.currentBalance)) ? Number(c.currentBalance) : 0,
              monthlyContribution: Number.isFinite(Number(c.monthlyContribution))
                ? Number(c.monthlyContribution)
                : 0,
              annualCostToday: Number.isFinite(Number(c.annualCostToday)) ? Number(c.annualCostToday) : 30_000,
            }))
          : defaults.college.children,
    },
    sequence: { ...defaults.sequence, ...(parsed.sequence ?? {}) },
    paybackCar: { ...defaults.paybackCar, ...(parsed.paybackCar ?? {}) },
    paybackClean: { ...defaults.paybackClean, ...(parsed.paybackClean ?? {}) },
  };
}

export function validateImportedScenario(jsonText: string): { ok: true; state: ScenarioState } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'JSON root must be an object exported from Stewardship Lab.' };
    }
    const defaults = createDefaultScenario();
    const state = mergeScenario(defaults, parsed as Partial<ScenarioState>);
    return { ok: true, state };
  } catch {
    return { ok: false, error: 'Could not parse JSON file. Check formatting and try again.' };
  }
}
