"use client";

import Link from "next/link";
import { useApi } from "@/lib/fetcher";
import { compactUsd, until } from "@/lib/format";
import { STEP_KS, type EpochView, type TokenSummary } from "@/lib/types";
import { TokenSearch } from "./landing/TokenSearch";
import { TokenIcon } from "./TokenIcon";
import { Page } from "./ui";

export function MarketsView() {
  const epochs = useApi<EpochView[]>("/api/epochs?status=open", 30_000);
  const tokens = useApi<TokenSummary[]>("/api/tokens/curated", 60_000);
  const open = epochs.data?.filter((e) => !e.demo && Date.parse(e.expiresAt) > Date.now()) ?? [];
  const waiting = tokens.data?.filter((t) => !open.some((e) => e.mint === t.mint)) ?? [];
  return (
    <Page title="Markets" intro="We don't score tokens. The market prices them." aside={<TokenSearch id="mint-markets" />}>
      {epochs.loading ? <div className="skeleton h-72" /> : null}
      {open.length ? (
        <div className="card overflow-x-auto p-2 sm:p-4">
          <table className="table-clean min-w-[820px]">
            <thead><tr><th>Token</th>{STEP_KS.map((k) => <th key={k} className="text-right">Falls {k}%</th>)}<th className="text-right">Baseline</th><th className="text-right">Ends in</th></tr></thead>
            <tbody>
              {open.map((e) => (
                <tr key={e.epochId} className="transition-colors hover:bg-raised">
                  <td><Link href={`/token/${e.mint}`} className="flex items-center gap-3 font-medium hover:text-glow"><TokenIcon src={e.imageUrl} symbol={e.symbol} className="h-8 w-8" />{e.symbol}</Link></td>
                  {e.steps.map((s) => <td key={s.k} className="num text-right">{s.crossedAt ? <span className="text-pay">Paid</span> : s.price === undefined ? "–" : `${(s.price * 100).toFixed(1)}%`}</td>)}
                  <td className="num text-right text-dim">{compactUsd(e.L0)}</td><td className="text-right text-dim">{until(e.expiresAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {!epochs.loading && waiting.length ? (
        <section className={open.length ? "mt-14" : ""}>
          <h2 className="display text-2xl">{open.length ? "Not open yet" : "Tokens you can cover"}</h2>
          <p className="mt-2 text-dim">Prices here are the model&apos;s. Opening cover puts them on the market.</p>
          <ul className="mt-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {waiting.map((t) => (
              <li key={t.mint}><Link href={`/token/${t.mint}`} className="card flex items-center gap-3 p-4 transition-colors hover:border-glow/60"><TokenIcon src={t.imageUrl} symbol={t.symbol} /><span className="min-w-0"><span className="block truncate font-medium">{t.symbol}</span><span className="num block text-sm text-faint">{compactUsd(t.liquidityUsd)}</span></span><span className="ml-auto text-right"><span className="figure block text-lg">{t.coverPct === null ? "–" : `${t.coverPct.toFixed(1)}%`}</span><span className="block text-xs text-faint">7 days</span></span></Link></li>
            ))}
          </ul>
        </section>
      ) : null}
    </Page>
  );
}
