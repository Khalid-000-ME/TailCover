"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useInView } from "motion/react";
import { useReduced } from "@/components/motion/useReduced";
import { Anchor, Check } from "lucide-react";
import { FocusLines } from "@/components/motion";
import { Mark } from "@/components/Logo";

/** Three cards that arrive in turn, each with a small working picture. */
export function Proof() {
  return (
    <section className="mx-auto w-[min(1280px,calc(100%-1.25rem))] py-24 sm:py-32" aria-labelledby="proof">
      <h2 id="proof" className="display title-type text-center"><FocusLines lines={["Nobody decides", "whether you get paid."]} /></h2>
      <div className="mt-14 grid gap-1.5 lg:grid-cols-3">
        <Card i={0} title="Every pool, one number" text="Each hour we add up every Solana pool CoinGecko lists for the token."><Pools /></Card>
        <Card i={1} title="Hashed on Solana" text="Each reading's fingerprint goes on chain, so history can't be rewritten."><Hashes /></Card>
        <Card i={2} title="Paid in one transaction" text="Your cover goes out and USDC comes in together, days before expiry."><Flip /></Card>
      </div>
    </section>
  );
}

function Card({ i, title, text, children }: { i: number; title: string; text: string; children: ReactNode }) {
  const reduce = useReduced();
  return (
    <motion.article initial={reduce ? false : { opacity: 0, y: 60, filter: "blur(10px)" }} whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }} viewport={{ once: true, margin: "0px 0px -12% 0px" }} transition={reduce ? { duration: 0 } : { duration: 0.9, delay: i * 0.16, ease: [0.22, 1, 0.36, 1] }} className="card overflow-hidden rounded-frame">
      <div className="relative h-[270px]">{children}</div>
      <div className="px-7 pb-9 text-center"><h3 className="display text-xl">{title}</h3><p className="mx-auto mt-3 max-w-[32ch] text-dim">{text}</p></div>
    </motion.article>
  );
}

function Pools() {
  const dexes = ["Raydium", "Orca", "Meteora", "PumpSwap", "Others"];
  return (
    <svg viewBox="0 0 360 270" className="h-full w-full" aria-hidden="true">
      {dexes.map((d, i) => {
        const y = 45 + i * 45;
        return (
          <g key={d}>
            <rect x="26" y={y - 15} width="92" height="30" rx="9" fill="rgb(var(--ink))" stroke="var(--edge-strong)" />
            <text x="72" y={y + 4.500} textAnchor="middle" fontSize="12.5" fill="rgb(var(--dim))">{d}</text>
            <path d={`M118,${y} C185,${y} 190,135 243,135`} fill="none" stroke="var(--edge)" strokeWidth="1.500" />
            <path d={`M118,${y} C185,${y} 190,135 243,135`} fill="none" stroke="rgb(var(--brand))" strokeWidth="2" strokeLinecap="round" className="flow" style={{ animationDelay: `${-i * 0.23}s` }} />
          </g>
        );
      })}
      <circle cx="285" cy="135" r="58" fill="rgb(var(--brand))" opacity=".1" />
      <circle cx="285" cy="135" r="42" fill="rgb(var(--brand))" />
      <text x="285" y="142" textAnchor="middle" fontSize="20" className="num" fontWeight="600" fill="#fff">L(t)</text>
    </svg>
  );
}

const HEX = "0123456789abcdef";
/* Fixed at first render so server and browser agree. */
const seed = (n: number) => Array.from({ length: 12 }, (_, i) => HEX[(n * 7 + i * i * 5 + i * n) % 16]).join("");
function Hashes() {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref);
  const reduce = useReduced();
  const [rows, setRows] = useState([3, 2, 1, 0]);
  useEffect(() => {
    if (!seen || reduce) return;
    const t = setInterval(() => setRows((r) => [r[0] + 1, ...r.slice(0, 3)]), 1900);
    return () => clearInterval(t);
  }, [seen, reduce]);
  return (
    <div ref={ref} aria-hidden="true" className="absolute inset-x-8 top-9 grid gap-2 [mask-image:linear-gradient(black_55%,transparent)]">
      {rows.map((n, i) => (
        <motion.div layout key={n} initial={{ opacity: 0, y: -24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} className={`num flex items-center gap-3 rounded-ctl border px-4 py-3 text-sm ${i === 0 ? "border-glow/50 bg-ink" : "border-edge bg-ink/60 text-dim"}`}>
          <Anchor className={`h-4 w-4 ${i === 0 ? "text-brand" : "text-faint"}`} />{String((9 + n) % 24).padStart(2, "0")}:05<span className="ml-auto">{seed(n)}…</span>
        </motion.div>
      ))}
    </div>
  );
}

function Flip() {
  return (
    <div className="absolute inset-0 grid place-items-center" style={{ perspective: 900 }} aria-hidden="true">
      <div className="turn relative h-[178px] w-[128px]">
        <div className="absolute inset-0 flex flex-col justify-between rounded-2xl bg-gradient-to-br from-[#7f9cff] via-brand to-[#1a318f] p-4 text-white shadow-2xl">
          <Mark className="h-6 w-6" /><span><span className="figure block text-2xl">−65%</span><span className="text-sm font-medium">Your cover</span></span>
        </div>
        <div className="absolute inset-0 flex flex-col justify-between rounded-2xl bg-gradient-to-br from-[#f1ffd0] via-pay to-[#7fa32e] p-4 text-char shadow-2xl" style={{ transform: "rotateY(180deg)" }}>
          <Check className="h-6 w-6" strokeWidth={3} /><span><span className="figure block text-2xl">USDC</span><span className="text-sm font-medium">In your wallet</span></span>
        </div>
      </div>
    </div>
  );
}
