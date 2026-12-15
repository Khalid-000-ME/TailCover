"use client";

import { useId, useMemo, useRef, useState } from "react";
import { compactUsd, pct, usd, when } from "@/lib/format";
import { STEP_KS } from "@/lib/types";

export type Point = { takenAt: string; totalReserveUsd: number };
const W = 760;
const PAD = { l: 8, r: 96, t: 18, b: 30 };

/**
 * One token's liquidity over an epoch, with the five payout levels drawn at
 * L0 × (1 − k). Crossed levels are solid; the rest are dashed.
 */
export function LiquidityChart({ points, L0, from, to, height = 340, caption }: { points: Point[]; L0: number; from?: string; to?: string; height?: number; caption?: string }) {
  const id = useId();
  const svg = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const g = useMemo(() => {
    const t0 = Date.parse(from ?? points[0]?.takenAt ?? "");
    // Fit the axis to the readings so far, with room ahead, rather than squeezing them against a week-long axis.
    const tEnd = Date.parse(to ?? points.at(-1)?.takenAt ?? "");
    const tLast = Date.parse(points.at(-1)?.takenAt ?? "") || t0;
    const t1 = Math.max(t0 + 1, Math.min(tEnd, Math.max(tLast + (tLast - t0) * 0.12, t0 + 6 * 3_600_000)));
    const top = Math.max(L0, ...points.map((p) => p.totalReserveUsd)) * 1.06;
    const x = (iso: string) => PAD.l + ((Date.parse(iso) - t0) / (t1 - t0)) * (W - PAD.l - PAD.r);
    const y = (v: number) => PAD.t + (1 - v / top) * (height - PAD.t - PAD.b);
    const line = points.map((p, i) => `${i ? "L" : "M"}${x(p.takenAt).toFixed(1)},${y(p.totalReserveUsd).toFixed(1)}`).join("");
    return { x, y, line, t0, t1 };
  }, [points, L0, from, to, height]);
  if (!points.length) return null;
  const low = Math.min(...points.map((p) => p.totalReserveUsd));
  const last = points.at(-1)!;
  const at = hover === null ? null : points[hover];

  const pick = (clientX: number) => {
    const box = svg.current!.getBoundingClientRect();
    const px = ((clientX - box.left) / box.width) * W;
    let best = 0;
    points.forEach((p, i) => Math.abs(g.x(p.takenAt) - px) < Math.abs(g.x(points[best].takenAt) - px) && (best = i));
    setHover(best);
  };

  return (
    <figure className="relative">
      <svg
        ref={svg} viewBox={`0 0 ${W} ${height}`} className="block w-full touch-pan-y" role="img" tabIndex={0}
        aria-label={`Liquidity from ${usd(points[0].totalReserveUsd, 0)} to ${usd(last.totalReserveUsd, 0)}, lowest ${usd(low, 0)}, against a baseline of ${usd(L0, 0)}.`}
        onPointerMove={(e) => pick(e.clientX)} onPointerLeave={() => setHover(null)} onBlur={() => setHover(null)}
        onKeyDown={(e) => {
          const d = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
          if (d) { e.preventDefault(); setHover((h) => Math.min(points.length - 1, Math.max(0, (h ?? points.length - 1) + d))); }
        }}
      >
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="rgb(var(--brand))" stopOpacity="0.32" />
            <stop offset="1" stopColor="rgb(var(--brand))" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {STEP_KS.map((k) => {
          const y = g.y(L0 * (1 - k / 100));
          const crossed = low <= L0 * (1 - k / 100);
          return <line key={k} x1={PAD.l} x2={W - PAD.r} y1={y} y2={y} stroke={crossed ? "rgb(var(--pay))" : "var(--edge-strong)"} strokeDasharray={crossed ? undefined : "3 5"} strokeWidth="1" />;
        })}
        {/* 90 and 95 sit almost together, so the labels share out the space. */}
        {STEP_KS.map((k) => {
          const y = g.y(L0 * (1 - k / 100)) + (k === 90 ? -2 : k === 95 ? 9 : 4);
          const crossed = low <= L0 * (1 - k / 100);
          return <text key={k} x={W - PAD.r + 10} y={y} className="num" fontSize="12" fill={crossed ? "rgb(var(--text))" : "rgb(var(--faint))"}>−{k}%{crossed ? " paid" : ""}</text>;
        })}
        {points.length > 1 ? <path d={`${g.line}L${g.x(last.takenAt)},${height - PAD.b}L${g.x(points[0].takenAt)},${height - PAD.b}Z`} fill={`url(#${id})`} /> : null}
        <path d={g.line} fill="none" stroke="rgb(var(--brand))" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <line x1={PAD.l} x2={W - PAD.r} y1={g.y(L0)} y2={g.y(L0)} stroke="rgb(var(--glow) / 0.35)" strokeWidth="1" />
        <text x={W - PAD.r + 10} y={g.y(L0) + 4} fontSize="12" fill="rgb(var(--dim))">Baseline</text>
        <line x1={PAD.l} x2={W - PAD.r} y1={height - PAD.b} y2={height - PAD.b} stroke="var(--edge)" />
        <text x={PAD.l} y={height - 8} fontSize="12" fill="rgb(var(--faint))">{when(new Date(g.t0).toISOString())}</text>
        <text x={W - PAD.r} y={height - 8} fontSize="12" textAnchor="end" fill="rgb(var(--faint))">{when(new Date(g.t1).toISOString())}</text>
        <circle cx={g.x((at ?? last).takenAt)} cy={g.y((at ?? last).totalReserveUsd)} r="5" fill="rgb(var(--brand))" stroke="rgb(var(--surface))" strokeWidth="2" />
        {at ? <line x1={g.x(at.takenAt)} x2={g.x(at.takenAt)} y1={PAD.t} y2={height - PAD.b} stroke="var(--edge-strong)" /> : null}
      </svg>
      {at ? (
        <div className="pointer-events-none absolute top-2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-strong bg-raised px-3 py-2 text-sm shadow-xl" style={{ left: `clamp(90px, ${(g.x(at.takenAt) / W) * 100}%, calc(100% - 90px))` }}>
          <span className="num block text-text">{usd(at.totalReserveUsd, 0)}</span>
          <span className="block text-xs text-dim">{at.totalReserveUsd >= L0 ? "at or above baseline" : `${pct(1 - at.totalReserveUsd / L0)} below baseline`}</span>
          <span className="block text-xs text-faint">{when(at.takenAt)}</span>
        </div>
      ) : null}
      <figcaption className="mt-3 text-sm text-faint">{caption ?? `Baseline ${compactUsd(L0)}, summed over every Solana pool CoinGecko lists.`}</figcaption>
    </figure>
  );
}
