#!/usr/bin/env node
/**
 * Turn recorded readings into a demo replay.
 *
 *   npm run replay:build                    list what was recorded, deepest fall first
 *   npm run replay:build -- <mint> <name>   write data/replays/<name>.json
 *
 * Readings are copied as recorded: none are added, moved or smoothed.
 */
const fs = require("node:fs");
const store = require("../lib/store.cjs");
const cg = require("../lib/sources/coingecko.cjs");
const { poolFeatures } = require("../lib/features.cjs");

const RAW = store.file("replays", "raw");
const sum = (r) => r.pools.reduce((s, p) => s + p.reserveUsd, 0);
const load = (mint) => fs.readFileSync(`${RAW}/${mint}.jsonl`, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));

/** The peak before the deepest fall, and how deep it went. */
function worstFall(rows) {
  let peak = 0, best = { from: 0, to: 0, drop: 0 };
  rows.forEach((r, i) => {
    if (sum(r) > sum(rows[peak])) peak = i;
    const drop = 1 - sum(r) / sum(rows[peak]);
    if (drop > best.drop) best = { from: peak, to: i, drop };
  });
  return best;
}

async function main() {
  const [mint, name] = process.argv.slice(2);
  if (!mint) {
    const watch = store.readJson(`${RAW}/_watch.json`, {});
    const all = fs.readdirSync(RAW).filter((f) => f.endsWith(".jsonl")).map((f) => ({ mint: f.slice(0, -6), rows: load(f.slice(0, -6)) })).map((x) => ({ ...x, fall: worstFall(x.rows) }));
    for (const x of all.sort((a, b) => b.fall.drop - a.fall.drop)) console.log(`${(x.fall.drop * 100).toFixed(1).padStart(5)}%  ${String(x.rows.length).padStart(4)} readings  ${x.mint}  ${watch[x.mint]?.name ?? ""}`);
    return;
  }
  if (!/^[\w-]+$/.test(name ?? "")) throw new Error("give the replay a short name, e.g. rugged-1");
  const rows = load(mint);
  const { from, to, drop } = worstFall(rows);
  if (drop < 0.5) throw new Error(`deepest recorded fall is ${(drop * 100).toFixed(1)}%. A demo needs at least 50%.`);
  const readings = rows.slice(Math.max(0, from), to + 3);
  const first = readings[0];
  const token = await cg.getToken(mint);
  const { topPool: _t, ...f } = poolFeatures(first.pools, Date.parse(first.takenAt));
  /* Volatility, turnover and sell pressure were not recorded, so the model's neutral values stand in. */
  store.writeJson(store.file("replays", `${name}.json`), {
    name, mint, symbol: token.symbol, label: `Recorded from CoinGecko, ${first.takenAt.slice(0, 16)} to ${readings.at(-1).takenAt.slice(0, 16)} UTC`,
    features: { ...f, vol: 0.2, turnover: 1, sellImb: 0 }, readings,
  });
  console.log(`wrote data/replays/${name}.json: ${readings.length} readings, ${(drop * 100).toFixed(1)}% fall`);
}
main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
