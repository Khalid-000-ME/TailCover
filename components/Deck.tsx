"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useReduced } from "@/components/motion/useReduced";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Wordmark } from "./Logo";
import { Attribution } from "./ui";

export type Slide = { node?: ReactNode; title?: ReactNode; body?: ReactNode; gecko?: boolean; kicker?: string; visual?: ReactNode };

/** Full-screen slides: arrow keys, space, or the buttons. F for full screen. */
export function Deck({ slides }: { slides: Slide[] }) {
  const [i, setI] = useState(0);
  const reduce = useReduced();
  const go = useCallback((d: number) => setI((x) => Math.min(slides.length - 1, Math.max(0, x + d))), [slides.length]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (["ArrowRight", "PageDown"].includes(e.key) || (e.key === " " && !(e.target as HTMLElement).closest("a,button"))) { e.preventDefault(); go(1); }
      if (["ArrowLeft", "PageUp"].includes(e.key)) go(-1);
      if (e.key === "f" && !e.metaKey && !e.ctrlKey) document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [go]);
  const s = slides[i];
  return (
    <main className="flex min-h-[100svh] flex-col bg-gradient-to-b from-raised to-ink px-5 py-5 sm:px-12 sm:py-9">
      <div className="flex items-center justify-between"><Link href="/" aria-label="Tailcover home"><Wordmark /></Link><span className="num text-sm text-faint" aria-live="polite">{i + 1} of {slides.length}</span></div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.section key={i} initial={reduce ? false : { opacity: 0, y: 24, filter: "blur(10px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }} className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col justify-center py-8">
          {s.node ? s.node : <div className={s.visual ? "grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16" : ""}>
            <div className="min-w-0">
              {s.kicker ? <p className="num mb-5 text-sm uppercase tracking-[0.18em] text-glow">{s.kicker}</p> : null}
              <h1 className={`display ${i === 0 ? "hero-type" : "title-type"} ${s.visual ? "max-w-[14ch] !text-[clamp(2.2rem,4.4vw,4rem)]" : "max-w-[18ch]"}`}>{s.title}</h1>
              {s.body ? <div className="mt-8 text-lg text-dim sm:text-xl">{s.body}</div> : null}
              {s.gecko ? <Attribution className="mt-9" /> : null}
            </div>
            {s.visual ? <motion.div initial={reduce ? false : { opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, delay: 0.12, ease: [0.22, 1, 0.36, 1] }} className="min-w-0">{s.visual}</motion.div> : null}
          </div>}
        </motion.section>
      </AnimatePresence>
      <div className="flex items-center gap-3">
        <button type="button" aria-label="Previous slide" disabled={i === 0} onClick={() => go(-1)} className="btn btn-ghost !px-3"><ArrowLeft className="h-5 w-5" /></button>
        <button type="button" aria-label="Next slide" disabled={i === slides.length - 1} onClick={() => go(1)} className="btn btn-primary !px-3"><ArrowRight className="h-5 w-5" /></button>
        <div className="ml-2 h-1 flex-1 overflow-hidden rounded-full bg-raised"><div className="h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${((i + 1) / slides.length) * 100}%` }} /></div>
      </div>
    </main>
  );
}

export function Rows({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return <dl className="max-w-[860px]">{rows.map(([k, v], i) => <div key={i} className="grid gap-x-8 border-t border-edge py-4 sm:grid-cols-[240px_1fr]"><dt className="text-text">{k}</dt><dd>{v}</dd></div>)}</dl>;
}
export function Figures({ items }: { items: [string, string][] }) {
  return <dl className="grid gap-8 sm:grid-cols-3">{items.map(([n, l]) => <div key={l} className="flex flex-col-reverse"><dt className="mt-2 text-base">{l}</dt><dd className="figure text-5xl text-text sm:text-6xl">{n}</dd></div>)}</dl>;
}
