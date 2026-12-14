"use client";

import Link from "next/link";
import { useState } from "react";
import { LoaderCircle, Play } from "lucide-react";
import { api, useApi } from "@/lib/fetcher";
import { pct } from "@/lib/format";
import type { EpochView } from "@/lib/types";
import type { Readings } from "./TokenView";
import { LiquidityChart, type Point } from "./charts/LiquidityChart";
import { CoverPanel } from "./cover/CoverPanel";
import { PositionCard } from "./cover/PositionCard";
import { useWallet } from "./WalletProvider";
import type { Position } from "@/lib/types";
import { ArrowTile, DemoBanner, Empty, Notice, Page } from "./ui";

type Demo = { enabled: boolean; stepSeconds: number; epoch: EpochView | null; replays: { name: string; symbol: string; label: string; reconstructed: boolean; points: Point[] }[] };

export function DemoView() {
  const { address } = useWallet();
  const demo = useApi<Demo>("/api/demo", 10_000);
  const e = demo.data?.epoch && demo.data.epoch.status !== "settled" ? demo.data.epoch : null;
  const r = useApi<Readings>(e ? `/api/readings?epochId=${encodeURIComponent(e.epochId)}` : null, 5_000);
  const positions = useApi<Position[]>(e && address ? `/api/cover/positions?wallet=${address}` : null, 8_000);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const act = async (body: unknown) => {
    setBusy(true);
    setError(null);
    await api("/api/demo", body).catch((x: Error) => setError(x.message));
    await demo.reload();
    setBusy(false);
  };

  const d = demo.data;
  const replay = d?.replays.find((x) => x.name === e?.demo?.replay) ?? d?.replays[0];
  const mine = positions.data?.find((p) => p.epoch.epochId === e?.epochId);
  const open = e && e.status === "open" && Date.parse(e.expiresAt) > Date.now();
  const falling = Boolean(e?.steps.some((s) => s.crossedAt));

  return (
    <Page title="Watch a collapse pay out" intro="Real tokens don't collapse on cue, so this replays one. The markets, your cover and the payout are the real thing on devnet.">
      {!d && demo.error ? <Notice>{demo.error.message}</Notice> : !d ? <div className="skeleton h-80" /> : !replay ? (
        <Empty title="No collapse recorded yet" action={{ href: "/markets", label: "See live markets" }}>We&apos;re recording fresh tokens every ten minutes. The first one that collapses will play here.</Empty>
      ) : (
        <>
          <DemoBanner symbol={replay.symbol} reconstructed={replay.reconstructed} />
          {error ? <div className="mb-4"><Notice>{error}</Notice></div> : null}
          <div className="grid items-start gap-4 lg:grid-cols-[1fr_400px]">
            <div className="grid min-w-0 gap-4">
              <section className="card p-5 sm:p-7">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-lg font-medium">{e ? `${e.symbol} liquidity, replayed` : `What happened to ${replay.symbol}`}</h2>
                  {open && e.demo ? (e.demo.playing ? <span className="num text-sm text-dim">{e.demo.cursor < e.demo.length ? `Reading ${e.demo.cursor} of ${e.demo.length}, one every ${d.stepSeconds}s` : "Replay finished"}</span> : <button type="button" className="btn btn-primary" disabled={busy} onClick={() => act({ action: "play", epochId: e.epochId })}><Play className="h-4 w-4" fill="currentColor" />Play the collapse</button>) : null}
                </div>
                {e && r.data ? <LiquidityChart points={r.data.readings} L0={e.L0} caption={`Deepest fall so far ${pct(e.maxDrawdown)}.`} /> : !e ? <LiquidityChart points={replay.points} L0={replay.points[0].totalReserveUsd} caption={replay.label} /> : <div className="skeleton h-[300px]" />}
                {e ? <Link className="link mt-3 inline-block text-sm" href={`/readings/${e.mint}?epoch=${encodeURIComponent(e.epochId)}`}>Readings and hashes for this run</Link> : null}
              </section>
              {mine ? <PositionCard p={mine} onPaid={() => positions.reload()} /> : null}
            </div>
            {open && !falling ? <CoverPanel mint={e.mint} epochId={e.epochId} symbol={e.symbol} onChange={positions.reload} /> : (
              <section className="card p-6">
                <h2 className="display text-2xl">{e ? (falling ? "It's paying out" : "This run has ended") : "Run it yourself"}</h2>
                <ol className="mt-5 grid gap-3 text-dim">
                  {["Open five markets on devnet", "Buy cover", "Play the collapse", "Collect at each step"].map((x, i) => <li key={x} className="flex gap-3"><span className="num text-glow">{i + 1}</span>{x}</li>)}
                </ol>
                {!e || !open ? <button type="button" className="btn btn-primary mt-7 w-full" disabled={busy || !d.enabled} onClick={() => act({ action: "start", replay: replay.name })}>{busy ? <><LoaderCircle className="h-4 w-4 animate-spin" />Opening five markets</> : <>Start a run<ArrowTile /></>}</button> : null}
                {!d.enabled ? <p className="mt-4 text-sm text-faint">Demo runs are switched off on this server.</p> : null}
              </section>
            )}
          </div>
        </>
      )}
    </Page>
  );
}
