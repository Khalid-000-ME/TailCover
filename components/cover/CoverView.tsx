"use client";

import { useEffect, useState } from "react";
import { useApi } from "@/lib/fetcher";
import { usd, when } from "@/lib/format";
import type { Position } from "@/lib/types";
import { useWallet } from "@/components/WalletProvider";
import { Empty, Notice, Page, TxLink } from "@/components/ui";
import { PositionCard, type Receipt } from "./PositionCard";

export function CoverView() {
  const { address } = useWallet();
  const { data, error, loading, reload } = useApi<Position[]>(address ? `/api/cover/positions?wallet=${address}` : null, 15_000);
  const key = `tailcover-receipts:${address}`;
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  useEffect(() => {
    try {
      setReceipts(JSON.parse(localStorage.getItem(key) ?? "[]"));
    } catch {
      setReceipts([]);
    }
  }, [key]);
  const add = (r: Receipt) => {
    const next = [r, ...receipts].slice(0, 50);
    setReceipts(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch { /* storage blocked: the receipt still shows until reload */ }
    reload();
  };

  return (
    <Page title="My cover" intro="Read from your wallet. Crossed a step? Collect it.">
      {error && !data ? <Notice>{error.message}</Notice> : null}
      {!address || loading ? <div className="skeleton h-64" /> : null}
      {data && !data.length ? <Empty title="No cover yet" action={{ href: "/markets", label: "Find a token" }}>Cover you buy or sell shows up here.</Empty> : null}
      <div className="grid gap-4">{data?.map((p) => <PositionCard key={p.epoch.epochId} p={p} onPaid={add} />)}</div>
      {receipts.length ? (
        <section className="mt-14">
          <h2 className="display text-2xl">Paid to this wallet</h2>
          <div className="mt-4 overflow-x-auto"><table className="table-clean min-w-[560px]"><tbody>
            {receipts.map((r) => <tr key={r.sigs[0]}><td className="text-dim">{when(r.at)}</td><td>{r.symbol}</td><td className="text-dim">{r.text}</td><td className="num text-right text-pay">{usd(r.usd, 2)}</td><td className="text-right"><TxLink sig={r.sigs[0]} /></td></tr>)}
          </tbody></table></div>
        </section>
      ) : null}
    </Page>
  );
}
