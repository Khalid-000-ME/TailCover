import "server-only";
import * as cg from "@/lib/sources/coingecko.cjs";
import { eligibility, poolFeatures, computeFeatures } from "@/lib/features.cjs";
import * as pricing from "@/lib/pricing-core.cjs";
import * as store from "@/lib/store.cjs";
import { refuse } from "@/lib/api";
import type { TokenSummary } from "@/lib/types";

const CACHE = () => store.file("runtime", "token-summaries.json");
const FRESH_MS = 5 * 60_000;

export async function tokenSummary(mint: string, withPrice = false): Promise<TokenSummary> {
  let pools, token;
  try {
    [pools, token] = await Promise.all([cg.getPools(mint), cg.getToken(mint)]);
  } catch (e) {
    const status = (e as { status?: number }).status;
    if (status === 404) refuse("CoinGecko doesn't know this token on Solana.", "unknown_token", 404);
    refuse("CoinGecko isn't answering right now. Try again in a minute.", "source_down", 503);
  }
  const f = poolFeatures(pools);
  const e = eligibility(mint, pools);
  const epoch = store.currentEpoch(mint);
  let coverPct: number | null = null;
  if (withPrice && e.eligible) coverPct = pricing.fairFee(100, pricing.fairSteps(await computeFeatures(mint, pools, cg))) / (1 - pricing.FEE_RATE);
  return {
    mint, name: token.name, symbol: token.symbol, imageUrl: token.imageUrl, priceUsd: token.priceUsd,
    liquidityUsd: f.L0, pools: pools.length, oldestPoolAgeHours: Math.round(f.ageH), eligible: e.eligible, reason: e.reason,
    epochId: epoch?.epochId ?? null, coverPct, readAt: new Date().toISOString(), attribution: "Data by CoinGecko",
  };
}

let refreshing: Promise<void> | null = null;

/**
 * The curated list, answered from the last known figures straight away and
 * refreshed behind the reader's back. Each row says when it was read.
 */
export async function curated(): Promise<TokenSummary[]> {
  const covered = store.loadCovered() as { mint: string; symbol: string; name: string; imageUrl: string | null }[];
  const cache = store.readJson(CACHE(), {}) as Record<string, TokenSummary>;
  const stale = covered.filter((t) => !cache[t.mint] || Date.now() - Date.parse(cache[t.mint].readAt) > FRESH_MS);
  if (stale.length && !refreshing) {
    refreshing = (async () => {
      for (const t of stale) {
        const s = await tokenSummary(t.mint, true).catch(() => null);
        if (s) await store.withLock("summaries", () => store.writeJson(CACHE(), { ...store.readJson(CACHE(), {}), [t.mint]: s }));
      }
    })().catch(console.error).finally(() => void (refreshing = null));
  }
  return covered.flatMap((t) => (cache[t.mint] ? [{ ...cache[t.mint], epochId: store.currentEpoch(t.mint)?.epochId ?? null }] : []));
}
