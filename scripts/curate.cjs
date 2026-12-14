#!/usr/bin/env node
/**
 * Pick real long-tail tokens to cover, from CoinGecko's trending Solana pools.
 *
 *   npm run curate                 # find 8 and write data/covered-tokens.json
 *   npm run curate -- <mint> ...   # consider these mints first
 *
 * Keeps tokens with $10k to $2M of liquidity, at least two pools, and few
 * enough pools that every reading covers all of them.
 */
const cg = require("../lib/sources/coingecko.cjs");
const store = require("../lib/store.cjs");
const { listReplays } = require("../lib/epochs.cjs");
const { eligibility, poolFeatures, DENY } = require("../lib/features.cjs");

const WANT = 8;
async function main() {
  const queue = process.argv.slice(2);
  for (let page = 1; page <= 4; page++) {
    for (const d of await cg.getPoolList("trending_pools", page).catch(() => [])) {
      /* Already collapsed: nothing left to cover. */
      if (Number(d.attributes.price_change_percentage?.h24) < -50) continue;
      queue.push(d.relationships.base_token.data.id.replace("solana_", ""));
    }
  }
  const replayed = new Set(listReplays().map((r) => r.mint));
  const picked = [];
  const symbols = new Set();
  for (const mint of new Set(queue)) {
    if (picked.length >= WANT) break;
    if (DENY.has(mint) || replayed.has(mint)) continue;
    try {
      const { pools, pageCount } = await cg.fetchAllPools(mint, async (p) => {
        if (/page=[4-9]/.test(p)) throw new Error("too many pools");
        return cg.fetchRaw(p);
      });
      const f = poolFeatures(pools);
      if (!eligibility(mint, pools).eligible || f.L0 > 2_000_000 || f.nPools < 2) {
        console.error(`skip ${mint} $${Math.round(f.L0)} ${f.nPools} pools`);
        continue;
      }
      const t = await cg.getToken(mint);
      if (symbols.has(t.symbol.toUpperCase())) continue;
      symbols.add(t.symbol.toUpperCase());
      picked.push({ mint, symbol: t.symbol, name: t.name, imageUrl: t.imageUrl });
      store.writeJson(store.file("covered-tokens.json"), picked);
      console.error(`+ ${t.symbol} $${Math.round(f.L0)}, ${f.nPools} pools over ${pageCount} page(s), ${Math.round(f.ageH / 24)} days old`);
    } catch (e) {
      console.error(`skip ${mint}: ${e.message}`);
    }
  }
}
main();
