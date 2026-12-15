"use client";

import { useEffect, useState } from "react";
import { useApi } from "@/lib/fetcher";
import { compactUsd } from "@/lib/format";
import { Reveal } from "./motion";

export type Stats = {
  openMarkets: number; tokensOpen: number; coverOutstanding: number; deskRoom: number | null; baselineUsd: number;
  tracked: number; coverable: number; readings: number; settled: number; nextReadingAt: string;
};

export const useStats = () => useApi<Stats>("/api/stats", 30_000);

/** Ticks down to the next hourly reading. */
export function Countdown({ to }: { to: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (now === null) return <>–</>;
  const s = Math.max(0, Math.round((Date.parse(to) - now) / 1000));
  return <>{`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`}</>;
}

/** A row of headline figures for the whole platform. */
export function StatStrip({ className = "" }: { className?: string }) {
  const { data: s } = useStats();
  const items: [string, React.ReactNode, string][] = s
    ? [
        ["Markets live", s.openMarkets, `${s.tokensOpen} tokens, five steps each`],
        ["Liquidity watched", compactUsd(s.baselineUsd), "summed across every pool"],
        ["Cover in force", compactUsd(s.coverOutstanding), s.deskRoom === null ? "on devnet" : `${compactUsd(s.deskRoom)} more the desk can pay early`],
        ["Readings hashed", s.readings.toLocaleString("en-US"), "each one in a Solana memo"],
        ["Next reading", <Countdown key="c" to={s.nextReadingAt} />, "every hour at :05 UTC"],
      ]
    : [];
  return (
    <div className={`grid grid-cols-2 gap-1.5 md:grid-cols-5 ${className}`}>
      {s
        ? items.map(([k, v, d], i) => (
            <Reveal key={k} delay={i * 0.05} className={`card p-5 ${i === 4 ? "col-span-2 md:col-span-1" : ""}`}>
              <p className="text-sm text-faint">{k}</p>
              <p className="num mt-3 text-2xl text-text">{v}</p>
              <p className="mt-1 text-xs text-dim">{d}</p>
            </Reveal>
          ))
        : Array.from({ length: 5 }, (_, i) => <div key={i} className="skeleton h-[118px]" />)}
    </div>
  );
}
