"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowTile } from "@/components/ui";
import { FocusLines } from "@/components/motion";

const SIDES = [
  { id: "hold", tab: "You hold the token", head: "Get cover", text: "Pay a fee once. If liquidity collapses you're paid at each step. If it doesn't, the fee is all you lose.", rows: [["You pay", "The fee"], ["Liquidity holds", "Nothing back"], ["Falls 65%", "40% of your cover"], ["Falls 95%", "All of it"]], href: "/markets", cta: "Find your token" },
  { id: "believe", tab: "You think it's solid", head: "Sell cover", text: "Take the other side of the same markets. When nothing happens, your stake comes back with the fee.", rows: [["You pay", "A stake"], ["Liquidity holds", "Stake plus fee"], ["Falls 65%", "Two steps lost"], ["Falls 95%", "Stake lost"]], href: "/markets", cta: "See open markets" },
  { id: "check", tab: "You trust nobody", head: "Check the readings", text: "Every reading, its hash and its transaction are public. Settlement is the deepest fall among them.", rows: [["Taken", "Every hour"], ["Source", "CoinGecko pools"], ["Fingerprint", "Solana memo"], ["Before settling", "6 hours to object"]], href: "/how-it-works", cta: "How it settles" },
];

export function Sides() {
  const [i, setI] = useState(0);
  const s = SIDES[i];
  return (
    <section className="mx-auto w-[min(1160px,calc(100%-2rem))] py-24 sm:py-32" aria-labelledby="sides">
      <h2 id="sides" className="display title-type"><FocusLines lines={["Two sides.", "One market."]} /></h2>
      <div className="mt-12 grid gap-8 lg:grid-cols-[270px_1fr] lg:gap-14">
        <div role="tablist" aria-label="Who it's for" aria-orientation="vertical" className="flex flex-col border-l border-edge">
          {SIDES.map((x, n) => (
            <button key={x.id} id={`tab-${x.id}`} role="tab" type="button" aria-selected={n === i} aria-controls="side-panel" onClick={() => setI(n)} className={`relative min-h-[52px] px-5 text-left transition-colors ${n === i ? "text-text" : "text-faint hover:text-dim"}`}>
              {n === i ? <motion.span layoutId="rail" className="absolute -left-px top-2 h-[calc(100%-1rem)] w-[3px] rounded-full bg-brand" /> : null}{x.tab}
            </button>
          ))}
        </div>
        <div id="side-panel" role="tabpanel" aria-labelledby={`tab-${s.id}`} className="card rounded-frame p-7 sm:p-10">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={s.id} initial={{ opacity: 0, y: 14, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.28 }} className="grid gap-10 md:grid-cols-2">
              <div><h3 className="display text-3xl">{s.head}</h3><p className="mt-4 text-dim">{s.text}</p><Link href={s.href} className="btn btn-primary mt-8">{s.cta}<ArrowTile /></Link></div>
              <dl>{s.rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-t border-edge py-3.5 first:border-0 first:pt-0"><dt className="text-dim">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}</dl>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
