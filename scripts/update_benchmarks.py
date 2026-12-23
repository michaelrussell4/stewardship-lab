#!/usr/bin/env python3
"""Refresh public/data/benchmarks.json from public FRED CSV endpoints.

Uses Python 3.12+ standard library only (zero pip installs required).
Gracefully falls back to existing values when an endpoint is unreachable,
times out, or returns malformed data so benchmarks.json is never corrupted.
"""

from __future__ import annotations

import csv
import datetime as dt
import io
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path
from typing import Optional

ROOT = Path(__file__).resolve().parent.parent
BENCHMARKS_PATH = ROOT / "public" / "data" / "benchmarks.json"

FRED_CSV_URL = "https://fred.stlouisfed.org/graph/fredgraph.csv?id={series_id}"
TIMEOUT_SECONDS = 15
USER_AGENT = "StewardshipLab-BenchmarkRefresh/1.0 (+https://github.com/michaelrussell4/stewardship-lab)"


def fetch_series(series_id: str) -> list[tuple[str, float]]:
    """Fetch (date, float_value) pairs from FRED CSV, dropping missing '.' rows."""
    url = FRED_CSV_URL.format(series_id=series_id)
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=TIMEOUT_SECONDS) as resp:
        raw = resp.read().decode("utf-8", errors="replace")

    rows: list[tuple[str, float]] = []
    reader = csv.reader(io.StringIO(raw))
    next(reader, None)  # skip header
    for row in reader:
        if len(row) < 2:
            continue
        date_str, val_str = row[0].strip(), row[1].strip()
        if not date_str or not val_str or val_str == ".":
            continue
        try:
            value = float(val_str)
        except ValueError:
            continue
        rows.append((date_str, value))
    return rows


def latest_observation(series_id: str) -> Optional[tuple[str, float]]:
    """Return the latest valid (date, value) observation, or None on error."""
    try:
        rows = fetch_series(series_id)
    except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
        print(f"[warn] FRED {series_id} fetch failed: {exc}", file=sys.stderr)
        return None
    if not rows:
        print(f"[warn] FRED {series_id} returned no valid observations", file=sys.stderr)
        return None
    return rows[-1]


def latest_cpi_yoy() -> Optional[tuple[str, float]]:
    """Compute YoY % change from the latest 13 valid monthly CPIAUCSL rows."""
    try:
        rows = fetch_series("CPIAUCSL")
    except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
        print(f"[warn] FRED CPIAUCSL fetch failed: {exc}", file=sys.stderr)
        return None
    if len(rows) < 13:
        print("[warn] FRED CPIAUCSL returned fewer than 13 monthly rows", file=sys.stderr)
        return None

    latest_date, latest_val = rows[-1]
    prior_date, prior_val = rows[-13]
    if prior_val <= 0:
        print("[warn] FRED CPIAUCSL prior-year value non-positive", file=sys.stderr)
        return None

    # Sanity guard: confirm the comparison row is roughly 12 months earlier.
    try:
        d_latest = dt.date.fromisoformat(latest_date)
        d_prior = dt.date.fromisoformat(prior_date)
        gap_days = (d_latest - d_prior).days
        if not (350 <= gap_days <= 380):
            print(
                f"[warn] Unexpected CPIAUCSL gap ({gap_days} days between {prior_date} and {latest_date})",
                file=sys.stderr,
            )
            return None
    except ValueError:
        return None

    yoy_pct = round(((latest_val / prior_val) - 1.0) * 100.0, 2)
    return (latest_date, yoy_pct)


def main() -> int:
    if not BENCHMARKS_PATH.exists():
        print(f"[error] Missing baseline file: {BENCHMARKS_PATH}", file=sys.stderr)
        return 1

    original_text = BENCHMARKS_PATH.read_text(encoding="utf-8")
    data = json.loads(original_text)
    macro = data.setdefault("macro", {})

    changed_fields: list[str] = []
    latest_dates: list[str] = []

    mortgage = latest_observation("MORTGAGE30US")
    if mortgage is not None:
        m_date, m_val = mortgage
        m_val = round(m_val, 2)
        if 0.5 <= m_val <= 20.0:
            latest_dates.append(m_date)
            if macro.get("mortgage_30y") != m_val:
                macro["mortgage_30y"] = m_val
                changed_fields.append(f"mortgage_30y={m_val}%")
            macro["mortgage_30y_date"] = m_date

    treasury = latest_observation("DGS10")
    if treasury is not None:
        t_date, t_val = treasury
        t_val = round(t_val, 2)
        if 0.0 <= t_val <= 20.0:
            latest_dates.append(t_date)
            if macro.get("treasury_10y") != t_val:
                macro["treasury_10y"] = t_val
                changed_fields.append(f"treasury_10y={t_val}%")
            macro["treasury_10y_date"] = t_date

    cpi = latest_cpi_yoy()
    if cpi is not None:
        c_date, c_val = cpi
        if -5.0 <= c_val <= 25.0:
            latest_dates.append(c_date)
            if macro.get("cpi_yoy_pct") != c_val:
                macro["cpi_yoy_pct"] = c_val
                changed_fields.append(f"cpi_yoy_pct={c_val}%")
            macro["cpi_date"] = c_date

    if latest_dates:
        as_of = max(latest_dates)
        macro["as_of"] = as_of
        macro["source"] = "FRED Public CSV (MORTGAGE30US, DGS10, CPIAUCSL)"

    if changed_fields:
        data["updated_at"] = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        serialized = json.dumps(data, indent=2) + "\n"
        # Atomic-ish write via temp file in same directory
        tmp_path = BENCHMARKS_PATH.with_suffix(".json.tmp")
        tmp_path.write_text(serialized, encoding="utf-8")
        tmp_path.replace(BENCHMARKS_PATH)
        print(f"[ok] Updated benchmarks.json: {', '.join(changed_fields)}")
    else:
        print("[ok] No macro benchmark changes detected (or endpoints unavailable); file left untouched.")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
