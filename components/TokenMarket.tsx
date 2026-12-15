"use client";

import { ArrowUpRight } from "lucide-react";
import { useApi } from "@/lib/fetcher";
import { compactUsd, pct, price, short } from "@/lib/format";
import { LiveDot } from "./Live";

type Pools = { totalUsd: number; count: number; pools: { address: string; name: string; dex: string; reserveUsd: number; volume24h: number; share: number }[] };
type Trades = { trades: { at: string; tx: string; side: "buy" | "sell"; usd: number; priceUsd: number }[] };
const ago = (iso: string) => {
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m` : `${Math.floor(s / 3600)}h`;
};

/** Where the token's liquidity sits, pool by pool. */
export function PoolsList({ mint }: { mint: string }) {
  const { data } = useApi<Pools>(`/api/token/pools?mint=${mint}`, 60_000);
  return (
    <section className="card min-w-0 p-5 sm:p-7">
      <div className="mb-4 flex items-baseline justify-between gap-3"><h2 className="text-lg font-medium">Pools</h2>{data ? <span className="num text-sm text-dim">{data.count} pools, {compactUsd(data.totalUsd)}</span> : null}</div>
      {!data ? <div className="skeleton h-64" /> : (
        <ul className="grid gap-1">
          {data.pools.map((p) => (
            <li key={p.address} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 rounded-lg px-2 py-2 hover:bg-raised">
              <a href={`https://www.geckoterminal.com/solana/pools/${p.address}`} target="_blank" rel="noreferrer" className="min-w-0 truncate text-sm hover:text-glow">{p.name} <span className="text-faint">· {p.dex.replace(/[-_]/g, " ")}</span></a>
              <span className="num text-right text-sm">{compactUsd(p.reserveUsd)} <span className="text-faint">{pct(p.share, 0)}</span></span>
              <span className="col-span-2 h-1 overflow-hidden rounded-full bg-ink"><span className="block h-full rounded-full bg-brand" style={{ width: `${Math.max(1, p.share * 100)}%` }} /></span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The latest trades in the deepest pool, updating as they happen. */
export function TradesFeed({ mint }: { mint: string }) {
  const { data } = useApi<Trades>(`/api/token/trades?mint=${mint}`, 12_000);
  return (
    <section className="card min-w-0 p-5 sm:p-7">
      <div className="mb-4 flex items-baseline justify-between gap-3"><h2 className="text-lg font-medium">Trades</h2><LiveDot /></div>
      {!data ? <div className="skeleton h-64" /> : !data.trades.length ? <p className="py-10 text-center text-dim">No recent trades.</p> : (
        <div className="max-h-[420px] overflow-y-auto">
          <table className="table-clean text-sm">
            <thead className="sticky top-0 bg-surface"><tr><th className="!pl-0">Side</th><th className="text-right">Value</th><th className="text-right">Price</th><th className="!pr-0 text-right">When</th></tr></thead>
            <tbody className="num">
              {data.trades.map((t) => (
                <tr key={t.tx + t.at} className="animate-[flash-up_900ms_ease-out_1]">
                  <td className={`!pl-0 font-sans ${t.side === "buy" ? "text-glow" : "text-warn"}`}>{t.side === "buy" ? "Buy" : "Sell"}</td>
                  <td className="text-right">{compactUsd(t.usd)}</td>
                  <td className="text-right text-dim">{price(t.priceUsd)}</td>
                  <td className="!pr-0 text-right"><a href={`https://solscan.io/tx/${t.tx}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-faint hover:text-glow" title={short(t.tx, 6)}>{ago(t.at)}<ArrowUpRight className="h-3 w-3" /></a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
