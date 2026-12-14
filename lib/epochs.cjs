/**
 * Opening an epoch: take the baseline reading, price five steps, create five
 * pm-AMM markets. Used by the keeper at 00:00 UTC and by the app on demand.
 */
const fs = require("node:fs");
const { ComputeBudgetProgram, PublicKey } = require("@solana/web3.js");
const { createMintToInstruction, getAssociatedTokenAddressSync, getMint } = require("@solana/spl-token");
const { CONFIG } = require("../config/runtime.cjs");
const pricing = require("./pricing-core.cjs");
const chain = require("./chain.cjs");
const { ensureAta } = require("./buy.cjs");
const store = require("./store.cjs");
const cg = require("./sources/coingecko.cjs");
const { computeFeatures, eligibility } = require("./features.cjs");
const { appendReading, loadReadings, setMemo, takeReading, buildReading } = require("./readings.cjs");

const replayFile = (name) => store.file("replays", `${name}.json`);
const loadReplay = (name) => store.readJson(replayFile(name), null);
const listReplays = () =>
  fs.existsSync(store.file("replays")) ? fs.readdirSync(store.file("replays")).filter((f) => f.endsWith(".json")).map((f) => loadReplay(f.slice(0, -5))) : [];

/** Is the keeper this collateral's mint authority? Then it can print what it needs. */
async function canMint() {
  const m = await getMint(chain.connection(), chain.COLLATERAL);
  return Boolean(m.mintAuthority?.equals(chain.keeperKey().publicKey));
}

/** Make sure a wallet holds `amount` test USDC, minting the shortfall if we can. */
async function ensureUsdc(owner, amount) {
  const have = await chain.usdcBalance(owner);
  if (have >= amount) return;
  if (!(await canMint())) throw new Error(`need ${amount.toFixed(0)} test USDC, have ${have.toFixed(0)}, and the keeper can't mint it. Run npm run setup:collateral or lower MAX_SEED_USDC.`);
  const keeper = chain.keeperKey();
  const raw = BigInt(Math.ceil((amount - have) * 1e6));
  await chain.send([ensureAta(keeper.publicKey, owner, chain.COLLATERAL), createMintToInstruction(chain.COLLATERAL, getAssociatedTokenAddressSync(chain.COLLATERAL, owner, true), keeper.publicKey, raw)], [keeper]);
}

/** Store a reading and put its hash on chain. A failed memo is retried next hour. */
async function recordReading(reading) {
  appendReading(reading);
  if (!reading.valid) return reading;
  return memoReading(reading);
}
async function memoReading(reading) {
  try {
    const memoTx = await chain.memo(`tailcover:v1:${reading.epochId}:${reading.takenAt}:${reading.canonicalHash}`);
    await setMemo(reading.epochId, reading.canonicalHash, memoTx);
    return { ...reading, memoTx };
  } catch (e) {
    console.error(`memo failed for ${reading.epochId}: ${e.message}`);
    return reading;
  }
}

/** Turn one line of a replay into a reading for this demo epoch. */
function replayReading(epochId, replay, i) {
  const line = replay.readings[i];
  const r = buildReading({ mint: replay.mint, epochId, takenAt: new Date().toISOString(), pools: line.pools, pageCount: line.pageCount, rawHash: line.rawHash, source: `replay:${replay.name}` });
  return { ...r, recordedAt: line.takenAt };
}

async function openEpoch(mint, { replay, log = console.log } = {}) {
  return store.withLock(`open-${replay ? "demo" : mint}`, async () => {
    if (!replay) {
      const open = store.currentEpoch(mint);
      if (open && Date.now() - Date.parse(open.openedAt) < CONFIG.epochEveryDays * 86_400_000 - 3_600_000) return open;
    }
    const keeper = chain.keeperKey();

    /* A crash half way leaves markets on chain: pick up where it stopped. */
    const draftFile = store.file("runtime", `opening-${replay ? "demo" : mint}.json`);
    let draft = store.readJson(draftFile, null);
    if (!draft || Date.now() - Date.parse(draft.openedAt) > 15 * 60_000) draft = await baseline(mint, replay);
    store.writeJson(draftFile, draft);

    const { L0, expiresAt, fair } = draft;
    const endTs = Date.parse(expiresAt) / 1000;
    const cap = Math.min(CONFIG.maxNotional, pricing.oiCap(L0, CONFIG.oiCapFraction));
    const L = CONFIG.seedDepth * pricing.STEP_SHARE * cap;
    const deposits = fair.map((p) => {
      const want = pricing.depositFor(pricing.seedBps(p) / 10_000, L);
      return CONFIG.maxSeedUsdc > 0 ? Math.min(want, CONFIG.maxSeedUsdc) : want;
    });
    await ensureUsdc(keeper.publicKey, deposits.slice(draft.steps.length).reduce((s, x) => s + x, 1));

    const client = chain.signingClient(keeper);
    for (let i = draft.steps.length; i < pricing.STEPS.length; i++) {
      const k = pricing.STEPS[i];
      const marketId = BigInt(Date.now()) * 1000n + BigInt(Math.floor(Math.random() * 1000));
      const market = client.marketPda(marketId);
      const bps = pricing.seedBps(fair[i]);
      const tx = await chain.send(
        [
          ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }),
          await client.ix.initializeMarket({ authority: keeper.publicKey, marketId, endTs, name: `TC ${draft.symbol.replace(/[^\x20-\x7e]/g, "").slice(0, 12)} liquidity -${k}% ${expiresAt.slice(0, 10)}`, initialPriceBps: bps, collateralMint: chain.COLLATERAL }),
          await client.ix.depositLiquidity({ signer: keeper.publicKey, market, amount: pricing.toRaw(deposits[i]), collateralMint: chain.COLLATERAL }),
        ],
        [keeper],
      );
      draft.steps.push({ k, market: market.toBase58(), yesMint: client.yesMint(market).toBase58(), noMint: client.noMint(market).toBase58(), seedP: bps / 10_000, createTx: tx });
      store.writeJson(draftFile, draft);
      log(`  ${draft.symbol} -${k}% at ${(bps / 100).toFixed(2)}%  ${tx}`);
    }

    const { fair: _fair, ...epoch } = draft;
    await store.addEpoch({ ...epoch, maxDrawdown: 0, status: "open" });
    fs.rmSync(draftFile);
    return store.getEpoch(epoch.epochId);
  }, { waitMs: 1000 });
}

/** The baseline reading and the prices that follow from it. */
async function baseline(mint, replay) {
  if (replay) {
    const epochId = `demo:${replay.name}-${Date.now()}`;
    const reading = await recordReading(replayReading(epochId, replay, 0));
    return {
      epochId, mint: replay.mint, symbol: replay.symbol, openedAt: reading.takenAt,
      expiresAt: new Date(Math.floor(Date.now() / 1000) * 1000 + CONFIG.demoEpochMinutes * 60_000).toISOString(),
      L0: reading.totalReserveUsd, baselineReadingHash: reading.canonicalHash, features: replay.features,
      fair: pricing.fairSteps(replay.features), steps: [], demo: { replay: replay.name, cursor: 1, playing: false, length: replay.readings.length, reconstructed: Boolean(replay.reconstructed) },
    };
  }
  const pools = await cg.getPools(mint);
  const e = eligibility(mint, pools);
  if (!e.eligible) throw Object.assign(new Error(e.reason), { code: "not_eligible", status: 422 });
  const day = new Date().toISOString().slice(0, 10);
  let epochId = `${mint}:${day}`;
  for (let n = 2; store.getEpoch(epochId); n++) epochId = `${mint}:${day}-${n}`;
  const token = await cg.getToken(mint);
  const features = await computeFeatures(mint, pools, cg);
  const reading = await takeReading({ mint, epochId, cg });
  if (!reading.valid || reading.totalReserveUsd < CONFIG.minLiquidityUsd) throw new Error(`no usable baseline for ${token.symbol}: ${reading.invalidReason ?? "liquidity fell below the minimum"}`);
  await recordReading(reading);
  return {
    epochId, mint, symbol: token.symbol, name: token.name, imageUrl: token.imageUrl, openedAt: reading.takenAt,
    expiresAt: new Date(Math.floor(Date.now() / 1000) * 1000 + CONFIG.epochDays * 86_400_000).toISOString(),
    L0: reading.totalReserveUsd, baselineReadingHash: reading.canonicalHash, features: { ...features, L0: reading.totalReserveUsd },
    fair: pricing.fairSteps({ ...features, L0: reading.totalReserveUsd }), steps: [],
  };
}

module.exports = { openEpoch, recordReading, memoReading, replayReading, loadReplay, listReplays, canMint, ensureUsdc, loadReadings };
