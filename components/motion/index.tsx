"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { animate, motion, useInView } from "motion/react";
import { useReduced } from "./useReduced";
import Lenis from "lenis";

export const EASE = [0.22, 1, 0.36, 1] as const;

/** Rises and sharpens once, as it scrolls into view. */
export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReduced();
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 28, filter: "blur(8px)" }} whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }} viewport={{ once: true, margin: "0px 0px -10% 0px" }} transition={reduce ? { duration: 0 } : { duration: 0.8, ease: EASE, delay }}>
      {children}
    </motion.div>
  );
}

/** Lines of a heading that come into focus one after another. */
export function FocusLines({ lines, delay = 0 }: { lines: ReactNode[]; delay?: number }) {
  const reduce = useReduced();
  return lines.map((line, i) => (
    <motion.span key={i} className="block" initial={{ opacity: 0, filter: "blur(16px)", y: 10 }} whileInView={{ opacity: 1, filter: "blur(0px)", y: 0 }} viewport={{ once: true }} transition={reduce ? { duration: 0 } : { duration: 0.9, ease: EASE, delay: delay + i * 0.14 }}>
      {line}
    </motion.span>
  ));
}

/** A number that counts to its new value. */
export function Count({ value, format, className }: { value: number; format: (n: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef(0);
  const seen = useInView(ref, { once: true });
  const reduce = useReduced();
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (!seen || reduce) {
      setShown(value);
      from.current = value;
      return;
    }
    const a = animate(from.current, value, { duration: 0.6, ease: EASE, onUpdate: setShown });
    from.current = value;
    return () => a.stop();
  }, [value, seen, reduce]);
  return <span ref={ref} className={className}>{format(shown)}</span>;
}

/** Eased page scrolling, on the landing page only. */
export function SmoothScroll() {
  const path = usePathname();
  useEffect(() => {
    if (path !== "/" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ duration: 1.1, easing: (t) => 1 - Math.pow(1 - t, 4), anchors: { offset: -80 }, autoRaf: true });
    return () => lenis.destroy();
  }, [path]);
  return null;
}
