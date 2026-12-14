#!/usr/bin/env node
/**
 * Rebuild the liquidity curve of a token that has ALREADY collapsed, for the
 * demo, when no collapse was recorded live. Always labelled "reconstructed".
 *
 *   node scripts/reconstruct-replay.cjs                 find candidates
 *   node scripts/reconstruct-replay.cjs <mint> <name>   write data/replays/<name>.json
 *
 * Method: CoinGecko gives the main pool's price history and its reserve now.
 * While nobody adds or removes liquidity, a constant-product pool's dollar
 * reserve moves with the square root of price, so
 *     reserve(t) = reserve(now) × sqrt(price(t) / price(now)).
 * Only constant-product pools are used.
 */
const { createHash } = require("node:crypto");
const store = require("../lib/store.cjs");
const cg = require("../lib/sources/coingecko.cjs");

const day = (r) => r.takenAt.slice(0, 16).replace("T", " ");
const CONSTANT_PRODUCT = new Set(["pumpswap", "raydium"]);

async function find() {
  const seen = new Set();
  for (const [kind, pages] of [["trending_pools", 6], ["new_pools", 8]]) {
    for (let page = 1; page <= pages; page++) {
      for (const d of await cg.getPoolList(kind, page).catch(() => [])) {
        const a = d.attributes, h24 = Number(a.price_change_percentage?.h24), mint = d.relationships.base_token.data.id.replace("solana_", "");
        if (h24 < -72 && CONSTANT_PRODUCT.has(d.relationships.dex.data.id) && !seen.has(mint)) {
          seen.add(mint);
          console.log(`${h24}% in 24h  $${Math.round(a.reserve_in_usd)}  ${a.name}  ${mint}`);
        }
      }
    }
  }
}

async function build(mint, name) {
  const { pools } = await cg.fetchAllPools(mint);
  const pool = pools.filter((p) => CONSTANT_PRODUCT.has(p.dex) && p.isBase).sort((a, b) => b.volume24h - a.volume24h)[0];
  if (!pool) throw new Error("no constant-product pool");
  const path = `/networks/solana/pools/${pool.address}/ohlcv/minute?aggregate=15&limit=400&currency=usd`;
  const body = await cg.fetchRaw(path);
  const closes = JSON.parse(body).data.attributes.ohlcv_list.map((c) => ({ t: c[0] * 1000, p: Number(c[4]) })).reverse();
  const now = closes.at(-1).p;
  const at = closes.map((c) => ({ t: c.t, usd: pool.reserveUsd * Math.sqrt(c.p / now) }));
  let peak = 0;
  at.forEach((x, i) => x.usd > at[peak].usd && (peak = i));
  let low = peak;
  at.forEach((x, i) => i > peak && x.usd < at[low].usd && (low = i));
  const drop = 1 - at[low].usd / at[peak].usd;
  if (drop < 0.5) throw new Error(`only fell ${(drop * 100).toFixed(1)}%`);

  /* Thin it to about 24 points, always keeping the peak and the low. */
  const span = at.slice(peak, low + 1);
  const n = Math.min(24, span.length);
  const picked = Array.from({ length: n }, (_, i) => span[Math.round((i * (span.length - 1)) / (n - 1))]);
  const rawHash = createHash("sha256").update(body).digest("hex");
  const readings = picked.map((x) => ({ takenAt: new Date(x.t).toISOString(), pageCount: 1, rawHash, pools: [{ address: pool.address, dex: pool.dex, reserveUsd: Number(x.usd.toFixed(2)) }] }));
  const token = await cg.getToken(mint);
  store.writeJson(store.file("replays", `${name}.json`), {
    name, mint, symbol: token.symbol, reconstructed: true,
    label: `Reconstructed from CoinGecko price history, ${day(readings[0])} to ${day(readings.at(-1))} UTC`,
    features: { L0: at[peak].usd, ageH: Math.max(6, (at[peak].t - Date.parse(pool.createdAt)) / 3.6e6), nPools: 1, topShare: 1, vol: 0.2, turnover: 1, sellImb: 0 }, readings,
  });
  console.log(`wrote data/replays/${name}.json: ${token.symbol}, ${readings.length} points, $${Math.round(at[peak].usd)} to $${Math.round(at[low].usd)} (${(drop * 100).toFixed(1)}% fall)`);
}

const [mint, name] = process.argv.slice(2);
(mint ? build(mint, name) : find()).catch((e) => {
  console.error(e.message);
  process.exit(1);
});
