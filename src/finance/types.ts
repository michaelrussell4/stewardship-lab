export type FilingStatus = 'single' | 'married_jointly';
export type TaxYear = '2025' | '2026';

export interface TaxBracket {
  rate: number; // e.g. 0.22
  upTo: number | null; // null = no upper cap
}

export interface TaxYearRules {
  standard_deduction: Record<FilingStatus, number>;
  brackets: Record<FilingStatus, TaxBracket[]>;
  limits: {
    k401_employee: number;
    k401_catchup_50: number;
    k401_catchup_60_63: number;
    ira_contribution: number;
    ira_catchup_50: number;
    hsa_self: number;
    hsa_family: number;
    hsa_catchup_55: number;
    gift_exclusion_529: number;
    superfund_529_single: number;
    superfund_529_married: number;
    roth_529_lifetime_rollover: number;
  };
}

export interface BenchmarksData {
  schema_version: string;
  updated_at: string;
  macro: {
    mortgage_30y: number;
    treasury_10y: number;
    cpi_yoy_pct: number;
    as_of: string;
    source: string;
    mortgage_30y_date?: string;
    treasury_10y_date?: string;
    cpi_date?: string;
  };
  tax_years: Record<TaxYear, TaxYearRules>;
}

export interface AnnualMarketRow {
  year: number;
  sp500: number; // nominal total return % (e.g. 24.88)
  treasury10y: number; // nominal total return % (e.g. -1.64)
  cpi: number; // annual CPI inflation % (e.g. 2.9)
}

export interface ShillerDataset {
  schema_version: string;
  title: string;
  source_note: string;
  range: [number, number];
  count: number;
  years: AnnualMarketRow[];
}

export interface RothInputs {
  taxYear: TaxYear;
  filingStatus: FilingStatus;
  currentTaxableIncome: number;
  annualContribution: number;
  currentStateTaxPct: number;
  retirementFederalTaxPct: number;
  retirementStateTaxPct: number;
  expectedNominalReturnPct: number;
  horizonYears: number;
  reinvestTaxSavings: boolean;
}

export interface Child529 {
  id: string;
  name: string;
  currentAge: number;
  collegeStartAge: number;
  yearsInCollege: number;
  currentBalance: number;
  monthlyContribution: number;
  annualCostToday: number;
}

export interface College529Inputs {
  expectedReturnPct: number;
  collegeInflationPct: number;
  stateTaxDeductionPct: number;
  children: Child529[];
}

export type WithdrawalMode = 'dollar' | 'percent';

export interface SequenceInputs {
  startingPortfolio: number;
  stockAllocationPct: number;
  expenseRatioPct: number;
  withdrawalMode: WithdrawalMode;
  annualWithdrawalDollar: number;
  annualWithdrawalPct: number;
  horizonYears: number;
  inflationAdjusted: boolean;
}

export interface CarPaybackInputs {
  horizonYears: number;
  annualMiles: number;
  gasPricePerGallon: number;
  opportunityReturnPct: number;
  // Current vehicle (Keep)
  keepCurrentValue: number;
  keepResaleValueEnd: number;
  keepMpg: number;
  keepAnnualMaintenance: number;
  keepAnnualInsurance: number;
  // Upgrade vehicle
  upgradePurchasePrice: number;
  upgradeTradeInCredit: number;
  upgradeResaleValueEnd: number;
  upgradeLoanAprPct: number;
  upgradeLoanTermYears: number;
  upgradeMpg: number;
  upgradeAnnualMaintenance: number;
  upgradeAnnualInsurance: number;
}

export interface CleanEnergyPaybackInputs {
  grossCost: number;
  taxCreditPct: number;
  flatRebate: number;
  year1Savings: number;
  annualEscalationPct: number;
  annualMaintenance: number;
  discountRatePct: number;
  lifespanYears: number;
  label: string;
}

export interface ScenarioState {
  version: number;
  savedAt: string;
  roth: RothInputs;
  college: College529Inputs;
  sequence: SequenceInputs;
  paybackCar: CarPaybackInputs;
  paybackClean: CleanEnergyPaybackInputs;
}
