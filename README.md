# Stewardship Lab

**Institutional Personal Finance Decision Studio** — a zero-server, editorial-grade planning workbench built with Vite, React 19, TypeScript, Tailwind CSS v4, and custom interactive SVG charts.

- **Live Site:** https://michaelrussell4.github.io/stewardship-lab/
- **Repository:** https://github.com/michaelrussell4/stewardship-lab

## Four Decision Modules

1. **Roth vs. Traditional Tax Optimizer (`src/finance/rothModel.ts`)**
   - Uses IRS **2025 & 2026** progressive federal brackets (`single`, `married_jointly`) and standard deductions from `public/data/benchmarks.json`.
   - Computes active marginal bracket, effective federal rate, combined federal + state rate, break-even retirement tax rate, and exact side-by-side after-tax wealth trajectories.
   - Toggle **Reinvest Traditional Tax Savings** between equal out-of-pocket budgeting (where Roth and Traditional achieve exact mathematical parity when current and retirement combined tax rates match) and nominal dollar-for-dollar comparison.

2. **Multi-Child 529 College Planner (`src/finance/college529.ts`)**
   - Add, edit, and remove multiple beneficiaries with independent ages, balances, monthly contributions, and today's annual tuition targets.
   - Models monthly compounding during accumulation, inflation-adjusted tuition drawdowns across college years, estimated state tax deductions/credits, required monthly catch-up contribution, and the **SECURE 2.0 $35,000 lifetime Roth IRA rollover** rule per child.

3. **Historical Sequence-of-Returns Stress Tester (`src/finance/sequenceModel.ts`)**
   - Evaluates **every rolling N-year cohort** (15–40 yr horizons) across **98 real market years (1928–2025)** stored in `public/data/shiller_annual.json` (S&P 500 total return, 10-Year US Treasury total return, and BLS CPI-U inflation).
   - Interactive SVG **Percentile Fan Chart** (10th–90th, 25th–75th, 50th median, and worst historical cohort highlighted), overall historical success rate, median ending real wealth, and the **5 Worst Starting Years** table.

4. **Big Purchase Payback Lab (`src/finance/paybackModel.ts`)**
   - **Keep vs. Upgrade Car:** Compares depreciation, loan amortization, fuel, maintenance, insurance, and VOO opportunity cost.
   - **EV / Solar Payback:** Evaluates net upfront cost after tax credits and rebates, escalating annual energy savings, simple payback, **discounted break-even year**, and cumulative NPV curve (with Solar 8 kW, EV Upgrade, and Heat Pump presets).

## Scenario Persistence & Theme Support

- All scenario assumptions auto-save to `localStorage`.
- Click **Scenario** in the masthead to download a JSON backup, copy JSON to clipboard, import a saved scenario file or pasted JSON, or reset to baseline defaults.
- Automatic system dark/light theme support with a manual toggle (`meta[name="color-scheme"]` + FOUC-prevention inline script + `light-dark()` tokens).

## Data Pipeline (Static + GitHub Actions + `cronjob.org`)

- `public/data/benchmarks.json`: 2025/2026 IRS tax brackets, standard deductions, 401(k)/IRA/HSA/529 limits, and macro rates (`mortgage_30y`, `treasury_10y`, `cpi_yoy_pct`, `as_of`, `source`).
- `public/data/shiller_annual.json`: Annual US equity (S&P 500 nominal total return %), 10-Year US Treasury total return %, and BLS CPI-U Dec-over-Dec inflation % from **1928 through 2025** (98 years, modeled on Damodaran / Shiller historical series).
- `scripts/update_benchmarks.py`: Pure **Python 3.12+ standard library** script (no `pip install` needed) that fetches public FRED CSV endpoints (`MORTGAGE30US`, `DGS10`, `CPIAUCSL`) with graceful timeouts and fallback guards so `benchmarks.json` is never corrupted if an endpoint is unreachable.
- `.github/workflows/refresh-data.yml`: Triggered via `workflow_dispatch`; runs `scripts/update_benchmarks.py` and commits/pushes `public/data/benchmarks.json` only when values change.

### Optional: Schedule Weekly Refreshes with `cronjob.org`

1. Create a fine-grained GitHub Personal Access Token (PAT) scoped to `michaelrussell4/stewardship-lab` with **`Actions: Read and write`** permission.
2. In [cron-job.org](https://cron-job.org), create a new job (e.g., weekly on Fridays at 14:00 UTC):
   - **URL:** `https://api.github.com/repos/michaelrussell4/stewardship-lab/actions/workflows/refresh-data.yml/dispatches`
   - **Request Method:** `POST`
   - **Headers:**
     - `Accept: application/vnd.github+json`
     - `Authorization: Bearer YOUR_FINE_GRAINED_PAT`
     - `X-GitHub-Api-Version: 2022-11-28`
     - `Content-Type: application/json`
   - **Request Body:**
     ```json
     {"ref":"main"}
     ```
3. You can also trigger **Refresh Macro Benchmarks (FRED)** manually anytime from the repository's **Actions** tab.

## Local Development & Verification

```powershell
npm ci
npm test
npm run build
npm run dev
```

To run the benchmark refresh script locally (Python 3.12+):

```powershell
python scripts/update_benchmarks.py
```

## Disclaimer

Stewardship Lab is a client-side educational modeling tool. Verify IRS rules, state-specific 529 deduction caps, tax-credit eligibility, and portfolio assumptions with a qualified tax or financial advisor before making decisions.
