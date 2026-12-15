"use client";

import type { ReactNode } from "react";
import { Check, Minus } from "lucide-react";
import { useApi } from "@/lib/fetcher";
import { LiquidityChart, type Point } from "./charts/LiquidityChart";
import { StatStrip } from "./Stats";

const Panel = ({ children, className = "" }: { children: ReactNode; className?: string }) => <div className={`card p-6 sm:p-8 ${className}`}>{children}</div>;

/** A real collapse from the demo replays, drawn with the app's own chart. */
export function CollapseVisual() {
  const { data } = useApi<{ replays: { symbol: string; label: string; points: Point[] }[] }>("/api/demo");
  const r = data?.replays[0];
  return (
    <Panel>
      {r ? <><p className="mb-4 text-sm text-dim">{r.symbol} liquidity, summed across every pool</p><LiquidityChart points={r.points} L0={r.points[0].totalReserveUsd} height={300} caption={r.label} /></> : <div className="skeleton h-[340px]" />}
    </Panel>
  );
}

/** Numbered pain points, each with a short line. */
export function Pains({ items }: { items: [string, string][] }) {
  return (
    <ol className="grid gap-1.5">
      {items.map(([t, d], i) => (
        <li key={t} className="card flex gap-5 p-5 sm:p-6">
          <span className="num text-warn">{String(i + 1).padStart(2, "0")}</span>
          <span><span className="block text-lg font-medium text-text">{t}</span><span className="mt-1 block text-base text-dim">{d}</span></span>
        </li>
      ))}
    </ol>
  );
}

/** Requirements of a fix, ticked. */
export function Needs({ items }: { items: [string, string][] }) {
  return (
    <ul className="grid gap-1.5 sm:grid-cols-2">
      {items.map(([t, d]) => (
        <li key={t} className="card p-5 sm:p-6">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-brand/15 text-glow"><Check className="h-4 w-4" strokeWidth={3} /></span>
          <span className="mt-4 block text-lg font-medium text-text">{t}</span>
          <span className="mt-1 block text-base text-dim">{d}</span>
        </li>
      ))}
    </ul>
  );
}

/** What a $2,000 cover pays as liquidity falls, as growing lime bars. */
export function Ladder() {
  const steps = [50, 65, 80, 90, 95];
  return (
    <Panel>
      <p className="text-sm text-dim">$2,000 of cover, paid in total</p>
      <div className="mt-6 flex items-end gap-3">
        {steps.map((k, i) => (
          <div key={k} className="flex flex-1 flex-col items-center gap-3">
            <span className="num text-sm text-text">${((i + 1) * 400).toLocaleString("en-US")}</span>
            <div className="flex h-44 w-full items-end"><div className="w-full rounded-t-[6px] bg-gradient-to-t from-pay/25 to-pay" style={{ height: `${(i + 1) * 20}%` }} /></div>
            <span className="num text-sm text-faint">−{k}%</span>
          </div>
        ))}
      </div>
      <p className="mt-5 text-sm text-faint">Liquidity fall from the baseline</p>
    </Panel>
  );
}

/** One transaction: crossed step out, USDC in. */
export function Flow({ steps }: { steps: [string, string][] }) {
  return (
    <div className="grid gap-1.5">
      {steps.map(([t, d], i) => (
        <div key={t} className="relative">
          <Panel className="!p-5 sm:!p-6"><p className="num text-sm text-glow">{i + 1}</p><p className="mt-2 text-lg font-medium text-text">{t}</p><p className="mt-1 text-base text-dim">{d}</p></Panel>
        </div>
      ))}
    </div>
  );
}

/** Who else covers what. */
export function Compare() {
  const cols = ["Price options", "Rug scanners", "Tailcover"];
  const rows: [string, boolean[]][] = [
    ["Long-tail tokens", [false, true, true]],
    ["Pays when liquidity goes", [false, false, true]],
    ["Pays before expiry", [false, false, true]],
    ["Price set by a market", [true, false, true]],
    ["Settlement anyone can redo", [false, false, true]],
  ];
  return (
    <Panel className="overflow-x-auto !p-4 sm:!p-6">
      <table className="table-clean min-w-[480px] text-base">
        <thead><tr><th />{cols.map((c, i) => <th key={c} className={`text-center ${i === 2 ? "text-glow" : ""}`}>{c}</th>)}</tr></thead>
        <tbody>
          {rows.map(([r, v]) => (
            <tr key={r}><td className="text-text">{r}</td>{v.map((x, i) => <td key={i} className="text-center">{x ? <Check className={`mx-auto h-5 w-5 ${i === 2 ? "text-pay" : "text-dim"}`} strokeWidth={2.5} /> : <Minus className="mx-auto h-5 w-5 text-faint" />}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}

/** The live platform figures, straight from the running app. */
export const Live = () => <StatStrip className="!grid-cols-2 [&>*:last-child]:col-span-2" />;

/** Big numbers with labels. */
export function Big({ items }: { items: [string, string][] }) {
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {items.map(([n, l]) => <Panel key={l}><p className="figure text-4xl text-text sm:text-5xl">{n}</p><p className="mt-3 text-base text-dim">{l}</p></Panel>)}
    </div>
  );
}

/** Roadmap columns. */
export function Road({ items }: { items: [string, string[]][] }) {
  return (
    <div className="grid gap-1.5 sm:grid-cols-3">
      {items.map(([t, xs], i) => (
        <Panel key={t} className={i === 0 ? "border-brand/50" : ""}>
          <p className={`num text-sm ${i === 0 ? "text-glow" : "text-faint"}`}>{t}</p>
          <ul className="mt-4 grid gap-2.5 text-base text-dim">{xs.map((x) => <li key={x}>{x}</li>)}</ul>
        </Panel>
      ))}
    </div>
  );
}

type Box = { id: string; x: number; y: number; w: number; t: string; d: string; tone?: "brand" | "gecko" | "chain" };
const BOXES: Box[] = [
  { id: "u", x: 10, y: 20, w: 230, t: "Wallet + browser", d: "quotes, signs" },
  { id: "s", x: 295, y: 20, w: 230, t: "Next.js server", d: "quotes, offers", tone: "brand" },
  { id: "g", x: 580, y: 20, w: 230, t: "CoinGecko API", d: "every pool", tone: "gecko" },
  { id: "k", x: 295, y: 190, w: 230, t: "Keeper", d: "reads hourly, settles", tone: "brand" },
  { id: "d", x: 580, y: 190, w: 230, t: "Desk", d: "co-signs at $0.99", tone: "brand" },
  { id: "p", x: 10, y: 380, w: 230, t: "pm-AMM", d: "5 markets a token", tone: "chain" },
  { id: "m", x: 295, y: 380, w: 230, t: "Memo program", d: "a hash a reading", tone: "chain" },
  { id: "t", x: 580, y: 380, w: 230, t: "SPL transfer", d: "YES out, USDC in", tone: "chain" },
];
const H = 84;
const c = (id: string, side: "t" | "b" | "l" | "r") => { const b = BOXES.find((x) => x.id === id)!; return side === "t" ? [b.x + b.w / 2, b.y] : side === "b" ? [b.x + b.w / 2, b.y + H] : side === "l" ? [b.x, b.y + H / 2] : [b.x + b.w, b.y + H / 2]; };
const EDGES: [number[], number[], string, boolean?][] = [
  [c("u", "r"), c("s", "l"), "quote", true],
  [c("s", "r"), c("g", "l"), "pools"],
  [c("k", "r"), [640, 104], "pools"],
  [c("s", "b"), c("k", "t"), ""],
  [[470, 104], [620, 190], "offer", true],
  [c("d", "b"), c("t", "t"), "co-sign", true],
  [c("k", "b"), c("m", "t"), "hashes"],
  [[330, 274], [180, 380], "open, resolve"],
  [c("u", "b"), [60, 380], "buy, sell", true],
];

/** The whole system in one dark diagram: blue is the early-payout path. */
export function Architecture() {
  const tone = { brand: "rgb(var(--brand))", gecko: "rgb(140 199 63)", chain: "rgb(var(--glow) / 0.55)" };
  return (
    <Panel className="!p-4 sm:!p-6">
      <svg viewBox="0 0 820 480" className="w-full" role="img" aria-label="Wallet talks to the server; server and keeper read CoinGecko; keeper opens and resolves pm-AMM markets and writes hashes to memos; desk co-signs early payouts.">
        <defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--edge-strong)" /></marker><marker id="ahb" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="rgb(var(--brand))" /></marker></defs>
        {EDGES.map(([a, b, label, hot], i) => {
          const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
          return (
            <g key={i}>
              <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={hot ? "rgb(var(--brand))" : "var(--edge-strong)"} strokeWidth={hot ? 2 : 1.4} markerEnd={`url(#${hot ? "ahb" : "ah"})`} />
              <text x={a[1] === b[1] ? mx : mx + 6} y={my - (a[1] === b[1] ? 8 : 4)} textAnchor={a[1] === b[1] ? "middle" : "start"} fontSize="14" fill="rgb(var(--dim))" style={{ paintOrder: "stroke", stroke: "rgb(var(--surface))", strokeWidth: 5 }}>{label}</text>
            </g>
          );
        })}
        {BOXES.map((b) => (
          <g key={b.id}>
            <rect x={b.x} y={b.y} width={b.w} height={H} rx="12" fill="rgb(var(--raised))" stroke={b.tone ? tone[b.tone] : "var(--edge-strong)"} strokeWidth="1.3" />
            <text x={b.x + 18} y={b.y + 36} fontSize="20" fontWeight="500" fill="rgb(var(--text))">{b.t}</text>
            <text x={b.x + 18} y={b.y + 62} fontSize="15" fill="rgb(var(--faint))" className="num">{b.d}</text>
          </g>
        ))}
        <text x="10" y="340" fontSize="13" letterSpacing="2" fill="rgb(var(--faint))">SOLANA DEVNET</text>
        <line x1="10" y1="352" x2="810" y2="352" stroke="var(--edge)" strokeDasharray="3 5" />
      </svg>
    </Panel>
  );
}

/** Stack, as labelled chips in groups. */
export function Stack({ groups }: { groups: [string, string[]][] }) {
  return (
    <div className="grid gap-1.5">
      {groups.map(([g, xs]) => (
        <Panel key={g} className="!p-5">
          <p className="text-sm text-faint">{g}</p>
          <div className="mt-3 flex flex-wrap gap-2">{xs.map((x) => <span key={x} className="rounded-full border border-edge bg-surface px-3 py-1.5 text-sm text-text">{x}</span>)}</div>
        </Panel>
      ))}
    </div>
  );
}

/** Existing tools, what they do and where they stop. */
export function Gaps({ rows }: { rows: [string, string, string][] }) {
  return (
    <div className="grid gap-1.5">
      {rows.map(([t, does, lacks]) => (
        <div key={t} className="card grid gap-x-6 gap-y-1 p-5 sm:grid-cols-[170px_1fr]">
          <p className="font-medium text-text">{t}</p>
          <div>
            <p className="text-base text-faint">{does}</p>
            <p className="mt-1 text-base text-dim"><span className="text-warn">Falls short: </span>{lacks}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
