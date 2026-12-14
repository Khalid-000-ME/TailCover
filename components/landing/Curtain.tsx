"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CROSSES, STEPS, exampleLiquidity } from "./curve";

const RISE = 900;
const RUN = 5200;
const HOLD = 3600;
const FADE = 700;
const COLS = 26;

/**
 * The hero picture: seven days of liquidity as hanging pleats of light. They
 * light up one after another, fall, and a payout lands at each step.
 */
export function Curtain() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();
  const [paid, setPaid] = useState(0);

  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d")!;
    const css = getComputedStyle(document.documentElement);
    const rgb = (n: string) => css.getPropertyValue(`--${n}`).trim().split(/\s+/).map(Number);
    const ember = rgb("ember"), glow = rgb("glow");
    const mix = (u: number) => ember.map((c, i) => Math.round(c + (glow[i] - c) * u)).join(" ");
    let w = 0, h = 0, raf = 0, start = 0, visible = true, last = -1;

    const fit = () => {
      const r = el.getBoundingClientRect();
      const d = Math.min(2, window.devicePixelRatio || 1);
      w = r.width; h = r.height;
      el.width = w * d; el.height = h * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      if (reduce) draw(RISE + RUN);
    };

    function draw(ms: number) {
      const t = Math.min(1, Math.max(0, (ms - RISE * 0.3) / RUN));
      const fade = ms > RISE + RUN + HOLD ? 1 - Math.min(1, (ms - RISE - RUN - HOLD) / FADE) : 1;
      ctx.clearRect(0, 0, w, h);
      const cw = w / COLS;
      for (let i = 0; i < COLS; i++) {
        const at = (i + 0.5) / COLS;
        const on = Math.min(1, Math.max(0, (t * 1.04 - at) * 9 + 0.35));
        if (on <= 0) continue;
        const ease = 1 - Math.pow(1 - on, 3);
        const sway = reduce ? 0 : Math.sin(ms / 900 + i * 0.7) * 0.008;
        const level = (exampleLiquidity(at) + sway) * 0.86 * ease;
        const top = h * (1 - level);
        const x = i * cw;
        const v = ctx.createLinearGradient(0, top, 0, h);
        const a = fade * ease;
        v.addColorStop(0, `rgb(${mix(0.95)} / ${0.95 * a})`);
        v.addColorStop(Math.min(0.5, 26 / Math.max(1, h - top)), `rgb(${mix(0.35)} / ${0.8 * a})`);
        v.addColorStop(1, `rgb(${mix(0)} / ${0.1 * a})`);
        ctx.fillStyle = v;
        ctx.fillRect(x, top, cw + 0.5, h - top);
        /* The fold: each pleat falls into shadow toward its right edge. */
        const f = ctx.createLinearGradient(x, 0, x + cw, 0);
        f.addColorStop(0, "rgb(8 8 10 / 0)");
        f.addColorStop(0.55, "rgb(8 8 10 / 0.12)");
        f.addColorStop(1, "rgb(8 8 10 / 0.62)");
        ctx.fillStyle = f;
        ctx.fillRect(x, top, cw + 0.5, h - top);
      }
      const n = fade < 1 ? 0 : CROSSES.filter((c) => t * 1.04 - 0.02 >= c).length;
      if (n !== last) setPaid((last = n));
    }

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible) return;
      start ||= now;
      draw((now - start) % (RISE + RUN + HOLD + FADE));
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);
    fit();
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
              <div className={`h-px transition-colors duration-300 ${hit ? "bg-pay/60" : "bg-text/10"}`} />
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
