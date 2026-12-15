"use client";
import { useApi } from "./fetcher";

export type LiveQuote = { at: number; priceUsd: number; change24h: number | null; volume24h: number | null; marketCapUsd: number | null };
export type LiveEpoch = { liquidityUsd: number; drawdown: number; at: string };
export type Live = { at: string; prices: Record<string, LiveQuote>; epochs?: Record<string, LiveEpoch> };

/** Live prices, refreshed every few seconds while the page is visible. No list means the whole catalog. */
export function useLive(mints?: string[] | null, { epochs = false, everyMs = 6_000 } = {}) {
  const ids = mints === null ? null : (mints ?? []).slice().sort().join(",");
  const url = ids === null ? null : `/api/live?${new URLSearchParams({ ...(ids ? { mints: ids } : {}), ...(epochs ? { epochs: "1" } : {}) })}`;
  return useApi<Live>(url, everyMs);
}
