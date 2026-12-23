import type { BenchmarksData, ShillerDataset } from '../finance/types';

export async function loadBenchmarks(): Promise<BenchmarksData> {
  const res = await fetch('./data/benchmarks.json', { cache: 'no-cache' });
  if (!res.ok) {
    throw new Error(`Failed to load benchmarks.json (HTTP ${res.status})`);
  }
  return (await res.json()) as BenchmarksData;
}

export async function loadShillerAnnual(): Promise<ShillerDataset> {
  const res = await fetch('./data/shiller_annual.json', { cache: 'no-cache' });
  if (!res.ok) {
    throw new Error(`Failed to load shiller_annual.json (HTTP ${res.status})`);
  }
  return (await res.json()) as ShillerDataset;
}
