/**
 * CoinGecko onchain data. Server and keeper only: this file reads the API key.
 *
 * With COINGECKO_API_KEY set, calls go to the Pro API. Without it they go to
 * CoinGecko's public GeckoTerminal API, which serves the same pools in the same
 * shape at a much lower rate limit. `source()` says which is in use.
 */
const fs = require("node:fs");
const path = require("node:path");
const { CONFIG } = require("../../config/runtime.cjs");

if (typeof window !== "undefined") throw new Error("lib/sources/coingecko.cjs is server-only");

const PUBLIC_BASE = "https://api.geckoterminal.com/api/v2";
const hasKey = () => Boolean(process.env.COINGECKO_API_KEY);
const source = () => (hasKey() ? "coingecko-pro" : "geckoterminal-public");

function endpoint(p) {
  if (!hasKey()) return { url: `${PUBLIC_BASE}${p}`, headers: { accept: "application/json" } };
  const base = process.env.COINGECKO_BASE_URL || "https://pro-api.coingecko.com/api/v3";
  return { url: `${base}/onchain${p}`, headers: { accept: "application/json", "x-cg-pro-api-key": process.env.COINGECKO_API_KEY } };
}

/* Shared across Next.js route bundles, which each get their own module copy. */
const state = (globalThis.__tailcoverCg ??= { tokens: null, at: 0, cache: new Map(), inflight: new Map() });

/** Token bucket: 400 a minute with a key, 8 without. */
async function takeToken() {
  const perMin = hasKey() ? 400 : 8;
  const burst = hasKey() ? 40 : 4;
  for (;;) {
    const now = Date.now();
    state.tokens = Math.min(burst, (state.tokens ?? burst) + ((now - (state.at || now)) * perMin) / 60_000);
    state.at = now;
    if (state.tokens >= 1) {
      state.tokens -= 1;
      return;
    }
    await sleep(Math.ceil(((1 - state.tokens) * 60_000) / perMin));
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function logCall(p, status, ms) {
  try {
    const dir = path.join(CONFIG.dataDir, "runtime");
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(path.join(dir, "cg-calls.log"), `${new Date().toISOString()} ${source()} ${status} ${ms}ms ${p}\n`);
  } catch {
    /* a full disk must not stop a reading */
  }
}

class CoinGeckoError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

/** One GET, with limiter and retries. Returns the body exactly as received. */
async function fetchRaw(p) {
  let last = "";
  for (let attempt = 0; attempt < 4; attempt++) {
    /* 1, 2, 4 s; the public API's limit resets by the minute, so wait longer there. */
    if (attempt) await sleep((hasKey() ? 1000 : 6000) * 2 ** (attempt - 1));
    await takeToken();
    const { url, headers } = endpoint(p);
    const t = Date.now();
    let res;
    let body;
    try {
      res = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(15_000) });
      body = await res.text();
    } catch (e) {
      logCall(p, "ERR", Date.now() - t);
      last = e.message;
      continue;
    }
    logCall(p, res.status, Date.now() - t);
    if (res.ok) return body;
    if (res.status === 401 || res.status === 403) {
      console.error(`CoinGecko refused the request (${res.status}). Check COINGECKO_API_KEY and COINGECKO_BASE_URL.`);
      throw new CoinGeckoError(`CoinGecko refused the API key (${res.status})`, res.status);
    }
    last = `status ${res.status}`;
    if (res.status !== 429 && res.status < 500) throw new CoinGeckoError(`CoinGecko returned ${res.status}`, res.status);
  }
  throw new CoinGeckoError(`CoinGecko did not answer after 4 tries (${last})`, 503);
}

/** Cached GET. Readings never come through here. */
async function getCached(p, ttlMs) {
  const hit = state.cache.get(p);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value;
  if (state.inflight.has(p)) return state.inflight.get(p);
  const run = fetchRaw(p)
    .then((body) => {
      const value = JSON.parse(body);
      state.cache.delete(p);
      state.cache.set(p, { at: Date.now(), value });
      if (state.cache.size > 400) state.cache.delete(state.cache.keys().next().value);
      return value;
    })
    .catch((e) => {
      /* A slightly old pool list beats an error page. Readings never do this. */
      if (hit && Date.now() - hit.at < 15 * 60_000 && e.status === 503) return hit.value;
      throw e;
    })
    .finally(() => state.inflight.delete(p));
  state.inflight.set(p, run);
  return run;
}

const POOL_TTL = 60_000;
const SLOW_TTL = 5 * 60_000;
const PAGE_SIZE = 20;
const MAX_PAGES = 10;
const NET = "/networks/solana";

const poolsPath = (mint, page) =>
  `${NET}/tokens/${mint}/pools?include=dex%2Cbase_token%2Cquote_token&page=${page}&sort=h24_volume_usd_liquidity_desc`;

/** CoinGecko sends reserves as strings. Missing or unreadable becomes 0 and is counted. */
function parsePool(d) {
  const a = d.attributes;
  const n = a.reserve_in_usd === null || a.reserve_in_usd === undefined ? NaN : Number(a.reserve_in_usd);
  const isBase = (mint) => d.relationships?.base_token?.data?.id === `solana_${mint}`;
  return {
    address: a.address,
    name: a.name,
    dex: d.relationships?.dex?.data?.id ?? "unknown",
    reserveUsd: Number.isFinite(n) ? n : 0,
    reserveMissing: !Number.isFinite(n),
    createdAt: a.pool_created_at ?? null,
    volume24h: Number(a.volume_usd?.h24) || 0,
    isBase,
  };
}

/** Every page of a token's pools, uncached, with the raw bodies for hashing. */
async function fetchAllPools(mint, fetchPage = fetchRaw) {
  const bodies = [];
  const seen = new Map();
  for (let page = 1; page <= MAX_PAGES; page++) {
    const body = await fetchPage(poolsPath(mint, page));
    bodies.push(body);
    const data = JSON.parse(body).data ?? [];
    /* Sorting by volume can move a pool between pages mid-read: count it once. */
    for (const d of data) seen.set(d.attributes.address, parsePool(d));
    if (data.length < PAGE_SIZE) break;
  }
  return { pools: [...seen.values()], bodies, pageCount: bodies.length };
}

async function getPools(mint) {
  const { pools } = await fetchAllPools(mint, async (p) => JSON.stringify(await getCached(p, POOL_TTL)));
  return pools;
}

const tokenPath = (mint) => `${NET}/tokens/${mint}`;

function parseToken(json) {
  const a = json.data.attributes;
  return {
    mint: a.address,
    name: a.name,
    symbol: a.symbol,
    imageUrl: a.image_url && a.image_url !== "missing.png" ? a.image_url : null,
    priceUsd: Number(a.price_usd) || 0,
    fdvUsd: Number(a.fdv_usd) || 0,
    totalReserveUsd: Number(a.total_reserve_in_usd) || 0,
  };
}

const getToken = async (mint) => parseToken(await getCached(tokenPath(mint), POOL_TTL));
const fetchTokenFresh = async (mint) => parseToken(JSON.parse(await fetchRaw(tokenPath(mint))));

/** Hourly candles, newest first: [ts, open, high, low, close, volume]. */
async function getHourlyCandles(pool, limit = 168) {
  const j = await getCached(`${NET}/pools/${pool}/ohlcv/hour?aggregate=1&limit=${limit}`, SLOW_TTL);
  return j.data?.attributes?.ohlcv_list ?? [];
}

/** The pool's last 300 trades. */
async function getTrades(pool) {
  const j = await getCached(`${NET}/pools/${pool}/trades`, SLOW_TTL);
  return (j.data ?? []).map((d) => ({
    kind: d.attributes.kind,
    usd: Number(d.attributes.volume_in_usd) || 0,
    /** The token the trader gave up: says which way a trade went for either side of the pool. */
    from: d.attributes.from_token_address,
  }));
}

const getPoolList = async (kind, page = 1) => (await getCached(`${NET}/${kind}?page=${page}`, SLOW_TTL)).data ?? [];

module.exports = {
  CoinGeckoError, source, fetchRaw, getCached, fetchAllPools, fetchTokenFresh, parsePool,
  getPools, getToken, getHourlyCandles, getTrades, getPoolList,
};
