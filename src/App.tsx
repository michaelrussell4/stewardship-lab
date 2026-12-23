import { useEffect, useState } from 'react';
import {
  Archive,
  Calculator,
  GraduationCap,
  Scale,
  TrendingDown,
} from 'lucide-react';
import { loadBenchmarks, loadShillerAnnual } from './data/loaders';
import {
  createDefaultScenario,
  loadScenarioFromStorage,
  saveScenarioToStorage,
} from './finance/storage';
import { fmtPercent } from './finance/format';
import type { BenchmarksData, ScenarioState, ShillerDataset } from './finance/types';
import { ThemeToggle } from './components/ThemeToggle';
import { ScenarioDialog } from './components/ScenarioDialog';
import { RothModule } from './components/RothModule';
import { College529Module } from './components/College529Module';
import { SequenceModule } from './components/SequenceModule';
import { PaybackModule } from './components/PaybackModule';

type ModuleId = 'roth' | 'college' | 'sequence' | 'payback';

const MODULES: Array<{
  id: ModuleId;
  label: string;
  shortLabel: string;
  icon: typeof Scale;
  eyebrow: string;
  title: string;
  subtitle: string;
}> = [
  {
    id: 'roth',
    label: 'Roth vs. Traditional',
    shortLabel: 'Roth / Trad',
    icon: Scale,
    eyebrow: 'Module I · Tax Arbitrage',
    title: 'Roth vs. Traditional Tax Optimizer',
    subtitle: 'Compare after-tax retirement wealth under IRS 2025–2026 progressive brackets with exact break-even detection.',
  },
  {
    id: 'college',
    label: '529 College Planner',
    shortLabel: '529 Planner',
    icon: GraduationCap,
    eyebrow: 'Module II · Education Funding',
    title: 'Multi-Child 529 College Planner',
    subtitle: 'Track inflation-adjusted tuition drawdowns, state tax savings, and the SECURE 2.0 $35,000 Roth IRA rollover cap.',
  },
  {
    id: 'sequence',
    label: 'Sequence Stress Test',
    shortLabel: 'Sequence Test',
    icon: TrendingDown,
    eyebrow: 'Module III · Decumulation Risk',
    title: 'Historical Sequence-of-Returns Stress Tester',
    subtitle: 'Simulate every rolling historical cohort from 1928 through 2025 in constant real dollars.',
  },
  {
    id: 'payback',
    label: 'Big Purchase Payback',
    shortLabel: 'Payback Lab',
    icon: Calculator,
    eyebrow: 'Module IV · Capital Allocation',
    title: 'Big Purchase Payback Lab',
    subtitle: 'Weigh vehicle upgrades and clean-energy capex against investing the net outlay in low-cost index equities.',
  },
];

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('roth');
  const [scenario, setScenario] = useState<ScenarioState>(() => loadScenarioFromStorage());
  const [benchmarks, setBenchmarks] = useState<BenchmarksData | null>(null);
  const [shiller, setShiller] = useState<ShillerDataset | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadBenchmarks(), loadShillerAnnual()])
      .then(([b, s]) => {
        if (cancelled) return;
        setBenchmarks(b);
        setShiller(s);
      })
      .catch((err) => {
        if (cancelled) return;
        setDataError(err instanceof Error ? err.message : 'Unable to load reference datasets.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    saveScenarioToStorage(scenario);
  }, [scenario]);

  const activeMeta = MODULES.find((m) => m.id === activeModule)!;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
      {/* Editorial Masthead */}
      <header className="border-t-4 border-[var(--navy)] border-b border-b-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3.5 border-b border-[var(--border)]">
            <div className="flex items-baseline gap-3">
              <h1 className="font-editorial text-2xl sm:text-[1.75rem] font-bold tracking-[-0.02em] text-[var(--navy-ink)] leading-none">
                Stewardship Lab
              </h1>
              <span className="hidden sm:inline-block text-[11px] uppercase tracking-[0.12em] text-[var(--ink-faint)] border-l border-[var(--border-strong)] pl-3">
                Institutional Personal Finance Journal
              </span>
            </div>

            <div className="flex items-center gap-2 no-print">
              <button
                type="button"
                onClick={() => setDialogOpen(true)}
                className="journal-btn"
              >
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Scenario</span>
              </button>
              <ThemeToggle />
            </div>
          </div>

          {/* Macro Benchmark Ticker Bar */}
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 py-2 text-[11px] border-b border-[var(--border)] tabular-nums">
            {benchmarks ? (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                <span className="font-semibold uppercase tracking-[0.08em] text-[var(--navy-ink)]">
                  Macro Desk
                </span>
                <span>
                  <span className="text-[var(--ink-faint)]">30Y Mortgage:</span>{' '}
                  <strong>{fmtPercent(benchmarks.macro.mortgage_30y, 2)}</strong>
                </span>
                <span>
                  <span className="text-[var(--ink-faint)]">10Y Treasury:</span>{' '}
                  <strong>{fmtPercent(benchmarks.macro.treasury_10y, 2)}</strong>
                </span>
                <span>
                  <span className="text-[var(--ink-faint)]">CPI YoY:</span>{' '}
                  <strong>{fmtPercent(benchmarks.macro.cpi_yoy_pct, 1)}</strong>
                </span>
              </div>
            ) : (
              <span className="text-[var(--ink-faint)]">Loading macro benchmarks…</span>
            )}
            <span className="text-[var(--ink-faint)]">
              {benchmarks
                ? `As of ${benchmarks.macro.as_of} · Auto-saved locally`
                : 'Client-side analytical engine'}
            </span>
          </div>

          {/* Module Navigation Strip */}
          <nav
            aria-label="Stewardship Lab decision modules"
            className="flex overflow-x-auto gap-1 -mb-px no-print"
          >
            {MODULES.map((m) => {
              const Icon = m.icon;
              const selected = m.id === activeModule;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-current={selected ? 'page' : undefined}
                  onClick={() => setActiveModule(m.id)}
                  className="module-tab shrink-0 inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 text-xs sm:text-[13px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{m.label}</span>
                  <span className="sm:hidden">{m.shortLabel}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-6">
        <div className="mb-5 pb-3 border-b border-[var(--border)] flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.11em] text-[var(--burgundy)]">
              {activeMeta.eyebrow}
            </div>
            <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-[var(--ink)] mt-0.5">
              {activeMeta.title}
            </h2>
            <p className="text-xs sm:text-[13px] text-[var(--ink-muted)] mt-1 max-w-2xl">
              {activeMeta.subtitle}
            </p>
          </div>
          {shiller && activeModule === 'sequence' && (
            <span className="text-[11px] font-medium text-[var(--ink-faint)] tabular-nums border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 rounded-[2px]">
              {shiller.count} Market Years ({shiller.range[0]}–{shiller.range[1]})
            </span>
          )}
        </div>

        {dataError ? (
          <div className="journal-panel border-[var(--burgundy)] p-5 text-sm text-[var(--burgundy)]">
            <strong>Dataset load error:</strong> {dataError}. Confirm <code>public/data/benchmarks.json</code> and{' '}
            <code>public/data/shiller_annual.json</code> are available.
          </div>
        ) : !benchmarks || !shiller ? (
          <div className="journal-panel p-8 text-center text-sm text-[var(--ink-muted)]">
            Loading IRS schedules and 1928–2025 historical return archives…
          </div>
        ) : (
          <div>
            {activeModule === 'roth' && (
              <RothModule
                inputs={scenario.roth}
                onChange={(roth) => setScenario((prev) => ({ ...prev, roth }))}
                benchmarks={benchmarks}
              />
            )}
            {activeModule === 'college' && (
              <College529Module
                inputs={scenario.college}
                onChange={(college) => setScenario((prev) => ({ ...prev, college }))}
                giftExclusion529={benchmarks.tax_years['2026'].limits.gift_exclusion_529}
              />
            )}
            {activeModule === 'sequence' && (
              <SequenceModule
                inputs={scenario.sequence}
                onChange={(sequence) => setScenario((prev) => ({ ...prev, sequence }))}
                shiller={shiller}
              />
            )}
            {activeModule === 'payback' && (
              <PaybackModule
                carInputs={scenario.paybackCar}
                onChangeCar={(paybackCar) => setScenario((prev) => ({ ...prev, paybackCar }))}
                cleanInputs={scenario.paybackClean}
                onChangeClean={(paybackClean) => setScenario((prev) => ({ ...prev, paybackClean }))}
              />
            )}
          </div>
        )}
      </main>

      {/* Editorial Footer */}
      <footer className="border-t border-[var(--border)] bg-[var(--surface)] mt-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-[11px] text-[var(--ink-muted)]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-editorial font-semibold text-[var(--ink)]">Stewardship Lab</span>
            <span>·</span>
            <span>Zero-server browser tool for educational planning; not personalized tax or investment advice.</span>
          </div>
          <a
            href="https://michaelrussell4.github.io/"
            className="text-[var(--navy-ink)] hover:underline font-medium"
          >
            michaelrussell4.github.io →
          </a>
        </div>
      </footer>

      <ScenarioDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        scenario={scenario}
        onImport={(next) => setScenario(next)}
        onReset={() => setScenario(createDefaultScenario())}
      />
    </div>
  );
}
