"use client";
import { useState } from "react";

export function TokenIcon({ src, symbol, className = "h-10 w-10" }: { src: string | null | undefined; symbol: string; className?: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return <span className={`grid shrink-0 place-items-center rounded-full bg-raised text-xs font-semibold text-dim ${className}`}>{symbol.slice(0, 2).toUpperCase()}</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className={`shrink-0 rounded-full bg-raised object-cover ${className}`} onError={() => setBroken(true)} loading="lazy" />;
}
