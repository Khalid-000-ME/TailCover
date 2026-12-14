/**
 * The pricing model's inputs, worked out from CoinGecko data.
 * The eligibility rules live here too, since they read the same pools.
 */
const { CONFIG } = require("../config/runtime.cjs");

/** Never coverable: SOL, its staked forms, and stablecoins. */
const DENY = new Map([
  ["So11111111111111111111111111111111111111112", "SOL"],
  ["EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "USDC"],
  ["Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", "USDT"],
  ["2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", "PYUSD"],
  ["USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA", "USDS"],
  ["mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So", "mSOL"],
  ["J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn", "jitoSOL"],
  ["bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1", "bSOL"],
]);

const sum = (xs) => xs.reduce((s, x) => s + x, 0);
const hoursSince = (iso, now) => (iso ? Math.max(0, (now - Date.parse(iso)) / 3.6e6) : 0);

/** Standard deviation of hourly log returns. Candles come newest first. */
function hourlyVol(candles) {
  const closes = candles.map((c) => Number(c[4])).filter((x) => x > 0);
  if (closes.length < 3) return null;
  const r = [];
  for (let i = 1; i < closes.length; i++) r.push(Math.log(closes[i - 1] / closes[i]));
  const mean = sum(r) / r.length;
  return Math.sqrt(sum(r.map((x) => (x - mean) ** 2)) / (r.length - 1));
}

/** (sold − bought) / total for one token, in dollars. */
function sellImbalance(trades, mint) {
  let sold = 0;
  let total = 0;
  for (const t of trades) {
    total += t.usd;
    if (t.from === mint) sold += t.usd;
  }
  return total > 0 ? (2 * sold - total) / total : 0;
}

function poolFeatures(pools, now = Date.now()) {
  const L0 = sum(pools.map((p) => p.reserveUsd));
  const top = pools.reduce((a, b) => (b.reserveUsd > (a?.reserveUsd ?? -1) ? b : a), null);
  return {
    L0,
    ageH: Math.max(0, ...pools.map((p) => hoursSince(p.createdAt, now))),
    nPools: pools.filter((p) => p.reserveUsd > 500).length,
    topShare: L0 > 0 ? top.reserveUsd / L0 : 1,
    turnover: L0 > 0 ? sum(pools.map((p) => p.volume24h ?? 0)) / L0 : 0,
    topPool: top?.address ?? null,
  };
}

/** Too little history to measure is treated as volatile, not calm. */
const UNKNOWN_VOL = 0.2;

async function computeFeatures(mint, pools, cg) {
  const { topPool, ...base } = poolFeatures(pools);
  const [candles, trades] = topPool
    ? await Promise.all([cg.getHourlyCandles(topPool).catch(() => []), cg.getTrades(topPool).catch(() => [])])
    : [[], []];
  return { ...base, vol: hourlyVol(candles) ?? UNKNOWN_VOL, sellImb: sellImbalance(trades, mint) };
}

function eligibility(mint, pools, now = Date.now()) {
  if (DENY.has(mint)) return { eligible: false, reason: `${DENY.get(mint)} isn't a long-tail token, so it can't be covered.` };
  if (!pools.length) return { eligible: false, reason: "CoinGecko lists no Solana pools for this token." };
  const f = poolFeatures(pools, now);
  if (f.L0 < CONFIG.minLiquidityUsd) {
    return { eligible: false, reason: `Needs at least $${CONFIG.minLiquidityUsd.toLocaleString("en-US")} of liquidity. It has $${Math.round(f.L0).toLocaleString("en-US")}.` };
  }
  if (f.ageH < CONFIG.minPoolAgeHours) {
    return { eligible: false, reason: `Its oldest pool is ${f.ageH.toFixed(1)} hours old. Cover opens after ${CONFIG.minPoolAgeHours}.` };
  }
  return { eligible: true, reason: null };
}

module.exports = { DENY, hourlyVol, sellImbalance, poolFeatures, computeFeatures, eligibility };
