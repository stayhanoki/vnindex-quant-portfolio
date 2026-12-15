"""
VN-Index Monthly Dynamic Forecast Engine  (3-stage cycle)
=========================================================
  Stage 1  INITIAL_LOCK         (day 1)     Ridge + GARCH(1,1) -> month-end target, 68/95% bands, P(up)
  Stage 2  MID_MONTH_REVISION   (day 15)    detect_macro_shocks (|z| > 1.5 sigma) -> conditional update
  Stage 3  POST_MORTEM          (day 28-31) actual vs forecasts, SHAP error attribution

Target: monthly log return  r_t = ln(P_end_t / P_end_{t-1}).
Ridge uses (a) in-month drivers (rates, FX, DXY, US10Y, foreign flow, liquidity, OMO) and
(b) predetermined variables (PMI/CPI/IIP released for t-1, P/E at start, momentum, MA gap).
At month start the in-month drivers are unknown, so the model is fed *assumptions*; at mid-month
the half-month observations are compared with those assumptions.

Run:  python pipeline/monthly_engine.py [--as-of YYYY-MM-DD]
Out:  src/data/monthlyModelData.json
"""
from __future__ import annotations

import argparse
import calendar
import json
import os
import urllib.request
import warnings
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.stats import norm
from sklearn.linear_model import RidgeCV
from sklearn.model_selection import TimeSeriesSplit

warnings.filterwarnings("ignore")
SEED = 42
ROOT = Path(__file__).resolve().parents[1]
OUT_PATH = ROOT / "src" / "data" / "monthlyModelData.json"

SHOCK_Z = 1.5        # shock threshold (sigma)
VOL_GAIN, VOL_CAP = 0.25, 2.5   # heuristic variance inflation after shocks
LEDGER_MONTHS = 12

# in-month drivers: kind=level (z uses sigma of monthly changes) / flow (z uses sigma of the value)
IN_VARS = {
    "ib_on":       dict(label="Lãi suất liên ngân hàng qua đêm", unit="%", kind="level"),
    "ib_1w":       dict(label="Lãi suất liên ngân hàng 1 tuần", unit="%", kind="level"),
    "omo_net":     dict(label="OMO ròng (bơm +, hút −)", unit="nghìn tỷ", kind="flow"),
    "usdvnd_chg":  dict(label="Tỷ giá USD/VND (tháng)", unit="%", kind="flow"),
    "dxy_chg":     dict(label="Chỉ số DXY (tháng)", unit="%", kind="flow"),
    "us10y_chg":   dict(label="Lợi suất US10Y (thay đổi tháng)", unit="đ.%", kind="flow"),
    "foreign_net": dict(label="Khối ngoại mua/bán ròng", unit="tỷ VND", kind="flow"),
    "liq_g":       dict(label="Thanh khoản bình quân HOSE (tháng)", unit="%", kind="flow"),
}
PRE_VARS = {
    "pmi_l":    dict(label="PMI sản xuất (kỳ trước)", unit=""),
    "cpi_l":    dict(label="CPI YoY (kỳ trước)", unit="%"),
    "iip_l":    dict(label="IIP YoY (kỳ trước)", unit="%"),
    "pe_start": dict(label="P/E VN-Index đầu tháng", unit="x"),
    "ret_l1":   dict(label="Lợi suất tháng trước (R t-1)", unit="%"),
    "dist_ma":  dict(label="Khoảng cách tới MA200 (≈ MA10 tháng)", unit="%"),
}
FEATS = list(IN_VARS) + list(PRE_VARS)
LABELS = {**{k: v["label"] for k, v in IN_VARS.items()}, **{k: v["label"] for k, v in PRE_VARS.items()}}

# ----------------------------------------------------------------------------
# 1. DATA (calibrated sample; replace load_data() internals with vnstock/FRED/GSO loaders)
# ----------------------------------------------------------------------------
# Annual anchors 2008..2026 (year-end for index/levels). Approximate history; 2025-26 = illustrative.
Y0 = 2008
A = {
    "vn":   [315, 495, 485, 352, 414, 505, 545, 579, 664, 985, 892, 960, 1104, 1498, 1007, 1130, 1267, 1750, 1850],
    "ib_on": [9, 5.0, 8.0, 13.0, 6.0, 2.5, 1.5, 1.5, 1.8, 2.8, 2.2, 3.0, 0.8, 0.8, 3.5, 1.5, 2.0, 3.0, 3.5],
    "dxy":  [81, 77.5, 80, 80.2, 79.8, 80, 90, 98.7, 102, 92, 96, 96.4, 89.9, 95.7, 103.5, 101.3, 108.5, 98.5, 99],
    "us10y": [2.2, 3.8, 3.3, 1.9, 1.8, 3.0, 2.2, 2.3, 2.4, 2.4, 2.7, 1.9, 0.9, 1.5, 3.9, 3.9, 4.6, 4.2, 4.1],
    "usd_yoy": [2.5, 5.2, 9.5, 1.5, 0.0, 1.0, 1.5, 5.0, 1.2, 1.5, 2.5, 0.0, -0.5, 0.0, 3.5, 2.4, 4.5, 3.5, 3.0],
    "fn_mean": [0, 2500, 1500, 500, 300, 1000, 1500, -500, 1500, 4000, -1500, -2500, -5000, -3000, -500, -2500, -6000, -7000, -4000],
    "liq":  [1.0, 1.2, 1.8, 1.5, 1.2, 2.5, 2.2, 3.0, 3.2, 4.0, 6.0, 5.5, 8.0, 20, 19, 15, 17, 26, 28],
    "pmi":  [50, 51, 51.5, 50, 50.5, 51.5, 52, 51, 52, 52.5, 53, 51.5, 52, 51, 50, 50.5, 50.5, 51, 51],
    "cpi":  [19.9, 6.5, 11.8, 18.1, 6.8, 6.0, 4.1, 0.6, 4.7, 2.6, 3.5, 2.8, 2.9, 1.8, 3.2, 3.3, 3.6, 3.3, 3.6],
    "iip":  [3, 4, 13, 6, 5, 6, 8, 10, 7, 10, 10, 9, 3, 5, 6, 2, 8, 8, 8],
    "pe":   [10, 20, 13, 9, 11, 13, 14, 12.5, 15, 17.5, 15, 16, 16, 17.5, 11, 12.5, 13.5, 16.5, 17],
}
# Stylised sensitivities used ONLY by the sample generator: monthly log-return per 1 sigma of driver.
BETA = {"foreign_net": 0.012, "dxy_chg": -0.010, "usdvnd_chg": -0.008, "us10y_chg": -0.006,
        "ib_on": -0.006, "liq_g": 0.008, "omo_net": 0.004}
# Illustrative stress planted in the current sample month (mid-Dec 2026): shows a shock trigger.
OVERRIDES = {"2026-12": {"foreign_net": -7500.0, "dxy_chg": 3.0, "usdvnd_chg": 0.9, "ib_on": 4.3, "p_mid_ret": -3.0}}


def _anc(key: str, year: int) -> float:
    arr = A[key]
    return arr[min(max(year - Y0, 0), len(arr) - 1)]


def _interp(key: str, p: pd.Period, log=False) -> float:
    a, b, w = _anc(key, p.year - 1), _anc(key, p.year), p.month / 12
    return float(np.exp((1 - w) * np.log(a) + w * np.log(b))) if log else (1 - w) * a + w * b


def build_sample(last_year: int, plant: bool = True) -> pd.DataFrame:
    """Monthly sample 2009-01 .. last_year-12 (full-month values, incl. mid-month snapshots)."""
    rng = np.random.default_rng(SEED)
    idx = pd.period_range("2009-01", f"{last_year}-12", freq="M")
    n = len(idx)
    d = pd.DataFrame(index=idx)
    ib = np.zeros(n); e = 0.0
    for i, p in enumerate(idx):
        e = 0.7 * e + rng.normal(0, 0.3)
        ib[i] = max(0.15, _interp("ib_on", p) + e)
    d["ib_on"] = ib
    d["dxy"] = [_interp("dxy", p) + rng.normal(0, 1.2) for p in idx]
    d["us10y"] = [_interp("us10y", p) + rng.normal(0, 0.2) for p in idx]
    d["usdvnd_chg"] = [_anc("usd_yoy", p.year) / 12 + rng.normal(0, 0.3) for p in idx]
    d["foreign_net"] = [_anc("fn_mean", p.year) + rng.normal(0, 1500 if p.year <= 2016 else 3500) for p in idx]
    d["liq"] = [np.exp(np.log(_interp("liq", p, log=True)) + rng.normal(0, 0.12)) for p in idx]
    d["pmi"] = [_interp("pmi", p) + rng.normal(0, 1.0) for p in idx]
    d["cpi"] = [_interp("cpi", p) + rng.normal(0, 0.3) for p in idx]
    d["iip"] = [_interp("iip", p) + rng.normal(0, 1.5) for p in idx]
    d["pe"] = [_interp("pe", p) + rng.normal(0, 0.6) for p in idx]
    d.loc["2021-08", "pmi"] = 40.2
    d.loc["2020-04", "pmi"] = 32.7
    # planted stress for the current sample month
    for k, ov in (OVERRIDES.items() if plant else []):
        p = pd.Period(k, "M")
        if p in d.index:
            for var, val in ov.items():
                if var == "p_mid_ret":
                    continue
                if var == "dxy_chg":
                    d.loc[p, "dxy"] = d.loc[p - 1, "dxy"] * (1 + val / 100)
                else:
                    d.loc[p, var] = val
    d["ib_1w"] = d["ib_on"] + 0.25 + rng.normal(0, 0.1, n)
    d["dxy_chg"] = d["dxy"].pct_change() * 100
    d["us10y_chg"] = d["us10y"].diff()
    d["liq_g"] = np.log(d["liq"]).diff() * 100
    d["omo_net"] = 6 * d["ib_on"].diff() + rng.normal(0, 6, n)
    d = d.iloc[1:]  # first row has no diffs
    # --- VN-Index: anchored drift + driver-explained return + noise; demeaned per year so year-ends hit anchors
    z = {v: (d[v] - d[v].mean()) / d[v].std() for v in BETA}
    g = sum(BETA[v] * z[v] for v in BETA) + pd.Series(rng.normal(0, 0.04, len(d)), index=d.index)
    r = pd.Series(0.0, index=d.index)
    for y in sorted(set(d.index.year)):
        m = d.index.year == y
        drift = np.log(_anc("vn", y) / _anc("vn", y - 1)) / 12
        if y == d.index[0].year:  # 2009 starts at Feb (row 0 dropped): keep annual total
            drift = np.log(_anc("vn", y) / _anc("vn", y - 1)) / m.sum()
        if y == idx[-1].year:  # last (live) year: December is free, not forced onto the year-end anchor
            m_fit = m & (d.index.month < 12)
            r[m_fit] = drift + (g[m_fit] - g[m_fit].mean())
            r[m & (d.index.month == 12)] = drift + g[m & (d.index.month == 12)]
        else:
            r[m] = drift + (g[m] - g[m].mean())
    d["r"] = r
    p_end = _anc("vn", 2008) * np.exp(r.cumsum())
    d["p_end"] = p_end
    d["p_start"] = p_end.shift(1).fillna(_anc("vn", 2008) * np.exp(0.0))
    d.loc[d.index[0], "p_start"] = _anc("vn", 2008)
    d["p_mid"] = d["p_start"] * np.exp(0.5 * r + rng.normal(0, 0.5 * g.std(), len(d)))
    for k, ov in (OVERRIDES.items() if plant else []):  # planted mid-month sell-off (illustrative)
        p = pd.Period(k, "M")
        if p in d.index and "p_mid_ret" in ov:
            d.loc[p, "p_mid"] = d.loc[p, "p_start"] * np.exp(ov["p_mid_ret"] / 100)
    # half-month projections of in-month drivers (what a desk sees on day 15): truth blurred
    for v, spec in IN_VARS.items():
        sx = d[v].diff().std() if spec["kind"] == "level" else d[v].std()
        d[f"h1_{v}"] = d[v] + rng.normal(0, 0.35 * sx, len(d))
    return d


# ---- Live data: vnstock (VN-Index, USD/VND) and FRED (broad USD index, US10Y) --------------------
FETCH_START = "2008-11-01"   # one month of warm-up before 2009-01 so month-start prices exist
COVERAGE_MIN = 0.95          # a series replaces the sample only if it covers >= 95% of months since 2010


def fetch_fred(series_id: str) -> pd.Series:
    """Daily observations from the FRED REST API (free key: https://fred.stlouisfed.org/docs/api/api_key.html)."""
    key = os.getenv("FRED_API_KEY")
    if not key:
        raise RuntimeError("FRED_API_KEY not set")
    url = ("https://api.stlouisfed.org/fred/series/observations?"
           f"series_id={series_id}&api_key={key}&file_type=json&observation_start={FETCH_START}")
    with urllib.request.urlopen(url, timeout=30) as r:
        obs = json.load(r)["observations"]
    s = pd.Series({pd.Timestamp(o["date"]): float(o["value"]) for o in obs if o["value"] not in (".", "")})
    if s.empty:
        raise RuntimeError(f"FRED {series_id}: no data")
    return s.sort_index()


def fetch_vnindex_daily(as_of: date) -> pd.Series:
    """VN-Index daily close via vnstock (v3 API, VCI source)."""
    from vnstock import Vnstock
    raw = Vnstock().stock(symbol="VNINDEX", source="VCI").quote.history(
        start=FETCH_START, end=as_of.isoformat(), interval="1D")
    s = pd.Series(raw["close"].astype(float).values, index=pd.to_datetime(raw["time"])).sort_index()
    if s.median() < 20:        # some vnstock sources quote in thousands
        s = s * 1000
    return s


def fetch_usdvnd_daily(as_of: date) -> pd.Series:
    """USD/VND daily. Priority: FRED series named in env FRED_USDVND_SERIES, else vnstock FX (MSN source)."""
    sid = os.getenv("FRED_USDVND_SERIES")
    if sid:
        return fetch_fred(sid)
    from vnstock import Vnstock
    raw = Vnstock().fx(symbol="USDVND", source="MSN").quote.history(
        start=FETCH_START, end=as_of.isoformat(), interval="1D")
    return pd.Series(raw["close"].astype(float).values, index=pd.to_datetime(raw["time"])).sort_index()


def _with_timeout(fn, arg, seconds=90):
    ex = ThreadPoolExecutor(max_workers=1)
    try:
        return ex.submit(fn, arg).result(timeout=seconds)
    finally:
        ex.shutdown(wait=False)


def fetch_real(as_of: date) -> dict[str, pd.Series]:
    """Try every live source; keep the ones that work (failures are reported, never fatal)."""
    jobs = {
        "vnindex": fetch_vnindex_daily,
        "usdvnd": fetch_usdvnd_daily,
        "dxy": lambda a: fetch_fred("DTWEXBGS"),   # FRED broad USD index: free proxy for ICE DXY
        "us10y": lambda a: fetch_fred("DGS10"),
    }
    out = {}
    for name, fn in jobs.items():
        try:
            s = _with_timeout(fn, as_of)
            out[name] = s[s.index <= pd.Timestamp(as_of)]
            print(f"  [{name}] live: {len(s)} daily obs, {s.index.min().date()} -> {s.index.max().date()}")
        except Exception as exc:
            print(f"  [{name}] unavailable -> {type(exc).__name__}: {str(exc)[:90]}")
    return out


def daily_to_monthly(s: pd.Series, kind: str) -> pd.DataFrame:
    """Daily -> monthly table. kind='pct' (% change) or 'diff' (level difference).
    end = last obs of the month, mid = last obs on/before day 15, start = previous month's end.
    h1 = change up to day 15 scaled by days_in_month/15 ("pace" projection seen by a desk on day 15)."""
    s = s.dropna().sort_index()
    per = s.index.to_period("M")
    end = s.groupby(per).last()
    m15 = s.index.day <= 15
    mid = s[m15].groupby(per[m15]).last()
    idx = pd.period_range(end.index.min(), end.index.max(), freq="M")
    end, mid = end.reindex(idx), mid.reindex(idx)
    start = end.shift(1)
    dim = pd.Series([p.days_in_month for p in idx], index=idx)
    if kind == "pct":
        chg, h1 = (end / start - 1) * 100, (mid / start - 1) * 100 * dim / 15
    else:
        chg, h1 = end - start, (mid - start) * dim / 15
    return pd.DataFrame({"end": end, "mid": mid, "start": start, "chg": chg, "h1": h1})


def _covered(m: pd.DataFrame, cols: list[str], as_of: date) -> bool:
    month = pd.Period(as_of, "M")
    last_done = month if as_of.day >= 28 else month - 1
    sub = m.reindex(pd.period_range("2010-01", last_done, freq="M"))[cols]
    return bool(sub.notna().all(axis=1).mean() >= COVERAGE_MIN)


def apply_real(df: pd.DataFrame, real: dict, as_of: date, sources: dict) -> pd.DataFrame:
    """Overwrite sample columns with live data, series by series."""
    month = pd.Period(as_of, "M")
    df = df.loc[:month].copy()                 # no future months once live data is used
    in_progress = as_of.day < 28

    def prep(name, kind, cols):
        m = daily_to_monthly(real[name], kind)
        if as_of.day < 15 and month in m.index:
            m.loc[month, ["mid", "h1"]] = np.nan
        if in_progress and month in m.index:   # month not finished: full-month values unknown
            m.loc[month, ["end", "chg"]] = np.nan
        m = m.reindex(df.index)
        return m if _covered(m, cols, as_of) else None

    if "vnindex" in real:
        m = prep("vnindex", "pct", ["end", "start", "mid"])
        if m is None:
            print("  [vnindex] coverage too low -> sample kept")
        else:
            df["p_end"], df["p_start"], df["p_mid"] = m["end"], m["start"], m["mid"]
            df["r"] = np.log(m["end"] / m["start"])
            sources["vnindex"] = "vnstock (VCI)"
    fx_src = {"usdvnd": ("usdvnd_chg", "pct", "vnstock FX (MSN)" if not os.getenv("FRED_USDVND_SERIES") else "FRED " + os.getenv("FRED_USDVND_SERIES", "")),
              "dxy": ("dxy_chg", "pct", "FRED DTWEXBGS (broad USD index, proxy for DXY)"),
              "us10y": ("us10y_chg", "diff", "FRED DGS10")}
    for name, (col, kind, label) in fx_src.items():
        if name not in real:
            continue
        m = prep(name, kind, ["chg", "h1"])
        if m is None:
            print(f"  [{name}] coverage too low -> sample kept")
            continue
        df[col], df[f"h1_{col}"] = m["chg"], m["h1"]
        if name == "dxy":
            df["dxy"] = m["end"]
        if name == "us10y":
            df["us10y"] = m["end"]
        sources[col] = label
    return df


def load_data(as_of: date, offline: bool = False) -> tuple[pd.DataFrame, dict, bool]:
    """Live data when reachable, calibrated sample data otherwise (series by series).
    Still sample (no free reliable API): interbank rates, OMO, foreign flow, HOSE liquidity, PMI, CPI, IIP, P/E."""
    sources = {k: "sample" for k in FEATS}
    sources["vnindex"] = "sample"
    real = {} if offline else fetch_real(as_of)
    df = build_sample(as_of.year, plant=not real)   # planted demo shocks only when nothing is live
    if real:
        df = apply_real(df, real, as_of, sources)
    is_sample = any(v == "sample" for v in sources.values())
    return df, sources, is_sample


def add_features(d: pd.DataFrame) -> pd.DataFrame:
    d = d.copy()
    d["pmi_l"], d["cpi_l"], d["iip_l"] = d["pmi"].shift(1), d["cpi"].shift(1), d["iip"].shift(1)
    d["pe_start"] = d["pe"].shift(1)
    d["ret_l1"] = d["r"].shift(1) * 100
    ma10 = d["p_end"].rolling(10).mean()
    d["dist_ma"] = (np.log(d["p_end"] / ma10)).shift(1) * 100
    return d


# ----------------------------------------------------------------------------
# 2. MODEL: Ridge + GARCH(1,1)
# ----------------------------------------------------------------------------
class Fit:
    pass


def garch_sigma(resid: np.ndarray):
    """One-step GARCH(1,1) vol of Ridge residuals (log-return units)."""
    try:
        from arch import arch_model
        res = arch_model(resid * 100, mean="Zero", vol="GARCH", p=1, q=1, rescale=False).fit(disp="off")
        s = float(np.sqrt(res.forecast(horizon=1).variance.values[-1, 0])) / 100
        p = {k: round(float(res.params[k]), 4) for k in ("omega", "alpha[1]", "beta[1]")}
        return s, p
    except Exception:
        return float(np.std(resid)), None


def fit_model(df: pd.DataFrame, month: pd.Period) -> Fit:
    """Train only on months strictly before `month` -> no look-ahead."""
    tr = df.loc[(df.index < month) & (df.index >= "2010-01")].dropna(subset=FEATS + ["r"])
    f = Fit()
    f.tr = tr
    f.mean, f.std = tr[FEATS].mean(), tr[FEATS].std()
    Z = ((tr[FEATS] - f.mean) / f.std).values
    f.Z = Z
    f.ridge = RidgeCV(alphas=np.logspace(-1, 3, 30), cv=TimeSeriesSplit(5)).fit(Z, tr["r"].values)
    f.coef, f.intercept, f.alpha = f.ridge.coef_, float(f.ridge.intercept_), float(f.ridge.alpha_)
    resid = tr["r"].values - f.ridge.predict(Z)
    f.sigma_g, f.garch = garch_sigma(resid)
    k = [FEATS.index(v) for v in IN_VARS]
    cov = np.cov(Z[:, k].T)
    f.var_x = float(f.coef[k] @ cov @ f.coef[k])      # uncertainty from unknown in-month drivers
    f.sigma = float(np.sqrt(f.sigma_g ** 2 + f.var_x))
    return f


def mu(f: Fit, x: dict) -> float:
    z = np.array([(x[v] - f.mean[v]) / f.std[v] for v in FEATS])
    return f.intercept + float(f.coef @ z)


def assumptions(df: pd.DataFrame, month: pd.Period):
    """Month-start assumptions for in-month drivers + their sigma (trailing 36m)."""
    Aa, Sx = {}, {}
    for v, spec in IN_VARS.items():
        h = df[v].loc[: month - 1]
        if spec["kind"] == "level":
            Aa[v], Sx[v] = float(h.iloc[-1]), float(h.diff().iloc[-36:].std())
        else:
            Aa[v], Sx[v] = float(h.iloc[-12:].mean()), float(h.iloc[-36:].std())
    return Aa, Sx


def band(p_ref: float, drift: float, sig: float) -> dict:
    c = np.log(p_ref) + drift
    return {"lo95": np.exp(c - 1.96 * sig), "lo68": np.exp(c - sig), "hi68": np.exp(c + sig), "hi95": np.exp(c + 1.96 * sig)}


def detect_macro_shocks(obs: dict, Aa: dict, Sx: dict) -> list[dict]:
    """Compare half-month observations with month-start assumptions; flag |z| > 1.5 sigma."""
    out = []
    for v in IN_VARS:
        z = (obs[v] - Aa[v]) / Sx[v]
        out.append({"variable": v, "label": IN_VARS[v]["label"], "unit": IN_VARS[v]["unit"],
                    "assumption": Aa[v], "observed": obs[v], "sigma": Sx[v], "z": z, "triggered": bool(abs(z) > SHOCK_Z)})
    return out


def shap_values(f: Fit, z: np.ndarray) -> np.ndarray:
    try:
        import shap
        masker = shap.maskers.Independent(f.Z, max_samples=len(f.Z))  # use the full background (deterministic)
        return shap.LinearExplainer(f.ridge, masker).shap_values(z.reshape(1, -1))[0]
    except Exception:
        return f.coef * z


def _z(f: Fit, x: dict) -> np.ndarray:
    return np.array([(x[v] - f.mean[v]) / f.std[v] for v in FEATS])


# ----------------------------------------------------------------------------
# 3. ONE MONTH THROUGH THE 3 STAGES
# ----------------------------------------------------------------------------
def run_month(df: pd.DataFrame, month: pd.Period, stage: str):
    """stage in {INITIAL_LOCK, MID_MONTH_REVISION, POST_MORTEM} = how far the cycle has progressed."""
    f = fit_model(df, month)
    row = df.loc[month]
    p0, dim = float(row["p_start"]), month.days_in_month
    w = 15 / dim
    Aa, Sx = assumptions(df, month)
    x0 = {**{v: row[v] for v in PRE_VARS}, **Aa}
    mu0 = mu(f, x0)
    init = {"target": p0 * np.exp(mu0), "mu": mu0, "sigma": f.sigma, **band(p0, mu0, f.sigma),
            "probUp": float(norm.cdf(mu0 / f.sigma))}
    ctx = dict(f=f, p0=p0, dim=dim, w=w, Aa=Aa, Sx=Sx, x0=x0, row=row)
    out = {"month": str(month), "pStart": p0, "initial": init, "revision": None, "actual": None, "postMortem": None}
    final = init

    if stage in ("MID_MONTH_REVISION", "POST_MORTEM"):
        obs = {v: float(row[f"h1_{v}"]) for v in IN_VARS}
        monitor = detect_macro_shocks(obs, Aa, Sx)
        p_mid = float(row["p_mid"])
        trig = [m for m in monitor if m["triggered"]]
        x_new = dict(x0)
        for m in trig:                          # Kalman-style update: gain K = w (share of the month observed)
            x_new[m["variable"]] = Aa[m["variable"]] + w * (obs[m["variable"]] - Aa[m["variable"]])
        ctx.update(obs=obs, monitor=monitor, p_mid=p_mid, x_new=x_new)
        if trig:
            mu_new = mu(f, x_new)
            vscale = min(VOL_CAP, 1 + VOL_GAIN * sum(abs(m["z"]) - 1 for m in trig))
            sig_rest = f.sigma * np.sqrt(1 - w) * vscale
            drift_rest = (1 - w) * mu_new
            tgt = p_mid * np.exp(drift_rest)
            p_up = float(1 - norm.cdf((np.log(p0 / p_mid) - drift_rest) / sig_rest))
            rev = {"triggered": True, "target": tgt, "mu": mu_new, "sigma": sig_rest, **band(p_mid, drift_rest, sig_rest),
                   "probUp": p_up, "volScale": vscale,
                   "reasons": [{"variable": m["variable"], "label": m["label"], "z": m["z"], "observed": m["observed"],
                                "assumption": m["assumption"], "unit": m["unit"]} for m in trig]}
            ctx.update(mu_new=mu_new, sig_rest=sig_rest, vscale=vscale)
        else:
            rev = {"triggered": False, **{k: v for k, v in init.items()}, "reasons": []}
        out["revision"], out["pMid"] = rev, p_mid
        final = rev

    if stage == "POST_MORTEM":
        act = float(row["p_end"])
        out["actual"] = act
        r_act = float(np.log(act / p0))
        x_real = {**{v: row[v] for v in PRE_VARS}, **{v: row[v] for v in IN_VARS}}
        z_r, z_0 = _z(f, x_real), _z(f, x0)
        sv_r, sv_0 = shap_values(f, z_r), shap_values(f, z_0)
        mu_real = mu(f, x_real)
        delta = {v: float(sv_r[FEATS.index(v)] - sv_0[FEATS.index(v)]) for v in IN_VARS}
        resid = r_act - mu_real
        first_order = p0 * (r_act - mu0)
        scale = (act - init["target"]) / first_order if abs(first_order) > 1e-9 else 1.0
        items = [{"variable": v, "label": IN_VARS[v]["label"], "points": p0 * d * scale} for v, d in delta.items()]
        items.append({"variable": "base_model", "label": "Sai số mô hình cơ sở (phần dư)", "points": p0 * resid * scale})
        items.sort(key=lambda i: abs(i["points"]), reverse=True)
        out["postMortem"] = {
            "totalErrorPoints": act - init["target"],
            "shockPoints": sum(p0 * d * scale for d in delta.values()),
            "baseModelPoints": p0 * resid * scale,
            "revisionShiftPoints": final["target"] - init["target"],
            "items": items,
        }

    out["final"] = final
    if out["actual"] is not None:
        act = out["actual"]
        out["errInitPct"] = (act / init["target"] - 1) * 100
        out["errFinalPct"] = (act / final["target"] - 1) * 100
        dir_ok = np.sign(np.log(act / p0)) == np.sign(np.log(final["target"] / p0))
        out["directionCorrect"] = bool(dir_ok)
        inside = final["lo68"] <= act <= final["hi68"]
        inside95 = final["lo95"] <= act <= final["hi95"]
        out["inside68"], out["inside95"] = bool(inside), bool(inside95)
        out["result"] = "inside" if inside else ("direction" if dir_ok else "miss")
    return out, ctx


# ----------------------------------------------------------------------------
# 4. EXPORT
# ----------------------------------------------------------------------------
def stage_for(as_of: date) -> tuple[str, int]:
    if as_of.day < 15:
        return "INITIAL_LOCK", 1
    if as_of.day < 28:
        return "MID_MONTH_REVISION", 2
    return "POST_MORTEM", 3


def data_note(sources: dict) -> str:
    live = sorted({v for v in sources.values() if v != "sample"})
    if not live:
        return ("Dữ liệu mẫu hiệu chuẩn theo các giai đoạn lịch sử; mối quan hệ giữa biến vĩ mô và VN-Index trong bộ mẫu "
                "được đặt sẵn để minh hoạ nên kết quả không phải bằng chứng thực nghiệm. Cú sốc tháng hiện tại là giả định minh hoạ.")
    names = {"vnindex": "VN-Index", "usdvnd_chg": "tỷ giá USD/VND", "dxy_chg": "DXY", "us10y_chg": "US10Y"}
    real_vars = [names[k] for k in names if sources.get(k, "sample") != "sample"]
    return ("Dữ liệu hỗn hợp. Số liệu thật: " + ", ".join(real_vars) + ". Các biến còn lại (lãi suất liên ngân hàng, OMO, khối ngoại, "
            "thanh khoản, PMI, CPI, IIP, P/E) vẫn là dữ liệu mẫu vì chưa có nguồn miễn phí ổn định, nên kết luận chỉ mang tính minh hoạ.")


def clean(o):
    if isinstance(o, dict):
        return {k: clean(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [clean(v) for v in o]
    if isinstance(o, (np.floating, float)):
        return round(float(o), 4)
    if isinstance(o, np.integer):
        return int(o)
    if isinstance(o, np.bool_):
        return bool(o)
    return o


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--as-of", default=os.getenv("AS_OF", date.today().isoformat()))
    ap.add_argument("--offline", action="store_true", default=bool(os.getenv("USE_SAMPLE")),
                    help="skip live APIs and use the sample dataset")
    args = ap.parse_args()
    as_of = datetime.strptime(args.as_of, "%Y-%m-%d").date()
    stage, stage_idx = stage_for(as_of)
    month = pd.Period(as_of, "M")

    df, sources, is_sample = load_data(as_of, offline=args.offline)
    df = add_features(df)
    print(f"as-of {as_of} -> {month} stage {stage} | {len(df)} months")

    completed = [m for m in df.index if (m < month) or (m == month and stage == "POST_MORTEM")][-LEDGER_MONTHS:]
    ledger = []
    for m in completed:
        e, _ = run_month(df, m, "POST_MORTEM")
        ledger.append(e)
    cur, ctx = run_month(df, month, stage)
    f, p0, dim, w = ctx["f"], ctx["p0"], ctx["dim"], ctx["w"]

    # --- ledger summary
    n = len(ledger)
    summary = {
        "months": n,
        "hit68": round(100 * np.mean([e["inside68"] for e in ledger]), 1),
        "hit95": round(100 * np.mean([e["inside95"] for e in ledger]), 1),
        "directionalAccuracy": round(100 * np.mean([e["directionCorrect"] for e in ledger]), 1),
        "mape": round(float(np.mean([abs(e["errFinalPct"]) for e in ledger])), 2),
        "mapeInitial": round(float(np.mean([abs(e["errInitPct"]) for e in ledger])), 2),
        "revisionsTriggered": int(sum(e["revision"]["triggered"] for e in ledger)),
    }

    # --- coefficients for browser-side simulator
    sliders_cfg = {"foreign_net": (-10000, 5000, 250), "usdvnd_chg": (-1.0, 3.0, 0.05),
                   "ib_on": (0.0, 8.0, 0.1), "dxy_chg": (-3.0, 4.0, 0.1)}
    obs = ctx.get("obs", {})
    feats = []
    for k, v in enumerate(FEATS):
        inm = v in IN_VARS
        feats.append({"variable": v, "label": LABELS[v], "inMonth": inm, "coef": f.coef[k], "mean": f.mean[v], "std": f.std[v],
                      "value": float(ctx["x0"][v]),
                      "assumption": ctx["Aa"][v] if inm else None, "observed": float(obs.get(v, ctx["Aa"][v])) if inm else None, "sigmaX": ctx["Sx"][v] if inm else None})
    mu0 = cur["initial"]["mu"]
    p_mid = cur.get("pMid", p0 * np.exp(mu0 * w))
    coeffs = {
        "intercept": f.intercept, "alpha": f.alpha, "features": feats, "w": w, "gain": w, "daysInMonth": dim,
        "pStart": p0, "pMid": p_mid, "pMidObserved": "pMid" in cur, "sigmaInit": f.sigma,
        "shockThreshold": SHOCK_Z, "volGain": VOL_GAIN, "volCap": VOL_CAP,
        "garch": f.garch, "sigmaGarch": f.sigma_g, "varDrivers": f.var_x,
        "sliders": [{"variable": v, "label": IN_VARS[v]["label"], "unit": IN_VARS[v]["unit"], "min": lo, "max": hi, "step": st,
                     "default": float(obs.get(v, ctx["Aa"][v]))} for v, (lo, hi, st) in sliders_cfg.items()],
    }

    # --- current cycle
    monitor = [{**m} for m in ctx.get("monitor", [])]
    pre_ctx = [{"variable": v, "label": PRE_VARS[v]["label"], "unit": PRE_VARS[v]["unit"], "value": float(ctx["x0"][v]),
                "z": float((ctx["x0"][v] - f.mean[v]) / f.std[v])} for v in PRE_VARS]
    rev = cur["revision"]
    steps = [{"key": "INITIAL_LOCK", "label": "Đầu tháng", "status": "done" if stage_idx > 1 else "active",
              "text": "Đã khóa nhận định"},
             {"key": "MID_MONTH_REVISION", "label": "Giữa tháng", "status": "pending" if stage_idx < 2 else ("done" if stage_idx > 2 else "active"),
              "text": ("Đã hiệu chỉnh" if rev and rev["triggered"] else "Đang theo dõi biến số") if stage_idx >= 2 else "Chưa đến kỳ"},
             {"key": "POST_MORTEM", "label": "Cuối tháng", "status": "active" if stage_idx == 3 else "pending",
              "text": "Hậu kiểm & phân rã SHAP"}]

    days = sorted({1, 5, 10, 15, 20, 25, dim})
    traj = []
    for d in days:
        t = d / dim
        b = band(p0, mu0 * t, f.sigma * np.sqrt(t))
        traj.append({"day": d, "expected": p0 * np.exp(mu0 * t), **b})
    observed = [{"day": 1, "value": p0}]
    if stage_idx >= 2:
        observed.append({"day": 15, "value": cur["pMid"]})
    if stage_idx == 3:
        observed.append({"day": dim, "value": cur["actual"]})

    # --- SHAP of current forecast drivers (vs training average), in index points
    x_cur = ctx["x_new"] if (rev and rev["triggered"]) else ctx["x0"]
    sv = shap_values(f, _z(f, x_cur))
    ref_p, factor = (cur["pMid"], 1 - w) if (rev and rev["triggered"]) else (p0, 1.0)
    drivers = sorted([{"variable": v, "label": LABELS[v], "points": float(ref_p * factor * sv[k])} for k, v in enumerate(FEATS)],
                     key=lambda i: abs(i["points"]), reverse=True)
    last_pm = next((e for e in reversed(ledger) if e["month"] != str(month) or stage == "POST_MORTEM"), None)
    last_pm = ledger[-1] if ledger else None

    out = {
        "metadata": {
            "title": "Hệ thống dự báo động VN-Index theo tháng",
            "updatedAt": as_of.isoformat(), "month": str(month), "usesSampleData": is_sample, "dataSources": sources,
            "nTrain": int(len(f.tr)), "trainStart": str(f.tr.index[0]), "trainEnd": str(f.tr.index[-1]),
            "dataNote": data_note(sources),
        },
        "currentCycle": {
            "month": str(month), "asOf": as_of.isoformat(), "stage": stage, "stageIndex": stage_idx, "steps": steps,
            "daysInMonth": dim, "pStart": p0, "pMid": cur.get("pMid"), "actual": cur["actual"],
            "initial": cur["initial"], "revision": rev, "shockMonitor": monitor, "context": pre_ctx,
            "triggeredCount": sum(m["triggered"] for m in monitor),
        },
        "modelCoefficients": coeffs,
        "forecastTrajectory": {"days": traj, "observed": observed},
        "liveTrackRecord": {"summary": summary, "entries": ledger},
        "shapAttribution": {"currentDrivers": drivers[:10],
                            "postMortem": {"month": last_pm["month"], "pStart": last_pm["pStart"],
                                           "initialTarget": last_pm["initial"]["target"], "actual": last_pm["actual"],
                                           **last_pm["postMortem"]} if last_pm else None},
    }
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(clean(out), ensure_ascii=False, indent=1), encoding="utf-8")
    fin = cur["final"]
    print(f"Wrote {OUT_PATH.name} | start {p0:.0f}  initial {cur['initial']['target']:.0f}  final {fin['target']:.0f} "
          f"| shocks {out['currentCycle']['triggeredCount']} | ledger {summary}")


if __name__ == "__main__":
    main()
