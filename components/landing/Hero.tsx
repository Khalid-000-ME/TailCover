"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { useReduced } from "@/components/motion/useReduced";
import { FocusLines, Reveal } from "@/components/motion";
import { Curtain } from "./Curtain";
import { TokenSearch } from "./TokenSearch";

/** Two panels in a frame. Scrolling tips the frame back and the page slides over it. */
export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReduced();
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const scale = useTransform(p, [0, 1], [1, 0.9]);
  const rotateX = useTransform(p, [0, 1], [0, 9]);
  const opacity = useTransform(p, [0.35, 0.95], [1, 0.15]);
  const textY = useTransform(p, [0, 1], [0, -70]);

  return (
    <section ref={ref} className="relative p-2.5 sm:p-4" style={{ perspective: 1400 }}>
      <motion.div style={reduce ? undefined : { scale, rotateX, opacity, transformOrigin: "50% 100%" }} className="grid gap-1.5 lg:min-h-[calc(100svh-2rem)] lg:grid-cols-[1.08fr_1fr]">
        <div className="relative flex min-h-[min(600px,80svh)] flex-col justify-end overflow-hidden rounded-frame border border-edge bg-gradient-to-b from-raised to-surface px-5 pb-8 pt-28 sm:px-10 sm:pb-12">
          <motion.div style={reduce ? undefined : { y: textY }}>
            <h1 className="display hero-type"><FocusLines lines={["Liquidity", "collapsed.", <span key="p" className="text-glow">You got paid.</span>]} /></h1>
            <Reveal delay={0.45}>
              <p className="mt-6 max-w-[46ch] text-[1.06rem] text-dim">Price protection exists for SOL and BTC. The long tail has none. Tailcover covers the thing that actually kills small tokens: liquidity.</p>
            </Reveal>
            <Reveal delay={0.6} className="mt-8"><TokenSearch /></Reveal>
          </motion.div>
        </div>
        <div className="relative min-h-[440px] overflow-hidden rounded-frame border border-edge bg-surface"><Curtain /></div>
      </motion.div>
    </section>
  );
}
