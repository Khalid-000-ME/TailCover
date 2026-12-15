"use client";

import Link from "next/link";
import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { api } from "@/lib/fetcher";
import { pct, until, usd, when } from "@/lib/format";
import type { Position } from "@/lib/types";
import { useWallet } from "@/components/WalletProvider";
import { DrawdownBar } from "@/components/DrawdownBar";
import { TokenIcon } from "@/components/TokenIcon";
import { Notice, TxLink } from "@/components/ui";

export type Receipt = { at: string; symbol: string; text: string; usd: number; sigs: string[] };

export function PositionCard({ p, onPaid }: { p: Position; onPaid: (r: Receipt) => void }) {
  const w = useWallet();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paid, setPaid] = useState<Receipt | null>(null);
  const e = p.epoch;

  const run = async (fn: () => Promise<Receipt>) => {
    setBusy(true);
    setError(null);
    try {
      const r = await fn();
      setPaid(r);
      onPaid(r);
      w.refresh();
    } catch (x) {
      setError((x as Error).message);
    }
    setBusy(false);
  };

  const collect = () =>
    run(async () => {
      const offer = await api<{ unsignedTx: string; nonce: string }>("/api/cover/collect", { wallet: w.address, epochId: e.epochId });
      const done = await api<{ signature: string; usdcPaid: number; steps: number[] }>("/api/cover/collect", { signedTx: await w.sign(offer.unsignedTx), nonce: offer.nonce });
      return { at: new Date().toISOString(), symbol: e.symbol, text: `Collected for the ${done.steps.map((s) => `${s}%`).join(", ")} ${done.steps.length > 1 ? "steps" : "step"}`, usd: done.usdcPaid, sigs: [done.signature] };
    });

  const claim = () =>
    run(async () => {
      const batch = await api<Parameters<typeof w.sendAll>[0]>("/api/cover/claim", { wallet: w.address, epochId: e.epochId });
      const landed = await w.sendAll(batch, () => undefined);
      const sigs = Object.values(landed);
      if (!sigs.length) throw new Error("The claim didn't go through. You may need a little devnet SOL for fees.");
      const won = p.steps.filter((s) => landed[s.k]).reduce((t, s) => t + (s.resolved === "YES" ? s.yes : s.no), 0);
      return { at: new Date().toISOString(), symbol: e.symbol, text: "Claimed at settlement", usd: won, sigs };
    });

  const status = e.status === "open" ? (Date.parse(e.expiresAt) > Date.now() ? `Ends in ${until(e.expiresAt)}` : "Ended, settling soon") : e.status === "settling" ? (e.demo ? "Settling" : "Settlement pending") : "Settled";

  return (
    <article className="card p-5 sm:p-7">
      <div className="flex flex-wrap items-center gap-4">
        <TokenIcon src={e.imageUrl} symbol={e.symbol} />
        <div><h2 className="text-lg font-medium">{e.symbol}{e.demo ? <span className="ml-2 rounded-full border border-edge px-2 py-0.5 text-xs font-normal text-dim">Replay</span> : null}</h2><p className="text-sm text-dim">{status}</p></div>
        <dl className="ml-auto flex gap-8 text-right">
          {p.coverUsd > 0 ? <div><dt className="text-sm text-faint">Cover held</dt><dd className="figure text-xl">{usd(p.coverUsd)}</dd></div> : null}
          {p.soldUsd > 0 ? <div><dt className="text-sm text-faint">Cover sold</dt><dd className="figure text-xl">{usd(p.soldUsd)}</dd></div> : null}
        </dl>
      </div>
      <p className="mb-4 mt-7 text-dim">Liquidity is <span className="num text-text">{usd(p.liquidityUsd, 0)}</span>, {p.drawdown > 0 ? `${pct(p.drawdown)} below` : "at or above"} its {usd(e.L0, 0)} baseline.</p>
      <DrawdownBar now={p.drawdown} deepest={e.maxDrawdown} />

      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3" aria-live="polite">
        {p.collectableUsd > 0.01 ? <button type="button" className="btn btn-pay" disabled={busy} onClick={collect}>{busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}Collect {usd(p.collectableUsd)}</button> : null}
        {p.claimableUsd > 0.01 ? <button type="button" className="btn btn-pay" disabled={busy} onClick={claim}>{busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}Claim {usd(p.claimableUsd)}</button> : null}
        <Link href={e.demo ? "/demo" : `/readings/${e.mint}`} className="link text-sm">{e.demo ? "Back to the demo" : "Readings"}</Link>
        {p.collectableUsd > 0.01 ? <span className="text-sm text-faint">Paid now at $0.99 per $1. Or wait for the full $1 at expiry.</span> : null}
      </div>
      {p.challengeEndsAt && !e.demo ? <p className="mt-4 text-sm text-dim">Evidence is public and open to challenge until {when(p.challengeEndsAt)}.</p> : null}
      {p.refundedUsd > 0 ? <p className="mt-4 text-sm text-dim">Refunded {usd(p.refundedUsd, 2)}: too few readings were recorded to settle those steps.</p> : null}
      {paid ? <p role="status" className="mt-5 flex flex-wrap items-center gap-3 rounded-ctl border border-pay/35 bg-pay/10 px-4 py-3 text-pay">{usd(paid.usd, 2)} is in your wallet. {paid.sigs.map((s) => <TxLink key={s} sig={s} />)}</p> : null}
      {error ? <div className="mt-5"><Notice>{error}</Notice></div> : null}
    </article>
  );
}
