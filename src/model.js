// Browser-side mid-month revision (mirrors pipeline/monthly_engine.py).
// Shock rule: |z| > threshold, z = (observed - assumption) / sigmaX.
// Kalman-style update for shocked drivers: x = assumption + gain * (observed - assumption).
// Target = P_mid * exp((1 - w) * mu_new); sigma = sigmaInit * sqrt(1 - w) * volScale.

const erf = (x) => {
  const s = Math.sign(x), t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return s * y;
};
export const normCdf = (x) => 0.5 * (1 + erf(x / Math.SQRT2));

export function observedDefaults(mc) {
  return Object.fromEntries(mc.features.filter((f) => f.inMonth).map((f) => [f.variable, f.observed]));
}

export function simulate(mc, vals) {
  const { w, gain, pStart, pMid, sigmaInit, shockThreshold, volGain, volCap } = mc;
  let mu = mc.intercept;
  const shocks = [];
  for (const f of mc.features) {
    let x = f.value;
    if (f.inMonth) {
      const obs = vals[f.variable] ?? f.observed;
      const z = (obs - f.assumption) / f.sigmaX;
      if (Math.abs(z) > shockThreshold) {
        x = f.assumption + gain * (obs - f.assumption);
        shocks.push({ variable: f.variable, label: f.label, z });
      }
    }
    mu += (f.coef * (x - f.mean)) / f.std;
  }
  if (!shocks.length) return { triggered: false, shocks };
  const volScale = Math.min(volCap, 1 + volGain * shocks.reduce((a, s) => a + Math.abs(s.z) - 1, 0));
  const drift = (1 - w) * mu;
  const sigma = sigmaInit * Math.sqrt(1 - w) * volScale;
  return {
    triggered: true, shocks, mu, drift, sigma, volScale,
    target: pMid * Math.exp(drift),
    probUp: 1 - normCdf((Math.log(pStart / pMid) - drift) / sigma),
  };
}

export const fmt = (n, d = 0) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
export const signed = (n, d = 1) => (n > 0 ? "+" : n < 0 ? "−" : "") + fmt(Math.abs(n), d);
