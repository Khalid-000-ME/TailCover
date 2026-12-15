"use client";

import { useEffect, useRef, useState } from "react";

/** A number that briefly lights up when it moves: blue up, amber down. */
export function Flash({ value, children, className = "" }: { value: number | null | undefined; children: React.ReactNode; className?: string }) {
  const last = useRef(value);
  const [dir, setDir] = useState<"up" | "down" | null>(null);
  useEffect(() => {
    if (value === null || value === undefined || last.current === null || last.current === undefined || value === last.current) {
      last.current = value;
      return;
    }
    setDir(value > last.current ? "up" : "down");
    last.current = value;
    const t = setTimeout(() => setDir(null), 900);
    return () => clearTimeout(t);
  }, [value]);
  return <span className={`rounded px-1 -mx-1 ${dir === "up" ? "flash-up" : dir === "down" ? "flash-down" : ""} ${className}`}>{children}</span>;
}

/** A 24-hour move, signed. */
export function Change({ pct, className = "" }: { pct: number | null | undefined; className?: string }) {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) return <span className={`text-faint ${className}`}>–</span>;
  const up = pct >= 0;
  return <span className={`num ${up ? "text-glow" : "text-warn"} ${className}`}>{up ? "+" : "−"}{Math.abs(pct) < 10 ? Math.abs(pct).toFixed(2) : Math.abs(pct).toFixed(1)}%</span>;
}

/** A small pulsing dot that says these figures are live. */
export function LiveDot({ label = "Live" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-dim">
      <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-glow opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-glow" /></span>
      {label}
    </span>
  );
}
