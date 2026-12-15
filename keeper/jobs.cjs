/** The keeper's jobs. Each is safe to run again after a crash. */
const { PublicKey, ComputeBudgetProgram } = require("@solana/web3.js");
const { CONFIG } = require("../config/runtime.cjs");
const chain = require("../lib/chain.cjs");
const pricing = require("../lib/pricing-core.cjs");
const store = require("../lib/store.cjs");
const cg = require("../lib/sources/coingecko.cjs");
const { openEpoch, recordReading, memoReading, replayReading, loadReplay, ensureUsdc } = require("../lib/epochs.cjs");
const { takeReading, loadReadings, crossings, maxDrawdown } = require("../lib/readings.cjs");
const { settle, nextAction } = require("../lib/settlement.cjs");
const { sha256Hex } = require("../lib/canonical.cjs");
const { fairNow } = require("../lib/quote.cjs");
const { swapTransaction, claimTransaction } = require("../lib/buy.cjs");
const { refundSteps } = require("./refund.cjs");
const { buildCatalog } = require("../lib/catalog.cjs");

const log = (...a) => console.log(new Date().toISOString(), ...a);
const RETRY_MS = 5 * 60_000;
const MAX_RETRIES = 3;

/** Run one thing per item; a failure is logged and never stops the rest. */
async function each(items, name, fn) {
  for (const x of items) {
    try {
      await fn(x);
    } catch (e) {
      log(`! ${name} ${x.symbol ?? x.epochId ?? x}: ${e.message}`);
    }
  }
}

const openNow = () => store.loadEpochs().filter((e) => e.status === "open" && Date.parse(e.expiresAt) > Date.now());

async function openEpochs() {
  const requested = Object.entries(store.loadRequests()).filter(([, at]) => Date.now() - at < 86_400_000).map(([m]) => m);
  const mints = [...new Set([...store.loadCovered().map((t) => t.mint), ...requested])];
  await each(mints, "open", async (mint) => {
    const e = await openEpoch(mint, { log });
    log(`epoch ${e.symbol} open until ${e.expiresAt}, baseline $${e.L0}`);
  });
}

async function readEpoch(epoch, attempt = 0) {
  const previous = loadReadings(epoch.epochId).filter((r) => r.valid).at(-1);
  const reading = await recordReading(await takeReading({ mint: epoch.mint, epochId: epoch.epochId, previous, cg }));
  if (reading.valid) {
    log(`reading ${epoch.symbol} $${reading.totalReserveUsd}`);
    await earlyPayouts(epoch.epochId);
  } else {
    log(`reading ${epoch.symbol} invalid: ${reading.invalidReason}`);
    if (attempt < MAX_RETRIES) setTimeout(() => readEpoch(epoch, attempt + 1).catch((e) => log(`! retry ${epoch.symbol}: ${e.message}`)), RETRY_MS).unref?.();
  }
}

async function takeReadings() {
  await each(openNow().filter((e) => !e.demo), "reading", async (epoch) => {
    /* Memos that failed earlier go up first, so no valid reading stays unproven. */
    for (const r of loadReadings(epoch.epochId).filter((x) => x.valid && !x.memoTx)) await memoReading(r);
    await readEpoch(epoch);
  });
}

/** Mark steps the readings have crossed. The desk buys those back from then on. */
async function earlyPayouts(epochId) {
  const readings = loadReadings(epochId);
  await store.updateEpoch(epochId, (e) => {
    e.maxDrawdown = maxDrawdown(e, readings).D;
    crossings(e, readings).forEach((at, i) => {
      if (at && !e.steps[i].crossedAt) {
        e.steps[i].crossedAt = at;
        log(`CROSSED ${e.symbol} -${e.steps[i].k}%: the desk now pays $${CONFIG.deskBuybackPrice} per YES`);
      }
    });
  });
}

/** Advance every playing demo by one recorded reading. */
async function demoTick() {
  if (!CONFIG.demoMode) return;
  await each(openNow().filter((e) => e.demo?.playing), "demo", async (epoch) => {
    const replay = loadReplay(epoch.demo.replay);
    const i = epoch.demo.cursor;
    if (i >= replay.readings.length) return;
    const r = await recordReading(replayReading(epoch.epochId, replay, i));
    await store.updateEpoch(epoch.epochId, (e) => void (e.demo.cursor = i + 1));
    log(`demo ${epoch.symbol} ${i + 1}/${replay.readings.length} $${r.totalReserveUsd}`);
    await earlyPayouts(epoch.epochId);
  });
}

async function sendSwap(client, keeper, market, side, usdc) {
  const tx = await swapTransaction(client, keeper.publicKey, { market, side, usdcIn: usdc, tokens: 0 }, { creator: keeper.publicKey });
  return chain.send(tx.instructions, [keeper]);
}

/** Nudge each uncrossed step back to fair value when it has drifted over 5%. */
const BAND = 0.05;
async function rebalance() {
  const spendFile = store.file("runtime", "rebalance-spend.json");
  const spend = store.readJson(spendFile, []).filter((s) => Date.now() - s.at < 86_400_000);
  let left = CONFIG.rebalanceDailyUsdc - spend.reduce((s, x) => s + x.usdc, 0);
  const keeper = chain.keeperKey();
  const client = chain.signingClient(keeper);
  /* Demos, and epochs already paying out, sell no cover: their prices need no defending. */
  const selling = openNow().filter((e) => !e.demo && !e.steps.some((x) => x.crossedAt));
  await each(selling, "rebalance", async (epoch) => {
    const { fair } = await fairNow(epoch);
    for (let i = 0; i < epoch.steps.length; i++) {
      const s = epoch.steps[i];
      if (s.crossedAt || fair[i] >= 1) continue;
      const [pool] = await chain.fetchPools([s.market]);
      if (pool.resolved || Math.abs(pool.price / fair[i] - 1) <= BAND) continue;
      const t = pricing.tradeTo({ ...pool, target: fair[i] });
      const usdc = Math.min(t.usdcIn, left);
      if (usdc < 0.01) continue;
      await ensureUsdc(keeper.publicKey, usdc);
      const sig = await sendSwap(client, keeper, s.market, t.side, usdc);
      left -= usdc;
      spend.push({ at: Date.now(), usdc });
      store.writeJson(spendFile, spend);
      log(`rebalance ${epoch.symbol} -${s.k}% ${(pool.price * 100).toFixed(2)}% -> ${(fair[i] * 100).toFixed(2)}% with ${usdc.toFixed(2)} USDC  ${sig}`);
    }
  });
}

const challengeMs = (e) => (e.demo ? 0 : CONFIG.challengeHours * 3_600_000);
const settlementFile = (epochId) => store.file("settlements", `${epochId.replace(/[^\w.-]/g, "_")}.json`);

async function settleEpochs() {
  await each(store.loadEpochs().filter((e) => e.status !== "settled"), "settle", async (epoch) => {
    const now = Date.now();
    if (nextAction(epoch, now, challengeMs(epoch)) === "write") epoch = await writeSettlement(epoch);
    if (nextAction(epoch, Date.now(), challengeMs(epoch)) === "resolve") await resolveEpoch(epoch);
  });
}

async function writeSettlement(epoch) {
  const result = settle(epoch, loadReadings(epoch.epochId));
  const body = {
    v: 1, epochId: epoch.epochId, mint: epoch.mint, symbol: epoch.symbol, demo: Boolean(epoch.demo),
    openedAt: epoch.openedAt, expiresAt: epoch.expiresAt, L0: epoch.L0, baselineReadingHash: epoch.baselineReadingHash, ...result,
  };
  const hash = sha256Hex(JSON.stringify(body));
  const memoTx = await chain.memo(`tailcover:v1:settlement:${epoch.epochId}:${hash}`);
  const settledAt = new Date().toISOString();
  store.writeJson(settlementFile(epoch.epochId), { body, hash, memoTx, settledAt });
  log(`settlement ${epoch.symbol}: max drawdown ${(result.maxDrawdown * 100).toFixed(2)}%, ${result.outcomes.map((o) => `${o.k}:${o.outcome}`).join(" ")}`);
  return store.updateEpoch(epoch.epochId, (e) => {
    e.status = "settling";
    e.settledAt = settledAt;
    e.maxDrawdown = result.maxDrawdown;
  });
}

async function resolveEpoch(epoch) {
  const { body } = store.readJson(settlementFile(epoch.epochId), null);
  const keeper = chain.keeperKey();
  const client = chain.signingClient(keeper);
  const want = new Map(body.outcomes.map((o) => [o.k, o.outcome]));

  const refunds = epoch.steps.filter((s) => want.get(s.k) === "REFUND" && !s.resolved);
  if (refunds.length) await refundSteps(epoch, refunds, log);

  for (const s of epoch.steps) {
    if (s.resolved) continue;
    const side = want.get(s.k) === "YES" ? "YES" : "NO";
    const market = new PublicKey(s.market);
    /* It may already be resolved if we crashed before saving. */
    let sig = null;
    if (!(await client.fetchMarket(market)).resolved) sig = await chain.send([ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }), await client.ix.resolveMarket({ signer: keeper.publicKey, market, side: side.toLowerCase() })], [keeper]);
    await store.updateEpoch(epoch.epochId, (e) => Object.assign(e.steps.find((x) => x.k === s.k), { resolved: side, resolveTx: sig }));
    log(`resolved ${epoch.symbol} -${s.k}% ${side}  ${sig ?? "(already on chain)"}`);
  }

  /* Cash in what our own wallets hold. */
  const wallets = new Map([chain.deskKey(), keeper].map((k) => [k.publicKey.toBase58(), k]));
  for (const kp of wallets.values()) {
    const mints = epoch.steps.map((s) => (want.get(s.k) === "YES" ? s.yesMint : s.noMint));
    const held = await chain.balancesOf(kp.publicKey, mints);
    for (let i = 0; i < mints.length; i++) {
      if (held[i] === 0n) continue;
      const tx = await claimTransaction(client, kp.publicKey, epoch.steps[i].market, { collateral: chain.COLLATERAL });
      const sig = await chain.send(tx.instructions, [kp]);
      log(`claimed ${(Number(held[i]) / 1e6).toFixed(2)} USDC from -${epoch.steps[i].k}%  ${sig}`);
    }
  }
  await store.updateEpoch(epoch.epochId, (e) => void (e.status = "settled"));
}

const started = new Date().toISOString();
async function health() {
  const epochs = openNow();
  const keeper = chain.keeperKey();
  const desk = chain.deskKey();
  store.writeJson(store.file("runtime", "health.json"), {
    at: new Date().toISOString(),
    started,
    source: cg.source(),
    keeper: { address: keeper.publicKey.toBase58(), sol: (await chain.connection().getBalance(keeper.publicKey)) / 1e9 },
    desk: { address: desk.publicKey.toBase58(), usdc: await chain.usdcBalance(desk.publicKey) },
    lastReading: Object.fromEntries(epochs.map((e) => [e.epochId, loadReadings(e.epochId).at(-1)?.takenAt ?? null])),
  });
}

/** The wider token list the site shows, with the model's price for each. */
const refreshCatalog = () => buildCatalog({ log });

module.exports = { refreshCatalog, openEpochs, takeReadings, earlyPayouts, demoTick, rebalance, settleEpochs, health, settlementFile, log };
