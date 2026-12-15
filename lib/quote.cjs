/**
 * What cover costs right now, and how much of it can be sold.
 *
 * Every number the buyer sees is the cost of filling the order on the live
 * pools, not the model's price. The model only decides whether that is fair.
 */
const { CONFIG } = require("../config/runtime.cjs");
const pricing = require("./pricing-core.cjs");
const chain = require("./chain.cjs");
const cg = require("./sources/coingecko.cjs");
const { computeFeatures, eligibility } = require("./features.cjs");
const { drawdown, loadReadings, maxDrawdown } = require("./readings.cjs");
const { currentEpoch, getEpoch, loadEpochs } = require("./store.cjs");

class Rejected extends Error {
  constructor(message, code, status = 409) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

const memory = (globalThis.__tailcoverMemo ??= new Map());
/** Remember a slow answer briefly, so typing in the amount box doesn't hammer the RPC. */
async function remember(key, ms, fn) {
  const hit = memory.get(key);
  if (hit && Date.now() - hit.at < ms) return hit.value;
  const value = fn();
  memory.set(key, { at: Date.now(), value });
  value.catch(() => memory.delete(key));
  return value;
}

/** Share of the epoch still to run. A demo hour stands in for the full seven days. */
const timeLeft = (e, now = Date.now()) =>
  Math.min(1, Math.max(0, (Date.parse(e.expiresAt) - now) / (Date.parse(e.expiresAt) - Date.parse(e.openedAt))));

/** The epoch's liquidity now: CoinGecko live, or the latest reading in a demo. */
async function liveState(epoch) {
  const readings = loadReadings(epoch.epochId);
  const { D } = maxDrawdown(epoch, readings);
  if (epoch.demo) {
    const last = readings.filter((r) => r.valid).at(-1);
    return { L: last.totalReserveUsd, features: epoch.features, D };
  }
  const pools = await cg.getPools(epoch.mint);
  const features = await computeFeatures(epoch.mint, pools, cg);
  return { L: features.L0, features, D };
}

/** Fair price per step for an open epoch. */
async function fairNow(epoch) {
  const { L, features, D } = await liveState(epoch);
  const d = drawdown(epoch.L0, L);
  return { fair: pricing.fairSteps(features, { drawdown: d, maxDrawdown: D, timeLeft: timeLeft(epoch) }), drawdown: d, maxDrawdown: D, L, features };
}

/** Cover already sold in an epoch, in dollars of total payout. */
const allSold = () =>
  remember("sold", 15_000, async () => {
    const open = loadEpochs().filter((e) => e.status === "open");
    const out = await chain.outstandingYes(open.map((e) => e.steps[0].yesMint));
    return new Map(open.map((e, i) => [e.epochId, out[i] / pricing.STEP_SHARE]));
  });
const coverSold = async (epoch) => (await allSold()).get(epoch.epochId) ?? (await chain.outstandingYes([epoch.steps[0].yesMint]))[0] / pricing.STEP_SHARE;

/** Early payouts the desk could still be asked for, across every open epoch. */
async function deskRoom() {
  return remember("desk-room", 15_000, async () => {
    const reserve = await chain.usdcBalance(chain.deskKey().publicKey);
    let owed = 0;
    for (const sold of (await allSold()).values()) owed += sold * CONFIG.deskBuybackPrice;
    return Math.max(0, (reserve - owed) / CONFIG.deskBuybackPrice);
  });
}

function priceSteps(epoch, pools, fair, notional, side) {
  const tokens = pricing.STEP_SHARE * notional;
  return pricing.STEPS.map((k, i) => {
    const { usdcIn, execP, priceAfter } = pricing.costToBuy({ ...pools[i], tokens, side });
    return {
      k, side, tokens, market: epoch.steps[i].market, marketP: pools[i].price, fairP: fair[i], execP, priceAfter, costUsd: usdcIn,
      /* A seller who pays $1 or more for a $1 claim can only lose, so that step is left out. */
      skip: side === "no" && execP >= 0.9999,
      cumPayoutUsd: (i + 1) * tokens,
    };
  });
}

/** The largest amount every step can fill within 15% of fair value. */
function depthCap(pools, fair) {
  const ok = (n) => pools.every((p, i) => !pricing.overGuard(pricing.costToBuy({ ...p, tokens: pricing.STEP_SHARE * n }).execP, fair[i]));
  if (!ok(CONFIG.minNotional)) return 0;
  let lo = CONFIG.minNotional;
  let hi = CONFIG.maxNotional;
  if (ok(hi)) return hi;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (ok(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}

/**
 * @param q { mint?, epochId?, notionalUsd, side: "buy"|"sell" }
 * A token with no open epoch gets the model's estimate, marked `live: false`.
 */
async function buildQuote({ mint, epochId, notionalUsd, side = "buy" }) {
  const n = Number(notionalUsd);
  if (!(n >= CONFIG.minNotional && n <= CONFIG.maxNotional)) {
    throw new Rejected(`Choose an amount from $${CONFIG.minNotional} to $${CONFIG.maxNotional.toLocaleString("en-US")}.`, "bad_amount", 400);
  }
  const epoch = epochId ? getEpoch(epochId) : currentEpoch(mint);
  if (epochId && !epoch) throw new Rejected("That epoch doesn't exist.", "no_epoch", 404);
  if (!epoch) return estimate(mint, n);
  if (epoch.status !== "open" || Date.parse(epoch.expiresAt) <= Date.now()) throw new Rejected("This epoch has closed.", "closed");

  const now = await fairNow(epoch);
  if (Math.max(now.drawdown, now.maxDrawdown) >= pricing.STEPS[0] / 100) {
    throw new Rejected("Liquidity has already fallen past the first step, so this epoch is paying out, not selling.", "collapsed");
  }
  const pools = await remember(`pools:${epoch.epochId}`, 4_000, () => chain.fetchPools(epoch.steps.map((s) => s.market)));
  const steps = priceSteps(epoch, pools, now.fair, n, side === "buy" ? "yes" : "no");
  const base = {
    live: true, side, mint: epoch.mint, epochId: epoch.epochId, openedAt: epoch.openedAt, expiresAt: epoch.expiresAt, demo: Boolean(epoch.demo),
    L0: epoch.L0, L: now.L, drawdown: now.drawdown, features: now.features, notionalUsd: n, steps, attribution: "Data by CoinGecko",
  };

  if (side === "sell") {
    const taken = steps.filter((s) => !s.skip);
    const cost = taken.reduce((s, x) => s + x.costUsd, 0);
    const most = taken.reduce((s, x) => s + x.tokens, 0);
    return { ...base, feeUsd: cost, feePct: (cost / n) * 100, maxGainUsd: most - cost, guardOk: taken.length > 0, capacityRemainingUsd: CONFIG.maxNotional, blockedReason: taken.length ? null : "The market prices every step at about 1%, so after fees there is nothing to earn here." };
  }

  const [sold, desk] = await Promise.all([coverSold(epoch), deskRoom()]);
  const capacity = Math.max(0, Math.min(pricing.oiCap(epoch.L0, CONFIG.oiCapFraction) - sold, desk, depthCap(pools, now.fair), CONFIG.maxNotional));
  const guardOk = !steps.some((s) => pricing.overGuard(s.execP, s.fairP));
  const fee = steps.reduce((s, x) => s + x.costUsd, 0);
  const roomLeft = Math.floor(capacity);
  const blockedReason = n <= capacity && guardOk ? null : roomLeft < CONFIG.minNotional ? "This epoch is sold out for now. The market resets within the hour." : !guardOk ? "Market too thin right now, try a smaller amount." : `Only $${roomLeft.toLocaleString("en-US")} of cover is left in this epoch.`;
  return { ...base, feeUsd: fee, feePct: (fee / n) * 100, guardOk, capacityRemainingUsd: capacity, blockedReason };
}

async function estimate(mint, n) {
  const pools = await cg.getPools(mint);
  const e = eligibility(mint, pools);
  if (!e.eligible) throw new Rejected(e.reason, "not_eligible", 422);
  const features = await computeFeatures(mint, pools, cg);
  const fair = pricing.fairSteps(features);
  const tokens = pricing.STEP_SHARE * n;
  const steps = pricing.STEPS.map((k, i) => ({ k, side: "yes", tokens, fairP: fair[i], execP: fair[i] / (1 - pricing.FEE_RATE), costUsd: (tokens * fair[i]) / (1 - pricing.FEE_RATE), cumPayoutUsd: (i + 1) * tokens, skip: false }));
  const fee = steps.reduce((s, x) => s + x.costUsd, 0);
  return {
    live: false, side: "buy", mint, epochId: null, expiresAt: null, demo: false, L0: features.L0, L: features.L0, drawdown: 0, features, notionalUsd: n,
    steps, feeUsd: fee, feePct: (fee / n) * 100, guardOk: true, capacityRemainingUsd: Math.min(CONFIG.maxNotional, pricing.oiCap(features.L0, CONFIG.oiCapFraction)),
    blockedReason: null, attribution: "Data by CoinGecko",
  };
}

module.exports = { Rejected, remember, buildQuote, fairNow, timeLeft, coverSold, deskRoom };
