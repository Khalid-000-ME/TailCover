/**
 * Live market figures for display: price, 24h move, volume and market cap.
 * One CoinGecko call covers up to 100 tokens, and answers are shared by every
 * visitor for a few seconds, so browsers never reach CoinGecko themselves.
 *
 * These are not readings. Cover is settled only by the hourly, hashed readings.
 */
const cg = require("./sources/coingecko.cjs");
const store = require("./store.cjs");

const TTL = 8_000;
const state = (globalThis.__tailcoverLive ??= { quotes: new Map(), inflight: null, liquidity: new Map() });
const num = (v) => (v === null || v === undefined || v === "" ? null : Number(v));

async function fetchQuotes(mints) {
  for (let i = 0; i < mints.length; i += 100) {
    const part = mints.slice(i, i + 100);
    const body = JSON.parse(await cg.fetchRaw(`/simple/networks/solana/token_price/${part.join(",")}?include_market_cap=true&include_24hr_vol=true&include_24hr_price_change=true`));
    const a = body.data?.attributes ?? {};
    const at = Date.now();
    for (const m of part) {
      const price = num(a.token_prices?.[m]);
      if (price === null) continue;
      state.quotes.set(m, { at, priceUsd: price, change24h: num(a.h24_price_change_percentage?.[m]), volume24h: num(a.h24_volume_usd?.[m]), marketCapUsd: num(a.market_cap_usd?.[m]) });
    }
  }
}

/** Live figures for these tokens, at most a few seconds old. */
async function quotes(mints) {
  const stale = mints.filter((m) => !(Date.now() - (state.quotes.get(m)?.at ?? 0) < TTL));
  if (stale.length) {
    state.inflight ??= fetchQuotes(stale).finally(() => void (state.inflight = null));
    await state.inflight.catch(() => null);
  }
  return Object.fromEntries(mints.flatMap((m) => (state.quotes.has(m) ? [[m, state.quotes.get(m)]] : [])));
}

/**
 * Each open epoch's liquidity now, summed over every pool the way a reading
 * is, so it compares with the baseline. Refreshed every five minutes.
 */
async function epochLiquidity() {
  const open = store.loadEpochs().filter((e) => e.status === "open" && !e.demo && Date.parse(e.expiresAt) > Date.now());
  const out = {};
  for (const e of open) {
    const hit = state.liquidity.get(e.mint);
    if (!hit || Date.now() - hit.at > 5 * 60_000) {
      if (!hit?.pending) {
        const pending = cg.getPools(e.mint).then((pools) => state.liquidity.set(e.mint, { at: Date.now(), usd: pools.reduce((s, p) => s + p.reserveUsd, 0) }), () => null);
        state.liquidity.set(e.mint, { ...(hit ?? { at: 0, usd: null }), pending });
        if (!hit) await pending;
      }
    }
    const now = state.liquidity.get(e.mint);
    if (now?.usd) out[e.epochId] = { liquidityUsd: now.usd, drawdown: Math.max(0, 1 - now.usd / e.L0), at: new Date(now.at).toISOString() };
  }
  return out;
}

module.exports = { quotes, epochLiquidity };
