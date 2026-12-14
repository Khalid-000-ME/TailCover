#!/usr/bin/env node
/**
 * Record real liquidity readings of fresh tokens, so a collapse that happens
 * can be replayed later (see /demo).
 *
 *   node scripts/record-replay.cjs              # watch and record until stopped
 *
 * Every 10 minutes it stores one line per watched token in
 * data/replays/raw/{mint}.jsonl. Nothing is invented: a line is one response.
 */
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");

const BASE = "https://api.geckoterminal.com/api/v2/networks/solana";
const OUT = path.join(__dirname, "..", "data", "replays", "raw");
const WATCH = path.join(OUT, "_watch.json");
const EVERY_MS = 10 * 60_000;
const GAP_MS = 13_000;
const MAX_TOKENS = 24;
const MIN_USD = 5_000;
const SKIP = new Set([
  "So11111111111111111111111111111111111111112",
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString(), ...a);

async function get(p) {
  for (let i = 0; i < 4; i++) {
    await sleep(GAP_MS);
    try {
      const r = await fetch(BASE + p, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20_000) });
      const body = await r.text();
      if (r.ok) return body;
      log("status", r.status, p);
    } catch (e) {
      log("error", e.message, p);
    }
    await sleep(8_000 * (i + 1));
  }
  return null;
}

async function discover(watch) {
  for (const p of ["/new_pools?page=1", "/new_pools?page=3", "/new_pools?page=6", "/trending_pools?page=1&duration=1h", "/trending_pools?page=2&duration=1h"]) {
    if (Object.keys(watch).length >= MAX_TOKENS) return;
    const body = await get(p);
    if (!body) continue;
    for (const d of JSON.parse(body).data) {
      const mint = d.relationships.base_token.data.id.replace("solana_", "");
      const usd = Number(d.attributes.reserve_in_usd) || 0;
      const ageH = (Date.now() - Date.parse(d.attributes.pool_created_at)) / 3.6e6;
      if (SKIP.has(mint) || watch[mint] || usd < MIN_USD || usd > 400_000 || ageH > 24 * 5) continue;
      if (Object.keys(watch).length >= MAX_TOKENS) return;
      watch[mint] = { name: d.attributes.name, since: new Date().toISOString(), startUsd: usd };
      log("watching", d.attributes.name, Math.round(usd));
    }
  }
}

async function snapshot(mint, w) {
  const pools = [];
  const hash = createHash("sha256");
  let page = 1;
  for (; page <= 3; page++) {
    const body = await get(`/tokens/${mint}/pools?page=${page}`);
    if (body === null) return;
    hash.update(body);
    const { data } = JSON.parse(body);
    for (const d of data)
      pools.push({ address: d.attributes.address, dex: d.relationships.dex.data.id, reserveUsd: Number(d.attributes.reserve_in_usd) || 0, createdAt: d.attributes.pool_created_at });
    if (data.length < 20) break;
  }
  const total = pools.reduce((s, p) => s + p.reserveUsd, 0);
  fs.appendFileSync(path.join(OUT, `${mint}.jsonl`), JSON.stringify({ mint, takenAt: new Date().toISOString(), pools, pageCount: page, rawHash: hash.digest("hex") }) + "\n");
  w.first ??= total;
  w.peak = Math.max(w.peak ?? 0, total);
  w.last = total;
  if (total < w.peak * 0.5) log(`COLLAPSE ${w.name} ${Math.round(w.peak)} -> ${Math.round(total)} (-${Math.round((1 - total / w.peak) * 100)}%)`);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const watch = fs.existsSync(WATCH) ? JSON.parse(fs.readFileSync(WATCH, "utf8")) : {};
  for (;;) {
    const started = Date.now();
    await discover(watch);
    for (const [mint, w] of Object.entries(watch)) await snapshot(mint, w).catch((e) => log("failed", mint, e.message));
    fs.writeFileSync(WATCH, JSON.stringify(watch, null, 2));
    log(`round done: ${Object.keys(watch).length} tokens`);
    await sleep(Math.max(0, EVERY_MS - (Date.now() - started)));
  }
}
main();
