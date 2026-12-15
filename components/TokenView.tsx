"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useApi } from "@/lib/fetcher";
import { age, compactUsd, pct, price, short, until, usd, when } from "@/lib/format";
import { mainnetTokenUrl } from "@/config/brand";
import type { EpochView, ReadingView, Settlement, TokenSummary } from "@/lib/types";
import { LiquidityChart } from "./charts/LiquidityChart";
import { CoverPanel } from "./cover/CoverPanel";
import { TokenIcon } from "./TokenIcon";
import { PriceChart } from "./charts/PriceChart";
import { PoolsList, TradesFeed } from "./TokenMarket";
import { Change, Flash } from "./Live";
import { useLive } from "@/lib/live";
import { Attribution, Empty, Page } from "./ui";

export type Readings = { epoch: EpochView | null; epochs: { epochId: string; openedAt: string; expiresAt: string; status: string }[]; readings: ReadingView[]; settlement: Settlement | null };

export function TokenView({ mint }: { mint: string }) {
  const token = useApi<TokenSummary>(`/api/token?mint=${mint}`);
  const r = useApi<Readings>(`/api/readings?mint=${mint}`, 60_000);
  const t = token.data;
  const live = useLive([mint], { everyMs: 5_000 }).data?.prices[mint];

  if (token.error && !t) return <Page><Empty title="We can't price this token" action={{ href: "/markets", label: "See open markets" }}>{token.error.message}</Empty></Page>;
  const epoch = r.data?.epoch?.status === "open" ? r.data.epoch : null;
  const valid = r.data?.readings.filter((x) => x.valid) ?? [];

  return (
    <Page>
      <header className="flex flex-wrap items-center gap-4">
        {t ? <TokenIcon src={t.imageUrl} symbol={t.symbol} className="h-14 w-14" /> : <div className="skeleton h-14 w-14 !rounded-full" />}
        <div className="min-w-0">
          <h1 className="display truncate text-3xl sm:text-4xl">{t ? t.symbol : <span className="skeleton inline-block h-9 w-40" />}</h1>
          <p className="mt-1 flex flex-wrap gap-x-3 text-dim">{t?.name}<a href={mainnetTokenUrl(mint)} target="_blank" rel="noreferrer" className="link num inline-flex items-center gap-1 text-sm">{short(mint)}<ArrowUpRight className="h-3.5 w-3.5" aria-label="on Solscan" /></a></p>
        </div>
        <dl className="flex flex-wrap gap-x-9 gap-y-3 sm:ml-auto" title={t ? `From CoinGecko onchain pools, read at ${when(t.readAt)}` : undefined}>
          {[["Price", t && <Flash value={live?.priceUsd ?? t.priceUsd}>{price(live?.priceUsd ?? t.priceUsd)}</Flash>], ["24h", <Change key="c" pct={live?.change24h} />], ["Volume 24h", live?.volume24h ? compactUsd(live.volume24h) : null], ["Liquidity", t && usd(t.liquidityUsd, 0)], ["Pools", t && String(t.pools)], ["Oldest pool", t && age(t.oldestPoolAgeHours)]].map(([k, v]) => (
            <div key={k as string}><dt className="text-sm text-faint">{k}</dt><dd className="num">{v || "…"}</dd></div>
          ))}
        </dl>
      </header>

      <div className="mt-10 grid items-start gap-4 lg:grid-cols-[1fr_400px]">
        <div className="grid min-w-0 gap-4">
        <section className="card min-w-0 p-5 sm:p-7">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-lg font-medium">Liquidity this epoch</h2>
            {epoch ? <span className="text-sm text-dim">{epoch.maxDrawdown > 0 ? `Deepest fall ${pct(epoch.maxDrawdown)}` : "No fall yet"}, ends in {until(epoch.expiresAt)}</span> : null}
          </div>
          {epoch && valid.length ? (
            <>
              <LiquidityChart points={valid} L0={epoch.L0} from={epoch.openedAt} to={epoch.expiresAt} />
              <Link href={`/readings/${mint}`} className="link mt-4 inline-block text-sm">Readings, hashes and proofs</Link>
            </>
          ) : t ? (
            <>
              <LiquidityChart points={[{ takenAt: t.readAt, totalReserveUsd: t.liquidityUsd }]} L0={t.liquidityUsd} from={t.readAt} to={new Date(Date.parse(t.readAt) + 7 * 86_400_000).toISOString()} caption="Where the five steps would sit if cover opened now. Hourly readings start then." />
            </>
          ) : <div className="skeleton h-[300px]" />}
          </section>
          <PriceChart mint={mint} livePrice={live?.priceUsd} />
        </div>
        {t && !t.eligible ? (
          <div className="card p-6"><h2 className="display text-xl">Can&apos;t be covered yet</h2><p className="mt-3 text-dim">{t.reason}</p><Link href="/markets" className="btn btn-ghost mt-6">See open markets</Link></div>
        ) : t ? <CoverPanel mint={mint} symbol={t.symbol} onChange={r.reload} /> : <div className="skeleton h-[480px]" />}
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[1fr_400px]">
        <PoolsList mint={mint} />
        <TradesFeed mint={mint} />
      </div>
      <Attribution className="mt-8" />
    </Page>
  );
}
