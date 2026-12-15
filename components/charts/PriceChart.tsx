"use client";

import { useId, useMemo, useRef, useState } from "react";
import { useApi } from "@/lib/fetcher";
import { compactUsd, price } from "@/lib/format";
import { Change } from "../Live";

type Candle = { t: number; o: number; h: number; l: number; c: number; v: number };
const W = 760, H = 300, PAD = { l: 6, r: 6, t: 16, b: 26 };
const FRAMES = ["1d", "7d", "30d"] as const;

/** Price from the token's deepest pool, with volume underneath. */
export function PriceChart({ mint, livePrice }: { mint: string; livePrice?: number }) {
  const [tf, setTf] = useState<(typeof FRAMES)[number]>("7d");
  const { data, loading, error } = useApi<{ candles: Candle[] }>(`/api/token/chart?mint=${mint}&tf=${tf}`, 60_000);
  const id = useId();
  const svg = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const c = useMemo(() => {
    const list = [...(data?.candles ?? [])];
    if (list.length && livePrice) list[list.length - 1] = { ...list.at(-1)!, c: livePrice };
    return list;
  }, [data, livePrice]);
  const g = useMemo(() => {
    if (c.length < 2) return null;
    const lo = Math.min(...c.map((x) => x.l || x.c)), hi = Math.max(...c.map((x) => x.h || x.c));
    const span = hi - lo || hi || 1;
    const vmax = Math.max(...c.map((x) => x.v)) || 1;
    const x = (i: number) => PAD.l + (i / (c.length - 1)) * (W - PAD.l - PAD.r);
    const y = (v: number) => PAD.t + (1 - (v - lo + span * 0.06) / (span * 1.12)) * (H - PAD.t - PAD.b - 46);
    const line = c.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.c).toFixed(1)}`).join("");
    return { x, y, line, vmax, base: H - PAD.b };
  }, [c]);
  const first = c[0]?.o || c[0]?.c, last = c.at(-1)?.c;
  const at = hover === null ? null : c[hover];

  const pick = (clientX: number) => {
    const box = svg.current!.getBoundingClientRect();
    setHover(Math.max(0, Math.min(c.length - 1, Math.round((((clientX - box.left) / box.width) * W - PAD.l) / ((W - PAD.l - PAD.r) / (c.length - 1))))));
  };

  return (
    <section className="card min-w-0 p-5 sm:p-7">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-medium">Price</h2>
          <p className="mt-1 flex items-baseline gap-3"><span className="figure text-2xl">{at ? price(at.c) : last ? price(last) : "–"}</span>{first && (at?.c ?? last) ? <Change pct={(((at?.c ?? last)! - first) / first) * 100} className="text-sm" /> : null}<span className="text-xs text-faint">{at ? new Date(at.t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC" : `over ${tf}`}</span></p>
        </div>
        <div role="tablist" aria-label="Time range" className="flex rounded-ctl bg-ink p-1">
          {FRAMES.map((f) => <button key={f} role="tab" type="button" aria-selected={tf === f} onClick={() => setTf(f)} className={`num min-h-[34px] rounded-lg px-3 text-sm ${tf === f ? "bg-raised text-text" : "text-dim hover:text-text"}`}>{f}</button>)}
        </div>
      </div>
      {g ? (
        <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full touch-none" role="img" aria-label={`Price over ${tf}, from ${price(first!)} to ${price(last!)}`} onPointerMove={(e) => pick(e.clientX)} onPointerLeave={() => setHover(null)}>
          <defs><linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="rgb(var(--brand))" stopOpacity=".32" /><stop offset="1" stopColor="rgb(var(--brand))" stopOpacity="0" /></linearGradient></defs>
          {c.map((p, i) => <rect key={i} x={g.x(i) - 1.5} width="3" y={g.base - (p.v / g.vmax) * 40} height={(p.v / g.vmax) * 40} rx="1" fill="rgb(var(--text))" opacity={hover === i ? 0.4 : 0.12} />)}
          <path d={`${g.line}L${g.x(c.length - 1)},${g.base - 44}L${g.x(0)},${g.base - 44}Z`} fill={`url(#${id}f)`} />
          <path d={g.line} fill="none" stroke="rgb(var(--brand))" strokeWidth="2" strokeLinejoin="round" />
          {at ? <><line x1={g.x(hover!)} x2={g.x(hover!)} y1={PAD.t} y2={g.base} stroke="var(--edge-strong)" /><circle cx={g.x(hover!)} cy={g.y(at.c)} r="5" fill="rgb(var(--glow))" stroke="rgb(var(--surface))" strokeWidth="2" /></> : <circle cx={g.x(c.length - 1)} cy={g.y(last!)} r="4" fill="rgb(var(--glow))" />}
          <text x={PAD.l} y={H - 6} fontSize="11" fill="rgb(var(--faint))">{new Date(c[0].t).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}</text>
          <text x={W - PAD.r} y={H - 6} fontSize="11" fill="rgb(var(--faint))" textAnchor="end">{at ? `Volume ${compactUsd(at.v)}` : "Now"}</text>
        </svg>
      ) : loading ? <div className="skeleton h-[300px]" /> : <p className="py-16 text-center text-dim">{error?.message ?? "Not enough trades to chart."}</p>}
    </section>
  );
}
