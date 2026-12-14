/**
 * Tailcover's pricing engine: the only place prices are computed.
 *
 * Pure functions. No network, chain, clock or env. CommonJS so the keeper, the
 * server, the browser and the tests all run the same code.
 *
 * The coefficients are HAND-SET PRIORS, not fitted to data.
 */
const STEPS = [50, 65, 80, 90, 95];
/** Each step pays this share of the cover. */
const STEP_SHARE = 0.2;
const TENOR_DAYS = 7;

const COEF = {
  intercept: 1.2,
  liquidity: -0.55,
  age: -0.6,
  pools: -0.1,
  topShare: 0.8,
  vol: 4.0,
  turnover: 0.25,
  sellImb: 0.9,
};
/** Chance of reaching each step, relative to the first. */
const LADDER = [1, 0.72, 0.52, 0.4, 0.33];
const P50_MIN = 0.01;
const P50_MAX = 0.85;
/** pm-AMM seeds a market between 1% and 99%, so no step is priced outside that. */
const P_MIN = 0.01;
const P_MAX = 0.99;

const FEE_RATE = 0.02;
const GUARD = 0.15;
const SCALE = 1_000_000;

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const sigmoid = (z) => 1 / (1 + Math.exp(-z));

/** The model's inputs, transformed. */
function transform(f) {
  return {
    liquidity: Math.log10(Math.max(f.L0, 1e3)),
    age: Math.log10(1 + Math.max(f.ageH, 0)),
    pools: Math.min(f.nPools, 10),
    topShare: clamp(f.topShare, 0, 1),
    vol: clamp(f.vol, 0, 0.5),
    turnover: Math.min(Math.log10(1 + Math.max(f.turnover, 0)), 2),
    sellImb: clamp(f.sellImb, -1, 1),
  };
}

/** Chance of a 50% fall in liquidity within seven days. */
function baseHazard(features) {
  const x = transform(features);
  let z = COEF.intercept;
  for (const k of Object.keys(x)) z += COEF[k] * x[k];
  return clamp(sigmoid(z), P50_MIN, P50_MAX);
}

/** Chance of reaching each step over a full epoch, from its baseline. */
function ladder(p50) {
  let prev = 1;
  return LADDER.map((m) => (prev = Math.min(prev, clamp(p50 * m, P_MIN, P_MAX))));
}

/**
 * Chance that liquidity falls by at least `m` (0..1) from where it is now,
 * log-linear between the ladder's points and certain at zero.
 */
function chanceOfFall(m, p) {
  if (m <= 0) return 1;
  const xs = [0, ...STEPS.map((k) => k / 100)];
  const ys = [0, ...p.map(Math.log)];
  for (let i = 1; i < xs.length; i++) {
    if (m <= xs[i] + 1e-12) return Math.exp(ys[i - 1] + ((ys[i] - ys[i - 1]) * (m - xs[i - 1])) / (xs[i] - xs[i - 1]));
  }
  return p[p.length - 1];
}

/**
 * Fair price of each step right now.
 *
 * At the open (no drawdown, full epoch) this is exactly `ladder(p50)`. Later it
 * allows for the time left and for how far liquidity has already fallen: a
 * token 40% down needs only a 17% further fall to cross the 50% step.
 *
 * @param opts.drawdown     current drawdown from the epoch's baseline, 0..1
 * @param opts.maxDrawdown  deepest drawdown so far; steps at or under it are certain
 * @param opts.timeLeft     share of the epoch left, 0..1
 */
function fairSteps(features, { drawdown = 0, maxDrawdown = 0, timeLeft = 1 } = {}) {
  const full = ladder(baseHazard(features));
  const left = clamp(timeLeft, 0, 1);
  const d = clamp(drawdown, 0, 1);
  let prev = 1;
  return STEPS.map((k, i) => {
    const level = k / 100;
    if (maxDrawdown >= level || d >= level) return 1;
    const p = d === 0 ? full[i] : chanceOfFall(1 - (1 - level) / (1 - d), full);
    const scaled = left === 1 ? p : 1 - Math.pow(1 - p, left);
    prev = Math.min(prev, clamp(scaled, P_MIN, P_MAX));
    return prev;
  });
}

/** Fair fee for `notional` of cover. */
const fairFee = (notional, p) => p.reduce((s, x) => s + STEP_SHARE * notional * x, 0);

/** Total paid out once drawdown `d` (0..1) has been reached. */
const payoutAt = (notional, d) => (STEPS.filter((k) => d >= k / 100).length * notional) / STEPS.length;

/** True when a step costs more than 15% over fair value. */
const overGuard = (execP, fairP) => execP > fairP * (1 + GUARD) + 1e-12;

/** pm-AMM takes whole basis points between 100 and 9900. */
const seedBps = (p) => clamp(Math.round(p * 10_000), 100, 9900);

/**
 * The most cover one epoch may have outstanding, in dollars of total payout.
 * Capped at a share of baseline liquidity, to limit what a developer could
 * gain by buying cover and pulling their own pool.
 */
const oiCap = (L0, fraction) => L0 * fraction;

/* ------------------------------- pm-AMM curve ------------------------------ */

const pdf = (z) => Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI);

/** Standard normal CDF (Abramowitz & Stegun 7.1.26), as the pm-AMM SDK has it. */
function cdf(z) {
  if (z < -8) return 0;
  if (z > 8) return 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const erf =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return 0.5 * (1 + Math.sign(z || 1) * erf);
}

/** Inverse of `cdf`, by bisection. */
function cdfInv(p) {
  let lo = -8;
  let hi = 8;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (cdf(mid) < p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * Reserves of a pm-AMM pool with liquidity L at u = cdfInv(price):
 *   NO side   y = L(u·Φ(u) + φ(u))        YES side   x = y − L·u
 */
const reserveNo = (u, L) => L * (u * cdf(u) + pdf(u));
const reserveYes = (u, L) => reserveNo(u, L) - L * u;

/**
 * Cost of buying exactly `tokens` of one side from a pool.
 *
 * On this curve moving u by Δ hands out exactly L·Δ tokens, so the price after
 * the trade is known in closed form and the cost is the change in one reserve.
 */
function costToBuy({ price, L, tokens, side = "yes" }) {
  if (!(L > 0) || !(tokens > 0)) return { usdcIn: 0, execP: price, priceAfter: price };
  const u0 = cdfInv(price);
  const u1 = side === "yes" ? u0 + tokens / L : u0 - tokens / L;
  const net = side === "yes" ? reserveNo(u1, L) - reserveNo(u0, L) : reserveYes(u1, L) - reserveYes(u0, L);
  const usdcIn = net / (1 - FEE_RATE);
  return { usdcIn, execP: usdcIn / tokens, priceAfter: cdf(u1) };
}

/** Collateral that gives a new pool liquidity L at `price` (the larger reserve). */
function depositFor(price, L) {
  const u = cdfInv(price);
  return Math.max(reserveYes(u, L), reserveNo(u, L));
}

/** The trade that moves a pool from `price` to `target`: which side, how much USDC. */
function tradeTo({ price, target, L }) {
  const u0 = cdfInv(price);
  const u1 = cdfInv(target);
  return u1 > u0
    ? { side: "yes", usdcIn: (reserveNo(u1, L) - reserveNo(u0, L)) / (1 - FEE_RATE) }
    : { side: "no", usdcIn: (reserveYes(u1, L) - reserveYes(u0, L)) / (1 - FEE_RATE) };
}

/* ------------------------------ 6-decimal units ---------------------------- */

const toRaw = (human) => {
  if (!Number.isFinite(human)) throw new Error("toRaw: not finite");
  return Math.floor(human * SCALE + 1e-6);
};
const toHuman = (raw) => raw / SCALE;

module.exports = {
  STEPS, STEP_SHARE, TENOR_DAYS, COEF, LADDER, P_MIN, P_MAX, FEE_RATE, GUARD,
  transform, baseHazard, ladder, chanceOfFall, fairSteps, fairFee, payoutAt, overGuard, seedBps, oiCap,
  cdf, cdfInv, costToBuy, depositFor, tradeTo, toRaw, toHuman,
};
