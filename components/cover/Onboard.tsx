"use client";

import Link from "next/link";
import { useApi } from "@/lib/fetcher";
import { pct, until } from "@/lib/format";
import type { EpochView } from "@/lib/types";
import { Reveal } from "@/components/motion";
import { TokenIcon } from "@/components/TokenIcon";
import { ArrowTile } from "@/components/ui";

const STEPS = [
  ["Pick a token", "Any open market, or search one and open it on demand."],
  ["Pay once", "Cover for seven days. The fee is set by five live markets."],
  ["Get paid on the way down", "At 50, 65, 80, 90 and 95% falls, a fifth of your cover is yours to collect."],
];

/** Cost of cover for seven days, as a share of the amount: a fifth of it buys each step. */
const costOf = (e: EpochView) => {
  const p = e.steps.map((s) => s.price ?? NaN);
  return p.some(Number.isNaN) ? null : p.reduce((a, b) => a + b, 0) / 5;
};

/** Shown to a wallet with no cover yet: how it goes, then the cheapest places to start. */
export function Onboard() {
  const epochs = useApi<EpochView[]>("/api/epochs?status=open", 30_000);
  const open = (epochs.data ?? []).filter((e) => !e.demo && Date.parse(e.expiresAt) > Date.now()).map((e) => ({ e, c: costOf(e) })).filter((x) => x.c !== null).sort((a, b) => a.c! - b.c!);
  return (
    <div className="grid gap-12">
      <ol className="grid gap-1.5 md:grid-cols-3">
        {STEPS.map(([t, d], i) => (
          <Reveal key={t} delay={i * 0.06} className="card h-full p-6">
            <span className="num text-glow">{i + 1}</span>
            <h3 className="display mt-8 text-lg">{t}</h3>
            <p className="mt-2 text-dim">{d}</p>
          </Reveal>
        ))}
      </ol>
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_400px]">
        <section className="card p-5 sm:p-7">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h2 className="display text-2xl">Start here</h2>
            <Link href="/markets" className="link text-sm">All markets</Link>
          </div>
          {!epochs.data ? <div className="skeleton h-60" /> : (
            <ul className="divide-y divide-edge">
              {open.slice(0, 6).map(({ e, c }) => (
                <li key={e.epochId}>
                  <Link href={`/token/${e.mint}`} className="group flex items-center gap-4 py-3.5">
                    <TokenIcon src={e.imageUrl} symbol={e.symbol} className="h-9 w-9" />
                    <span className="min-w-0 flex-1"><span className="block font-medium group-hover:text-glow">{e.symbol}</span><span className="block text-sm text-faint">Ends in {until(e.expiresAt)}</span></span>
                    <span className="text-right"><span className="num block text-text">{pct(c!)}</span><span className="block text-xs text-faint">of cover, 7 days</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card p-6">
          <h2 className="display text-2xl">See a payout first</h2>
          <p className="mt-3 text-dim">Replay a real collapse against live devnet markets. Buy cover, play it, and collect at each step in about two minutes.</p>
          <Link href="/demo" className="btn btn-primary mt-7 w-full">Open the demo<ArrowTile /></Link>
        </section>
      </div>
    </div>
  );
}
