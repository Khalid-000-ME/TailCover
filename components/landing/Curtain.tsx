"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useReduced } from "@/components/motion/useReduced";
import { CROSSES, STEPS } from "./curve";
import { createGlass } from "./glass";

const RUN = 5600;
const HOLD = 4200;
const FADE = 800;

/** The hero picture: seven days of liquidity draining away, a payout landing at each step. */
export function Curtain() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduce = useReduced();
  const [paid, setPaid] = useState(0);

  useEffect(() => {
    const el = canvas.current!;
    const css = getComputedStyle(document.documentElement);
    const rgb = (n: string) => css.getPropertyValue(`--${n}`).trim().split(/\s+/).map(Number);
    const paint = createGlass(el, { ink: rgb("surface"), brand: rgb("brand"), glow: rgb("glow") });
    let raf = 0, start = 0, visible = true, last = -1;

    const draw = (now: number, ms: number) => {
      const t = Math.min(1, ms / RUN);
      const left = ms - RUN - HOLD;
      paint?.({ time: now / 1000, shown: t * 1.12, fade: left > 0 ? Math.max(0, 1 - left / FADE) : Math.min(1, ms / 500) });
      const n = left > 0 ? 0 : CROSSES.filter((c) => t * 1.12 >= c + 0.03).length;
      if (n !== last) setPaid((last = n));
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible) return;
      start ||= now;
      draw(now, (now - start) % (RUN + HOLD + FADE));
    };
    const still = () => reduce && draw(0, RUN);
    const ro = new ResizeObserver(still);
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);
    if (!reduce) raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [reduce]);

  return (
    <div className="absolute inset-0" role="img" aria-label="Example: as a token's liquidity falls past 50, 65, 80, 90 and 95 percent, five payouts of $400 arrive, $2,000 in all.">
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
      <div aria-hidden="true">
        {STEPS.map((k, i) => {
          const hit = paid > i;
          return (
            <div key={k} className="absolute inset-x-0" style={{ top: `${(1 - (1 - k / 100) * 0.86) * 100}%` }}>
              <div className={`h-px transition-colors duration-300 ${hit ? "bg-gradient-to-l from-pay/70 via-pay/25 to-transparent" : "bg-text/5"}`} />
            </div>
          );
        })}
        <div className="absolute right-5 top-28 flex w-[176px] flex-col gap-1.5 sm:right-8">
          <p className="mb-1 text-right text-xs text-dim">Example: $2,000 covered</p>
          <AnimatePresence>
            {STEPS.slice(0, paid).map((k) => (
              <motion.div key={k} layout initial={{ opacity: 0, x: 26, filter: "blur(6px)" }} animate={{ opacity: 1, x: 0, filter: "blur(0px)" }} exit={{ opacity: 0 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} className="num flex items-center justify-between rounded-lg border border-pay/25 bg-ink/80 px-3 py-1.5 text-sm backdrop-blur-md">
                <span className="text-dim">−{k}%</span><span className="text-pay">+$400</span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
