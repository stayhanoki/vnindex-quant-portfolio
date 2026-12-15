# VN-Index Monthly Quant Desk: a 3-stage dynamic forecast with a public track record

**Research note.** Each month the system (1) locks a VN-Index month-end forecast on day 1, (2) revises it on day 15 only if macro drivers moved more than 1.5σ from the day-1 assumptions, and (3) on the last days of the month compares both forecasts with the actual close and attributes the error. Every forecast and result is kept in a public ledger.

> **Data status.** The engine now pulls live data when it can, series by series, and falls back to a calibrated sample dataset for anything unavailable (it works with no keys at all).
>
> | Series | Live source | Notes |
> |---|---|---|
> | VN-Index (daily close → month start / mid-month / month end) | `vnstock` (VCI) | no key needed unless your vnstock version asks for one |
> | USD/VND | `vnstock` FX (MSN), or any FRED series via `FRED_USDVND_SERIES` | MSN history may be too short; a series is used only if it covers ≥ 95% of months since 2010 |
> | DXY | FRED `DTWEXBGS` (broad USD index) | **proxy**, not the ICE DXY |
> | US10Y | FRED `DGS10` | needs `FRED_API_KEY` (free) |
> | Interbank rates, OMO, foreign net flow, HOSE liquidity, PMI, CPI, IIP, P/E | none yet | **still sample data**: no stable free API; add loaders in `load_data()` |
>
> Day-15 "half-month" readings for live series are the month-to-date change scaled by days_in_month/15. The site banner lists which inputs are live. In mixed mode the planted demo shock is switched off; the sample-only results shown on the demo page keep it.
> **Without keys the output is purely illustrative** (driver-return links in the sample are set by the generator). With only some series live, the model still trains on sample noise for the other drivers, so treat results as a demo of the mechanics, not as a trading signal.

## Cycle

| Stage | When | What the engine does |
|---|---|---|
| `INITIAL_LOCK` | day 1-14 | Ridge on 14 features + GARCH(1,1) on residuals → target, 68%/95% bands, P(up) |
| `MID_MONTH_REVISION` | day 15-27 | `detect_macro_shocks`: z = (observed − assumption)/σ, flag \|z\| > 1.5; conditional (Kalman-style) update, re-anchored on the mid-month price |
| `POST_MORTEM` | day 28+ | Error vs initial and final forecast; SHAP split into shock effects by variable and base-model residual |

## Method

- **Target:** monthly log return. **Features:** in-month drivers (interbank O/N & 1W, OMO net, USD/VND, DXY, US10Y change, foreign net flow, HOSE liquidity) + predetermined variables (PMI/CPI/IIP of the previous month, P/E at month start, R(t-1), gap to MA200 approximated by a 10-month MA on monthly data).
- **Assumptions at month start:** levels (interbank rates) = last month's value; flows = trailing 12-month mean. σ of each driver = trailing 36 months (σ of changes for rate levels).
- **Predictive σ:** `sqrt(σ_GARCH² + β'Σβ)` where the second term is the uncertainty from the unknown in-month drivers.
- **Revision:** shocked driver x ← assumption + K·(observed − assumption), K = share of month observed (15/days). New target = `P_mid · exp((1−w)·μ_new)`; σ_rest = σ·√(1−w)·volScale, with volScale = `min(2.5, 1 + 0.25·Σ(|z|−1))` (a heuristic, not an estimated GARCH update). If no driver is flagged the initial forecast is kept.
- **No look-ahead:** each month trains only on earlier months; the ledger is rebuilt with exactly this procedure.
- **Error attribution:** `shap.LinearExplainer`; shock effect of driver j = SHAP(realised) − SHAP(assumed); the rest is base-model residual. Points are first-order and rescaled to sum exactly to the total error.
- **Ledger badges:** green = close inside the final 68% band; yellow = outside but right direction; red = otherwise.

## Caveats

Eight drivers are tested at once, so some revision fires in most months (7 of 12 in the sample ledger). 12 ledger months is a tiny sample. Ridge shrinks heavily on the sample data, so initial forecasts stay close to the starting level. Not investment advice.

## Run locally

```bash
pip install -r pipeline/requirements.txt
export FRED_API_KEY=your_key                         # optional but needed for DXY/US10Y
python pipeline/monthly_engine.py                    # live where possible, else sample
python pipeline/monthly_engine.py --offline          # force sample data
python pipeline/monthly_engine.py --as-of 2026-12-15 # replay a date / stage

npm install
npm run dev        # http://localhost:5173
npm run build
```

## Automation & deploy

`.github/workflows/monthly_cycle.yml` runs on day 1, day 15 and 28-31 (the last-day check skips non-final days), then commits `src/data/monthlyModelData.json`, which triggers a Vercel redeploy. Import the repo in Vercel (Vite preset). Set `GITHUB_URL` and `LINKEDIN_URL` at the top of `src/App.jsx`.

```
pipeline/monthly_engine.py   data, Ridge+GARCH, shock detection, post-mortem, JSON export
src/model.js                 browser-side mid-month revision (same maths as Python)
src/App.jsx                  tracker, shock monitor + tester, fan chart, SHAP, ledger, methodology
src/data/monthlyModelData.json
```
# vnindex-quant-portfolio
# vnindex-quant-portfolio
