"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { EASE } from "@/components/motion";
import { useReduced } from "@/components/motion/useReduced";
import { CROSSES, STEPS } from "./curve";
import { createGlass } from "./glass";

const RUN = 5600;
const HOLD = 2600;
const REST = 500;
const LOOP = RUN + HOLD + RUN + REST;

/** 0 to 1 and back again, slowing into each turn. */
const progress = (ms: number) => {
  const t = ms < RUN ? ms / RUN : ms < RUN + HOLD ? 1 : Math.max(0, 1 - (ms - RUN - HOLD) / RUN);
  return 0.5 - Math.cos(Math.PI * t) / 2;
};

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

    const draw = (now: number, t: number, fade: number) => {
      /* Turns back before the panel is empty. */
      const shown = 0.3 + t * 0.82;
      paint?.({ time: now / 1000, shown, fade });
      const n = CROSSES.filter((c) => shown >= c + 0.03).length;
      if (n !== last) setPaid((last = n));
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible) return;
      start ||= now;
      draw(now, progress((now - start) % LOOP), Math.min(1, (now - start) / 500));
    };
    const still = () => reduce && draw(0, 1, 1);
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
    <div className="absolute inset-0" role="img" aria-label="A token's liquidity drains away, and a payment lands each time it falls past one of five levels.">
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
      <div aria-hidden="true">
        {STEPS.map((k, i) => {
          const hit = paid > i;
          const from = CROSSES[i] * 100, to = 74 + i * 5.4;
          return (
            <div key={k} className="absolute inset-x-0" style={{ top: `${(1 - (1 - k / 100) * 0.86) * 100}%` }}>
              <motion.span className="absolute h-px origin-left bg-gradient-to-r from-pay/0 to-pay" style={{ left: `${from}%`, width: `${Math.max(0, to - from)}%` }} initial={false} animate={{ scaleX: hit ? 1 : 0, opacity: hit ? 1 : 0 }} transition={{ duration: reduce ? 0 : 0.5, ease: EASE }} />
              <motion.span className="figure absolute grid h-5 w-5 place-items-center rounded-full bg-pay text-xs text-char shadow-[0_0_28px_rgb(var(--pay)/0.45)] sm:h-7 sm:w-7 sm:text-base" style={{ left: `${to}%`, x: "-50%" }} initial={false} animate={hit ? { opacity: 1, y: "-50%", scale: 1 } : { opacity: 0, y: "-190%", scale: 0.6 }} transition={reduce ? { duration: 0 } : hit ? { type: "spring", stiffness: 320, damping: 20, delay: 0.12 } : { duration: 0.4 }}>$</motion.span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
