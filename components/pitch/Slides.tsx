"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { ArrowUpRight, Check, Minus } from "lucide-react";
import { useApi } from "@/lib/fetcher";
import { compactUsd, pct, short, when } from "@/lib/format";
import type { EpochView } from "@/lib/types";
import { LiquidityChart, type Point } from "@/components/charts/LiquidityChart";
import { Curtain } from "@/components/landing/Curtain";
import { Count } from "@/components/motion";
import { useReduced } from "@/components/motion/useReduced";
import { TokenIcon } from "@/components/TokenIcon";
import { useStats } from "@/components/Stats";
import { Architecture } from "@/components/PitchVisuals";
import { ArrowTile, Attribution } from "@/components/ui";

const EASE = [0.22, 1, 0.36, 1] as const;
const Kicker = ({ children }: { children: ReactNode }) => <p className="num mb-5 text-sm uppercase tracking-[0.2em] text-glow">{children}</p>;
const In = ({ children, d = 0, className = "" }: { children: ReactNode; d?: number; className?: string }) => (
  <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, delay: d, ease: EASE }} className={className}>{children}</motion.div>
);
const H = ({ children, className = "" }: { children: ReactNode; className?: string }) => <h1 className={`display text-[clamp(2.2rem,4.6vw,4.4rem)] leading-[1.02] ${className}`}>{children}</h1>;

type Replay = { name: string; symbol: string; label: string; points: Point[] };
const useReplay = () => useApi<{ replays: Replay[] }>("/api/demo").data?.replays.find((r) => r.name === "faucat");
const useOpen = () => (useApi<EpochView[]>("/api/epochs?status=open", 30_000).data ?? []).filter((e) => !e.demo);

/* 1 */
export function Cover() {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_1fr]">
      <div>
        <In><Kicker>Trading track · Solana</Kicker></In>
        <In d={0.08}><h1 className="display hero-type leading-[0.98]">Liquidity collapsed. <span className="text-glow">You got paid.</span></h1></In>
        <In d={0.16}><p className="mt-8 max-w-[44ch] text-xl text-dim">The first cover for long-tail Solana tokens that pays when the pools drain, not when it&apos;s too late.</p></In>
        <In d={0.24} className="mt-9 flex flex-wrap gap-2">{["Live on devnet", "pm-AMM markets", "CoinGecko onchain data", "Hashes on Solana"].map((x) => <span key={x} className="rounded-full border border-edge bg-surface px-3.5 py-1.5 text-sm text-dim">{x}</span>)}</In>
      </div>
      <In d={0.2} className="relative h-[min(62vh,560px)] overflow-hidden rounded-frame border border-edge bg-surface"><Curtain /></In>
    </div>
  );
}

/* 2 */
export function Collapse() {
  const r = useReplay();
  const p0 = r?.points[0].totalReserveUsd ?? 0, low = r ? Math.min(...r.points.map((p) => p.totalReserveUsd)) : 0;
  const hours = r ? Math.round((Date.parse(r.points.at(-1)!.takenAt) - Date.parse(r.points[0].takenAt)) / 3_600_000) : 0;
  return (
    <div>
      <Kicker>The problem</Kicker>
      <div className="grid items-end gap-8 lg:grid-cols-[auto_1fr]">
        <In><p className="figure text-[clamp(4.5rem,10vw,8.5rem)] leading-[0.85] text-warn">{r ? `−${Math.round((1 - low / p0) * 100)}%` : "–"}</p></In>
        <In d={0.1}><H className="max-w-[16ch]">of {r?.symbol ?? "a token"}&apos;s liquidity, gone in {hours || "–"} hours.</H><p className="mt-4 max-w-[52ch] text-lg text-dim">{r ? `${compactUsd(p0)} across every pool fell to ${compactUsd(low)}. ` : ""}The price chart barely flinched. Holders found out when their sells failed.</p></In>
      </div>
      <In d={0.2} className="mt-6 card p-4 sm:p-5">{r ? <LiquidityChart points={r.points} L0={p0} height={200} caption={`${r.label}. Summed over every Solana pool.`} /> : <div className="skeleton h-[260px]" />}</In>
      <Attribution className="mt-5" />
    </div>
  );
}

/* 3 */
export function Pain() {
  const cols = [
    ["Sell early", "and miss the run you bought for.", "Most long-tail tokens die. Some 10x. You can't tell which in advance."],
    ["Hold", "and get stuck when the pool goes.", "A pulled pool leaves a price on screen and nobody to sell to."],
    ["Hedge", "with what?", "No option, perp or policy is written on a token this small."],
  ];
  return (
    <div>
      <Kicker>Pain points</Kicker>
      <H className="max-w-[20ch]">A holder of a small token has three choices. All of them lose.</H>
      <div className="mt-12 grid gap-10 border-t border-edge pt-10 md:grid-cols-3 md:gap-0">
        {cols.map(([a, b, c], i) => (
          <In key={a} d={0.1 + i * 0.1} className={`md:px-8 ${i ? "md:border-l md:border-edge" : "md:pl-0"}`}>
            <p className="num text-sm text-faint">0{i + 1}</p>
            <p className="display mt-4 text-4xl">{a}</p>
            <p className="mt-2 text-xl text-warn">{b}</p>
            <p className="mt-5 text-lg text-dim">{c}</p>
          </In>
        ))}
      </div>
    </div>
  );
}

/* 4 */
export function Gaps() {
  const needs = ["Long-tail tokens", "Triggers on liquidity", "Pays at once", "Open settlement"];
  const rows: [string, boolean[]][] = [
    ["Rug scanners", [true, false, false, false]],
    ["Stop-losses, alerts", [true, false, false, false]],
    ["Liquidity locks", [true, false, false, true]],
    ["Options and perps", [false, false, true, true]],
    ["DeFi insurance", [false, false, false, false]],
  ];
  const cell = (on: boolean, hot = false) => <span className={`mx-auto grid h-9 w-9 place-items-center rounded-full ${on ? (hot ? "bg-pay text-char" : "bg-raised text-dim") : "border border-dashed border-strong text-faint"}`}>{on ? <Check className="h-4 w-4" strokeWidth={3} /> : <Minus className="h-3.5 w-3.5" />}</span>;
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[0.8fr_1.2fr]">
      <div>
        <Kicker>Current solutions</Kicker>
        <H>Every tool stops one step short.</H>
        <p className="mt-6 max-w-[40ch] text-lg text-dim">Scanners warn before you buy. Locks guard one pool. Stop-losses need a buyer. Insurance takes weeks and doesn&apos;t cover this at all.</p>
      </div>
      <In d={0.12} className="card overflow-x-auto p-3 sm:p-5">
        <table className="w-full min-w-[560px] border-separate border-spacing-y-1.5 text-base">
          <thead><tr><th />{needs.map((n) => <th key={n} className="px-2 pb-2 text-center text-sm font-normal text-faint">{n}</th>)}</tr></thead>
          <tbody>
            {rows.map(([t, v]) => <tr key={t}><td className="py-2 pr-4 text-dim">{t}</td>{v.map((x, i) => <td key={i}>{cell(x)}</td>)}</tr>)}
            <tr className="bg-brand/10"><td className="rounded-l-ctl py-3.5 pl-3 pr-4 font-medium text-text">Tailcover</td>{needs.map((_, i) => <td key={i} className={i === 3 ? "rounded-r-ctl" : ""}>{cell(true, true)}</td>)}</tr>
          </tbody>
        </table>
      </In>
    </div>
  );
}

/* 5 */
export function Insight() {
  const open = useOpen();
  const e = open.find((x) => x.symbol === "BROK") ?? open[0];
  const pools = useApi<{ totalUsd: number; count: number; pools: { address: string; name: string; dex: string; reserveUsd: number }[] }>(e ? `/api/token/pools?mint=${e.mint}` : null).data;
  const top = pools?.pools.slice(0, 7) ?? [];
  return (
    <div className="grid items-center gap-12 lg:grid-cols-[1fr_1fr]">
      <div>
        <Kicker>What&apos;s needed</Kicker>
        <H>Cover the one number that actually kills a token.</H>
        <p className="mt-6 max-w-[42ch] text-lg text-dim">Not its price. Its liquidity: the dollars in every pool, added up, read every hour and hashed on chain. Then let a market price the risk and pay the moment it moves.</p>
      </div>
      <In d={0.1} className="relative">
        <div className="grid gap-1.5">
          {top.length ? top.map((p, i) => (
            <motion.div key={p.address} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + i * 0.07, duration: 0.45, ease: EASE }} className="flex items-center justify-between rounded-ctl border border-edge bg-surface px-4 py-2.5">
              <span className="text-sm text-dim">{p.name} <span className="text-faint">· {p.dex}</span></span><span className="num text-sm text-text">{compactUsd(p.reserveUsd)}</span>
            </motion.div>
          )) : <div className="skeleton h-[300px]" />}
        </div>
        {pools ? (
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8, duration: 0.5, ease: EASE }} className="mt-3 flex items-center justify-between rounded-card border border-brand/60 bg-brand/10 px-5 py-4">
            <span><span className="block text-sm text-glow">L(t), {e?.symbol}, {pools.count} pools</span><span className="block text-xs text-faint">live from CoinGecko</span></span>
            <span className="figure text-4xl text-text">{compactUsd(pools.totalUsd)}</span>
          </motion.div>
        ) : null}
      </In>
    </div>
  );
}

/* 6 */
export function Product() {
  return (
    <div className="grid items-center gap-12 lg:grid-cols-[0.85fr_1.15fr]">
      <div>
        <Kicker>What Tailcover is</Kicker>
        <H>Seven-day cover on any long-tail Solana token.</H>
        <dl className="mt-8 grid gap-4 text-lg">
          {[["You pay", "one fee, quoted live by five markets"], ["You're paid", "a fifth of your cover at each step: −50, 65, 80, 90, 95%"], ["You collect", "in one transaction, the hour a step is crossed"]].map(([k, v]) => <div key={k} className="grid grid-cols-[120px_1fr] border-t border-edge pt-4"><dt className="text-text">{k}</dt><dd className="text-dim">{v}</dd></div>)}
        </dl>
      </div>
      <In d={0.12} className="[perspective:1600px]">
        <div className="overflow-hidden rounded-frame border border-strong bg-surface shadow-[0_40px_120px_rgb(var(--brand)/0.25)] [transform:rotateY(-9deg)_rotateX(3deg)]">
          <div className="flex items-center gap-1.5 border-b border-edge px-4 py-3"><i className="h-2.5 w-2.5 rounded-full bg-raised" /><i className="h-2.5 w-2.5 rounded-full bg-raised" /><i className="h-2.5 w-2.5 rounded-full bg-raised" /><span className="num ml-3 text-xs text-faint">tailcover / token / BROK</span></div>
          <img src="/pitch/token.jpg" alt="A Tailcover token page: live price, liquidity chart and a cover quote" className="block w-full" />
        </div>
      </In>
    </div>
  );
}

/* 7 */
const STEPS = [50, 65, 80, 90, 95];
export function Payout() {
  const reduce = useReduced();
  const [t, setT] = useState(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) return;
    let raf = 0, s = 0;
    const tick = (now: number) => { s ||= now; setT(Math.min(1, ((now - s) / 5200) % 1.25)); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduce]);
  const W = 640, Hh = 300, fall = (x: number) => 0.97 * (1 - Math.pow(1 - x, 2.2)) * (0.6 + 0.4 * x) + 0.02 * Math.sin(x * 18);
  const pts = Array.from({ length: 121 }, (_, i) => i / 120).filter((x) => x <= t);
  const y = (d: number) => 20 + d * (Hh - 40);
  const now = fall(t), crossed = STEPS.filter((k) => Math.max(...pts.map(fall), 0) >= k / 100).length;
  return (
    <div className="grid items-center gap-12 lg:grid-cols-[0.8fr_1.2fr]">
      <div>
        <Kicker>How it pays</Kicker>
        <H>Paid on the way down, not after.</H>
        <p className="mt-6 max-w-[40ch] text-lg text-dim">$2,000 of cover. Every step the liquidity crosses puts another $400 in the wallet.</p>
        <p className="mt-10 text-sm text-faint">Paid so far</p>
        <p className="figure mt-1 text-7xl text-pay">${(crossed * 400).toLocaleString("en-US")}</p>
      </div>
      <div className="card p-5 sm:p-7">
        <svg viewBox={`0 0 ${W} ${Hh}`} className="w-full">
          {STEPS.map((k, i) => {
            const on = i < crossed;
            return <g key={k}><line x1="0" x2={W - 120} y1={y(k / 100)} y2={y(k / 100)} stroke={on ? "rgb(var(--pay))" : "var(--edge-strong)"} strokeDasharray={on ? undefined : "3 6"} /><text x={W - 110} y={y(k / 100) + 4} fontSize="13" className="num" fill={on ? "rgb(var(--pay))" : "rgb(var(--faint))"}>−{k}%{on ? " $400" : ""}</text></g>;
          })}
          <line x1="0" x2={W - 120} y1={y(0)} y2={y(0)} stroke="rgb(var(--glow) / 0.4)" />
          <path d={pts.map((x, i) => `${i ? "L" : "M"}${(x * (W - 120)).toFixed(1)},${y(fall(x)).toFixed(1)}`).join("")} fill="none" stroke="rgb(var(--brand))" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          {pts.length ? <circle cx={t * (W - 120)} cy={y(now)} r="6" fill="rgb(var(--brand))" stroke="rgb(var(--surface))" strokeWidth="3" /> : null}
        </svg>
        <p className="mt-3 text-sm text-faint">Liquidity across every pool, against the baseline</p>
      </div>
    </div>
  );
}

/* 8 */
export function Speed() {
  const bar = (label: string, from: number, to: number, tone: string, note: string, d: number) => (
    <div className="grid items-center gap-4 sm:grid-cols-[200px_1fr]">
      <p className="text-lg text-text">{label}</p>
      <div>
        <div className="relative h-12 rounded-ctl bg-surface">
          <motion.div initial={{ width: 0 }} animate={{ width: `${(to - from) * 100}%` }} transition={{ delay: d, duration: 0.9, ease: EASE }} className={`absolute inset-y-0 rounded-ctl ${tone}`} style={{ left: `${from * 100}%` }} />
        </div>
        <p className="mt-2 text-sm text-dim">{note}</p>
      </div>
    </div>
  );
  return (
    <div>
      <Kicker>Paid early</Kicker>
      <H className="max-w-[22ch]">Insurance pays weeks later. Tailcover pays the same hour.</H>
      <div className="mt-12 grid gap-7">
        <div className="hidden grid-cols-[200px_1fr] gap-4 sm:grid"><span /><div className="num relative h-4 text-xs text-faint">{[[0, "Day 0"], [2 / 21, "Collapse, day 2"], [7 / 21, "Expiry, day 7"], [1, "Day 21+"]].map(([x, l]) => <span key={l as string} className="absolute whitespace-nowrap" style={{ left: `${(x as number) * 100}%`, transform: x === 1 ? "translateX(-100%)" : undefined }}>{l}</span>)}</div></div>
        {bar("Typical cover", 2 / 21, 1, "bg-gradient-to-r from-strong to-warn/70", "Wait for expiry, file a claim, wait for a vote.", 0.2)}
        {bar("Tailcover", 2 / 21, 2.25 / 21, "bg-pay shadow-[0_0_24px_rgb(var(--pay)/0.6)]", "The desk buys a crossed step at $0.99 in one transaction. A crossed step can't uncross.", 0.5)}
      </div>
    </div>
  );
}

/* 9 */
export function Market() {
  const open = useOpen();
  const e = open.find((x) => x.symbol === "JOB") ?? open[0];
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.15fr_1fr]">
      {/* bars are scaled to the dearest step so their shape reads */}
      <In><Kicker>Two-sided</Kicker><p className="display text-4xl">Holders buy cover</p><p className="mt-3 text-lg text-dim">and get paid if the pools drain.</p></In>
      <In d={0.1} className="card p-6">
        <div className="flex items-center gap-3"><TokenIcon src={e?.imageUrl} symbol={e?.symbol ?? ""} className="h-9 w-9" /><span><span className="block font-medium">{e?.symbol ?? "…"}</span><span className="block text-xs text-faint">live YES prices, pm-AMM devnet</span></span></div>
        <div className="mt-6 flex h-52 items-end gap-3">
          {(e?.steps ?? []).map((s) => (
            <div key={s.k} className="flex flex-1 flex-col items-center gap-2">
              <span className="num text-sm text-text">{s.price === undefined ? "–" : pct(s.price)}</span>
              <div className="flex h-40 w-full items-end rounded-t-[6px] bg-surface"><motion.div initial={{ height: 0 }} animate={{ height: `${Math.max(6, ((s.price ?? 0) / Math.max(...(e?.steps ?? []).map((x) => x.price ?? 0), 1e-9)) * 100)}%` }} transition={{ duration: 0.8, ease: EASE }} className="w-full rounded-t-[6px] bg-gradient-to-t from-brand/30 to-brand" /></div>
              <span className="num text-xs text-faint">−{s.k}%</span>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-dim">The market, not us, says how likely each fall is.</p>
      </In>
      <In d={0.2} className="lg:text-right"><p className="display text-4xl">Believers sell it</p><p className="mt-3 text-lg text-dim">and keep the fee when the token holds up.</p></In>
    </div>
  );
}

/* 10 */
export function Trust() {
  const open = useOpen();
  const e = open.find((x) => x.symbol === "BROK") ?? open[0];
  const r = useApi<{ readings: { takenAt: string; totalReserveUsd: number; canonicalHash: string; memoTx?: string; pools: unknown[] }[] }>(e ? `/api/readings?epochId=${encodeURIComponent(e.epochId)}` : null).data;
  const rows = [...(r?.readings ?? [])].reverse().slice(0, 6);
  return (
    <div className="grid items-center gap-12 lg:grid-cols-[0.8fr_1.2fr]">
      <div>
        <Kicker>The oracle</Kicker>
        <H>Every reading, hashed onto Solana.</H>
        <p className="mt-6 max-w-[40ch] text-lg text-dim">Each hour: every pool from CoinGecko, summed in whole cents, written as canonical JSON, SHA-256 into a memo. Anyone can redo the settlement.</p>
        <Attribution className="mt-8" />
      </div>
      <In d={0.1} className="card overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-edge px-5 py-3"><span className="text-sm text-dim">{e?.symbol} readings, live</span><span className="num text-xs text-faint">sha256 · memo</span></div>
        <div className="divide-y divide-edge">
          {rows.length ? rows.map((x, i) => (
            <motion.div key={x.takenAt} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 + i * 0.08 }} className="num grid grid-cols-[1.1fr_0.8fr_1.2fr_auto] items-center gap-3 px-5 py-3.5 text-sm">
              <span className="text-dim">{when(x.takenAt)}</span><span className="text-text">{compactUsd(x.totalReserveUsd)}</span><span className="text-glow">{short(x.canonicalHash, 6)}</span>
              {x.memoTx ? <a href={`https://solscan.io/tx/${x.memoTx}?cluster=devnet`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-faint hover:text-text">memo<ArrowUpRight className="h-3.5 w-3.5" /></a> : <span />}
            </motion.div>
          )) : <div className="skeleton m-5 h-60" />}
        </div>
      </In>
    </div>
  );
}

/* 11 */
export function Arch() {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[0.62fr_1.38fr]">
      <div>
        <Kicker>Architecture</Kicker>
        <H>One keeper. One server. The AMM unchanged.</H>
        <p className="mt-6 text-lg text-dim">pm-AMM runs the markets exactly as deployed. Tailcover adds the readings, the pricing model and a desk that co-signs early payouts.</p>
        <p className="mt-4 text-sm text-faint">Blue is the path of a payout.</p>
      </div>
      <In d={0.12}><Architecture /></In>
    </div>
  );
}

/* 12 */
export function Traction() {
  const s = useStats().data;
  const cat = useApi<{ tokens: { mint: string; symbol: string; imageUrl: string | null }[] }>("/api/catalog").data?.tokens ?? [];
  const figs: [string, number, (n: number) => string][] = s ? [["markets live on devnet", s.openMarkets, (n) => String(Math.round(n))], ["liquidity watched", s.baselineUsd, compactUsd], ["tokens priced live", s.tracked, (n) => String(Math.round(n))], ["readings hashed", s.readings, (n) => String(Math.round(n))]] : [];
  return (
    <div>
      <Kicker>Live now</Kicker>
      <H className="max-w-[20ch]">Running today. These numbers are live.</H>
      <div className="mt-10 grid grid-cols-2 gap-x-8 gap-y-8 border-t border-edge pt-8 lg:grid-cols-4">
        {s ? figs.map(([l, v, f]) => <div key={l}><Count value={v} format={f} className="figure block text-[clamp(2.8rem,5vw,4.6rem)] text-text" /><p className="mt-2 text-base text-dim">{l}</p></div>) : <div className="skeleton col-span-4 h-28" />}
      </div>
      <div className="relative mt-12 overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)]">
        <div className="flex w-max animate-[marquee_40s_linear_infinite] gap-3">
          {[...cat, ...cat].map((t, i) => <span key={i} className="flex items-center gap-2 rounded-full border border-edge bg-surface py-1.5 pl-1.5 pr-3.5 text-sm text-dim"><TokenIcon src={t.imageUrl} symbol={t.symbol} className="h-6 w-6" />{t.symbol}</span>)}
        </div>
      </div>
    </div>
  );
}

/* 13 */
const TX = "https://solscan.io/tx/";
export function Proof() {
  const lines: [string, string, string][] = [
    ["Opened five markets", "5 transactions", "3wkMsGabJ4w8VMEQiXNd2xGHg1i8e7C2GSn4orMxHm6GboAr4GHTiaYAFWsXsR3hwapDPe7Gy8mfhZqBDheEmANm"],
    ["Bought $100 of cover", "−$27.06", "64tLvC4ns1UcaherYw8PWSRZRKZFoAiucNk43XP6gdepSeZ6iEKrUdzWjBcgE1zvS75BvMVvYGLTnUEwxXoNyWYc"],
    ["Crossed −50%, collected early", "+$19.80", "2SfDDU6B84BtndHMukF55YHEbkfzzRF4jinfkwyQKncCmjFdfi2Uz8W6FmH1CHxJcSKxedfoSLdPYymDW81abqWJ"],
    ["Resolved all five markets", "5 transactions", "3gCHXcyYfSH76peWzvUy5KuLAFyeWczcnDgT7euScQFzt7RN8JsSdiKUyL6vwpf8W3eifvDYsFM36yxTLbofPbHC"],
    ["Claimed the −65% step", "+$20.00", "5iE7TSTEUTeyCga3xquiAwQcGJpMNDYg6WqS1jRyXuu9CjY5Fu13Ycx6TEJfmkSDmtbudFwNjQtngXc18K31SKQd"],
  ];
  return (
    <div className="grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr]">
      <div>
        <Kicker>Proof</Kicker>
        <H>The full cycle, on chain.</H>
        <p className="mt-6 max-w-[40ch] text-lg text-dim">Open, buy, cross, collect early, settle, claim. Every line is a Solana transaction you can open.</p>
      </div>
      <In d={0.1} className="card p-6 sm:p-8">
        <div className="flex items-baseline justify-between border-b border-dashed border-strong pb-4"><span className="display text-xl">Receipt</span><span className="num text-xs text-faint">devnet · 14 Dec 2026</span></div>
        {lines.map(([a, b, tx], i) => (
          <motion.a key={a} href={`${TX}${tx}?cluster=devnet`} target="_blank" rel="noreferrer" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.09 }} className="group flex items-center justify-between gap-4 border-b border-edge py-3.5">
            <span className="text-dim group-hover:text-text">{a}</span>
            <span className={`num flex items-center gap-2 ${b.startsWith("+") ? "text-pay" : "text-text"}`}>{b}<ArrowUpRight className="h-4 w-4 text-faint" /></span>
          </motion.a>
        ))}
        <div className="flex items-baseline justify-between pt-5"><span className="text-text">Paid out on $100 of cover</span><span className="figure text-4xl text-pay">$39.80</span></div>
      </In>
    </div>
  );
}

/* 14 */
export function Model() {
  const items: [string, string, string][] = [
    ["2%", "trading fee", "on every cover bought or sold in markets the keeper seeds"],
    ["1¢", "per early dollar", "the desk pays $0.99 and redeems $1 at settlement"],
    ["52×", "a year", "seven-day epochs, so every token renews weekly"],
  ];
  return (
    <div>
      <Kicker>Business model</Kicker>
      <H className="max-w-[20ch]">Revenue on every trade, every payout, every week.</H>
      <div className="mt-12 grid gap-1.5 md:grid-cols-3">
        {items.map(([n, u, d], i) => (
          <In key={u} d={0.1 + i * 0.1} className="rounded-frame border border-edge bg-gradient-to-b from-raised to-surface p-8">
            <p className="figure text-7xl text-text">{n}</p>
            <p className="mt-3 text-xl text-glow">{u}</p>
            <p className="mt-3 text-lg text-dim">{d}</p>
          </In>
        ))}
      </div>
      <p className="mt-8 text-base text-faint">Risk is capped by design: open cover per token is limited to 5% of its baseline liquidity.</p>
    </div>
  );
}

/* 15 */
export function Roadmap() {
  const stops: [string, string, string[]][] = [
    ["Now", "Devnet", ["8 tokens, 40 markets", "80 tokens priced live", "Early payout desk"]],
    ["Q1 2027", "Mainnet", ["Real USDC", "Audited desk and keeper", "Vaults for cover sellers"]],
    ["Q2 2027", "Distribution", ["Cover from wallets and DEXs", "Step alerts on mobile", "Portfolio cover in one buy"]],
    ["Later", "Every long tail", ["More chains CoinGecko lists", "LP-side cover", "Open keeper network"]],
  ];
  return (
    <div>
      <Kicker>Roadmap</Kicker>
      <H>From devnet to every long-tail token.</H>
      <div className="relative mt-14">
        <div className="absolute left-0 right-0 top-[9px] h-px bg-edge" />
        <motion.div initial={{ width: 0 }} animate={{ width: "12%" }} transition={{ duration: 0.8, ease: EASE }} className="absolute left-0 top-[9px] h-px bg-brand" />
        <div className="grid gap-8 md:grid-cols-4">
          {stops.map(([when_, t, xs], i) => (
            <In key={t} d={0.1 + i * 0.1}>
              <span className={`block h-[19px] w-[19px] rounded-full border-2 ${i === 0 ? "border-brand bg-brand shadow-[0_0_20px_rgb(var(--brand)/0.7)]" : "border-strong bg-ink"}`} />
              <p className={`num mt-6 text-sm ${i === 0 ? "text-glow" : "text-faint"}`}>{when_}</p>
              <p className="display mt-2 text-2xl">{t}</p>
              <ul className="mt-4 grid gap-2 text-base text-dim">{xs.map((x) => <li key={x}>{x}</li>)}</ul>
            </In>
          ))}
        </div>
      </div>
    </div>
  );
}

/* 16 */
export function Close() {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1fr_1fr]">
      <div>
        <h1 className="display hero-type leading-[0.98]">Don&apos;t predict the rug. <span className="text-glow">Get paid by it.</span></h1>
        <div className="mt-10 flex flex-wrap gap-3"><Link className="btn btn-primary" href="/demo">Watch a payout<ArrowTile /></Link><Link className="btn btn-ghost" href="/markets">Live markets</Link></div>
      </div>
      <div className="relative h-[min(56vh,500px)] overflow-hidden rounded-frame border border-edge bg-surface"><Curtain /></div>
    </div>
  );
}
