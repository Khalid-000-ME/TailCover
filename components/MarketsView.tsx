"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { useApi } from "@/lib/fetcher";
import { useLive } from "@/lib/live";
import { compactUsd, pct, price, until } from "@/lib/format";
import { STEP_KS, type EpochView } from "@/lib/types";
import { TokenSearch } from "./landing/TokenSearch";
import { TokenIcon } from "./TokenIcon";
import { Change, Flash, LiveDot } from "./Live";
import { Attribution, Page } from "./ui";
import { StatStrip } from "./Stats";

export type CatalogToken = { mint: string; symbol: string; name: string; imageUrl: string | null; liquidityUsd: number; pools: number; ageHours: number; eligible: boolean; reason: string | null; coverPct: number | null; epochId: string | null };
type Catalog = { builtAt: string | null; tokens: CatalogToken[] };
type SortKey = "liquidity" | "change" | "volume" | "cover" | "cap";
type Filter = "all" | "open" | "coverable";

export function MarketsView() {
  const epochs = useApi<EpochView[]>("/api/epochs?status=open", 20_000);
  const catalog = useApi<Catalog>("/api/catalog", 120_000);
  const live = useLive(undefined, { epochs: true });
  const open = epochs.data?.filter((e) => !e.demo && Date.parse(e.expiresAt) > Date.now()) ?? [];
  const L = live.data;

  return (
    <Page title="Markets" intro="Every coverable token, priced live. We don't score tokens. The market prices them." aside={<TokenSearch id="mint-markets" />}>
      <StatStrip className="mb-14" />
      <section aria-labelledby="open-h">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h2 id="open-h" className="display text-2xl">Open markets <span className="num text-lg text-faint">{open.length || ""}</span></h2>
          <LiveDot label="Prices from pm-AMM, liquidity from CoinGecko" />
        </div>
        {epochs.loading ? <div className="skeleton h-72" /> : (
          <div className="card overflow-x-auto p-2 sm:p-4">
            <table className="table-clean min-w-[980px]">
              <thead><tr><th>Token</th><th className="text-right">Price</th><th className="text-right">Liquidity now</th><th className="text-right">From baseline</th>{STEP_KS.map((k) => <th key={k} className="text-right">Falls {k}%</th>)}<th className="text-right">Ends in</th></tr></thead>
              <tbody>
                {open.map((e) => {
                  const q = L?.prices[e.mint], now = L?.epochs?.[e.epochId];
                  return (
                    <tr key={e.epochId} className="transition-colors hover:bg-raised">
                      <td><Link href={`/token/${e.mint}`} className="flex items-center gap-3 font-medium hover:text-glow"><TokenIcon src={e.imageUrl} symbol={e.symbol} className="h-8 w-8" />{e.symbol}</Link></td>
                      <td className="num text-right"><Flash value={q?.priceUsd}>{q ? price(q.priceUsd) : "–"}</Flash></td>
                      <td className="num text-right"><Flash value={now?.liquidityUsd}>{now ? compactUsd(now.liquidityUsd) : compactUsd(e.L0)}</Flash></td>
                      <td className="num text-right">{now ? <span className={now.drawdown > 0.005 ? "text-warn" : "text-dim"}>{now.drawdown > 0.005 ? `−${pct(now.drawdown)}` : "0.0%"}</span> : "–"}</td>
                      {e.steps.map((s) => <td key={s.k} className="num text-right">{s.crossedAt ? <span className="text-pay">Paid</span> : s.price === undefined ? "–" : <Flash value={s.price}>{(s.price * 100).toFixed(1)}%</Flash>}</td>)}
                      <td className="text-right text-dim">{until(e.expiresAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <CatalogTable catalog={catalog.data} live={L?.prices} loading={catalog.loading} />
      <Attribution className="mt-8" />
    </Page>
  );
}

function CatalogTable({ catalog, live, loading }: { catalog: Catalog | null; live?: Record<string, { priceUsd: number; change24h: number | null; volume24h: number | null; marketCapUsd: number | null }>; loading: boolean }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("coverable");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "liquidity", desc: true });
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const value = (t: CatalogToken) => {
      const l = live?.[t.mint];
      return { liquidity: t.liquidityUsd, change: l?.change24h ?? -1e9, volume: l?.volume24h ?? -1, cover: t.coverPct ?? 1e9, cap: l?.marketCapUsd ?? -1 }[sort.key];
    };
    return (catalog?.tokens ?? [])
      .filter((t) => (filter === "open" ? t.epochId : filter === "coverable" ? t.eligible : true))
      .filter((t) => !needle || t.symbol.toLowerCase().includes(needle) || t.name.toLowerCase().includes(needle) || t.mint.toLowerCase() === needle)
      .sort((a, b) => (value(a) - value(b)) * (sort.desc ? -1 : 1));
  }, [catalog, live, q, filter, sort]);

  const Head = ({ k, children }: { k: SortKey; children: React.ReactNode }) => (
    <th className="text-right" aria-sort={sort.key === k ? (sort.desc ? "descending" : "ascending") : "none"}>
      <button type="button" onClick={() => setSort((s) => ({ key: k, desc: s.key === k ? !s.desc : k !== "cover" }))} className={`inline-flex items-center gap-1 hover:text-text ${sort.key === k ? "text-text" : ""}`}>
        {children}{sort.key === k ? (sort.desc ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />) : null}
      </button>
    </th>
  );

  return (
    <section className="mt-16" aria-labelledby="all-h">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="all-h" className="display text-2xl">Moving now</h2>
          <p className="mt-1 text-sm text-dim">Trending, top-volume and new Solana tokens, priced live. Any other token: search by name or address.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="Show" className="flex rounded-ctl bg-surface p-1">
            {(["coverable", "open", "all"] as const).map((f) => (
              <button key={f} role="tab" type="button" aria-selected={filter === f} onClick={() => setFilter(f)} className={`min-h-[36px] rounded-lg px-3 text-sm capitalize ${filter === f ? "bg-raised text-text" : "text-dim hover:text-text"}`}>{f}</button>
            ))}
          </div>
          <label className="relative">
            <span className="sr-only">Filter tokens</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by name" className="field !min-h-[44px] w-52 !pl-9" />
          </label>
        </div>
      </div>
      {loading && !catalog ? <div className="skeleton h-96" /> : (
        <div className="card overflow-x-auto p-2 sm:p-4">
          <table className="table-clean min-w-[900px]">
            <thead><tr><th>Token</th><th className="text-right">Price</th><Head k="change">24h</Head><Head k="volume">Volume 24h</Head><Head k="cap">Market cap</Head><Head k="liquidity">Liquidity</Head><Head k="cover">Cover, 7 days</Head><th className="text-right">Status</th></tr></thead>
            <tbody>
              {rows.map((t) => {
                const l = live?.[t.mint];
                return (
                  <tr key={t.mint} className="transition-colors hover:bg-raised">
                    <td><Link href={`/token/${t.mint}`} className="flex items-center gap-3 hover:text-glow"><TokenIcon src={t.imageUrl} symbol={t.symbol} className="h-8 w-8" /><span className="min-w-0"><span className="block font-medium">{t.symbol}</span><span className="block max-w-[180px] truncate text-xs text-faint">{t.name}</span></span></Link></td>
                    <td className="num text-right"><Flash value={l?.priceUsd}>{l ? price(l.priceUsd) : "–"}</Flash></td>
                    <td className="text-right"><Change pct={l?.change24h} /></td>
                    <td className="num text-right text-dim">{l?.volume24h ? compactUsd(l.volume24h) : "–"}</td>
                    <td className="num text-right text-dim">{l?.marketCapUsd ? compactUsd(l.marketCapUsd) : "–"}</td>
                    <td className="num text-right">{compactUsd(t.liquidityUsd)}</td>
                    <td className="num text-right">{t.coverPct === null ? "–" : `${t.coverPct.toFixed(1)}%`}</td>
                    <td className="text-right text-sm">{t.epochId ? <span className="text-glow">Open</span> : t.eligible ? <span className="text-dim">Ready</span> : <span className="text-faint" title={t.reason ?? undefined}>Not coverable</span>}</td>
                  </tr>
                );
              })}
              {!rows.length ? <tr><td colSpan={8} className="py-6"><Elsewhere q={q} /></td></tr> : null}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

type Hit = { mint: string; symbol: string; name: string; imageUrl: string | null; liquidityUsd: number };

/** When the list has no match, look across every Solana token CoinGecko knows. */
function Elsewhere({ q }: { q: string }) {
  const term = q.trim();
  const { data, loading } = useApi<Hit[]>(term.length >= 2 ? `/api/search?q=${encodeURIComponent(term)}` : null);
  if (term.length < 2) return <p className="text-center text-dim">Nothing here yet. Search any token above.</p>;
  if (loading && !data) return <div className="skeleton h-24" />;
  if (!data?.length) return <p className="text-center text-dim">No Solana token matches &ldquo;{term}&rdquo;.</p>;
  return (
    <div>
      <p className="mb-3 text-sm text-faint">From all Solana tokens</p>
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {data.map((t) => (
          <li key={t.mint}><Link href={`/token/${t.mint}`} className="flex items-center gap-3 rounded-ctl border border-edge px-3 py-2.5 hover:border-strong"><TokenIcon src={t.imageUrl} symbol={t.symbol} className="h-7 w-7" /><span className="min-w-0 flex-1"><span className="block font-medium">{t.symbol}</span><span className="block truncate text-xs text-faint">{t.name}</span></span><span className="num text-sm text-dim">{compactUsd(t.liquidityUsd)}</span></Link></li>
        ))}
      </ul>
    </div>
  );
}
