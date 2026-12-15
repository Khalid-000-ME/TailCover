/**
 * The token catalog: every long-tail Solana token worth showing, with the
 * model's price for cover. Built by the keeper every six hours, because each
 * token costs four or five CoinGecko calls (pools, token, candles, trades).
 * Live prices come from lib/live.cjs, not from here.
 */
const cg = require("./sources/coingecko.cjs");
const store = require("./store.cjs");
const pricing = require("./pricing-core.cjs");
const { DENY, computeFeatures, eligibility, poolFeatures } = require("./features.cjs");

const FILE = () => store.file("catalog.json");
const MAX = 400;
const NET = "/networks/solana";
/* Where new names come from: what trades most, what is trending, what just launched. */
const SOURCES = [
  ...[1, 2, 3, 4, 5].map((p) => `${NET}/trending_pools?page=${p}&duration=24h`),
  ...[1, 2, 3].map((p) => `${NET}/trending_pools?page=${p}&duration=1h`),
  ...[1, 2, 3, 4, 5].map((p) => `${NET}/pools?page=${p}&sort=h24_volume_usd_desc`),
  ...[1, 2, 3].map((p) => `${NET}/new_pools?page=${p}`),
];

async function discover() {
  const seen = new Set();
  for (const p of SOURCES) {
    const data = (await cg.getCached(p, 10 * 60_000).catch(() => null))?.data ?? [];
    for (const d of data) {
      const mint = d.relationships?.base_token?.data?.id?.replace("solana_", "");
      /* A token down more than half today has already collapsed. */
      if (mint && !DENY.has(mint) && !(Number(d.attributes.price_change_percentage?.h24) < -50)) seen.add(mint);
    }
  }
  return [...seen];
}

/** One token's catalog entry. Throws if CoinGecko doesn't know it. */
async function profile(mint) {
  let tooMany = false;
  const { pools } = await cg.fetchAllPools(mint, async (p) => {
    if (/page=10\b/.test(p)) tooMany = true;
    return JSON.stringify(await cg.getCached(p, 30 * 60_000));
  });
  const [token, f] = [await cg.getToken(mint), poolFeatures(pools)];
  let { eligible, reason } = eligibility(mint, pools);
  if (eligible && tooMany) [eligible, reason] = [false, "It trades in over 200 pools, more than a reading can count."];
  let coverPct = null;
  if (eligible) coverPct = pricing.fairFee(100, pricing.fairSteps(await computeFeatures(mint, pools, cg))) / (1 - pricing.FEE_RATE);
  return {
    mint, symbol: token.symbol, name: token.name, imageUrl: token.imageUrl,
    liquidityUsd: Math.round(f.L0), pools: pools.length, ageHours: Math.round(f.ageH), eligible, reason, coverPct, readAt: new Date().toISOString(),
  };
}

async function buildCatalog({ log = console.log } = {}) {
  const covered = store.loadCovered().map((t) => t.mint);
  const open = store.loadEpochs().filter((e) => e.status === "open" && !e.demo).map((e) => e.mint);
  const mints = [...new Set([...covered, ...open, ...(await discover())])].slice(0, MAX);
  const out = [];
  for (let i = 0; i < mints.length; i += 4) {
    const batch = await Promise.all(mints.slice(i, i + 4).map((m) => profile(m).catch((e) => (log(`catalog skip ${m}: ${e.message}`), null))));
    out.push(...batch.filter(Boolean));
  }
  // Drop feeds that don't add up: pools worth several times the whole token, or a 24h move in the thousands of percent.
  const q = await require("./live.cjs").quotes(out.map((t) => t.mint)).catch(() => ({}));
  const sane = out.filter((t) => {
    const x = q[t.mint] || {};
    if (x.marketCapUsd && t.liquidityUsd > 2 * x.marketCapUsd) return false;
    // No market cap to check against: a long-tail token with tens of millions in its pools is a bad feed.
    if (!x.marketCapUsd && t.liquidityUsd > 20_000_000) return false;
    // Stablecoins aren't long-tail risk.
    if (x.priceUsd > 0.97 && x.priceUsd < 1.03) return false;
    const c = x.change24h ?? 0;
    return c > -60 && c < 1000;
  });
  const tokens = sane
    .sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.liquidityUsd - a.liquidityUsd)
    .slice(0, MAX);
  store.writeJson(FILE(), { builtAt: new Date().toISOString(), tokens });
  log(`catalog: ${tokens.length} tokens, ${tokens.filter((t) => t.eligible).length} coverable`);
  return tokens;
}

const loadCatalog = () => store.readJson(FILE(), { builtAt: null, tokens: [] });

module.exports = { buildCatalog, loadCatalog, profile };
