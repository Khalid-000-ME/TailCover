"use client";

import { useRef, useState } from "react";
import { motion, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { useReduced } from "@/components/motion/useReduced";
import { Count } from "@/components/motion";
import { usd } from "@/lib/format";
import { CROSSES, STEPS, exampleLiquidity } from "./curve";

const W = 640, H = 420;
const path = Array.from({ length: 161 }, (_, i) => `${i ? "L" : "M"}${((i / 160) * W).toFixed(1)},${(H - exampleLiquidity(i / 160) * H * 0.94).toFixed(1)}`).join("");

/** Pinned while you scroll: your scroll drains the pools, and each step pays. */
export function Collapse() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReduced();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const t = useTransform(scrollYProgress, [0.06, 0.88], [0, 1], { clamp: true });
  const [now, setNow] = useState(0);
  useMotionValueEvent(t, "change", (v) => setNow(Math.round(v * 200) / 200));
  const at = reduce ? 1 : now;
  const left = exampleLiquidity(at);
  const paid = CROSSES.filter((c) => at >= c).length;
  const clip = useTransform(t, (v) => W * v);

  return (
    <section ref={ref} className={reduce ? "" : "h-[340vh]"} aria-labelledby="collapse">
      <div className={`${reduce ? "py-24" : "sticky top-0 h-[100svh]"} flex items-center`}>
        <div className="mx-auto grid w-[min(1160px,calc(100%-2rem))] items-center gap-6 pt-16 lg:grid-cols-[1.35fr_1fr] lg:gap-16">
          <div className="lg:order-1">
            <h2 id="collapse" className="display title-type">One line falls.<br />Five payments land.</h2>
            <div className="mt-6 sm:mt-10">
              <svg viewBox={`-2 -6 ${W + 4} ${H + 8}`} className="max-h-[42svh] w-full overflow-visible" role="img" aria-label="Example liquidity falling from its baseline to 3.5% over seven days">
                <defs>
                  <linearGradient id="fall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="rgb(var(--brand))" stopOpacity=".42" /><stop offset="1" stopColor="rgb(var(--brand))" stopOpacity="0" /></linearGradient>
                  <clipPath id="seen"><motion.rect x={-4} y={-20} height={H + 40} width={reduce ? W + 8 : clip} /></clipPath>
                </defs>
                {STEPS.map((k, i) => <line key={k} x1="0" x2={W} y1={H - (1 - k / 100) * H * 0.94} y2={H - (1 - k / 100) * H * 0.94} stroke={i < paid ? "rgb(var(--pay))" : "var(--edge-strong)"} strokeDasharray={i < paid ? undefined : "3 6"} />)}
                <path d={path} fill="none" stroke="var(--edge)" strokeWidth="2" />
                <g clipPath="url(#seen)"><path d={`${path}L${W},${H}L0,${H}Z`} fill="url(#fall)" /><path d={path} fill="none" stroke="rgb(var(--brand))" strokeWidth="3" strokeLinejoin="round" /></g>
                <circle cx={W * at} cy={H - left * H * 0.94} r="7" fill="rgb(var(--glow))" stroke="rgb(var(--ink))" strokeWidth="3" />
              </svg>
            </div>
          </div>
          <div className="lg:order-2">
            <p className="text-dim">Liquidity left</p>
            <p className="figure text-3xl">{Math.round(Math.min(1, left) * 100)}%</p>
            <p className="mt-4 text-dim sm:mt-8">Paid to you</p>
            <p className="figure text-5xl text-pay sm:text-6xl"><Count value={paid * 400} format={(n) => usd(Math.round(n), 0)} /></p>
            <ol className="mt-5 sm:mt-8">
              {STEPS.map((k, i) => (
                <li key={k} className={`flex justify-between border-t border-edge py-1.5 transition-colors duration-300 sm:py-2.5 ${i < paid ? "text-text" : "text-faint"}`}>
                  <span>Falls {k}%</span><span className={`num ${i < paid ? "text-pay" : ""}`}>+$400</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-sm text-faint">Illustrative week, $2,000 covered. Pulled pool or heavy selling, the cause doesn&apos;t matter.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
