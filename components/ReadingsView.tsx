"use client";

import Link from "next/link";
import { useApi } from "@/lib/fetcher";
import { pct, short, usd, when } from "@/lib/format";
import { BRAND } from "@/config/brand";
import type { Readings } from "./TokenView";
import { LiquidityChart } from "./charts/LiquidityChart";
import { DemoBanner, Empty, Notice, Page, TxLink } from "./ui";

export function ReadingsView({ mint, epochId }: { mint: string; epochId?: string }) {
  const { data, error } = useApi<Readings>(`/api/readings?mint=${mint}${epochId ? `&epochId=${encodeURIComponent(epochId)}` : ""}`, 60_000);
  if (error && !data) return <Page title="Readings"><Notice>{error.message}</Notice></Page>;
  if (!data) return <Page title="Readings"><div className="skeleton h-80" /></Page>;
  const e = data.epoch;
  if (!e) return <Page title="Readings"><Empty title="No readings for this token" action={{ href: `/token/${mint}`, label: "Price this token" }}>They start when cover opens, and repeat every hour.</Empty></Page>;
  const rows = [...data.readings].reverse();
  const s = data.settlement;

  return (
    <Page
      title={`${e.symbol} readings`}
      intro={`Baseline ${usd(e.L0, 2)}, taken ${when(e.openedAt)}. Ends ${when(e.expiresAt)}.`}
      aside={<Link href={e.demo ? "/demo" : `/token/${mint}`} className="btn btn-ghost">{e.demo ? "Back to the demo" : `Cover ${e.symbol}`}</Link>}
    >
      {e.demo ? <DemoBanner symbol={e.symbol} reconstructed={e.demo.reconstructed} /> : null}
      {s ? (
        <section className="card mb-4 p-6 sm:p-7">
          <h2 className="display text-xl">{e.status === "settled" ? "Settled" : "Settlement pending, challenge window open"}</h2>
          <p className="mt-2 text-dim">Deepest fall <span className="num text-text">{pct(s.body.maxDrawdown, 2)}</span>{s.body.decidedBy ? `, set by the reading at ${when(s.body.decidedBy.takenAt)}` : ""}. {pct(s.body.coverage, 0)} of hourly readings were recorded.</p>
          <ul className="mt-5 flex flex-wrap gap-2">
            {s.body.outcomes.map((o) => <li key={o.k} className="num rounded-ctl border border-edge bg-ink px-3 py-2 text-sm">−{o.k}% <span className={o.outcome === "YES" ? "text-pay" : "text-dim"}>{o.outcome === "YES" ? "paid" : o.outcome === "NO" ? "not reached" : "refunded"}</span></li>)}
          </ul>
          <p className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-dim"><span>Settlement hash <TxLink sig={s.memoTx}>{short(s.hash, 8)}</TxLink></span>{e.status === "settling" ? <a className="link" href={`${BRAND.repo}/issues/new?title=${encodeURIComponent(`Challenge: ${e.epochId}`)}`} target="_blank" rel="noreferrer">Challenge it on GitHub</a> : null}</p>
        </section>
      ) : null}
      <section className="card p-5 sm:p-7"><LiquidityChart points={data.readings.filter((r) => r.valid)} L0={e.L0} from={e.openedAt} to={e.expiresAt} height={300} /></section>

      <div className="mt-8 overflow-x-auto">
        <table className="table-clean min-w-[760px] text-sm">
          <thead><tr><th>Taken</th><th className="text-right">Liquidity</th><th className="text-right">Against baseline</th><th className="text-right">Pools</th><th>Hash</th><th>On Solana</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.canonicalHash} className={r.valid ? "" : "text-faint"}>
                <td>{when(r.takenAt)}{r.recordedAt ? <span className="block text-xs text-faint">{e.demo?.reconstructed ? "price history at" : "recorded"} {when(r.recordedAt)}</span> : null}</td>
                <td className="num text-right" title={`From CoinGecko onchain pools, read at ${when(r.takenAt)}`}>{usd(r.totalReserveUsd, 2)}</td>
                <td className="num text-right">{r.valid ? `${r.totalReserveUsd >= e.L0 ? "+" : "−"}${pct(Math.abs(r.totalReserveUsd / e.L0 - 1), 2)}` : "not used"}</td>
                <td className="num text-right">{r.pools.length}</td>
                <td className="num" title={r.canonicalHash}>{short(r.canonicalHash, 6)}</td>
                <td>{r.memoTx ? <TxLink sig={r.memoTx} /> : r.valid ? <span className="text-faint">Pending</span> : <span title={r.invalidReason}>Invalid</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="mt-14 max-w-[68ch]">
        <h2 className="display text-2xl">Check one yourself</h2>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-dim marker:text-faint">
          <li>Open <a className="link" href={`/api/readings?epochId=${encodeURIComponent(e.epochId)}`} target="_blank" rel="noreferrer">the readings as JSON</a> and pick one.</li>
          <li>Sort its pools by address and write <code className="num break-all text-sm text-text">{'{"v":1,"mint":…,"takenAt":…,"pools":[[address,"0.00"],…],"total":"0.00"}'}</code> with no spaces and two decimals.</li>
          <li>Take the SHA-256. It should equal the hash above and the one in the Solana memo.</li>
        </ol>
      </section>
    </Page>
  );
}
